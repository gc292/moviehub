set shell := ["bash", "-uc"]

project_id := "YOUR_GCP_PROJECT_ID"
zone := "us-central1-a"
kubeconfig := justfile_directory() / "ansible/kubeconfig"

default:
    @just --list

# --- Local development (Docker Compose) ---

up:
    docker compose up -d --build

down:
    docker compose down

logs:
    docker compose logs -f

# --- Cloud infrastructure (Terraform) ---

tf-plan:
    cd terraform && git pull --autostash
    cd terraform && terraform init -input=false
    cd terraform && terraform plan -var="project_id={{project_id}}"

tf-apply:
    cd terraform && git pull --autostash
    cd terraform && terraform init -input=false
    cd terraform && terraform apply -var="project_id={{project_id}}"

tf-destroy:
    cd terraform && git pull --autostash
    cd terraform && terraform destroy -var="project_id={{project_id}}"

# State is git-tracked (no remote backend): after apply/destroy, commit and push
# terraform/terraform.tfstate{,.backup} yourself (see terraform/README.md).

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

# Publish grafana/prometheus on NodePort (internet-open, see note). The frontend is already
# a NodePort from its manifest (k8s/frontend/frontend-service.yaml) and is left alone.
expose:
    for s in grafana prometheus; do KUBECONFIG={{kubeconfig}} kubectl patch svc $s -p '{"spec":{"type":"NodePort"}}'; done

# Put grafana/prometheus back to ClusterIP (internal only). Never touches the frontend:
# its public NodePort is part of the deployment, not a temporary exposure.
unexpose:
    for s in grafana prometheus; do KUBECONFIG={{kubeconfig}} kubectl patch svc $s -p '{"spec":{"type":"ClusterIP"}}'; done

# --- Persistent-state demo: stop/start the VMs (NOT destroy; disks survive) ---

# Stop every psia-k8s-* VM (state survives; this is not a destroy).
vm-stop:
    gcloud compute instances stop $(gcloud compute instances list --project={{project_id}} --filter="name~^psia-k8s-" --format="value(name)") --zone={{zone}} --project={{project_id}}

# Start every psia-k8s-* VM again; no Ansible rerun needed.
vm-start:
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
