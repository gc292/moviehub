# MovieHub

**Personalized movie discovery, powered by local AI.**

[![CI](https://github.com/gc292/moviehub/actions/workflows/ci.yml/badge.svg)](https://github.com/gc292/moviehub/actions/workflows/ci.yml)

MovieHub turns a user's interests and biography into movie recommendations using
Ollama and Llama 3.2. A background worker prepares recommendations ahead of time,
while a SQL cache keeps repeat visits fast. The project pairs a React interface
with independently deployed services, observable infrastructure and automated delivery.

[Watch the recorded demo](https://youtu.be/1DdAzPTUq7s) ·
[Run locally](#run-locally) · [Architecture](#architecture) ·
[Deployment guide](docs/operations.md)

## What it demonstrates

- **Full-stack product:** registration, JWT authentication, editable profiles,
  personalized recommendations and a directory of user profiles.
- **Local AI integration:** a dedicated inference API wraps Ollama; recommendation
  generation and caching live in a separate service.
- **Background processing:** a worker prioritizes uncached and stale profiles,
  with bounded batches and a Kubernetes CronJob deployment.
- **Infrastructure as code:** Docker Compose for development, kind for local
  Kubernetes, and Terraform + Ansible for a self-hosted kubeadm cluster on GCP.
- **Observability:** Prometheus metrics, Grafana dashboards and CPU-based autoscaling.
- **Delivery:** GitHub Actions validates this repository; the original GitLab
  pipeline includes image publishing, Semgrep, Trivy and Kubernetes deployment.

## Architecture

```mermaid
flowchart LR
    Browser --> Web[React / nginx]
    Web --> Users[Users API]
    Web --> Recs[Recommendations API]
    Users --> UsersDB[(Users MariaDB)]
    Recs --> Users
    Recs --> Cache[(Recommendations MariaDB)]
    Recs --> Inference[Inference API]
    Agent[Background worker / CronJob] --> Users
    Agent --> Cache
    Agent --> Inference
    Inference --> Ollama[Ollama / Llama 3.2]
    Prometheus -. scrapes .-> Users
    Prometheus -. scrapes .-> Recs
    Prometheus -. scrapes .-> Inference
    Grafana --> Prometheus
```

| Layer | Technologies |
| --- | --- |
| Interface | React, TypeScript, Vite, TanStack Query, React Hook Form, Zod |
| Services | Node.js, Express, JWT, MariaDB |
| Inference | Ollama, Llama 3.2 3B |
| Infrastructure | Docker, Kubernetes, Terraform, Ansible, GCP |
| Operations | Prometheus, Grafana, HPA, GitHub Actions, GitLab CI |

## Run locally

For a fresh installation, use Python 3, Docker Engine and Docker Compose. The setup script generates local credentials once. Existing databases require their original credentials.

```bash
git clone git@github.com:gc292/moviehub.git
cd moviehub
python3 scripts/init-secrets.py
docker compose up -d --build
docker compose logs -f ollama-pull
```

Open **http://localhost:8080**. Register, add interests or a biography to your
profile, then generate recommendations. Wait for the initial model download to
finish; CPU inference can take time. No external AI API key is required.
The stack downloads a model and runs several containers, so allow several GB of
free disk and memory. The cloud deployment includes a dedicated inference worker.

| Interface | Local address |
| --- | --- |
| Application | http://localhost:8080 |
| Grafana | http://localhost:3000 (`admin` / `admin` on first login) |
| Prometheus | http://localhost:9090 |

```bash
docker compose stop   # Pause, retaining data
docker compose start  # Resume
docker compose down   # Remove containers; retain named volumes
```

Keep the generated .env and Kubernetes Secret files private. Configure
network access and TLS before exposing an installation to the internet. This is
an academic demonstration, with model-generated suggestions rather than a verified
movie catalogue. The recorded demo is not a hosted service.

## Development and checks

Use Node.js 24 for the frontend and backend checks:

```bash
cd frontend
npm ci
npm run lint
npm run build
npm test -- --run
cd ../services/recs-svc
npm ci
npm test
```

The recommendation tests cover background selection and cache freshness; frontend
tests cover API errors, authentication and recommendation states. GitHub Actions
runs these checks and backend JavaScript syntax validation on pushes and pull requests.
Cloud deployment remains an explicitly configured workflow in the original GitLab
pipeline; this GitHub copy does not automatically deploy infrastructure.

## Explore the repository

| Path | Contents |
| --- | --- |
| [frontend](frontend) | Web interface, tests and API contract |
| [services](services) | Users, recommendations and inference services |
| [k8s](k8s) | Workloads, storage, autoscaling and monitoring manifests |
| [terraform](terraform) / [ansible](ansible) | GCP infrastructure and cluster provisioning |
| [observability](observability) | Prometheus configuration and Grafana dashboards |
| [docs/operations.md](docs/operations.md) | Detailed setup, CI/CD and persistence walkthrough |

## Project context and credits

Developed collaboratively for PSIA at Instituto Superior Técnico (group 22).
This portfolio edition preserves contributor attribution. Infrastructure state and credentials were removed from the history.
See [contributors](https://github.com/gc292/moviehub/graphs/contributors) for authorship;
the repository presents a team project rather than claiming sole authorship.

The original deployment demonstrated application and model persistence across GCP
VM stop/start cycles using static addresses and disk-backed Kubernetes volumes.
The operational guide records that setup and its limitations. Terraform state and
credentials must stay outside source control.
