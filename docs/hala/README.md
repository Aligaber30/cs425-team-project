# Hala Mohamed (Member 2): children, attendance and QR check-in

Two NestJS microservices and five Next.js pages for the WWS Nursery. A teacher scans a
child's QR card; attendance-service asks children-service who the child is, records the
check-in or pick-up, and pushes it live to the staff and to that child's parent.

| File | What is in it |
| --- | --- |
| [children-and-attendance-design.md](children-and-attendance-design.md) | why two services, the QR scan, who may see what, error handling, the live feed, why each page uses its rendering method, NestJS building blocks, tests |
| [api-reference.md](api-reference.md) | every route of both services with who may call it, inputs, answers and errors, plus the live feed and environment variables |
| [diagrams.md](diagrams.md) | system diagram, the QR scan and live update, parent access check, scan rules, how each page is rendered |
| [screenshots.md](screenshots.md) | every page as it looks, desktop and phone |
| [deployment.md](deployment.md) | step-by-step Render guide for both services |

| Part | Where | Port |
| --- | --- | --- |
| children-service | [`services/children-service`](../../services/children-service/README.md) | 4003 |
| attendance-service | [`services/attendance-service`](../../services/attendance-service/README.md) | 4004 |
| Pages | `frontend/src/app/{admin/children, teacher/scan, parent/children, parent/attendance, attendance-rules}` | 3000 |
| Page components | `frontend/src/features/children`, `frontend/src/features/attendance` | |

## What I was asked to build, and where it is

| Requirement | Where |
| --- | --- |
| At least 2 NestJS microservices | `services/children-service`, `services/attendance-service`, each with its own database |
| One real-time feature, different from teammates | live attendance feed over WebSocket (socket.io), event `attendance:update` |
| CSR, SSR, SSG and ISR pages | `admin/children`, `teacher/scan` (CSR), `parent/children` (SSR), `attendance-rules` (SSG), `parent/attendance` (ISR) |
| NestJS building blocks | table below, and in each service README |
| Tests | children-service 95 unit + 43 e2e, attendance-service 95 unit + 40 e2e |

## How it fits together

```mermaid
flowchart LR
  subgraph Browser
    A[admin/children<br/>CSR]
    T[teacher/scan<br/>CSR]
    PC[parent/children<br/>SSR]
    PA[parent/attendance<br/>ISR + live]
    R[attendance-rules<br/>SSG]
  end
  GW[API Gateway :4000<br/>Shahd]
  CS[children-service :4003]
  AS[attendance-service :4004]
  CDB[(MongoDB<br/>children-service)]
  ADB[(MongoDB<br/>attendance-service)]
  US[users-service<br/>Shahd]

  A & T & PC & PA -->|HTTP + login token| GW
  T & PA <-->|WebSocket /socket.io<br/>attendance:update| GW
  GW --> CS & AS
  AS -->|HTTP: GET /children/code/:code<br/>GET /children/:id| CS
  US -->|HTTP: does this parent still have children?| CS
  CS --- CDB
  AS --- ADB
```

## The grading criteria, and where each one is in my part

### Microservices (25)
- **Two independent services**, each a separate NestJS app with its own `package.json`, port, `.env`
  and **its own database** (`children-service` and `attendance-service` on MongoDB Atlas).
- **Services talk over HTTP, never through each other's database:**
  - attendance-service → children-service: `GET /children/code/:code` for every QR scan, and
    `GET /children/:id` to check that a parent asks about their own child
    (`src/children-client/children.client.ts`). Errors are translated: 404 → 404, 401/403 passed on,
    no answer → 503, anything else → 502. The timeout is set with `CHILDREN_SERVICE_TIMEOUT_MS`.
  - users-service (Shahd) → children-service: refuses to delete a parent who still has children.
- The caller's login token is passed on, so children-service applies its own rules too.
- Reached through the team's API Gateway (`/children`, `/attendance`, `/socket.io`).

