set shell := ["bash", "-uc"]

project_id := "YOUR_GCP_PROJECT_ID"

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
    cd terraform && git pull
    cd terraform && terraform init -input=false
    cd terraform && terraform plan -var="project_id={{project_id}}"

tf-apply:
    cd terraform && git pull
    cd terraform && terraform init -input=false
    cd terraform && terraform apply -var="project_id={{project_id}}"
    just tf-sync-state "terraform apply"

tf-destroy:
    cd terraform && git pull
    cd terraform && terraform destroy -var="project_id={{project_id}}"
    just tf-sync-state "terraform destroy"

tf-sync-state message:
    cd terraform && git add terraform.tfstate terraform.tfstate.backup 2>/dev/null; \
    git commit -m "{{message}}: update state" || echo "no state changes to commit"; \
    git push

# --- Kubernetes cluster bootstrap (Ansible) ---

inventory:
    ./ansible/generate-inventory.sh

cluster: inventory
    cd ansible && ansible-playbook cluster.yml

deploy:
    cd ansible && ansible-playbook deploy-app.yml

nodes:
    cd ansible && KUBECONFIG=./kubeconfig kubectl get nodes

pods:
    cd ansible && KUBECONFIG=./kubeconfig kubectl get pods -A

# --- Full pipeline: VMs -> cluster -> app, in one go ---

provision: tf-apply cluster deploy
