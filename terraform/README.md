# Cluster infrastructure (Terraform)

Provisions the VMs for a **self-hosted** Kubernetes cluster on GCP — plain
Compute Engine instances, no GKE (forbidden by the course spec). 1
control-plane + 2 general worker nodes + 1 dedicated, bigger worker for
Ollama inference (4 VMs total), a VPC, and the firewall rules Kubernetes
needs (SSH, the API server on 6443, NodePort range, internal pod/service
traffic).

## State is committed to git — read this before running anything

`terraform.tfstate` is tracked in this repo, not gitignored. We're not
using a remote backend (e.g. a GCS bucket), so **git is the only thing
keeping the team's Terraform state in sync.** This means:

- **Before running `plan`, `apply`, or `destroy`: `git pull`.** If your
  local state is behind, Terraform may not know about infrastructure a
  teammate already created, and can try to recreate or destroy it.
- **Immediately after `apply` or `destroy`: commit and push the updated
  state.**
  ```
  git add terraform.tfstate terraform.tfstate.backup
  git commit -m "Update terraform state"
  git push
  ```
- **Never run `apply`/`destroy` if you know someone else is mid-run.**
  Two concurrent applies against the same state file will corrupt it.
- If state ever does drift or conflict, resolve it with `terraform plan`
  first (read-only — shows the actual diff) before touching `apply`, and
  loop the team in rather than force anything.

This is a deliberate tradeoff for a 3-person course project — a real team
would use a remote backend. Fine here as long as everyone follows the
pull-before/push-after discipline above.

## Prerequisites

- `terraform` CLI (`brew install terraform`)
- `gcloud` CLI, authenticated:
  ```
  gcloud auth login
  gcloud auth application-default login   # separate from the above — Terraform needs this one
  gcloud config set project YOUR_GCP_PROJECT_ID
  ```
- An SSH keypair at `~/.ssh/id_rsa` / `~/.ssh/id_rsa.pub` (or override
  `ssh_pub_key_path` in `variables.tf`) — its public half gets installed
  on every VM for the `ubuntu` user, and Ansible uses the private half to
  connect afterward.

## Usage

```
terraform init                                        # first time only
terraform plan -var="project_id=YOUR_GCP_PROJECT_ID"     # read-only, shows the diff
terraform apply -var="project_id=YOUR_GCP_PROJECT_ID"    # creates real, billable resources
```

To avoid retyping `-var` every time, create `terraform.tfvars`
(gitignored — it's local config, not shared state):
```
project_id = "YOUR_GCP_PROJECT_ID"
```

Tear down when not actively testing (see cost notes below):
```
terraform destroy -var="project_id=YOUR_GCP_PROJECT_ID"
```

## Cost

1x `e2-medium` control-plane (2 vCPU/4GB) + 2x `e2-standard-4` general
workers (4 vCPU/16GB each) + 1x `e2-highcpu-16` dedicated inference worker
(16 vCPU/16GB) in `us-central1`, drawn from the GCP trial credit. Only the
Ollama node needs the extra CPU for inference cold starts, so it's a
separate, bigger VM rather than bumping every worker — check the GCP
pricing calculator for current on-demand rates before a long-running
session. Boot disks (30GB each × 4 VMs) and the four reserved static IPs
(`google_compute_address`, added for the persistent-state advanced
feature) keep billing a small amount even while VMs are stopped —
`destroy` (not just stopping the VMs) is the only way to fully zero this
out between sessions.

## After `apply`

VM IPs are in the `outputs` — feed them to Ansible:
```
cd ../ansible
./generate-inventory.sh
ansible-playbook cluster.yml
```
