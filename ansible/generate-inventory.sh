#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "$0")" && pwd)"
cd "$SCRIPT_DIR/../terraform"

CONTROL_IP=$(terraform output -raw control_plane_ip)
WORKER_IPS=$(terraform output -json worker_ips | python3 -c 'import json,sys; print("\n".join(json.load(sys.stdin)))')
INFERENCE_IP=$(terraform output -raw inference_ip)

{
  echo "[control_plane]"
  echo "control-plane ansible_host=$CONTROL_IP"
  echo
  echo "[workers]"
  i=0
  while IFS= read -r ip; do
    echo "worker-$i ansible_host=$ip"
    i=$((i + 1))
  done <<< "$WORKER_IPS"
  # Joins as an ordinary worker (same kubeadm-worker role); pinned to by
  # the Ollama Deployment's nodeSelector on its k8s node name, not on
  # this Ansible inventory hostname.
  echo "inference ansible_host=$INFERENCE_IP"
  echo
  echo "[k8s_cluster:children]"
  echo "control_plane"
  echo "workers"
} > "$SCRIPT_DIR/inventory.ini"

echo "Wrote $SCRIPT_DIR/inventory.ini:"
cat "$SCRIPT_DIR/inventory.ini"
