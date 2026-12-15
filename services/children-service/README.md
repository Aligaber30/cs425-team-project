# children-service

Stores the nursery's children: name, age, class, parent and the QR code each child carries.
It replaces the old Express files `models/child.js`, `controllers/child.js` and `routers/child.js`.

- **Owner:** Hala Mohammed (Member 2)
- **Port:** 4003
- **Stack:** NestJS 12 (ES modules), Mongoose 9, MongoDB Atlas (its own database, `children-service`)
- **Calls:** users-service `GET /users/:id` (Shahd) to check that a new child's `parentId` is a parent account
- **Called by:** the frontend pages `admin/children` and `parent/children`, attendance-service when a QR code is scanned, and users-service before it deletes a parent

## Routes and who may call them

Every `/children` route needs a login token from auth-service in the header
`Authorization: Bearer <token>`. The token holds `{ sub, role, name }`, where `sub` is the user's id.

| Method and path | What it does | admin | teacher | parent |
| --- | --- | --- | --- | --- |
| `POST /children` | create a child | yes | no | no |
| `GET /children` | list all children | yes | yes | no |
| `GET /children/:id` | one child by database id | yes | yes | own child only |
| `GET /children/code/:code` | one child by QR code | yes | yes | own child only |
| `GET /children/classroom/:classroom` | children of one class | yes | yes | no |
| `GET /children/parent/:parentId` | children of one parent | yes | yes | only when `parentId` is their own id |
| `PATCH /children/:id` | update a child | yes | no | no |
| `DELETE /children/:id` | delete a child | yes | no | no |
| `GET /health` | `{ "status": "ok" }` when MongoDB answers | open, no login | | |
| `GET /` | `Hello World!` | open, no login | | |

"Own child" means the child's `parentId` equals the `sub` in the parent's token.

**Answers**

- Lists are plain arrays (`[]` when nothing matches); single routes return the child object.
- Every error has the same shape: `{ "statusCode": 404, "message": "Child not found" }`.

| Status | When |
| --- | --- |
| 400 | invalid body (messages joined with `; `), a malformed id such as `/children/abc`, or a `parentId` that is not a parent account |
| 401 | no token, a token signed with another secret, or an expired token |
| 403 | the role may not call the route, or a parent asks for someone else's child |
| 404 | no child with that id or code |
| 409 | a child with that `code` already exists |
| 502 / 503 | users-service answered with an error / did not answer in time (parent check) |
| 503 | `/health` only: MongoDB is not connected or did not answer within 2 seconds |

**A child**

```json
{
  "_id": "665f1c2e9b1e8a0012345678",
  "code": "WWS-0001",
  "name": "Mariam",
  "age": 4,
  "parentId": "665f00000000000000000001",
  "classroom": "Butterflies",
  "photoUrl": "",
  "createdAt": "2026-12-14T10:00:00.000Z",
  "updatedAt": "2026-12-14T10:00:00.000Z"
}
```

`code`, `name`, `age` (whole number 1 to 6), `parentId` and `classroom` are required to create a child;
`photoUrl` is optional. `PATCH` accepts any of these fields. `code` is unique.

### The parent check (users-service)

When `USERS_SERVICE_URL` is set, `POST /children`, and `PATCH /children/:id` when it changes `parentId`,
first ask users-service `GET /users/:parentId` with the admin's own token. Nothing is saved unless the
answer is an account with the role `parent`.

| users-service answers | children-service answers |
| --- | --- |
| an account with role `parent` | carries on (201 / 200) |
| an account with another role | `400 parentId ... is a teacher account, not a parent` |
| 404, or 400 (not an account id) | `400 No parent account with id ...` |
| 401 / 403 | the same status |
| no answer within `USERS_SERVICE_TIMEOUT_MS` | `503` |
| anything else | `502` |

Without `USERS_SERVICE_URL` the check is off, so the service still runs on its own.

## Environment variables

Copy `.env.example` to `.env` and fill in real values. `.env` is never committed.

| Name | What it is |
| --- | --- |
| `PORT` | port to listen on (default `4003`) |
| `MONGO_URI` | MongoDB Atlas connection string for this service's own database |
| `FRONTEND_ORIGIN` | websites allowed to call this service from a browser, comma separated (default `http://localhost:3000`) |
| `JWT_SECRET` | must be exactly the same secret as auth-service's `JWT_SECRET`; the service will not start without it |
| `USERS_SERVICE_URL` | optional, where users-service runs, e.g. `http://localhost:4002`. Switches the parent check on |
| `USERS_SERVICE_TIMEOUT_MS` | optional, how long the parent check waits (default `5000`; use `60000` on Render's free plan) |

## Run it

From the repository root:

```bash
cd services/children-service
npm install
cp .env.example .env        # Windows PowerShell: copy .env.example .env
# edit .env: MONGO_URI, JWT_SECRET (and FRONTEND_ORIGIN when deployed)
npm run start:dev           # http://localhost:4003, restarts on every save
```

Production build:

```bash
npm run build
npm run start:prod          # runs dist/main.js
```

Check it is up: open `http://localhost:4003/health`, which should show `{"status":"ok"}`.

To try the routes by hand, `children.http` has ready-made requests for the VS Code
REST Client extension. Add a header `Authorization: Bearer <token>` with a token from auth-service's login.

## Tests

```bash
npm test             # unit tests (Vitest)
npm run test:e2e     # end-to-end tests over HTTP
npm run lint         # oxlint
npm run build        # TypeScript compile
```

The end-to-end tests use an in-memory fake database and a test-only JWT secret
(`test/helpers/create-test-app.ts`), so they need no `.env`, no MongoDB and no auth-service.

## How a request is handled

```
Request
  -> RequestIdMiddleware   adds X-Request-Id (reuses the caller's when it is safe)
  -> JwtAuthGuard          checks the login token, saves { sub, role, name } on the request
  -> RolesGuard            checks @Roles(...) for the route
  -> LoggingInterceptor    starts a timer
  -> ValidationPipe / ParseObjectIdPipe
  -> ChildrenController    (parent ownership check) -> ChildrenService -> MongoDB
  -> LoggingInterceptor    logs "GET /children 200 12ms [request id]"
Any error -> AllExceptionsFilter -> { statusCode, message }
```

The guards in `src/common/auth/` are copies of the team's shared guards in `services/_shared-auth`.
The only change is that relative imports end in `.js`, which this ES-module project needs.

## Folder layout

```
src/
  main.ts                    starts the app, CORS from FRONTEND_ORIGIN
  app.module.ts              config, MongoDB, JWT, modules
  children/                  controller, service, schema, DTOs, parent ownership rule
  users-client/              UsersClient: the parent check against users-service
  health/                    GET /health
  common/
    auth/                    JwtAuthGuard, RolesGuard, @Roles, @CurrentUser
    pipes/                   ParseObjectIdPipe
    filters/                 AllExceptionsFilter
    interceptors/            LoggingInterceptor
    middleware/              RequestIdMiddleware
    cors.ts                  FRONTEND_ORIGIN parsing
test/                        end-to-end tests and their fakes
```
