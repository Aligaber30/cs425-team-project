# users-service

Owner: Shahd. NestJS service on **port 4002**. It owns the user accounts (parents, teachers and admins) and
their own MongoDB database `users_db`. Passwords are stored only as bcrypt hashes and are never sent out.

## Run it

```
cd services/users-service
npm install
copy .env.example .env      (then fill in .env, see ../README.md for the database steps)
npm run start:dev
npm run seed:admin          (once: creates the first admin from ADMIN_EMAIL and ADMIN_PASSWORD in .env)
```

You should see `users-service is running on http://localhost:4002`.

## Endpoints

Browser routes need `Authorization: Bearer <token>` (the token comes from auth-service login).

| Method and path | Who | What it does |
| --- | --- | --- |
| `POST /users` | admin | create a user (any role, including admin) |
| `GET /users` and `GET /users?role=teacher` | admin | list users, optionally by role |
| `GET /users/role/:role` | admin | same as the filter above |
| `GET /users/:id` | admin, or the user themselves | one user |
| `PATCH /users/:id` | admin, or the user themselves | update (a normal user can only change their name and password) |
| `DELETE /users/:id` | admin | delete a user. A parent who still has children in children-service is refused with 409 (see below) |
| `GET /users/public/teachers` | nobody (public) | teacher names and classrooms only, no email or id. Feeds the public "Our staff" page |

Routes for other services only. They need the header `x-internal-key` (the value of `INTERNAL_API_KEY`):

| Method and path | What it does |
| --- | --- |
| `POST /internal/users` | create a user from an approved sign-up request (password already hashed) |
| `POST /internal/users/verify` | check an email and password, used by auth-service at login |
| `GET /internal/users/exists?email=` | does an account with this email exist |

Also: `GET /health` (service and database status, used by the hosting platform) and `GET /docs` (interactive Swagger page where every route can be tried).

## NestJS building blocks used (for the project documentation)

| Building block | Where it is |
| --- | --- |
| Modules | `AppModule`, `UsersModule`, `HealthModule` |
| Controllers | `UsersController`, `InternalUsersController`, `HealthController` |
| Providers and dependency injection | `UsersService`, `HealthService` |
| Custom provider (token + factory) | `passwordHasherProvider` in `common/password-hasher.ts`: services ask for `PASSWORD_HASHER`, the bcrypt cost comes from `BCRYPT_ROUNDS` |
| DTOs and validation pipe | `class-validator` rules in `users/dto`, global `ValidationPipe` in `setup-app.ts` |
| Custom pipe | `ParseObjectIdPipe` (a bad id gives 400, not a crash) |
| Guards | `JwtAuthGuard` (valid token), `RolesGuard` (role check), `InternalKeyGuard` (service-to-service secret), `ThrottlerGuard` (rate limit) |
| Custom decorators | `@Roles('admin')` (route metadata) and `@CurrentUser()` (parameter decorator: the logged-in user inside a handler) |
| Exception filter | `AllExceptionsFilter` (one error shape: `statusCode`, `message`, `path`, `timestamp`) |
| Interceptor | `LoggingInterceptor` (method, path, status and time of each request) |
| Middleware | `RequestIdMiddleware` (adds an `x-request-id` header) |
| Lifecycle hooks | `HealthService`: `onApplicationBootstrap` and `onApplicationShutdown` (`app.enableShutdownHooks()` in `main.ts`) |
| Rate limiting | `@nestjs/throttler`: 120 requests a minute per address, internal routes and `/health` skipped |
| API documentation | `@nestjs/swagger` at `/docs` (set up in `swagger.ts`, `@ApiTags`, `@ApiBearerAuth`) |
| Configuration and database | `@nestjs/config`, `@nestjs/mongoose` |

## Tests

```
npm run test:e2e
```

Sixteen HTTP tests run the real controllers, guards and pipes against an in-memory stand-in for the database,
so they need no MongoDB. They also cover `@CurrentUser()`, the health check and the rate limit.

## Integration with children-service (Hala)

When an admin deletes a **parent**, users-service asks Hala's children-service `GET /children/parent/:id`, forwarding the admin's own login token.

- The parent has children: `409`, "This parent still has 2 children in the nursery. Remove or reassign them first." The account is kept.
- No children: the account is deleted (`204`).
- children-service does not answer: `503`, and the account is kept (deleting without knowing is worse than waiting).
- Teachers and admins are deleted without asking.

Turn it on by adding `CHILDREN_SERVICE_URL=http://localhost:4003` to `.env` (optional `CHILDREN_SERVICE_TIMEOUT_MS`, default 5000).
Without `CHILDREN_SERVICE_URL` users-service works alone and skips the check. Code: `src/children-client/` and `UsersService.remove`.
Tests: `test/children-integration.e2e-spec.ts` (a small fake children-service on a real port).
