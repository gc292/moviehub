## design brief

user must be able to:

- register themselves in the app (POST /auth/register)
- login to the app (POST /auth/login)
- view their profile (GET /profiles/me)
- edit their profile (PUT /profiles/me)
- check their recommendations (GET /recommendations/me)
- ask for new recommendations they haven't seen before (POST /recommendations/refresh)
- redirect to login on logout and token expiry (frontend only)
- view all profiles (GET /profiles)
- view specific profile (GET /profiles/:id)

limitations:

- AI generated recommendation could be slow
- recommendations API throwing 502 errors
- token limit 2 hours, no refresh token, what happens when the token expires in the middle of performing operation?
- two different origins / backend / cors - recs-svc (8083) and users-svc (8081)
- token after logout still valid until it expires (2 hours)

## screens

- registration / login
- user profile (view / edit)
- specific user profile (view)
- recommendations (separate from profile)
- view all users profile (table / grid with cards / etc)

## flow

![flow](./g22-movie.png)
