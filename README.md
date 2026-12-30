# MovieHub

[![CI](https://github.com/gc292/moviehub/actions/workflows/ci.yml/badge.svg)](https://github.com/gc292/moviehub/actions/workflows/ci.yml)
![Node.js 24](https://img.shields.io/badge/Node.js-24-38763B)
![Kubernetes HPA](https://img.shields.io/badge/Kubernetes-HPA-326CE5)
![Terraform Google Cloud](https://img.shields.io/badge/Terraform-Google%20Cloud-6243AA)

**Movie recommendations from a locally hosted language model, with a SQL cache and a background worker to reduce waiting time.**

[Recorded demo](https://youtu.be/1DdAzPTUq7s) · [Run locally](#run-locally) · [Architecture](#architecture) · [Performance](#observability-and-performance) · [Deployment guide](docs/operations.md)

Describe what you like, get five suggestions and ask for a different selection whenever you want. MovieHub runs on a laptop with Docker Compose or on a self-managed Kubernetes cluster provisioned on Google Cloud.

![MovieHub desktop view with five science fiction recommendations generated for a fictional user](docs/images/recommendations.png)

## Run locally

Install Docker Engine with Compose v2 and Python 3. Allow several GB of disk space for the images and model. No external AI API key is required.

```sh
git clone https://github.com/gc292/moviehub.git
cd moviehub
just up
```

Without [just](https://github.com/casey/just), run these commands from the repository root instead.

```sh
python3 scripts/init-secrets.py
docker compose up -d --build
docker compose wait ollama-pull
```

Open [localhost:8080](http://127.0.0.1:8080), create an account, save your interests under **Profile** and open **Recommendations**. The first generation can take longer while Ollama loads Llama 3.2 3B into memory. Follow download progress in a second terminal with `docker compose logs -f ollama-pull`.

The setup script preserves existing credentials. Keep the generated `.env` and Kubernetes Secret files private. Run `docker compose down` to stop the stack while retaining the databases and model in named volumes.

## Architecture

```mermaid
flowchart LR
    UI[React and TypeScript] --> Proxy[nginx]
    Proxy --> Users[Users API]
    Proxy --> Recs[Recommendations API]
    Users --> UsersDB[(Profiles)]
    Recs -->|Read profile| Users
    Recs --> Cache[(Recommendation cache)]
    Agent[Background worker] --> Users
    Agent --> Cache
    Agent --> Inference[Inference API]
    Recs -->|Cache miss| Inference
    Inference --> Ollama[Ollama]
```

Three Node.js services separate authentication and profiles, recommendation storage and model inference. The users and recommendations services each own a MariaDB database.

- **Cache hit.** The API returns stored titles and reasons without calling the model.
- **Cache miss.** The API reads the user's profile, requests suggestions from the inference service and stores the result.
- **Profile change.** The users service asks the recommendations service to clear that user's cache. The browser also drops its local copy.
- **Background refresh.** A worker prioritizes profiles without recommendations, then profiles with stale results. It runs in a loop under Compose and as a Kubernetes CronJob.

[Request sequence, cache consistency and deployment topology](docs/architecture.md)

## Infrastructure

The [Terraform configuration](terraform/) creates a VPC, static addresses and four Compute Engine VMs by default. [Ansible](ansible/) bootstraps Kubernetes with kubeadm and deploys the [manifests](k8s/). Ollama prefers a dedicated inference worker. CPU-based autoscalers adjust API replicas independently.

Use `just kind` for local Kubernetes with the published application images. For GCP, read the [network and cost requirements](terraform/README.md) first. The original deployment retained data across VM restarts using disk-backed volumes. Losing a node's disk can still lose its data.

## Observability and performance

[Prometheus](http://127.0.0.1:9090) collects request rates, latency and cache counters. Open [Grafana](http://127.0.0.1:3000) and select **g22 — Service Overview**. A new local installation uses `admin` for the initial username and password. Change the password on first login.

In a local kind experiment, four concurrent login clients drove the users service from one ready replica to ten. It returned to one after the load stopped.

![Ready replicas during and after three minutes of login traffic in a local Kubernetes cluster](docs/images/autoscaling.svg)

In a separate cache-only test, raising concurrency from 10 to 20 clients improved throughput by about 8%, while p95 latency rose from 2.23 to 15.85 ms. Model generation was outside the measurement window.

[Benchmark methodology, results and Grafana screenshot](docs/performance.md)

## Testing

[GitHub Actions](.github/workflows/ci.yml) checks frontend lint, build and tests, backend syntax, worker selection, Terraform configuration and Kubernetes schemas. The [integration test](tests/integration.mjs) exercises registration, login, model readiness, cache reuse and invalidation through the application stack. A small Ollama substitute keeps the model download out of CI.

[Run the checks locally](docs/testing.md) · [Original GitLab delivery pipeline](.gitlab-ci.yml)

## Scope

Developed as a group project for PSIA at Instituto Superior Técnico. The demo is a recording. Movie suggestions are generated and can contain inaccuracies. Profile saves and cache invalidation are separate operations, so a failed invalidation can leave stale results. The deployment is intended for a trusted environment.
