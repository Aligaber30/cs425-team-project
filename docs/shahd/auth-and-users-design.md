# Shahd: auth-service and users-service

My two microservices, my real-time feature and my frontend pages. Other files in this folder: [api-reference.md](api-reference.md), [diagrams.md](diagrams.md), [screenshots.md](screenshots.md). How to run them is in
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

## Frontend pages (CSR, SSR, SSG, ISR)

| Page | Rendering | Notes |
| --- | --- | --- |
| `/login`, `/signup` | CSR | forms, errors shown next to the field |
| `/admin/users` | CSR | list, filter by role, add, two-step delete |
| `/staff` | ISR (`revalidate = 60`) | public list of teachers and classrooms from `GET /users/public/teachers`. Built once, then rebuilt in the background at most once a minute. It shows the time it was built so the refresh can be seen. If users-service is down the page still opens and shows a friendly message |
| `/about` | SSG (`force-static`) | map and opening information. No data and no login, so it is built once when the site is built |
| `/admin/requests` | SSR (`force-dynamic`) | the server reads the login cookie, loads the waiting requests from auth-service with the admin's token, and sends the page with the table already filled in. The browser then keeps it live through the alert stream |

### How SSR sees who is logged in

The login token lives in `localStorage` (for browser pages) and also in an HTTP-only cookie `wws_token`.
`POST /api/session` sets it after login, `DELETE /api/session` removes it on log out (`src/app/api/session/route.js`).
A server page uses `getServerSession()` and `serverFetch()` from `src/lib/server.js`. The cookie cannot be read by
JavaScript in the browser, is `SameSite=Lax`, lasts as long as the token, and is `Secure` in production.
The server only decodes the token to choose what to show or where to redirect. auth-service checks the
signature on every call, so a forged cookie gets a 401 and a redirect to `/login`, never any data.

### Why a separate public endpoint for `/staff`

An ISR page is built once and shown to everyone, so it must never contain private data. `GET /users/public/teachers`
has no login, and it returns only `{ name, classroom }` for teachers. Emails, ids, roles and parents are never in it.
Tests in `test/public-staff.e2e-spec.ts` check that only teachers appear, that they are sorted by name, and that no email or id leaks.

## NestJS building blocks

Modules (including a dynamic module), controllers, providers and dependency injection, a custom provider
(`PASSWORD_HASHER`), DTOs with the validation pipe, a custom pipe (`ParseObjectIdPipe`), guards (`JwtAuthGuard`,
`JwtQueryAuthGuard`, `RolesGuard`, `InternalKeyGuard`, `ThrottlerGuard`), custom decorators (`@Roles`, `@CurrentUser`),
an exception filter, an interceptor, middleware, lifecycle hooks, rate limiting, `@Sse()`, a health check and Swagger
documentation at `/docs`. The table with file names is in each service's README.

## Testing

`npm run test:e2e` in each service (16 tests in each service). They use an in-memory stand-in for MongoDB, so they run without a database.
Both services have also been run against a real MongoDB Atlas cluster: sign-up, approval and login work end to end.
