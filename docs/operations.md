# Deployment and operations

For a fresh deployment, run `python3 scripts/init-secrets.py` from the repository root before using Compose, kind or Ansible. Keep the generated files private. Existing installations require the original credentials or a coordinated rotation. Set `GCP_PROJECT_ID` for cloud recipes.

PSIA project: personalized movie recommendations with Node.js/Express, MariaDB
and Ollama. Users register, describe their tastes in a profile and get
LLM-generated recommendations; a background agent pre-generates them so they
are waiting at login. The stack runs three ways: Docker Compose, a local `kind`
cluster, and a self-hosted `kubeadm` cluster on GCP provisioned with Terraform
and Ansible. It is monitored with Prometheus and Grafana, and the cloud cluster
keeps its state across a full VM stop/start (the advanced feature).

Demo video: https://youtu.be/1DdAzPTUq7s

## Components and published images

| Service | Purpose | Docker Hub image | Host port |
|---|---|---|---|
| users-svc | Registration, JWT login and profiles | `joaoconceicao/users-svc:1.2` | 8081 |
| recs-svc | Recommendations and SQL cache | `joaoconceicao/recs-svc:1.5` | 8083 |
| recs-agent | Background agent that pre-generates recommendations | same image as recs-svc, runs `node src/agent.js` | none |
| inference-svc | Stateless Ollama wrapper | `joaoconceicao/inference-svc:1.4` | 8082 |
| frontend | Web UI (React, served by nginx; proxies `/api`) | `joaoconceicao/frontend:1.1` | 8080 |

See [frontend/README.md](../frontend/README.md) for frontend development.

Published application images target **Linux/amd64** and are published under `joaoconceicao/` on Docker Hub
(the CI pipeline also publishes commit-SHA builds under the account set in `DOCKERHUB_USERNAME`). Each stateful backend has its
own MariaDB 11 container/database. Ollama runs `llama3.2:3b`; `ollama-pull` downloads
that model. Database data and the model live in named volumes, not application
images. MariaDB and Ollama continue to use their upstream images.

`users-svc:1.0` includes bcrypt 6.0.0. Its npm production dependency audit reported
zero vulnerabilities at build time. Hashing, incorrect-password rejection and
compatibility with a bcrypt 5 hash were checked. These checks do not constitute
an end-to-end test or an operating-system vulnerability scan.

## Run the published version

Install Docker Engine and Docker Compose. From the repository root:

```bash
docker compose config --quiet
docker compose pull
docker compose up -d --no-build
docker compose ps -a
docker compose logs --tail 20 ollama-pull
docker compose exec ollama ollama list
```

Wait for the model download before requesting recommendations. The published
inference image checks only Ollama connectivity. Builds from this repository
also check that Ollama lists the configured model. Run the credential setup above
before using either option. Host ports bind to loopback, including the users
database on 3306 and Ollama on 11434. The recommendations database stays internal.

```bash
curl -i http://localhost:8081/health/ready
curl -i http://localhost:8082/health/ready
curl -i http://localhost:8083/health/ready
docker compose logs --tail 100 users-svc recs-svc inference-svc
```

Open the app at http://localhost:8080. The frontend image is included in the published
stack; no local build is required.

See [users-svc](../services/users-svc/README.md) for registration/login/profile
examples and [inference-svc](../services/inference-svc/README.md) for direct inference.
Recommendations require a users-svc JWT:

```bash
TOKEN='<token returned by POST /auth/login>'
curl -sS http://localhost:8083/recommendations/me -H "Authorization: Bearer $TOKEN"
curl -sS -X POST http://localhost:8083/recommendations/refresh -H "Authorization: Bearer $TOKEN"
```

## Local development

Compose retains `build:` alongside `image:` to support local source changes:

```bash
docker compose up -d --build
# Or rebuild a single service:
docker compose up -d --build users-svc
```

These builds replace the corresponding local image tags; they do not push
anything. To restore the published version, run `docker compose pull` followed by
`docker compose up -d --no-build`. Source is copied into images, so edits require
rebuilding. Automated checks: `npm test` in `services/recs-svc` (the background
agent's selection logic, on Node's built-in test runner) and the frontend's own
lint, type-check and vitest suite (see `frontend/README.md`).

