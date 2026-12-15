# Hala: children-service and attendance-service design

My two microservices, my real-time feature and my frontend pages, and why each one is built the way it is.
Other files in this folder: [api-reference.md](api-reference.md), [diagrams.md](diagrams.md),
[screenshots.md](screenshots.md), [deployment.md](deployment.md).

## Why two services

- **children-service** (port 4003) owns the children: name, age, class, parent and the QR `code` each child
  carries. Database `children-service`.
- **attendance-service** (port 4004) owns the daily records: check-in, check-out, present or absent.
  Database `attendance-service`.
- They change for different reasons and at different rates. A child is added once a year; attendance is
  written twice a day per child. Keeping them apart means a busy morning of scans never touches the
  children data, and either service can be restarted or redeployed alone.
- **No shared database.** attendance-service stores only the child's id (`childId`). When it needs to
  know who a child is, it asks children-service over HTTP. That is the only link between them.
- In the old Express app both lived in one server (`models/child.js`, `models/attendance.js`). The rules
  of the old app were kept: first scan checks in, second scan checks out.

## The QR scan, step by step

1. A teacher types or scans a code on `teacher/scan`. The browser sends `POST /attendance/scan { code }`
   with the teacher's login token.
2. attendance-service checks the token and the role (`@Role('admin', 'teacher')`).
3. It calls children-service `GET /children/code/:code`, **passing the teacher's token on**, so
   children-service applies its own rules as well. There is no hidden "trusted" path between services.
4. It loads **today's** record for that child (index on `childId + date`) and applies the rules: no record
   or absent → check in; checked in → check out; both done → `already-complete`, nothing changes.
5. It answers the teacher and, unless nothing changed, sends `attendance:update` on the live feed to the
   `staff` room and to `parent:<that child's parentId>`.

"Today" uses the server clock, so `TZ=Africa/Cairo` is set on the hosting platform.

## Who may see what

| Role | children-service | attendance-service |
| --- | --- | --- |
| admin | everything | everything |
| teacher | read all children | scan, create and update records, read all records |
| parent | only children whose `parentId` is their own id | only their own children's records |

A parent asking for `GET /attendance/child/:childId` is checked by asking children-service
`GET /children/:childId` **with the parent's token**. children-service is the one service that knows who a
child's parent is, so it makes the decision; attendance-service just passes a `403` on. The rule lives in
one place.

The live feed follows the same rule: a parent's connection joins only `parent:<their id>`, so they never
receive another family's update.

## When children-service is slow or down

attendance-service depends on children-service for every scan, so its client turns every failure into a
clear answer instead of hanging:

| What happened | Answer to the teacher |
| --- | --- |
| no child with that code | `404 No child found for code "..."` |
| children-service refused the token or the role | the same `401` / `403` |
| no answer within `CHILDREN_SERVICE_TIMEOUT_MS` | `503` |
| any other error | `502` |

The timeout is a setting because of hosting: on Render's free plan a sleeping service needs up to a
minute to wake, so it is `60000` there and `5000` on a laptop. The page shows a friendly message for each
case, and the code box is always cleared so the next scan starts clean.

## Real-time feature: live attendance feed (WebSocket, socket.io)

- **Why WebSocket and socket.io:** the feed goes to many people at once and must reach the right ones
  only. socket.io rooms give exactly that (`staff`, `parent:<id>`), and it reconnects by itself when a
  phone loses signal. Shahd's real-time feature uses Server-Sent Events, so the team uses two different
  techniques.
- **Login:** the browser connects with `io(url, { auth: { token } })`. The gateway checks the token with
  the shared `JWT_SECRET` when the connection opens; without a valid one the connection is closed.
- **Event:** `attendance:update`, with the same body as the scan answer, so the pages reuse one shape.
- **Where it is used:**
  - `teacher/scan`: today's list refreshes and a short message appears when any teacher scans.
  - `parent/attendance`: "Layla was picked up at 3:05 PM." appears without a refresh, and the history updates.
- **Through the API Gateway:** the frontend connects to the same address as every other call. The gateway
  forwards `/socket.io` and the WebSocket upgrade to attendance-service.

## Frontend pages and why each rendering method

