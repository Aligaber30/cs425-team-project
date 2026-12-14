# auth-service

Owner: Shahd. NestJS service on **port 4001**. It handles sign-up requests, login (it signs the JWT), the
live alert for admins, and it provides the guards the whole team reuses. It has its own MongoDB database
`auth_db` (only the sign-up requests). User accounts live in users-service, which auth-service calls over HTTP.

## Run it

Start users-service first, then:

```
cd services/auth-service
npm install
copy .env.example .env      (fill in .env, see ../README.md for the database steps)
npm run start:dev
```

You should see `auth-service is running on http://localhost:4001`.

## How sign-up and login work

1. A parent or teacher sends `POST /auth/register`. A request is saved as `pending` (password hashed).
2. Every admin with the requests page open gets a live alert (Server-Sent Events).
3. An admin approves it (teachers need a classroom). auth-service asks users-service to create the account.
4. The user logs in with `POST /auth/login` and receives a JWT, `{ token, user }`. The token holds the user id, role and name.

## Endpoints

| Method and path | Who | What it does |
| --- | --- | --- |
| `POST /auth/register` | anyone | ask for an account (role `parent` or `teacher`) |
| `POST /auth/login` | anyone | returns `{ message, token, user }` |
| `GET /auth/me` | logged in | the id, role and name from the token |
| `GET /auth/requests` and `?status=pending` | admin | list sign-up requests |
| `GET /auth/requests/stream?token=<jwt>` | admin | live alerts (event types `request.created`, `request.updated`) |
| `PATCH /auth/requests/:id/approve` | admin | body `{ "classroom": "Bees" }` (teachers only) |
| `PATCH /auth/requests/:id/reject` | admin | reject a request |
| `DELETE /auth/requests/:id` | admin | delete a request |

The stream takes the token in the URL because the browser's `EventSource` cannot send headers.

Also: `GET /health` (service and database status) and `GET /docs` (interactive Swagger page where every route can be tried).
Login and sign-up are limited to 10 tries a minute per address (answer 429 after that), to slow down password guessing.

## NestJS building blocks used (for the project documentation)

| Building block | Where it is |
| --- | --- |
| Modules | `AppModule`, `AuthModule`, `RequestsModule`, `HealthModule` |
| Dynamic module | `UsersClientModule.register({ timeoutMs })` |
| Controllers | `AuthController`, `RequestsController`, `HealthController` |
| Providers and dependency injection | `AuthService`, `RequestsService`, `AlertsService` (RxJS `Subject` behind the stream), `UsersClient` (HTTP calls to users-service with `@nestjs/axios`) |
| Custom provider (token + factory) | `passwordHasherProvider` in `common/password-hasher.ts` |
| DTOs and validation pipe | `class-validator` rules in `dto/`, global `ValidationPipe` in `setup-app.ts` |
| Custom pipe | `ParseObjectIdPipe` |
| Guards | `JwtAuthGuard`, `JwtQueryAuthGuard` (token in the query, only for the stream), `RolesGuard`, `ThrottlerGuard` |
| Custom decorators | `@Roles()` and `@CurrentUser()` |
| Exception filter, interceptor, middleware | `AllExceptionsFilter`, `LoggingInterceptor`, `RequestIdMiddleware` |
| Lifecycle hooks | `AlertsService.onModuleDestroy` (closes every open live stream on shutdown), `HealthService` bootstrap and shutdown hooks |
| Real-time | Server-Sent Events with `@Sse()` |
| Rate limiting | `@nestjs/throttler`: 120 requests a minute per address, 10 for login and sign-up |
| API documentation | `@nestjs/swagger` at `/docs` |

## Tests

```
npm run test:e2e
```

Sixteen HTTP tests cover sign-up, approval, login, the roles rules, a failing users-service, the live stream,
the dynamic module, the shutdown hook, the health check and the rate limits.
They use a stand-in for users-service and an in-memory stand-in for the database.
