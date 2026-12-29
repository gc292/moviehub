# inference-svc

Thin wrapper around a self-hosted [Ollama](https://ollama.com) instance.
Turns a user's interests/bio into a structured list of movie
recommendations. Stateless — holds no data of its own.

## Prerequisites

- Docker + Docker Compose
- ~4GB free disk space (model download, first run only)

## Run locally

From this directory, run the published Docker Hub image (Linux/amd64):

```bash
docker compose pull
docker compose up -d --no-build
```

To build local source changes instead:

```
docker compose up -d --build
```

Local builds reuse the `gc292/inference-svc:1.1` local tag without publishing it.
Run `docker compose pull` to restore the published image.

This starts:
- `ollama` — the LLM inference engine
- `ollama-pull` — one-shot job that downloads the `llama3.2:3b` model
  (~2GB) into the `ollama-data` volume, then exits. Only takes time on
  the first run — the model is cached in the volume afterwards.
- `inference-svc` — the API, listening on `http://localhost:8082`

Check the model finished downloading before testing:

```
docker compose logs ollama-pull --tail 5
```
Look for `success`. Also fine to check readiness directly:
```
curl -s http://localhost:8082/health/ready
```
A local build returns `200` when Ollama lists the configured model and `503` while it downloads. The original published image checks only connectivity.

Tear down:

```
docker compose down          # keeps the downloaded model cached
docker compose down -v       # also wipes it — forces re-download next run
```

## API

### `POST /infer`

Takes a user's interests/bio, returns AI-generated recommendations.

```
curl -s -X POST http://localhost:8082/infer \
  -H 'Content-Type: application/json' \
  -d '{
    "interests": ["sci-fi", "time travel"],
    "bio": "loves cerebral plots",
    "exclude": []
  }'
```

Response:
```json
{
  "recommendations": [
    {"title": "Primer", "reason": "time travel, cerebral puzzle"},
    ...
  ]
}
```

`exclude` is optional — pass movie titles already shown to the user to
get a fresh batch instead of repeats (used by `recs-svc` on refresh).

### Health checks
```
curl -s http://localhost:8082/health/live    # process up
curl -s http://localhost:8082/health/ready   # model installed (local build)
```

## Environment variables

| Var | Purpose |
|---|---|
| `OLLAMA_URL` | Base URL of the Ollama server (default `http://ollama:11434`) |
| `OLLAMA_MODEL` | Model to use for generation (default `llama3.2:3b`) |
| `PORT` | API port (default `8080` inside the container) |

## Notes

- CPU-only inference — no GPU required, but a cold `/infer` call can
  take several seconds to tens of seconds depending on hardware.
- If the model isn't pulled yet, `/infer` returns `502` — this is
  expected during the first run while `ollama-pull` is still
  downloading, not a bug.
