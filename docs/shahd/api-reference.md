# API reference: auth-service and users-service

Both services also publish an interactive page at `/docs` (Swagger) where every route can be tried, and a health check at `/health`.
`auth-service` runs on port **4001** and `users-service` on port **4002**.

Every error has the same shape: `{ "statusCode": 409, "message": "...", "error": "Conflict", "path": "...", "requestId": "..." }`.
Protected routes need the header `Authorization: Bearer <token>`. The token comes from `POST /auth/login`.

## auth-service (port 4001)

| Method and path | Who | Body or query | Success | Errors |
| --- | --- | --- | --- | --- |
| `POST /auth/register` | anyone | `{ name, email, password (8 to 72 characters), role: "parent" or "teacher" }` | `201` request saved as `pending` | `400` bad input, `409` account or waiting request already exists, `429` too many tries |
| `POST /auth/login` | anyone | `{ email, password }` | `200` `{ message, token, user }` | `401` wrong email or password, `403` still pending or rejected, `429` too many tries |
| `GET /auth/me` | logged in | none | `200` `{ id, role, name }` from the token | `401` |
| `GET /auth/requests` | admin | optional `?status=pending` (or `approved`, `rejected`) | `200` list of requests, never with a password | `401`, `403` |
| `GET /auth/requests/stream` | admin | `?token=<jwt>` | `200` open stream. Events `request.created` and `request.updated`, plus a ping every 25 seconds | `401`, `403` |
| `PATCH /auth/requests/:id/approve` | admin | teachers need `{ "classroom": "Bees" }` | `200` request marked approved, account created in users-service | `400` classroom missing or already handled, `404`, `409` email already has an account |
| `PATCH /auth/requests/:id/reject` | admin | none | `200` request marked rejected | `400` already handled, `404` |
| `DELETE /auth/requests/:id` | admin | none | `200` | `404` |
| `GET /health` | anyone | none | `200` service and database status | |

Login answers differently on purpose: a person whose request is still waiting gets `403` with "still waiting for admin approval",
so they know to be patient. A wrong password gets `401`.

## users-service (port 4002)

| Method and path | Who | Body or query | Success | Errors |
| --- | --- | --- | --- | --- |
| `POST /users` | admin | `{ name, email, password, role, classroom? }` (role can be `parent`, `teacher` or `admin`) | `201` the user, without any password | `400`, `409` email used |
| `GET /users` | admin | optional `?role=teacher` | `200` list of users | `400` unknown role |
| `GET /users/role/:role` | admin | none | `200` same as the filter above | |
| `GET /users/:id` | admin, or the user themselves | none | `200` one user | `403`, `404` |
| `PATCH /users/:id` | admin, or the user themselves | a normal user can only change `name` and `password` | `200` the updated user | `403` (a normal user tried to change role, email or classroom), `404` |
| `DELETE /users/:id` | admin | none | `200` | `404` |
| `GET /users/public/teachers` | nobody, public | none | `200` `[{ name, classroom }]` sorted by name. No email, no id | |
| `GET /health` | anyone | none | `200` service and database status | |

### Routes for other services only

These need the header `x-internal-key: <INTERNAL_API_KEY>`. A browser never calls them.

| Method and path | Used by | What it does |
| --- | --- | --- |
| `POST /internal/users` | auth-service, on approval | creates the account from a stored request (the password is already a bcrypt hash) |
| `POST /internal/users/verify` | auth-service, on login | `{ email, password }`, answers with the user when the password is right, `401` otherwise |
| `GET /internal/users/exists?email=` | auth-service, on sign-up | `{ exists: true or false }` |

## Limits that protect the services

| Limit | Value |
| --- | --- |
| Every route | 120 requests per minute per address |
| `POST /auth/login` and `POST /auth/register` | 10 per minute per address, then `429` |
| Not limited | `/health`, `/internal/*`, the live stream |
