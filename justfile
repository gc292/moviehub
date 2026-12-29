set shell := ["bash", "-uc"]

project_id := env_var_or_default("GCP_PROJECT_ID", "")
zone := "us-central1-a"
kubeconfig := justfile_directory() / "ansible/kubeconfig"

default:
    @just --list

# --- Local development (Docker Compose) ---

up:
    python3 scripts/init-secrets.py
    docker compose up -d --build
    @echo "Waiting for Llama 3.2. Follow progress with docker compose logs -f ollama-pull"
    docker compose wait ollama-pull
    @echo "Model installed. Open http://localhost:8080"

down:
    docker compose down

logs:
    docker compose logs -f

# --- Local Kubernetes (kind) ---

# (Docker must be running; serves frontend :8080, grafana :3000, prometheus :9090; Ctrl+C stops the forwards, the cluster stays.)
# Run the whole stack on a local kind cluster and serve it on localhost.
kind:
    #!/usr/bin/env bash
    set -euo pipefail
    docker info >/dev/null 2>&1 || { echo "Docker is not running" >&2; exit 1; }
    read -r cpus mem < <(docker info --format '{{{{.NCPU}} {{{{.MemTotal}}')
    if [ "$cpus" -lt 4 ] || [ "$mem" -lt 7000000000 ]; then
      echo "warning: Docker has $cpus CPUs / $((mem / 1024 / 1024 / 1024)) GB; Ollama requests 4 CPUs and 4 GB, so pods may stay Pending (raise Docker Desktop resources)" >&2
    fi
    python3 scripts/init-secrets.py
    k() { kubectl --context kind-psia-local "$@"; }
    kind get clusters | grep -qx psia-local || kind create cluster --name psia-local
    k apply -f k8s/metrics-server
    k apply -f k8s/users-db -f k8s/recs-db
    k apply -f k8s/users-svc -f k8s/recs-svc -f k8s/inference-svc -f k8s/ollama
    k apply -f k8s/frontend -f k8s/prometheus -f k8s/grafana
    echo "waiting for the stack; the first start also downloads the model (several minutes)..."
    for s in users-db recs-db; do k rollout status statefulset/$s --timeout=10m; done
    for d in users-svc recs-svc inference-svc ollama frontend prometheus grafana; do k rollout status deploy/$d --timeout=10m; done
    k wait --for=condition=complete job/ollama-pull --timeout=30m
    trap 'kill 0' EXIT
    k port-forward svc/frontend 8080:80 &
    k port-forward svc/grafana 3000:3000 &
    k port-forward svc/prometheus 9090:9090 &
    echo "frontend http://localhost:8080 | grafana http://localhost:3000 | prometheus http://localhost:9090"
    wait

# Delete the local kind cluster and everything in it.
kind-down:
    kind delete cluster --name psia-local

# --- Cloud infrastructure (Terraform) ---

tf-plan:
    @test -n "{{project_id}}" || { echo "Set GCP_PROJECT_ID"; exit 1; }
    cd terraform && terraform init -input=false
    cd terraform && terraform plan -var="project_id={{project_id}}"

tf-apply:
    @test -n "{{project_id}}" || { echo "Set GCP_PROJECT_ID"; exit 1; }
    cd terraform && terraform init -input=false
    cd terraform && terraform apply -var="project_id={{project_id}}"

tf-destroy:
    @test -n "{{project_id}}" || { echo "Set GCP_PROJECT_ID"; exit 1; }
    cd terraform && terraform destroy -var="project_id={{project_id}}"


# --- Kubernetes cluster bootstrap (Ansible) ---

inventory:
    ./ansible/generate-inventory.sh

# Fresh VMs refuse SSH for ~30s after `terraform apply`; poll instead of failing.
wait-ssh: inventory
    cd ansible && for i in $(seq 40); do ansible all -i inventory.ini -m ping >/dev/null 2>&1 && exit 0; echo "waiting for SSH on all nodes ($i/40)..."; sleep 5; done; echo "SSH not reachable after ~200s" >&2; exit 1

cluster: wait-ssh
    cd ansible && ansible-playbook cluster.yml

deploy:
    cd ansible && ansible-playbook deploy-app.yml
    @just urls

# Sync generated Kubernetes credentials to protected GitLab CI file variables.
ci-config:
    python3 scripts/gitlab-kubeconfig.py

