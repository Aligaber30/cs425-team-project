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
| `DELETE /users/:id` | admin | delete a user |

Routes for other services only. They need the header `x-internal-key` (the value of `INTERNAL_API_KEY`):

| Method and path | What it does |
| --- | --- |
| `POST /internal/users` | create a user from an approved sign-up request (password already hashed) |
| `POST /internal/users/verify` | check an email and password, used by auth-service at login |
| `GET /internal/users/exists?email=` | does an account with this email exist |

## NestJS building blocks used (for the project documentation)

- **Modules:** `AppModule`, `UsersModule`. **Controllers:** `UsersController`, `InternalUsersController`. **Providers:** `UsersService`.
- **DTOs and validation pipe:** `class-validator` rules in `users/dto`, a global `ValidationPipe` (`setup-app.ts`).
- **Custom pipe:** `ParseObjectIdPipe` (bad id gives a 400, not a crash).
- **Guards:** `JwtAuthGuard` (valid token), `RolesGuard` with the `@Roles()` decorator, `InternalKeyGuard` (service-to-service secret).
- **Custom decorator:** `@Roles('admin')`.
- **Exception filter:** `AllExceptionsFilter` (one error shape: `statusCode`, `message`, `path`, `timestamp`).
- **Interceptor:** `LoggingInterceptor` (method, path, status and time of each request).
- **Middleware:** `RequestIdMiddleware` (adds an `x-request-id` header).
- **Configuration:** `@nestjs/config`. **Database:** `@nestjs/mongoose`.

## Tests

```
npm run test:e2e
```

Nine HTTP tests run the real controllers, guards and pipes against an in-memory stand-in for the database,
so they need no MongoDB.
