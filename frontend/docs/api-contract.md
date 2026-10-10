## API contract

### Auth

#### 1. Register — success

```bash
curl -i -X POST http://localhost:8080/api/auth/register \
  -H 'Content-Type: application/json' -d '{"email":"t1@test.com","password":"pw123456"}'
```

`201 Created`

```json
{ "id": 2, "email": "t1@test.com" }
```

#### 2. Register — email already registered

```bash
curl -i -X POST http://localhost:8080/api/auth/register \
  -H 'Content-Type: application/json' -d '{"email":"t1@test.com","password":"pw123456"}'
```

`409 Conflict`

```json
{ "error": "email already registered" }
```

#### 3. Register — missing password

```bash
curl -i -X POST http://localhost:8080/api/auth/register \
  -H 'Content-Type: application/json' -d '{"email":"t1@test.com","password":""}'
```

`400 Bad Request`

```json
{ "error": "email and password required" }
```

#### 4. Login — success

```bash
curl -i -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' -d '{"email":"t1@test.com","password":"pw123456"}'
```

`200 OK`

```json
{ "token": "<jwt>" }
```

Token payload (decoded):

```json
{ "sub": 2, "email": "t1@test.com", "iat": 1791326410, "exp": 1791333610 }
```

- `sub` = user id, `email` = user email
- `iat` / `exp` = issued-at / expiry, in **seconds** (Unix time)
- `exp - iat` = 7200 → token valid for **2 hours**

#### 5. Login — wrong password

```bash
curl -i -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' -d '{"email":"t1@test.com","password":"pw"}'
```

`401 Unauthorized`

```json
{ "error": "invalid credentials" }
```

### Profile

#### 6. Get my profile — new user (before any update)

```bash
curl -i http://localhost:8080/api/profiles/me -H "Authorization: Bearer $TOKEN"
```

`200 OK`

```json
{ "id": 2, "email": "t1@test.com", "display_name": null, "interests": null, "bio": null }
```

#### 7. Update my profile — all fields

```bash
curl -i -X PUT http://localhost:8080/api/profiles/me \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"display_name":"T1","interests":["sci-fi","thriller"],"bio":"likes twists"}'
```

`200 OK`

```json
{ "ok": true }
```

#### 8. Get my profile — after full update

```bash
curl -i http://localhost:8080/api/profiles/me -H "Authorization: Bearer $TOKEN"
```

`200 OK`

```json
{
  "id": 2,
  "email": "t1@test.com",
  "display_name": "T1",
  "interests": ["sci-fi", "thriller"],
  "bio": "likes twists"
}
```

#### 9. Update my profile — only `display_name`

```bash
curl -i -X PUT http://localhost:8080/api/profiles/me \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"display_name":"T1_mod"}'
```

`200 OK`

```json
{ "ok": true }
```

#### 10. Get my profile — after partial update

```bash
curl -i http://localhost:8080/api/profiles/me -H "Authorization: Bearer $TOKEN"
```

`200 OK`

```json
{ "id": 2, "email": "t1@test.com", "display_name": "T1_mod", "interests": [], "bio": null }
```

### Recommendations

#### 11. Get my recommendations — cached

```bash
curl -i http://localhost:8080/api/recommendations/me -H "Authorization: Bearer $TOKEN"
```

`200 OK`

```json
{
  "recommendations": [
    {
      "title": "Her",
      "reason": "thought-provoking sci-fi with a surprising emotional twist",
      "generated_at": "2026-10-06T22:57:41.000Z"
    },
    {
      "title": "Ex Machina",
      "reason": "intelligent, suspenseful thriller that explores the ethics of AI",
      "generated_at": "2026-10-06T22:57:41.000Z"
    },
    {
      "title": "Shutter Island",
      "reason": "mind-bending, twisty thriller with a sci-fi twist",
      "generated_at": "2026-10-06T22:57:41.000Z"
    },
    {
      "title": "Blade Runner 2049",
      "reason": "dystopian sci-fi with a twist on classic themes",
      "generated_at": "2026-10-06T22:57:41.000Z"
    },
    {
      "title": "Eternal Sunshine of the Spotless Mind",
      "reason": "unique, sci-fi thriller with a non-linear narrative and unexpected twists",
      "generated_at": "2026-10-06T22:57:41.000Z"
    }
  ],
  "cached": true
}
```

#### 12. Refresh my recommendations

```bash
curl -i -X POST http://localhost:8080/api/recommendations/refresh -H "Authorization: Bearer $TOKEN"
```

`200 OK`

```json
{
  "recommendations": [
    { "title": "Primer", "reason": "complex sci-fi plot with a twisty timeline" },
    {
      "title": "Memento",
      "reason": "mind-bending thriller with a reverse-chronological structure"
    },
    { "title": "Inception", "reason": "thrilling sci-fi action with a twisty plot" },
    { "title": "Enemy", "reason": "unique sci-fi thriller with a surprising dual identity twist" },
    {
      "title": "Coherence",
      "reason": "a thought-provoking sci-fi thriller with a surprising plot twist"
    }
  ]
}
```

### Errors

#### 13. Protected route — no token

```bash
curl -i http://localhost:8080/api/profiles/me
```

`401 Unauthorized`

```json
{ "error": "missing token" }
```

#### 14. Protected route — invalid token

```bash
curl -i http://localhost:8080/api/profiles/me -H "Authorization: Bearer abc"
```

`401 Unauthorized`

```json
{ "error": "invalid token" }
```

#### 15. Refresh recommendations — inference-svc down

```bash
docker compose stop inference-svc
curl -i -X POST http://localhost:8080/api/recommendations/refresh -H "Authorization: Bearer $TOKEN"
```

`502 Bad Gateway`

```json
{ "error": "could not refresh recommendations", "detail": "fetch failed" }
```

Only error that includes `detail`.