Standalone Compose files exist in users-svc and inference-svc. They are alternatives
to the root stack and use the same host ports; do not run both simultaneously.

## Stop

```bash
docker compose stop       # Keep containers and volumes
docker compose start      # Resume existing containers
docker compose down       # Remove containers/network, retain volumes
```

`docker compose down -v` also deletes database volumes and the downloaded model.
SQL initialization runs on a fresh database; it is not a schema migration system.

## Publish future changes

Use a new version tag after testing. Example for a future users-svc release:

```bash
docker login
docker build --platform linux/amd64 -t joaoconceicao/users-svc:1.3 services/users-svc
docker push joaoconceicao/users-svc:1.3
```

Repeat for changed services and update their image references in root/standalone
Compose files and Kubernetes manifests. Do not overwrite published version tags.
A push does not update running containers or Pods automatically.

## Kubernetes

`k8s/users-db/` and `k8s/users-svc/` contain the database StatefulSet, PVC template,
initialization SQL, ConfigMaps, development Secrets, Services and API Deployment.
They were server-validated and applied to the local `kind-psia-local` cluster. Both Pods
became ready; database tables, Service HTTP health and unauthenticated rejection
were checked. The other services (`recs-svc`, `inference-svc`, `recs-db`, `ollama`,
`frontend`) and the `recs-agent` CronJob have their own directories under `k8s/` and
are applied the same way (the cloud playbook applies them all).

```bash
kubectl --context kind-psia-local apply --dry-run=server -f k8s/users-db -f k8s/users-svc
kubectl --context kind-psia-local apply -f k8s/users-db -f k8s/users-svc
kubectl --context kind-psia-local get pods,svc,pvc
kubectl --context kind-psia-local port-forward service/users-svc 8081:8080
```

The port-forward exposes the API at http://localhost:8081 while the command runs;
stop it with Ctrl+C. Port 8081 must not already be occupied by Compose.
The PVC requests 1Gi using the cluster's default StorageClass. These manifests do
not provision the cluster and are not the complete cloud/IaC solution.

The users-svc Deployment uses:

```yaml
image: joaoconceicao/users-svc:1.2
imagePullPolicy: IfNotPresent
```

### Frontend

`k8s/frontend/` contains the frontend Deployment, Service and a ConfigMap with the nginx
config (same routes as `frontend/nginx.conf`). nginx needs the `users-svc` and `recs-svc`
Services to exist when it starts. The Deployment pulls the published
`joaoconceicao/frontend:1.1` image when it is not already available on the node:

```bash
kubectl --context kind-psia-local apply -f k8s/frontend
kubectl --context kind-psia-local port-forward service/frontend 8080:80   # http://localhost:8080
```

For local frontend changes, run `docker compose build frontend` and
`kind load docker-image joaoconceicao/frontend:1.1 --name psia-local` before applying the
Deployment. If it is already running, restart it with
`kubectl --context kind-psia-local rollout restart deployment/frontend`.

The kind cluster has its own databases, so register a new account there.

## Background agent

`recs-agent` pre-generates recommendations so they are already cached when a user
logs in. It reuses the recs-svc image (`node src/agent.js`): it lists profiles from
users-svc with a short-lived service JWT, picks users with a non-empty bio or interests
whose newest cached row is missing or stale (never-cached first, then stalest first),
and generates and stores recommendations for each, sequentially. A failure for one user
is logged and skipped. Logs contain user ids and counts only, never profile text.

| Variable | Default | Meaning |
|---|---|---|
| `AGENT_MAX_USERS` | `5` | Users processed per run (Ollama is CPU-only) |
| `AGENT_STALE_HOURS` | `24` | Age after which cached rows are regenerated |
| `AGENT_INTERVAL_SECONDS` | unset | Loop every N seconds; unset runs once and exits |

Compose runs it as the `recs-agent` service looping every 300s
(`AGENT_INTERVAL_SECONDS=30 docker compose up -d recs-agent` to speed it up):

```bash
docker compose logs -f recs-agent
```

Kubernetes runs it as the CronJob `k8s/recs-svc/recs-agent-cronjob.yaml` (every 5
minutes, `concurrencyPolicy: Forbid`, no retries):

```bash
kubectl get cronjob,jobs
kubectl logs job/<job-name>
```