| Page | Method | Why this method |
| --- | --- | --- |
| `admin/children` | **CSR** | an admin tool: search, filter, add, edit, delete and print QR cards, all with instant feedback in the browser. Nothing to index, always behind a login |
| `teacher/scan` | **CSR** | needs the camera, a USB QR reader typing into the box, and the live feed. All of these exist only in the browser |
| `parent/children` | **SSR** (`force-dynamic`) | different for every parent and private. The server reads the HTTP-only login cookie, calls children-service with the parent's token, and sends the page already filled in, QR cards included. A logged-out visitor is redirected to `/login` before any data is loaded |
| `parent/attendance` | **ISR** (`revalidate = 60`) | the top panel shows the whole nursery's numbers for today from `GET /attendance/summary`, rebuilt in the background at most once a minute. The parent's own history is then loaded in the browser with their login, and kept live by the feed |
| `attendance-rules` | **SSG** (`force-static`) | plain text that is the same for everyone and changes only with a new release, so it is built once |

**Why the ISR page shows counts only.** A page rebuilt in the background has no visitor and so no login.
It must not contain anything private. That is why `GET /attendance/summary` is public and returns only
numbers (`atNursery`, `pickedUp`, `absent`, `total`), never names or ids. Private data is always loaded
with the visitor's own token.

Shared parts from the team are reused: `PageHeader`, `Panel`, `AsyncView`, `StatTile`, `FormField`,
`useFetch`, `apiFetch`, `getServerSession` and `serverFetch`. My own code is in
`frontend/src/features/children` and `frontend/src/features/attendance`.

## NestJS building blocks

| Block | children-service | attendance-service |
| --- | --- | --- |
| Modules | `ChildrenModule`, `CommonModule`, `HealthModule` | `AttendanceModule`, `CommonModule`, `HealthModule` |
| Controllers | `ChildrenController` (8 routes), `HealthController` | `AttendanceController` (7 routes), `HealthController` |
| Providers | `ChildrenService`, `HealthService` | `AttendanceService`, `ChildrenClient` (HTTP with `@nestjs/axios`), `HealthService` |
| Schemas | `Child` (unique `code`) | `Attendance` (index on `childId + date`) |
| DTOs | `CreateChildDto`, `UpdateChildDto` (`PartialType`) | `CreateAttendanceDto`, `UpdateAttendanceDto`, `ScanDto` |
| Pipes | global `ValidationPipe`, `ParseObjectIdPipe` | global `ValidationPipe`, `ParseObjectIdPipe`, `ParseDayPipe` for `?date=` |
| Guards | `JwtAuthGuard`, `RolesGuard` | `JwtAuthGuard`, `RolesGuard` |
| Decorators | `@Roles`, `@CurrentUser` | `@Roles`, `@CurrentUser`, `@Role(...)` (applies both guards and the roles in one line) |
| Exception filter | `AllExceptionsFilter` | `HttpErrorFilter` |
| Interceptor | `LoggingInterceptor` (method, path, status, time) | `TimingInterceptor` (`X-Response-Time`) |
| Middleware | `RequestIdMiddleware` (`X-Request-Id`) | `RequestLoggerMiddleware` |
| WebSocket gateway | | `AttendanceGateway` |
| Config | `@nestjs/config`, CORS from `FRONTEND_ORIGIN` | same, plus CORS for socket.io (`CorsIoAdapter`) |

## Tests

| | Unit | End to end |
| --- | --- | --- |
| children-service | 95 | 43 |
| attendance-service | 95 | 40 |

The end-to-end tests run the real app over HTTP with an in-memory database, so they need no `.env` and no
Atlas. attendance-service's tests start a fake children-service on a real port, and connect real socket.io
clients to check that the right parent gets an update, another parent does not, and a connection without a
token is closed. Run `npm test` and `npm run test:e2e` in each service.

Checked by hand as well, against the real services on Atlas with test records that were deleted
afterwards: every page in the browser (desktop and 390 px phone width), and the scan, summary and live feed
through the API Gateway.

## Known limits

- No "late" status: a record is `present` or `absent`, with times. The rules page does not promise more.
- The opening times on `attendance-rules` are placeholders until the nursery confirms them.
- The camera scanner has been tested in the browser, not yet on a real phone. A USB QR reader or typing
  the code always works.
