# MovieHub frontend

Web UI for the Movie Recommendation Hub: register/log in, edit your profile, get AI movie
recommendations, browse other users.

**Stack:** React 19 · TypeScript (strict) · Vite · React Router · TanStack Query ·
React Hook Form + Zod · CSS Modules · Vitest + Testing Library

## What's included

- Auth: register (auto-login), login, logout, protected routes, JWT expiry handling
- Profile: view/edit name, interests, bio
- Recommendations: cached list, slow-load messages, error/retry, "Generate" for a fresh batch
- People: browse other users, view a profile
- Error page, 404, page titles
- Docker (multi-stage → nginx) and a `frontend` service in `docker-compose.yml`
- Kubernetes: `k8s/frontend/` (Deployment, Service, nginx ConfigMap) — picked up by `deploy-app.yml`
- GitLab CI: lint, type-check, tests, build and dependency audit when frontend or pipeline files change; see root README
- Docs: `frontend/docs/` (brief, decisions, API contract, mockups)

## How to Run

**Development** (hot reload) — start the backend first (`docker compose up -d` from the repo root):

```bash
npm install
npm run dev            # http://localhost:5173
```

**As in production** (built files served by nginx), from the repo root:

```bash
docker compose pull frontend
docker compose up -d --no-build frontend   # http://localhost:8080
```

This uses the published `joaoconceicao/frontend:1.1` image. To run local frontend changes,
use `docker compose up -d --build frontend` instead.

## Scripts

| Script               | What it does                            |
| -------------------- | --------------------------------------- |
| `npm run dev`        | dev server with the API proxy           |
| `npm run build`      | type-check + production build (`dist/`) |
| `npm run lint`       | ESLint                                  |
| `npm run type-check` | TypeScript only                         |
| `npm test`           | Vitest (watch); `npx vitest run` once   |
| `npm run format`     | Prettier                                |

## How the API is reached

The app only ever calls `/api/...`. A reverse proxy strips `/api` and forwards to the backend,
so there is no CORS and the same code works everywhere:

| Environment | Proxy                                   | `/api/auth`, `/api/profiles` | `/api/recommendations` |
| ----------- | --------------------------------------- | ---------------------------- | ---------------------- |
| dev         | Vite (`vite.config.ts`)                 | `localhost:8081`             | `localhost:8083`       |
| Compose     | nginx (`nginx.conf`)                    | `users-svc:8080`             | `recs-svc:8080`        |
| Kubernetes  | nginx (ConfigMap in `../k8s/frontend/`) | `users-svc:8080`             | `recs-svc:8080`        |

Keep `nginx.conf` and the ConfigMap identical when changing routes.

## How it was tested

- Compose: full flow incl. recommendations
- kind: all pods Ready; login/profile/people work; recommendations show the error state (no Ollama in kind)
- 15 unit/component tests pass

## Structure

```
src/
  api/         fetch client, typed errors, API types, query client + keys
  auth/        token storage, JWT decode, AuthProvider / useAuth
  features/    auth, profile, recommendations, people — pages, hooks, styles
  routes/      router, layouts, route guards, 404 and error pages
```

## Docs

- [Design decisions](docs/decisions.md)
- [API contract](docs/api-contract.md) — real request/response examples
- [Brief](docs/brief.md) and [mockups](docs/g22-movie.png)