### Real-time feature (20)
- **WebSocket live attendance feed** with socket.io (`attendance-service/src/attendance/attendance.gateway.ts`).
  Different from the rest of the team (Shahd's sign-up alerts use Server-Sent Events).
- The connection needs a valid login token; without one it is closed.
- **Rooms:** admins and teachers join `staff`; each parent joins `parent:<their id>`. After every
  check-in or pick-up, `attendance:update` goes to `staff` and to **that child's parent only**.
- Used on two pages: `teacher/scan` (today's list refreshes when any teacher scans, with a toast) and
  `parent/attendance` ("Omar was picked up at 3:05 PM." appears without a refresh).
- Tested: unit tests for the gateway, e2e tests with real socket.io clients (the right parent gets it,
  another parent does not, no token = closed), and live through the API Gateway.

### Next.js rendering methods (15): all four, in my own pages

| Page | Method | How |
| --- | --- | --- |
| `admin/children` | **CSR** | `'use client'`; loads and changes children in the browser with the admin's token |
| `teacher/scan` | **CSR** | `'use client'`; needs the camera, the login and the live feed, which only exist in the browser |
| `parent/children` | **SSR** | `dynamic = 'force-dynamic'`; the server reads the login cookie and calls children-service with the parent's token for every request |
| `parent/attendance` | **ISR** | `revalidate = 60`; nursery-wide numbers from the public `GET /attendance/summary` are rebuilt every 60 s. The parent's private history is loaded in the browser with their login, plus the live feed |
| `attendance-rules` | **SSG** | `dynamic = 'force-static'`; plain text, built once |

The ISR page only rebuilds data that is the same for every family (counts, no names), because a page
built in the background has no login. `next build` shows the modes: `/parent/attendance` 1m,
`/parent/children` ƒ (dynamic), the others ○ (static).

### NestJS components (15)

| Component | children-service | attendance-service |
| --- | --- | --- |
| Modules | `ChildrenModule`, `CommonModule`, `HealthModule` | `AttendanceModule`, `CommonModule`, `HealthModule` |
| Controllers | `/children` (8 routes), `/health` | `/attendance` (7 routes), `/health` |
| Services (providers) | `ChildrenService`, `HealthService` | `AttendanceService`, `ChildrenClient` (HTTP), `HealthService` |
| Mongoose schemas | `Child` | `Attendance` |
| DTOs + validation | `CreateChildDto`, `UpdateChildDto` (`PartialType`) | `CreateAttendanceDto`, `UpdateAttendanceDto`, `ScanDto` |
| Pipes | `ValidationPipe`, `ParseObjectIdPipe` | `ValidationPipe`, `ParseObjectIdPipe`, `ParseDayPipe` (`?date=2026-12-14`) |
| Guards | `JwtAuthGuard`, `RolesGuard` | `JwtAuthGuard`, `RolesGuard` |
| Custom decorators | `@Roles`, `@CurrentUser` | `@Roles`, `@CurrentUser`, **`@Role(...)`** (login guard + role guard + roles in one) |
| Exception filters | `AllExceptionsFilter` | `HttpErrorFilter` (`{ statusCode, message, path, timestamp }`) |
| Interceptors | `LoggingInterceptor` | `TimingInterceptor` (`X-Response-Time`) |
| Middleware | `RequestIdMiddleware` | `RequestLoggerMiddleware` |
| WebSocket gateway | | `AttendanceGateway` |
| Config | `@nestjs/config` (`.env`), CORS from `FRONTEND_ORIGIN` | same, plus CORS for the live feed |

Tests: children-service 95 unit + 43 e2e; attendance-service 95 unit + 40 e2e (in-memory database,
a fake children-service over real HTTP, real socket.io clients). `npm test`, `npm run test:e2e`.

### Integration and documentation (10)
- The five pages use the shared kit (`PageHeader`, `Panel`, `AsyncView`, `useFetch`, `apiFetch`,
  `getServerSession`/`serverFetch`) and the team's login (JWT from auth-service, same `JWT_SECRET`).
- Every page handles loading, empty and error states, works on a phone (390 px) and by keyboard.
- Each service has a README with every route, who may call it, error answers, environment
  variables and commands, plus an `attendance.http` / `children.http` file of ready requests.
- Checked end to end through the API Gateway: HTTP routes, the scan and the WebSocket feed.

### Online deployment (15)
See [deployment.md](deployment.md). Live URLs:

| Part | URL |
| --- | --- |
| children-service | _to fill in after deploying_ |
| attendance-service | _to fill in after deploying_ |

## Screenshots

All eight are in [screenshots.md](screenshots.md). The two that show the real-time feature:

| | |
| --- | --- |
| ![Teacher QR scan with live update](screenshots/03-teacher-scan-csr-live.png) **teacher/scan (CSR)**: a scan, the live message and today's list | ![Parent attendance](screenshots/06-parent-attendance-isr-live.png) **parent/attendance (ISR + live)**: nursery numbers, the child's history and a live pick-up message |
