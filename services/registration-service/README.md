# registration-service

Owner: Shahd. NestJS service on **port 4011** with its own MongoDB database **`registration_db`**.
It handles **sign-up requests**: a parent or teacher asks for an account, every admin with the page open gets a
**live alert (Server-Sent Events)**, and an admin approves or rejects the request. On approval it asks users-service to create the account.

## Run it

Start users-service first, then:

```
cd services/registration-service
npm install
copy .env.example .env      (fill in .env, see ../README.md for the database steps; the database name is registration_db)
npm run start:dev
```

You should see `registration-service is running on http://localhost:4011`.

## How it works

1. A visitor sends `POST /registrations`. The request is saved as `pending` (password hashed).
2. Every admin with the requests page open gets a live alert on `GET /registrations/stream`.
3. An admin approves it (teachers need a classroom). registration-service calls users-service to create the account.
4. The new user logs in through auth-service.
5. Every decision keeps the admin's name and the time (the **review trail**), and a rejection can carry a reason.
6. A rejected applicant can prove who they are (email and the sign-up password), read the reason, correct the details and send the request again. It goes back to `pending` and every admin gets a `request.resubmitted` alert.

## Endpoints

| Method and path | Who | What it does |
| --- | --- | --- |
| `POST /registrations` | anyone | ask for an account (role `parent` or `teacher`), 10 a minute per address |
| `GET /registrations` and `?status=pending` | admin | list sign-up requests |
| `GET /registrations/stream?token=<jwt>` | admin | live alerts (event types `request.created`, `request.updated`, `request.resubmitted`) |
| `PATCH /registrations/:id/approve` | admin | body `{ "classroom": "Bees" }` (teachers only) |
| `PATCH /registrations/:id/reject` | admin | body `{ "reason": "…" }` (optional, max 200 characters) |
| `POST /registrations/status` | anyone, 10 a minute | body `{ email, password }`: status, and the reason if rejected |
| `POST /registrations/resubmit` | anyone, 10 a minute | body `{ email, password, name, role, newEmail?, newPassword? }`: send a rejected request again |
| `DELETE /registrations/:id` | admin | delete a request |
| `GET /internal/registrations/status?email=` | other services | `{ status: "pending" \| "rejected" \| null }`, needs header `x-internal-key` (used by auth-service) |
| `GET /health`, `GET /docs` | anyone | status and Swagger page |

The stream takes the token in the URL because the browser's `EventSource` cannot send headers.

## NestJS building blocks used

- **Modules:** `AppModule`, `RequestsModule`, `HealthModule`, `UsersClientModule` (dynamic module).
- **Controllers:** `RequestsController`, `InternalRegistrationsController`, `HealthController`.
- **Providers:** `RequestsService`, `AlertsService` (RxJS `Subject` behind the SSE stream), `UsersClient`, `PASSWORD_HASHER` (custom provider).
- **DTOs and validation pipe** (including `RejectRequestDto`, `LookupRequestDto`, `ResubmitDto`), **`ParseObjectIdPipe`**, **guards** `JwtAuthGuard`, `JwtQueryAuthGuard` (token in the query, only for the stream), `RolesGuard`, `InternalKeyGuard`, `ThrottlerGuard`.
- **Decorators** `@Roles()`, `@CurrentUser()`. **Exception filter**, **interceptor** and **middleware** (`AllExceptionsFilter`, `LoggingInterceptor`, `RequestIdMiddleware`).
- **Lifecycle hooks:** `AlertsService.onModuleDestroy` (closes every open stream on shutdown), `HealthService`. **Real-time:** `@Sse()`. **Swagger:** `/docs`.

## Tests

```
npm run test:e2e
```

Thirty HTTP tests cover sign-up, approval, rejection, the review trail (two admins), rejection reasons, the status check and resubmit (wrong password, already pending, taken email, the live event, login after approval), the internal status route, the roles rules, a failing users-service,
the live stream, the dynamic module, the shutdown hook, the health check and the rate limit. They use a stand-in for users-service
and an in-memory stand-in for the database.
