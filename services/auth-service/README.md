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

## NestJS building blocks used (for the project documentation)

- **Modules:** `AppModule`, `AuthModule`, `RequestsModule`, `UsersClientModule`. **Controllers:** `AuthController`, `RequestsController`.
- **Providers:** `AuthService`, `RequestsService`, `AlertsService` (RxJS `Subject` behind the SSE stream), `UsersClient` (HTTP calls to users-service with `@nestjs/axios`).
- **DTOs and validation pipe**, **`ParseObjectIdPipe`**, **`JwtAuthGuard`**, **`JwtQueryAuthGuard`** (token in the query, only for the stream), **`RolesGuard`** and `@Roles()`.
- **Exception filter** `AllExceptionsFilter`, **interceptor** `LoggingInterceptor`, **middleware** `RequestIdMiddleware`.
- **Real-time:** Server-Sent Events with `@Sse()`.

## Tests

```
npm run test:e2e
```

Nine HTTP tests cover sign-up, approval, login, the roles rules, a failing users-service and the live stream.
They use a stand-in for users-service and an in-memory stand-in for the database.
