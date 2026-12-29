# users-svc

For a fresh installation run `python3 ../../scripts/init-secrets.py` from this directory. Use `docker compose --env-file ../../.env` in the examples below.

Handles user registration, login, and profile management for the Movie
Recommendation Hub. Owns its own dedicated MariaDB database (`usersdb`),
per microservices best practice — no other service accesses it directly.

## Prerequisites

- Docker + Docker Compose

## Run locally

From this directory, run the published Docker Hub image (Linux/amd64):

```bash
docker compose --env-file ../../.env pull
docker compose --env-file ../../.env up -d --no-build
```

To build local source changes instead:

```
docker compose --env-file ../../.env up -d --build
```

Local builds reuse the `gc292/users-svc:1.1` local tag without publishing it.
Run `docker compose pull` to restore the published image.

This starts:
- `users-db` — MariaDB, schema auto-applied from `src/db/init.sql`
- `users-svc` — the API, listening on `http://localhost:8081`

Wait for both containers to report healthy:

```
docker compose --env-file ../../.env ps
```

Tear down:

```
docker compose --env-file ../../.env down          # keeps DB data
docker compose --env-file ../../.env down -v       # also wipes DB data
```

## API

All endpoints except `/auth/*` and `/health/*` require a Bearer token
(obtained from `/auth/login`) in the `Authorization` header.

### `POST /auth/register`
```
curl -s -X POST http://localhost:8081/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"test@test.com","password":"pw123456"}'
```

### `POST /auth/login`
```
curl -s -X POST http://localhost:8081/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"test@test.com","password":"pw123456"}'
```
Returns `{"token": "..."}`. Use this token below.

### `GET /profiles/me` — current user's profile
```
curl -s http://localhost:8081/profiles/me \
  -H "Authorization: Bearer $TOKEN"
```

### `PUT /profiles/me` — update own profile
```
curl -s -X PUT http://localhost:8081/profiles/me \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"display_name":"Alice","interests":["sci-fi","horror"],"bio":"movie fan"}'
```

### `GET /profiles` — browse other users' profiles
```
curl -s http://localhost:8081/profiles \
  -H "Authorization: Bearer $TOKEN"
```

### `GET /profiles/:id` — view a specific user's profile
```
curl -s http://localhost:8081/profiles/1 \
  -H "Authorization: Bearer $TOKEN"
```

### Health checks
```
curl -s http://localhost:8081/health/live    # process up
curl -s http://localhost:8081/health/ready   # DB connection OK
```

## Environment variables

| Var | Purpose |
|---|---|
| `DB_HOST` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | MariaDB connection |
| `JWT_SECRET` | Signing secret for issued tokens — must match whatever other services (e.g. `recs-svc`) use to verify tokens issued here |
| `PORT` | API port (default `8080` inside the container) |
