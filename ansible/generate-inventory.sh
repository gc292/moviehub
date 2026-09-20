#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../terraform"

CONTROL_IP=$(terraform output -raw control_plane_ip)
WORKER_IPS=$(terraform output -json worker_ips | python3 -c 'import json,sys; print("\n".join(json.load(sys.stdin)))')

cd - > /dev/null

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
  echo
  echo "[k8s_cluster:children]"
  echo "control_plane"
  echo "workers"
} > inventory.ini

echo "Wrote inventory.ini:"
cat inventory.ini
