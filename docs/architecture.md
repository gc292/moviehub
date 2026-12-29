# Request flow and deployment

## Recommendation lifecycle

The [users service](../services/users-svc/src/routes/profiles.js) owns profiles. The [recommendations service](../services/recs-svc/src/routes/recommendations.js) owns a separate MariaDB database, keyed by user ID and movie title. An interactive request carries the user's JWT through nginx.

```mermaid
sequenceDiagram
    participant UI as React via nginx
    participant U as Users API
    participant R as Recommendations API
    participant DB as Recommendations DB
    participant I as Inference API
    participant O as Ollama
    UI->>U: Save profile
    U->>R: Invalidate this user's recommendations
    R->>DB: Delete cached titles
    U-->>UI: Profile saved
    UI->>R: Get recommendations
    R->>DB: Read cached titles
    alt Cache hit
        R-->>UI: Titles and reasons
    else Cache miss
        R->>U: Read current interests and bio
        R->>I: Request recommendations
        I->>O: Generate a JSON list
        O-->>I: Model output
        I-->>R: Parsed titles and reasons
        R->>DB: Insert or update by user and title
        R-->>UI: Generated recommendations
    end
```

Profile changes commit before invalidation. If the second service is unavailable, the profile remains saved and stale titles can remain in the cache. The [React mutation](../frontend/src/features/profile/useUpdateProfile.ts) also removes the old recommendation query from browser memory.

The [worker](../services/recs-svc/src/agent.js) checks eligible profiles every five minutes by default. It attempts up to five profiles per run, starting with those without recommendations and then the oldest entries beyond 24 hours. Refreshes update matching titles and insert new ones. The age threshold controls worker scheduling, so a cached read can still return older titles.

Manual generation can use a specific request instead of the profile. The prompt asks Ollama to avoid titles already in the cache. The service parses the returned list but does not check it against an external film database.

## GCP topology

```mermaid
flowchart TB
    TF[Terraform] --> VPC
    Ops[Ansible and kubeadm] --> CP
    Ops --> Workers
    Ops --> AI
    subgraph VPC[Google Cloud VPC]
        CP[Control plane]
        Workers[Two general workers]
        AI[Inference worker]
        CP --> Workers
        CP --> AI
        Workers --> Apps[Frontend and API workloads]
        Workers --> Stores[MariaDB StatefulSets]
        AI -. scheduling preference .-> Model[Ollama]
        Stores --> Data[(Local volumes)]
        Model --> Weights[(Model volume)]
    end
    Client[Allowed client] -->|NodePort 31328| Apps
```

The diagram shows the intended placement. Kubernetes schedules pods according to resource requests and available capacity. Ollama prefers the inference node by hostname so the same manifest can run on a local kind cluster. The [model download Job](../k8s/ollama/ollama-pull-job.yaml) populates the volume through the Ollama API.

[Terraform](../terraform/) reserves external addresses and creates the network, firewall rules and four Compute Engine VMs by default. [Ansible](../ansible/) prepares the nodes, bootstraps the cluster and applies the manifests. The CPU autoscalers target 1–10 users API replicas and 1–5 recommendations API replicas. The worker runs as a CronJob with overlapping runs disabled.

Static addresses and disk-backed volumes let the original deployment survive VM stop/start cycles. Local volumes depend on the node and its disk. Deleting a VM or losing its disk can lose data. This configuration has one control plane and no cross-node database replication.

## Deployment boundaries

- **Compose** builds the current source with `just up`. Credentials are generated locally on first use.
- **Kubernetes** uses the published academic application images by default. To run newer application code there, build and publish your own images and update the manifest references. In particular, the original inference image checks Ollama connectivity only.
- **GitHub Actions** runs validation and integration tests. The original [GitLab pipeline](../.gitlab-ci.yml) contains image builds, publishing, scanning and rollout jobs for a separately configured environment.

See the [operations guide](operations.md) for deployment steps and the [measurements](performance.md) for the limits of the local tests.