Unit tests for the selection logic: `npm test` in `services/recs-svc`.

## Ops tooling — Prometheus & Grafana

Step 4 of the course spec: every service exposes Prometheus metrics at
`GET /metrics` (default Node process metrics plus `http_requests_total`,
`http_request_duration_seconds`; recs-svc also exposes
`recs_cache_hits_total`/`recs_cache_misses_total`, inference-svc exposes
`ollama_request_duration_seconds`). A Prometheus server scrapes all three
services and a Grafana dashboard (`g22 — Service Overview`, auto-provisioned)
shows request rate, p95 latency, error rate, cache hit ratio, CPU and memory
per service. Manifests/config live in `observability/` (Compose) and
`k8s/prometheus/`, `k8s/grafana/` (Kubernetes); the dashboard JSON is the same in
all three targets below.

On Kubernetes, Prometheus scrapes **every Pod**, not the Service: headless
Services (`k8s/prometheus/prometheus-targets.yaml`) plus `dns_sd_configs` give one
target per replica. Scraping the normal Service would hit a random replica each
time and make counters jagged once an HPA scales a service out. Compose runs one
container per service, so its config (`observability/prometheus/prometheus.yml`)
keeps plain `static_configs`.

Autoscaling: `users-svc` (HPA at 15% CPU, 1-10 replicas, a deliberately low
demo target) and `recs-svc` (50% CPU, 1-5) scale on CPU via metrics-server.
Check with `kubectl get hpa`; `kubectl describe hpa <name>` lists scaling events.

### Local (Docker Compose)

```bash
docker compose up -d prometheus grafana
```

- Prometheus: <http://localhost:9090> (Status → Targets should show
  users-svc/recs-svc/inference-svc as `UP`)
- Grafana: <http://localhost:3000>, login `admin`/`admin` → dashboard
  "g22 — Service Overview"

### Load demo

`just bench 180` (needs port-forwards to users-svc on 8081 and recs-svc on 8083) runs
`scripts/bench.mjs`: it registers a few users, warms their recommendation cache, then
drives mixed traffic (profile reads, cached recommendations, bcrypt logins) and prints
a per-endpoint latency table. Open Grafana first and run `kubectl get hpa -w` alongside
to watch the services scale. Tunables: `CONCURRENCY` (default 20), `USERS` (3),
`USERS_URL`, `RECS_URL`. For a cloud run, point both URLs at the frontend NodePort
plus `/api` (`just urls`, then `just expose`) so kube-proxy balances load across replicas;
`kubectl port-forward` pins to one Pod and defeats the autoscalers.
`just bench-cloud [duration] [concurrency] [keep=yes]` does all of this: it exposes the
NodePorts, prints the Grafana/Prometheus URLs, runs the load with the Prometheus summary,
and closes the NodePorts again (NodePort numbers change on every expose; `keep=yes` leaves
them open). With `bench.mjs` directly, set `PROM_URL`
(and optionally `GRAFANA_URL`) to append what Prometheus recorded during the run:
targets up, peak replicas, req/s, p95, CPU, counter resets and cache hit ratio. It leaves `bench*@test.dev` users behind. The error-rate panel
counts 5xx only, so it stays flat on a healthy system.

### Local Kubernetes (kind)

Run the whole stack on kind with one command (Docker must be running; give it at
least 4 CPUs and about 8 GB):

```bash
just kind        # create the cluster, apply the manifests, wait, serve on localhost
just kind-down   # delete the cluster
```

`just kind` serves the frontend on http://localhost:8080, Grafana on :3000 and
Prometheus on :9090; Ctrl+C stops the port-forwards and leaves the cluster
running. The first start also downloads the model, which takes several minutes.
It only uses the `kind-psia-local` context, so it never touches the cloud
kubeconfig. The commands below are the manual steps for the monitoring stack.

Apply `k8s/metrics-server` for CPU autoscaling. The versioned v0.8.0 manifest
uses `--kubelet-insecure-tls` for the lab's self-signed kubelet certificates;
remove that argument when kubelets use trusted serving certificates.

