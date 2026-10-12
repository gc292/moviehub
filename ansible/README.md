# Cluster bootstrap (Ansible)

Turns the VMs provisioned by [`../terraform/`](../terraform/) into a working,
self-hosted Kubernetes cluster (kubeadm — no managed/GKE control plane, per
the course spec), then deploys the application onto it.

## Prerequisites

- The Terraform VMs must already exist (`terraform apply` in `../terraform/`)
- `ansible-galaxy collection install -r requirements.yml` (installs
  `kubernetes.core` for deployment and `community.general` for kernel modules)

## 1. Generate the inventory

```
./generate-inventory.sh
```

Reads the VMs' IPs straight from Terraform's outputs and writes
`inventory.ini`. Run this again any time the VMs are recreated — never edit
`inventory.ini` by hand, it'll just get overwritten and IPs drift out of
sync with reality (this bit us hard in the lab2 exercise).

## 2. Bootstrap the cluster

```
ansible-playbook cluster.yml
```

- Installs containerd + kubeadm/kubelet/kubectl on every node
- Runs `kubeadm init` on the control-plane, installs the Flannel CNI
- Joins both workers to the cluster
- Fetches the cluster's kubeconfig to `./kubeconfig` (gitignored — it's a
  credential, never commit it)

Idempotent — safe to rerun if a step fails partway (e.g. a flaky apt
mirror); already-initialized/joined nodes are skipped.

Check it worked:
```
KUBECONFIG=./kubeconfig kubectl get nodes
```
All three nodes should show `Ready` within a minute or two of `cluster.yml`
finishing (kubelet + Flannel need a moment to settle).

## 3. Deploy the application

```
ansible-playbook deploy-app.yml
```

Applies every directory under `../k8s/` (the manifests Guilherme wrote) to
the cluster via `kubeconfig`.

## Notes

- Remote user is `ubuntu`, matching the `ssh-keys` metadata Terraform sets
  on each VM — see `../terraform/variables.tf` (`ssh_pub_key_path`).
- `ansible.cfg` disables host-key checking entirely, same fix we needed in
  the lab2 exercise — cloud VMs get recreated often enough during
  development that stale `known_hosts` entries would otherwise break every
  rerun.
- This bootstraps a plain kubeadm cluster — deliberately not GKE/EKS/AKE,
  since the course spec forbids managed Kubernetes.
