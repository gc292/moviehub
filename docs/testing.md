# Local checks

Use Node.js 24 and run the following from the repository root.

```sh
(cd frontend && npm ci && npm run lint && npm run build && npm test -- --run)
(cd services/recs-svc && npm ci && npm test)
find services/*/src -name '*.js' -print0 | xargs -0 -n1 node --check
```

## Integration test

Stop the normal Compose stack first to free its ports. Use a fresh checkout with Python 3 and Docker Compose v2. This test uses a separate project and disposable volumes. It starts nginx, both databases and the three APIs. The Ollama substitute lists an unrelated model at first so the test can verify that the inference service waits for the configured model.

```sh
(
  set -e
  python3 scripts/init-secrets.py
  export COMPOSE_FILE=docker-compose.yml:tests/compose.yaml
  export COMPOSE_PROJECT_NAME=moviehub-test-$$
  trap 'docker compose down --volumes' EXIT
  docker compose up --build --wait frontend
  node tests/integration.mjs
)
```

The test creates a fictional profile and checks that the first read generates suggestions, the next read uses the cache and an updated interest leads to a different result. Run the [full application](../README.md#run-locally) separately to evaluate real model output.

## Infrastructure

The [CI workflow](../.github/workflows/ci.yml) validates generated manifests against Kubernetes 1.31 schemas using Kubeconform and runs Terraform formatting and validation with backend initialization disabled. These checks do not create a cluster or access a cloud account. Use the [operations guide](operations.md) for deployment checks.