```bash
kubectl --context kind-psia-local apply -f k8s/metrics-server
kubectl --context kind-psia-local apply -f k8s/prometheus -f k8s/grafana
kubectl --context kind-psia-local get pods -l 'app in (prometheus,grafana)'
kubectl --context kind-psia-local port-forward service/prometheus 9090:9090 &
kubectl --context kind-psia-local port-forward service/grafana 3000:3000 &
```

Same URLs as Compose once the port-forwards are up. The application services
(`k8s/users-svc`, `k8s/recs-svc`, `k8s/inference-svc`, etc.) must already be
applied and `Running` for Prometheus to have anything to scrape.

Prometheus and Grafana store data in PVCs (2Gi and 1Gi) using the cluster's
default StorageClass. Their Deployments use `Recreate` so one Pod writes to
each volume at a time. Existing `emptyDir` data is not migrated automatically.
Backend images `1.1` include `/metrics`; the old `1.0` images do not.

### Cloud cluster (Terraform + Ansible)

Set `TF_VAR_allowed_cidrs` to a JSON list of trusted IPv4 networks for your workstation and any deployment runner, as described in the [Terraform guide](../terraform/README.md).

Prerequisites include Terraform, Google Cloud CLI, Ansible Core 2.15+, kubectl, just and Python's
`kubernetes` package. On Ubuntu, `sudo apt install python3-kubernetes` supplies the
Python dependency used by the deployment playbook. Install the Ansible collections
with `ansible-galaxy collection install -r ansible/requirements.yml`.
Authenticate Terraform separately with `gcloud auth application-default login
--scopes=https://www.googleapis.com/auth/cloud-platform`. Set
`TF_VAR_ssh_pub_key_path` to your public SSH key's absolute path and
`ANSIBLE_PRIVATE_KEY_FILE` to the matching private key. The inventory generator
always writes `ansible/inventory.ini`, regardless of the caller's directory.

From the repository root, use `just tf-plan` to review changes before running
`just provision` (creates billable resources). If the cluster already exists and
its VMs were only stopped, use `just vm-start` instead. Check `just nodes` and
`just pods`; `just vm-stop` stops the VMs while retaining their disks. Static IPs
and disks can still incur charges. Coordinate Terraform state with the team before
provisioning; do not run concurrent applies.

```bash
cd terraform && terraform apply -var="project_id=YOUR_GCP_PROJECT_ID"
cd ../ansible && ./generate-inventory.sh && ansible-playbook cluster.yml
ansible-playbook deploy-app.yml   # applies manifests and waits for workloads, CPU metrics and model
KUBECONFIG=./kubeconfig kubectl get pods -l 'app in (prometheus,grafana)'
KUBECONFIG=./kubeconfig kubectl port-forward service/prometheus 9090:9090 &
KUBECONFIG=./kubeconfig kubectl port-forward service/grafana 3000:3000 &
```

From the repository root, `just deploy` applies the manifests, waits for readiness
and prints the frontend URL for clients on trusted networks. `just provision` includes this
step. Run `just urls` to display it again without redeploying. The frontend Service
uses NodePort **31328**, and the URL uses the first worker's static public IP from
Terraform outputs: `http://<worker-ip>:31328`. No manual Service patch or local
port-forward is needed for cloud access. Grafana and Prometheus remain internal
unless explicitly exposed. NodePort relies on the existing Terraform firewall rule.
The IP stays the same across VM stop/start; recreating the infrastructure may
allocate a different IP, which `just urls` reads automatically.

Cluster provisioning installs the versioned metrics-server manifest. Deployment
also applies it, waits up to five minutes per workload and CPU-metrics check,
and allows up to twenty minutes for the Ollama model Job to complete.
The model Job is recreated on each deployment to verify the model again;
its PVC is retained and cached model files are reused. Infrastructure images
use `IfNotPresent` to reuse images already available on the node.

