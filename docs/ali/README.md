# Documentation: Ali (Member 3)

CS425 Service-Oriented Computing, MSA University. Team project: the **WWS Nursery** website.

My part is two NestJS microservices (`meals-service` and `naps-service`), the real-time feature **"my child's day"**
(short polling) and five website pages that cover all four rendering types: `teacher/meals` and `teacher/naps` (CSR), `parent/meals` (ISR),
`parent/day` (SSR) and `meal-nap-guidelines` (SSG).

| # | Point |
| --- | --- |
| 1 | [Overview of the services](#1-overview-of-the-services) |
| 2 | [Architecture](#2-architecture) |
| 3 | [Endpoints](#3-endpoints) |
| 4 | [Database schemas](#4-database-schemas) |
| 5 | [The real-time feature](#5-the-real-time-feature-live-my-childs-day-short-polling) |
| 6 | [Next.js pages](#6-nextjs-pages) |
| 7 | [NestJS building blocks](#7-nestjs-building-blocks-and-where-they-are-used) |
| 8 | [Integration with a teammate's service](#8-integration-with-a-teammates-service) |
| 9 | [Deployment](#9-deployment) |
| 10 | [How to run and test locally](#10-how-to-run-and-test-locally) |

## 1. Overview of the services

| Service | Port | Database | What it does |
| --- | --- | --- | --- |
| `meals-service` | 4005 | `meals-service` | Teachers log what a child ate (breakfast, lunch or snack, the food, how much). Parents read their own child's meals. |
| `naps-service` | 4006 | `naps-service` | Teachers start a nap when a child falls asleep and end it when the child wakes up. Parents read their own child's naps. |

Two services because meals and naps are different things that change at different times: a nap has a start and an end
that the teacher updates, a meal is written once. Each has its own database and can be deployed alone. Neither reads
another service's database: both store only `childId` and ask `children-service` over HTTP.

## 2. Architecture

```mermaid
flowchart LR
  subgraph Browser
    TM["teacher/meals (CSR)"]
    TN["teacher/naps (CSR)"]
    PM["parent/meals (ISR)"]
    PD["parent/day (SSR + live)"]
  end
  G["api-gateway :4000"]
  M["meals-service :4005"]
  N["naps-service :4006"]
  C["children-service :4003 (Hala)"]
  TM & PM & PD -->|"HTTP + token"| G
  TN & PD -->|"HTTP + token"| G
  G -->|/meals| M
  G -->|/naps| N
  M -->|"GET /children/:id"| C
  N -->|"GET /children/:id"| C
  M --- MDB[("meals-service db")]
  N --- NDB[("naps-service db")]
```

## 3. Endpoints

Roles: `admin` and `teacher` write; `parent` only reads their own child. Errors always look like
`{ statusCode, error, message, details?, requestId, path, timestamp }`. Every route needs a login except the ones
marked *open*.

### meals-service (`/meals`)

| Method | Path | Who | What |
| --- | --- | --- | --- |
| POST | `/meals` | admin, teacher | Log a meal `{ childId, mealType, food, amount, notes?, eatenAt? }` |
| GET | `/meals?date=&mealType=` | admin, teacher | All meals, one day's, or one kind of meal |
| GET | `/meals/summary` | open | Today's counts per meal type (no names), used by the ISR page |
| GET | `/meals/child/:childId?date=&since=&mealType=` | admin, teacher, parent | One child's meals |
| PATCH | `/meals/:id` | admin, teacher | Fix a meal |
| DELETE | `/meals/:id` | admin, teacher | Delete a meal |

`mealType` is `breakfast`, `lunch` or `snack`. `amount` is `all`, `most`, `some` or `none`.

### naps-service (`/naps`)

| Method | Path | Who | What |
| --- | --- | --- | --- |
| POST | `/naps` | admin, teacher | The child falls asleep `{ childId, startedAt?, notes? }` (400 if already asleep) |
| PATCH | `/naps/:id/end` | admin, teacher | The child wakes up `{ endedAt?, quality?, notes? }` |
| GET | `/naps?date=&status=` | admin, teacher | All naps, one day's, or only `sleeping` / `finished` |
| GET | `/naps/summary` | open | `{ sleepingNow, napsToday }` for today |
| GET | `/naps/child/:childId?date=&since=&status=` | admin, teacher, parent | One child's naps |
| PATCH | `/naps/:id` | admin, teacher | Fix a nap |
| DELETE | `/naps/:id` | admin, teacher | Delete a nap |

`quality` is `restful`, `restless` or `short`. Both services also have `GET /health` (200, or 503 when MongoDB is down).

## 4. Database schemas

**Meal**: `childId`, `mealType`, `food`, `amount`, `notes`, `eatenAt`, `recordedBy` (teacher's name from the token),
`createdAt`, `updatedAt`. Index on `{ childId, eatenAt }`.

**Nap**: `childId`, `startedAt`, `endedAt` (null while asleep), `quality` (null until it ends), `notes`, `recordedBy`,
`createdAt`, `updatedAt`. Index on `{ childId, startedAt }`.

## 5. The real-time feature: live "my child's day" (short polling)

Shahd's feature uses Server-Sent Events and Hala's uses WebSockets. Mine uses **short polling**: the page asks "anything
new?" on a timer.

1. `parent/day` is rendered on the server (SSR) with the parent's children and the first child's day already in it.
2. In the browser, `usePolling` (`frontend/src/features/day/usePolling.js`) calls the services every **5 seconds**. It
   pauses while the tab is hidden.
3. `useChildDay` sends `GET /meals/child/:id?date=today&since=<newest updatedAt I have>` and the same for naps. The
   `since` query is read by `SincePipe` and becomes `updatedAt > since`, so each answer holds only what is new
   (usually an empty list). A nap that was just ended comes back because ending it changes `updatedAt`.
4. New records are merged by `_id` and shown on one timeline: meals, "fell asleep" and "woke up".

A parent can only ask for their own child: the service forwards the parent's token to `children-service`, which answers
403 for someone else's child. A teacher who saves a meal on `teacher/meals` sees it reach the parent's page within 5 seconds.

## 6. Next.js pages

| Page | Mode | Why |
| --- | --- | --- |
| `teacher/meals` | CSR | A form and a table that change as the teacher works, using the teacher's login in the browser |
| `teacher/naps` | CSR | Start nap / Wake up buttons that update the list at once |
| `parent/meals` | ISR (60 s) | The nursery-wide numbers from `/meals/summary` are the same for everybody, so they are cached and rebuilt every minute; the parent's own meals load in the browser |
| `parent/day` | SSR + live | Needs the logged-in parent (cookie), so it is built per request; then it polls |
| `meal-nap-guidelines` | SSG | "Meal and nap guidelines" (nutrition, meals, sleep, naps, the nursery's routine and advice for parents). The text is the same for every visitor and loads nothing from a service, so Next.js builds it once when the site is built |

Code: `frontend/src/features/{meals,naps,day}`. Every page that loads data has loading, empty and error states (`AsyncView`).

**How the SSG page works.** `frontend/src/app/meal-nap-guidelines/page.js` exports `dynamic = 'force-static'` and renders
`features/day/GuidelinesPage.js`, which has no `fetch`, no `revalidate`, no cookies and no login check. `npm run build`
prints it as `○ /meal-nap-guidelines` (static, with no revalidate time) and writes `.next/server/app/meal-nap-guidelines.html`; every visit is served that
file. It is public. It is linked from the footer ("Meal & nap guidelines") and from the parent menu ("Meal & nap guide"); the footer entry replaces the old "Daily routine" link that pointed to a placeholder. The typical times and nap lengths on it are general
guidance and should be confirmed with the nursery before the final demo.

Final rendering of my pages:

| Page | Rendering |
| --- | --- |
| `/teacher/meals` | CSR |
| `/teacher/naps` | CSR |
| `/parent/meals` | ISR (60 s) |
| `/parent/day` | SSR (then short polling) |
| `/meal-nap-guidelines` | SSG |

So each of the four rendering types is in my own pages: CSR (`teacher/meals`, `teacher/naps`), SSR (`parent/day`),
ISR (`parent/meals`, 60 s) and SSG (`meal-nap-guidelines`).

## 7. NestJS building blocks and where they are used

Both services have the same blocks in `src/common` (paths below are the same in `services/meals-service/src` and
`services/naps-service/src`). **Shared** means the team's own kit in `services/_shared-auth` (Shahd), copied unchanged
except for `.js` at the end of the imports, because the services are ES modules. **Custom** means written for these
services. Where the code looks like Hala's `attendance-service`, I measured it (token comparison without comments):
the three shared files are 100% the same on purpose; my filter is 44%, children client 49%, middleware 57%, pipes 59 to 64%.

| Component | File | Purpose | Shared or custom | Registered | Used |
| --- | --- | --- | --- | --- | --- |
| `JwtAuthGuard` | `common/auth/jwt-auth.guard.ts` | Checks the login token and saves `{ sub, role, name }` on the request. 401 without or with a bad token | **Shared** | Not directly: `AppAuthGuard` extends it | Every protected route, through `AppAuthGuard` |
| `RolesGuard` | `common/auth/roles.guard.ts` | Lets a request in only if its role is in `@Roles(...)`. 403 otherwise | **Shared** | `APP_GUARD` in `common/common.module.ts` | Every route that has `@Roles` |
| `@Roles(...)` | `common/auth/roles.decorator.ts` | Says which roles may call a route | **Shared** | Decorator, nothing to register | `meals.controller.ts`, `naps.controller.ts` |
| `AppAuthGuard` | `common/auth/app-auth.guard.ts` | Runs the kit's `JwtAuthGuard` for the whole app, unless the route is `@Public()`. A new route is protected by default | Custom | `APP_GUARD` in `common/common.module.ts` | All routes |
| `@Public()` | `common/auth/public.decorator.ts` | Opts one route out of the login check | Custom | Decorator | `GET /health`, `GET /meals/summary`, `GET /naps/summary` |
| `@CurrentUser()` | `common/auth/current-user.decorator.ts` | Gives the token's user, or one field of it (`@CurrentUser('name')`) | Custom | Decorator | `POST` routes in both controllers (`recordedBy`, role checks) |
| `ApiExceptionFilter` (+ `filters/problem.ts`) | `common/filters/` | One error shape `{ statusCode, error, message, details?, requestId, path, timestamp }`; Mongoose errors to 400, duplicate key to 409; unexpected errors logged and hidden as 500 | Custom | `APP_FILTER` in `common/common.module.ts` | Every error from any route, guard or pipe |
| `RequestContextMiddleware` | `common/middleware/request-context.middleware.ts` | Gives each request an id (keeps a safe `X-Request-Id` from the gateway), sends it back, and logs one line with status, time and who asked | Custom | `consumer.apply(...).forRoutes('{*splat}')` in `common/common.module.ts` | Every request, before the guards |
| `ServerTimingInterceptor` | `common/interceptors/server-timing.interceptor.ts` | Sends `Server-Timing: app;dur=...` and warns when a handler is slower than `SLOW_REQUEST_MS` (default 500 ms) | Custom | `APP_INTERCEPTOR` in `common/common.module.ts` | Every route handler |
| `ObjectIdPipe` | `common/pipes/object-id.pipe.ts` | Checks `:id` is a real MongoDB id and names the parameter in the 400 | Custom | Used inline: `@Param('id', ObjectIdPipe)` | `PATCH` and `DELETE` routes (and `PATCH /naps/:id/end`) |
| `DayQueryPipe` | `common/pipes/day-query.pipe.ts` | Reads `?date=` as `YYYY-MM-DD`, `today` or `yesterday` | Custom | Inline: `@Query('date', DayQueryPipe)` | `GET /meals`, `GET /naps`, and `/child/:childId` in both |
| `SincePipe` | `common/pipes/since.pipe.ts` | Reads `?since=` as a date and time (the polling) | Custom | Inline: `@Query('since', SincePipe)` | `/child/:childId` in both |
| `MealTypePipe` | `meals-service/src/meals/pipes/meal-type.pipe.ts` | Reads `?mealType=breakfast, lunch or snack` | Custom, **meals only** | Inline: `@Query('mealType', MealTypePipe)` | `GET /meals`, `GET /meals/child/:childId` |
| `NapStatusPipe` | `naps-service/src/naps/pipes/nap-status.pipe.ts` | Reads `?status=sleeping or finished` (who is asleep right now) | Custom, **naps only** | Inline: `@Query('status', NapStatusPipe)` | `GET /naps`, `GET /naps/child/:childId` |
| `ValidationPipe` + DTOs | `configure-app.ts`, `*/dto/*.ts` | Checks bodies, removes fields the DTO does not declare, turns dates into `Date` | Standard NestJS | `app.useGlobalPipes` in `configure-app.ts` (used by `main.ts` and the tests) | Every body |
| CORS | `common/cors.ts` | Allows the websites in `FRONTEND_ORIGIN` and calls with no Origin; exposes `Server-Timing` and `X-Request-Id` | Custom | `app.enableCors(corsOptions(...))` in `configure-app.ts` | Every browser call |
| `ChildrenDirectory` | `children-directory/children-directory.service.ts` | Provider that asks children-service for a child with the caller's token and translates its refusals (404, 403, 401, 400, 502, 503) | Custom | `providers` and `HttpModule` in `meals.module.ts` / `naps.module.ts` | `MealsService`, `NapsService` |
| `HealthService` | `health/health.service.ts` | Pings MongoDB with its own `timeoutMS` (2 s) and reports uptime | Custom | `HealthModule` in `app.module.ts` | `GET /health` |

Standard NestJS parts: modules, controllers and services (`*.module.ts`, `*.controller.ts`, `*.service.ts`), and
`ConfigModule`, `MongooseModule` and `JwtModule` (global, same `JWT_SECRET` as auth-service) in `app.module.ts`.

Order for one request: middleware, `AppAuthGuard`, `RolesGuard`, interceptor, pipes, controller. Any error ends in the filter.

## 8. Integration with a teammate's service

Both services call **children-service (Hala)** through `ChildrenDirectory.requireChild`: `GET /children/:id` with the caller's token. A teacher's meal or nap is
only saved if the child exists (404 otherwise). A parent's read is allowed only if children-service allows that child
(403 otherwise). If children-service is down the answer is 503. The frontend also uses children-service
(`/children`, `/children/parent/:id`) for the child lists, and the login from auth-service (Shahd).

## 9. Deployment

Same as Hala's guide (`docs/hala/deployment.md`): one Render web service per folder, `rootDir: services/meals-service` /
`services/naps-service`, build `npm ci --include=dev && npm run build`, start `npm run start:prod`, health check `/health`.
Environment: `MONGO_URI`, `JWT_SECRET` (same as auth-service), `CHILDREN_SERVICE_URL`, `CHILDREN_SERVICE_TIMEOUT_MS=60000`,
`FRONTEND_ORIGIN`. Then set `MEALS_SERVICE_URL` and `NAPS_SERVICE_URL` on the api-gateway.

| Part | URL |
| --- | --- |
| meals-service | TBD |
| naps-service | TBD |

## 10. How to run and test locally

**Needs:** Node.js 22 or newer and a MongoDB (a local one on `mongodb://127.0.0.1:27017`, or an Atlas cluster).

**1. Settings.** In every service folder: `copy .env.example .env`, then fill in `MONGO_URI` (one database per service, for
example `meals-service` and `naps-service`) and the team's `JWT_SECRET`, the same value in every service. In `meals-service`
and `naps-service` set `CHILDREN_SERVICE_URL=http://localhost:4003`. In `services/api-gateway/.env` set
`MEALS_SERVICE_URL=http://localhost:4005` and `NAPS_SERVICE_URL=http://localhost:4006`. In `frontend/.env.local` set
`NEXT_PUBLIC_API_URL=http://localhost:4000`.

**2. Install and start** (one terminal each; `npm install` once per folder):

```
cd services/users-service && npm run seed:admin && npm run start:dev       (4002, once: creates the admin)
cd services/auth-service && npm run start:dev                              (4001)
cd services/registration-service && npm run start:dev                      (4011)
cd services/children-service && npm run start:dev                          (4003)
cd services/meals-service && npm run start:dev                             (4005)
cd services/naps-service && npm run start:dev                              (4006)
cd services/api-gateway && npm run start:dev                               (4000)
cd frontend && npm run build && npm start                                  (3000)
```

`http://localhost:4005/health` and `http://localhost:4006/health` show `{"status":"ok"}`, and `http://localhost:4000/health`
shows `meals-service` and `naps-service` as `up` (screenshot 10; the other services marked `down` there belong to
teammates who have not plugged them in yet).

**3. Try it** (this is exactly what the screenshots below show). As the admin, create a teacher and a parent in **Users**
and add two children for the parent in **Children**. Then:

1. Log in as the parent in one browser window and open **Child's day**. It says "Nothing yet today" (screenshot 5).
2. Log in as the teacher in another window, open **Meals**, choose the child, type what was served and press **Save meal**
   (screenshot 1). Open **Naps** and press **Start nap** next to the child (screenshot 2).
3. Look at the parent's window without touching it: within 5 seconds the lunch and "Fell asleep" appear (screenshot 6).
4. As the teacher press **Wake up**. The parent's page adds "Woke up, slept 1 min, restful" (screenshot 7).
5. As the parent open **Meals** (ISR): the nursery-wide counts and the child's meals (screenshot 3).
6. Open `http://localhost:3000/meal-nap-guidelines` without logging in (SSG): the guidelines (screenshots 4 and 8).

**4. Screenshots** (taken on the running application: all services above, the website built with `npm run build` and started
with `npm start`, Chrome at 1280 px wide, and 390 px for the phone ones).

| # | Page | Rendering | What it shows |
| --- | --- | --- | --- |
| 1 | `teacher/meals` | CSR | The form after saving a lunch, the counters and today's table |
| 2 | `teacher/naps` | CSR | One child asleep, with the Wake up button |
| 3 | `parent/meals` | ISR (60 s) | Nursery-wide counts and the parent's own child's meals |
| 4 | `meal-nap-guidelines` | SSG | The meal and nap guidelines (public) |
| 5 | `parent/day` | SSR | The parent's page before anything is logged |
| 6 | `parent/day` | SSR + short polling | The same page, not reloaded, after the teacher saved a meal and a nap |
| 7 | `parent/day` | SSR + short polling | After the teacher pressed Wake up |
| 8 | `meal-nap-guidelines` | SSG | On a phone (390 px) |
| 9 | `parent/day` | SSR + short polling | On a phone (390 px) |
| 10 | api-gateway `/health` | | The gateway reaching meals-service and naps-service |

![1 teacher/meals (CSR)](screenshots/01-teacher-meals-csr.png)
![2 teacher/naps (CSR)](screenshots/02-teacher-naps-csr.png)
![3 parent/meals (ISR)](screenshots/03-parent-meals-isr.png)
![4 meal-nap-guidelines (SSG)](screenshots/04-daily-routine-ssg.png)
![5 parent/day before (SSR)](screenshots/05-parent-day-ssr-before.png)
![6 parent/day live, after a meal and a nap](screenshots/06-parent-day-live-after.png)
![7 parent/day live, after Wake up](screenshots/07-parent-day-woke-up.png)
![8 meal-nap-guidelines on a phone](screenshots/08-daily-routine-phone.png)
![9 parent/day on a phone](screenshots/09-parent-day-phone.png)
![10 api-gateway health](screenshots/10-gateway-health.png)

**5. Automated tests** (no database and no other service needed):

| Folder | Command | Tests |
| --- | --- | --- |
| `services/meals-service` | `npm test` | 87 unit |
| `services/meals-service` | `npm run test:e2e` | 38 end to end |
| `services/naps-service` | `npm test` | 85 unit |
| `services/naps-service` | `npm run test:e2e` | 29 end to end |
| `frontend` | `npm run build` | all pages build (`/meal-nap-guidelines` static, `/parent/meals` ISR 1m, `/parent/day` dynamic) |

`npm run build` and `npm run lint` also pass in both services (lint has no warnings or errors).

### End-to-end tests

`test/*.e2e-spec.ts` start the real Nest application (all modules, the global guards, pipes, filter, interceptor and
middleware, the real `ChildrenDirectory` HTTP client) on a free port and call it with `supertest`. Only two things are
replaced, both in `test/helpers`:

- **MongoDB** by `MemoryModel`, a small in-memory model with the calls and filters the services use.
- **children-service** by `fake-children-service.ts`, a real HTTP server that answers 401, 403 and 404 like the real one and
  records what it received, so the tests can check that the caller's token is passed on.

Nothing touches a real database, so the tests cannot read or change real data. They also pass when run twice in a row.

| Area | meals-service (38) | naps-service (29) |
| --- | --- | --- |
| Login and roles | 401 without or with a forged token on every route; a parent gets 403 on write and list routes; health and summary are open | same |
| Create | 201 with the teacher's name and default time; token forwarded to children-service; unknown fields ignored; unknown child 404; invalid body 400 with every message listed; bad JSON 400; children-service down 503 | start a nap 201 and open; a sleeping child cannot start a second nap (400); can start again after it ended; unknown child 404; invalid body 400; 503 |
| Read | newest first; day filter with a date, `today`, an empty day and bad dates (400) | same, and the day filter on a child's naps |
| A parent's child feed | only their child's records; another family's child 403; unknown child 404; a teacher needs no children-service check; `?since` returns only new or corrected records; a bad `since` 400 | same, and a nap that just ended comes back through `?since` |
| Change | PATCH keeps the child and checks values; bad id 400 with the parameter named; unknown id 404; DELETE once, then 404 | end a nap with a quality (200); cannot end twice or before it started (400); bad quality 400; PATCH, DELETE |
| Summary | counts per meal type, no names | sleeping now and naps today, no names |
| Every response | `X-Request-Id`, `Server-Timing`, the same shape of 404, CORS for the website only | request id and `Server-Timing`, an error quotes the caller's request id |

I also checked that the tests really catch bugs: removing the "already asleep" rule and the parent check each made tests fail.
