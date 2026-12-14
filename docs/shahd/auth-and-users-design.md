# Shahd: auth-service and users-service

My two microservices, my real-time feature and my frontend pages. How to run them is in
`services/README.md` (database steps) and in each service's own README.

## Why two services

- **users-service** (port 4002) owns the accounts: name, email, role, classroom and the bcrypt password hash, in its own database `users_db`.
- **auth-service** (port 4001) owns the sign-up requests (in `auth_db`), login and the JWT. It never stores a user account. It asks users-service over HTTP, using a shared secret header (`x-internal-key`).
- The old app stored passwords as plain text. Now only bcrypt hashes are stored, and a hash is never returned by any endpoint.

## Flow

```
Browser -> auth-service  POST /auth/register   -> saved as "pending" in auth_db
Admin page <- SSE alert  (request.created)
Admin -> auth-service    PATCH /auth/requests/:id/approve
auth-service -> users-service  POST /internal/users   (creates the account, hash only)
Browser -> auth-service  POST /auth/login      -> users-service verifies -> JWT
Other services           check the JWT with the shared JWT_SECRET (services/_shared-auth)
```

## Real-time feature: live admin alert (Server-Sent Events)

`GET /auth/requests/stream?token=<jwt>` (admin only) keeps one connection open. The server pushes `request.created`
and `request.updated`, plus a ping every 25 s. I used SSE (one-way, server to browser) because a sign-up alert only
goes in one direction. Hala's feature uses Socket.IO, so the two are different.
The token goes in the URL because the browser's `EventSource` cannot set headers.

## Frontend pages (CSR, SSR)

| Page | Rendering | Notes |
| --- | --- | --- |
| `/login`, `/signup` | CSR | forms, errors shown next to the field |
| `/admin/users` | CSR | list, filter by role, add, two-step delete |
| `/admin/requests` | SSR shell (`force-dynamic`) with a client part | live alerts, approve, reject, delete |

SSG and ISR pages still to add for my part are listed in `frontend/LAYOUT.md`.
Private data loads in the browser, because the login token is kept in `localStorage`, which the server cannot read.
Server-side rendering of private data would need the token in a cookie. That is an open team decision.

## NestJS building blocks

Modules, controllers, providers, DTOs with the validation pipe, a custom pipe (`ParseObjectIdPipe`), guards
(`JwtAuthGuard`, `JwtQueryAuthGuard`, `RolesGuard`, `InternalKeyGuard`), a custom decorator (`@Roles`), an exception
filter, an interceptor, middleware and `@Sse()`. The list with file names is in each service's README.

## Testing

`npm run test:e2e` in each service (nine tests each). They use an in-memory stand-in for MongoDB, so they run without a database.
The code has not yet been run against a real Atlas cluster. Do that first after following the database steps.
