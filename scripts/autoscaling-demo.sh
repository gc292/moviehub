#!/usr/bin/env bash
# Uses the current kubectl context/KUBECONFIG. No cloud provisioning.
# Four login clients for three minutes; watch with kubectl get hpa -w.
# Ctrl+C may leave the load Pod running: kubectl delete pod autoscaling-demo
set -euo pipefail
kubectl run autoscaling-demo --rm -i --restart=Never --image=node:24-alpine -- node --input-type=module <<'JS'
const base = 'http://users-svc:8080';
const credentials = { email: `autoscaling-${Date.now()}@test.invalid`, password: 'DemoAutoscaling123!' };
async function request(path) {
  const response = await fetch(`${base}/auth/${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials), signal: AbortSignal.timeout(15000)
  });
  await response.arrayBuffer();
  return response.ok;
}
if (!await request('register')) throw new Error('Registration failed');
console.log('Four concurrent login clients for 180 seconds. Watch the HPA.');
const end = Date.now() + 180000;
let successes = 0, failures = 0;
await Promise.all(Array.from({length: 4}, async () => {
  while (Date.now() < end) {
    try { if (await request('login')) successes++; else failures++; }
    catch { failures++; }
  }
}));
console.log({successes, failures});
console.log('Load finished. Wait for automatic scale-down.');
JS
