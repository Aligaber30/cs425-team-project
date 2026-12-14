# auth-service

The **shared Authentication Service** of the team project. NestJS service on **port 4001**.
It has one job: check a login and give back a signed token (JWT). Every other service only needs the same
`JWT_SECRET` to read that token (see `../_shared-auth`). It has **no database of its own**: accounts live in
users-service and sign-up requests live in registration-service. auth-service asks them over HTTP.

Owner: Shahd (shared by the whole team, so it is not counted as anyone's own service).

## Run it

Start users-service and registration-service first, then:

```
cd services/auth-service
npm install
copy .env.example .env      (fill in .env, see ../README.md)
npm run start:dev
```

You should see `auth-service is running on http://localhost:4001`.

## How login works

1. The browser sends `POST /auth/login` with email and password.
2. auth-service asks users-service (`/internal/users/verify`, protected by `x-internal-key`) to check the password.
3. If it is correct, auth-service signs a JWT that holds the user id, role and name, and returns `{ message, token, user }`.
4. If there is no account yet, auth-service asks registration-service (`/internal/registrations/status`) so it can say
   "still waiting for admin approval" or "request was rejected". If registration-service cannot be reached, the user just sees the normal "Incorrect email or password".

## Endpoints

| Method and path | Who | What it does |
| --- | --- | --- |
| `POST /auth/login` | anyone | returns `{ message, token, user }` (10 tries a minute per address) |
| `GET /auth/me` | logged in | the id, role and name from the token |
| `GET /health` | anyone | service status |
| `GET /docs` | anyone | interactive Swagger page |

## NestJS building blocks used

- **Modules:** `AppModule`, `AuthModule`, `HealthModule`, `UsersClientModule` (dynamic module, `register({ timeoutMs })`), `RegistrationClientModule`.
- **Controllers:** `AuthController`, `HealthController`.
- **Providers and dependency injection:** `AuthService`, `UsersClient` and `RegistrationClient` (HTTP calls with `@nestjs/axios`), `HealthService`.
- **DTO and validation pipe:** `LoginDto`, global `ValidationPipe` in `setup-app.ts`.
- **Guards:** `JwtAuthGuard`, `RolesGuard`, `ThrottlerGuard`. **Decorators:** `@Roles()`, `@CurrentUser()`.
- **Exception filter** `AllExceptionsFilter`, **interceptor** `LoggingInterceptor`, **middleware** `RequestIdMiddleware`.
- **Lifecycle hooks:** `HealthService` start and shutdown. **Rate limiting:** `@nestjs/throttler`. **Swagger:** `/docs`.

## Tests

```
npm run test:e2e
```

Fourteen HTTP tests cover login, the "waiting" and "rejected" messages, `/auth/me`, validation, a failing users-service,
the dynamic module, the health check, the logging interceptor and the rate limits. They use stand-ins for the other services.