`ansible/kubeconfig` is gitignored (it's a credential) and gets overwritten
each time `cluster.yml` runs. Terraform state is local and gitignored in this portfolio copy. Use a remote backend
with locking for shared infrastructure; see `terraform/README.md`.

## CI/CD and DevSecOps

The GitLab pipeline has four stages: tests, image builds, image security scans,
and automatic deployment on the default branch. Each component has its own test
job, triggered by changes to that component or the pipeline. Frontend checks cover
lint, TypeScript, tests and production build. Backend checks validate JavaScript;
recs-svc also runs its existing agent tests. All four run `npm audit` and Semgrep
checks application source. Fixable HIGH/CRITICAL image vulnerabilities block
deployment. Security reports are retained for one week.

Images are built and published to Docker Hub with the commit SHA, then scanned
by Trivy. All four images are built on every pipeline so the deployment always
uses a complete matching version, including components whose code did not change.
Publishing an image does not deploy it; deployment waits for security checks.
One shared build definition avoids repeating Docker login/build/push four times.

Prerequisites (configure once):

- GitLab Docker executor runners supporting privileged Docker-in-Docker services,
  with internet access. Jobs are routed by tag: the four image builds need a
  runner tagged `amd64`, and the deploy job needs one tagged `g22-local` that can
  reach the target Kubernetes API; test and scan jobs run on any runner.
  `scripts/runner.sh` reminds you to add the tags when it registers a runner. This
  works on any suitably configured runner host; no local kind cluster, host Docker
  socket, or workstation paths are required. The RNL instance has no shared
  student runners, so register a project/group runner.
- Four **public** Docker Hub repositories under one namespace: `frontend`,
  `users-svc`, `recs-svc`, `inference-svc`. Public images let Kubernetes pull them
  without additional registry secrets. Private repositories require an
  `imagePullSecret` configured separately in the workloads.
- The complete application already installed through the existing IaC/Kubernetes
  workflow. CI updates application images and the agent CronJob; it does not
  provision VMs or reinstall databases, monitoring, storage or the model.

Set these variables in **GitLab → Settings → CI/CD → Variables**:

| Variable | Configuration |
|----------|---------------|
| `DOCKERHUB_USERNAME` | Docker Hub account/namespace owning the four repositories. |
| `DOCKERHUB_TOKEN` | Masked write access token for those repositories. Builds on non-default branches also need access; only run trusted group branches. |
| `KUBECONFIG` | **File** variable containing deployment credentials; protect it and protect the default branch. Use an account limited to the application namespace. |
| `KUBE_CONTEXT` | Context name inside that kubeconfig. |
| `KUBE_NAMESPACE` | Optional; defaults to `default`. |

Provisioning does not upload cluster credentials. Only administrators of the
original GitLab deployment who intend to update its CI variables should run
the following optional step.

```bash
just ci-config
```

On the first run, create a GitLab personal/project access token with **api** scope
and Maintainer access to this project (use an expiry after the demonstration).
The script requests it with hidden input and saves it with mode 600 outside Git,
at `~/.config/g22-gitlab-runner/gitlab-api-token`. This is different from the
Docker Hub token and runner registration token. Alternatively supply `GITLAB_TOKEN`
from your environment; environment tokens are not saved. A personal API token can
access other projects your account manages, so prefer a project access token if
available. Replace the saved token when it expires or is revoked.

The script checks that the default branch is protected, then creates or updates
only the two deployment variables at environment scope `*`: protected, expansion
disabled, and `KUBECONFIG` of type File. Kubeconfig contents and API responses are
never logged. It uploads the credentials already fetched by Ansible; it does not
rotate credentials or trigger a pipeline. Treat that kubeconfig as administrator
access. Credential revocation/rotation is a separate operation. No additional
Python packages are required (standard library plus the existing `kubectl`).

Deployment uses normal `kubectl set image`, waits for all four rollouts and
checks backend readiness from the frontend Pod. Configuration/manifest changes
require a separate IaC apply. Failed commands fail the pipeline; rollback is
manual. Runner hosts and cluster nodes must use an architecture supported by
the built images (the current deployment uses amd64).

To start a runner on a Linux/macOS PC (or Windows via WSL2) with Bash and Docker
running Linux containers:

```bash
bash scripts/runner.sh
```

On a new PC, first create a project runner in **Settings → CI/CD → Runners →
New project runner**, enable **Run untagged jobs**, and restrict it to this project.
Tag an amd64 build runner **amd64**, and tag the runner with deployment access
**g22-local**. Build jobs explicitly target `linux/amd64`, matching the GCP VMs;
an ARM runner can execute untagged tests/scans but will not build incompatible
images. The deployment tag selects the runner with access to the configured
cluster, whether that target is local or cloud.
The script asks for its `glrt-` authentication token with hidden input. This is a
GitLab runner token, not the Docker Hub token. On subsequent runs, it reuses the
saved registration and starts the existing container. Each PC can have its own
project runner; no pipeline changes are needed. Runner credentials stay outside
Git at `~/.config/g22-gitlab-runner/`. Docker Hub/Kubernetes credentials remain
GitLab CI variables. The target Kubernetes API must be reachable from the runner.

Stop it with `docker stop g22-gitlab-runner`. It automatically restarts with Docker
unless explicitly stopped. Only one job runs at a time. Docker-in-Docker needs
privileged containers; jobs get an isolated network and neither a host Docker
socket nor a host kubeconfig. Keep this runner restricted to trusted project code.
The host socket is mounted into the runner manager so it can launch job containers.
The cloud cluster is amd64, so builds pass `--platform linux/amd64`. On an arm64
host (such as Apple Silicon) this builds through emulation, which is slower but
publishes images the cluster can run; without the flag an arm64 runner would
publish arm64-only images and the Trivy scan would fail with "no child with
platform linux/amd64".

No credentials belong in the repository. Pipeline [#245480](https://gitlab.rnl.tecnico.ulisboa.pt/psia/groups26/g22/-/pipelines/245480)
ran the tests, image builds/publication and security scans. Its deployment job
succeeded on retry after the cluster credentials were configured; application
login was then checked through the public frontend. The earlier local runner
and kind rehearsal are separate from this cloud execution.
After recreating the cluster, run `just ci-config` if using GitLab deployment
to refresh the pipeline credentials before deploying again.

## Persistent state across infrastructure shutdown

Advanced feature (course spec): the cloud cluster's VMs can be **stopped**
and **started** — not destroyed — without losing any application state
(users-db, recs-db, the Ollama model). This has been verified end-to-end: a
registered user's profile and a cached recommendation, plus the pulled
Ollama model, all survived a real `gcloud compute instances stop`/`start`
cycle with no Ansible rerun.

### Why this works

- `terraform/main.tf` reserves a static external IP (`google_compute_address`)
  per VM, wired into each instance's `access_config.nat_ip`. Without this,
  GCP reassigns a new ephemeral IP on every start, which breaks the Ansible
  SSH inventory, the fetched kubeconfig's `server:` address, and — more
  subtly — the kubeadm API server certificate's SAN list (baked in once at
  `kubeadm init` time from `ansible_host`). A changed IP means `kubectl`
  fails with a TLS error even after regenerating the inventory.
- `containerd` and `kubelet` are installed with `systemd: enabled: true`
  (not just started), so both come back on boot automatically.
- Database and Ollama-model data live on `local-path-provisioner` PVs,
  which are hostPath directories on each node's **boot disk** — stopping a
  VM (unlike destroying it) never touches the boot disk.

### Stop the infrastructure

```bash
gcloud compute instances stop psia-k8s-control-plane psia-k8s-worker-0 psia-k8s-worker-1 psia-k8s-inference \
  --zone=us-central1-a --project=YOUR_GCP_PROJECT_ID
```

Compute billing for the VMs stops; the reserved static IPs and all disks
(including PVC data) are retained and keep billing a small amount — see
`terraform/README.md`'s cost notes. This is **not** the same as
`terraform destroy`, which deletes the disks and loses all state.

### Start it back up

```bash
gcloud compute instances start psia-k8s-control-plane psia-k8s-worker-0 psia-k8s-worker-1 psia-k8s-inference \
  --zone=us-central1-a --project=YOUR_GCP_PROJECT_ID
```

Wait roughly 30–60s for SSH, then kubectl, to respond — no need to rerun
`generate-inventory.sh`, `cluster.yml`, or `deploy-app.yml`:

```bash
cd ansible
ansible all -i inventory.ini -m ping                 # same inventory.ini as before
KUBECONFIG=./kubeconfig kubectl get nodes             # same kubeconfig as before
KUBECONFIG=./kubeconfig kubectl get pods
```

Pods restart in place (same node, same PVC) within roughly a minute of the
node reporting `Ready`; StatefulSet pods (`users-db-0`, `recs-db-0`) reuse
their existing PVC data automatically, no re-seeding needed.