nodes:
    cd ansible && KUBECONFIG=./kubeconfig kubectl get nodes

pods:
    cd ansible && KUBECONFIG=./kubeconfig kubectl get pods -A

# --- Day-to-day on the cloud cluster ---

# Nodes, pods and services in one view.
status:
    KUBECONFIG={{kubeconfig}} kubectl get nodes,pods,svc -o wide

# Print the frontend public URL and any monitoring services explicitly exposed.
urls:
    @set -eo pipefail; ip=$(cd terraform && terraform output -json worker_ips | python3 -c 'import json,sys; print(json.load(sys.stdin)[0])'); \
    for s in frontend grafana prometheus; do \
      port=$(KUBECONFIG="{{kubeconfig}}" kubectl get svc $s -o jsonpath='{.spec.ports[0].nodePort}'); \
      if [ -n "$port" ]; then echo "$s: http://$ip:$port"; else echo "$s: internal only"; fi; \
    done

# SECURITY: NodePort is reachable from the whole internet (firewall allows
# 30000-32767 from 0.0.0.0/0), and grafana uses default credentials.

# (The frontend is already a NodePort from k8s/frontend/frontend-service.yaml and is left alone.)
# Publish grafana/prometheus on NodePort (internet-open, see note).
expose:
    for s in grafana prometheus; do KUBECONFIG={{kubeconfig}} kubectl patch svc $s -p '{"spec":{"type":"NodePort"}}'; done

# (Never touches the frontend: its public NodePort is part of the deployment.)
# Put grafana/prometheus back to ClusterIP (internal only).
unexpose:
    for s in grafana prometheus; do KUBECONFIG={{kubeconfig}} kubectl patch svc $s -p '{"spec":{"type":"ClusterIP"}}'; done

# --- Persistent-state demo: stop/start the VMs (NOT destroy; disks survive) ---

# Stop every psia-k8s-* VM (state survives; this is not a destroy).
vm-stop:
    @test -n "{{project_id}}" || { echo "Set GCP_PROJECT_ID"; exit 1; }
    gcloud compute instances stop $(gcloud compute instances list --project={{project_id}} --filter="name~^psia-k8s-" --format="value(name)") --zone={{zone}} --project={{project_id}}

# Start every psia-k8s-* VM again; no Ansible rerun needed.
vm-start:
    @test -n "{{project_id}}" || { echo "Set GCP_PROJECT_ID"; exit 1; }
    gcloud compute instances start $(gcloud compute instances list --project={{project_id}} --filter="name~^psia-k8s-" --format="value(name)") --zone={{zone}} --project={{project_id}}

# --- Full pipeline: VMs -> cluster -> app, in one go ---

provision: tf-apply cluster deploy ci-config

# --- Demo load for Grafana/Prometheus (needs port-forwards 8081/8083 up) ---

# Mixed traffic for DURATION seconds (default 120); open Grafana first.
bench duration="120":
    DURATION={{duration}} node scripts/bench.mjs

# Cloud benchmark: exposes grafana/prometheus on NodePort, runs the load through
# the frontend (kube-proxy balances across replicas), prints the Prometheus summary, then
# closes the NodePorts again. Pass keep=yes to leave them open (e.g. to show Grafana live).
bench-cloud duration="180" concurrency="60" keep="no":
    #!/usr/bin/env bash
    set -euo pipefail
    export KUBECONFIG={{kubeconfig}}
    if [ "{{keep}}" != "yes" ]; then trap 'just unexpose' EXIT; fi
    just expose
    ip=$(cd terraform && terraform output -json worker_ips | python3 -c 'import json,sys; print(json.load(sys.stdin)[0])')
    port() { kubectl get svc "$1" -o jsonpath='{.spec.ports[0].nodePort}'; }
    base="http://$ip:$(port frontend)"
    echo "Open now: grafana http://$ip:$(port grafana)  prometheus http://$ip:$(port prometheus)/targets"
    USERS_URL="$base/api" RECS_URL="$base/api" \
      PROM_URL="http://$ip:$(port prometheus)" GRAFANA_URL="http://$ip:$(port grafana)" \
      DURATION={{duration}} CONCURRENCY={{concurrency}} node scripts/bench.mjs

# Login load for demonstrating the users-svc HPA in the current kubectl context.
autoscaling-demo:
    bash scripts/autoscaling-demo.sh
