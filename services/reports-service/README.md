# reports-service

Daily reports and nursery announcements. A teacher writes how each child's day went (mood, a note,
and something the family should bring); the family reads it. Each report also shows the day's chat
activity (counted from messaging-service's webhooks) and what the child ate and how they slept
(from Ali's meals-service and naps-service). Admins write announcements that everyone can read.

- **Owner:** Saif (Member 5)
- **Port:** 4008
- **Stack:** NestJS 12 (ES modules), Mongoose 9, MongoDB Atlas (its own database, `reports_db`)
- **Calls:** children-service (Hala) `GET /children/:id`, `/children/parent/:parentId`, `/children/classroom/:classroom`;
  users-service (Shahd) `GET /users/:id` for a teacher's class;
  meals-service (Ali) `GET /meals?date=` and `/meals/child/:childId`; naps-service (Ali) `GET /naps?date=` and `/naps/child/:childId`
- **Receives:** messaging-service's webhooks on `POST /webhooks/messaging`
- **Called by:** the frontend pages `teacher/reports`, `parent/reports`, `announcements` and `admin/announcements`
- **Swagger:** http://localhost:4008/docs

## Routes and who may call them

`/reports` routes and the announcement changes need a login token: `Authorization: Bearer <token>`.

| Method and path | What it does | admin | teacher | parent |
| --- | --- | --- | --- | --- |
| `PUT /reports/child/:childId/:day` | write or replace the report of a child for a day (YYYY-MM-DD, not in the future) | no | own class | no |
| `GET /reports/classroom?day=&classroom=` | one day of a class: every child, with their report or `null` | any class (`classroom` needed) | own class | no |
| `GET /reports/my-children?days=` | each of my children with their last days of reports (default 14, at most 60) | no | no | yes |
| `GET /reports/child/:childId?days=` | one child's last days of reports | yes | own class | own child |
| `DELETE /reports/:id` | delete a report | yes | own class | no |
| `GET /announcements?limit=` | announcements, pinned first, then newest (default 20, at most 50) | open, no login | | |
| `GET /announcements/:id` | one announcement | open, no login | | |
| `POST /announcements` | write one `{ title, body, pinned? }` | yes | no | no |
| `PATCH /announcements/:id` | change title, body or pinned | yes | no | no |
| `DELETE /announcements/:id` | delete one | yes | no | no |
| `POST /webhooks/messaging` | messaging-service's webhook (no login: checked by its HMAC signature) | | | |
| `GET /health` | `{ "status": "ok" }` when MongoDB answers | open | | |

**Write a report**

```http
PUT /reports/child/6b24618b7da18dd95ffcbe49/2026-12-18
Authorization: Bearer <teacher token>

{ "mood": "calm", "note": "Omar painted a big sun and napped well.", "needs": "Spare socks please" }
```

`mood` is one of `happy`, `calm`, `tired`, `upset`, `unwell`. `note` is 1 to 1000 characters,
`needs` is optional (up to 300). Sending again for the same child and day replaces the report.

```json
{
  "_id": "6b2484656f7b917e327ffbe2",
  "childId": "6b24618b7da18dd95ffcbe49",
  "day": "2026-12-18",
  "childName": "omar ahmed",
  "classroom": "Butterflies",
  "mood": "calm",
  "note": "Omar painted a big sun and napped well.",
  "needs": "Spare socks please",
  "teacherId": "6b2460e7c2c59ff22207e029",
  "teacherName": "soha hassan",
  "createdAt": "2026-12-18T00:55:00.525Z",
  "updatedAt": "2026-12-18T02:15:48.329Z"
}
```

**A parent's page** (`GET /reports/my-children`): every report carries the day's chat counts and meals and naps.

```json
[
  {
    "childId": "6b24618b7da18dd95ffcbe49",
    "childName": "omar ahmed",
    "classroom": "Butterflies",
    "reports": [
      {
        "day": "2026-12-18",
        "mood": "calm",
        "note": "Omar painted a big sun and napped well.",
        "messages": { "fromFamily": 4, "fromStaff": 1, "lastMessageAt": "2026-12-18T03:06:00.497Z" },
        "mealsAndNaps": {
          "meals": [
            { "mealType": "breakfast", "food": "Cheese sandwich", "amount": "all", "eatenAt": "2026-12-18T06:08:57.349Z" }
          ],
          "naps": [
            { "startedAt": "2026-12-18T10:28:57.783Z", "endedAt": "2026-12-18T11:48:58.116Z", "minutes": 80, "quality": "restful" }
          ],
          "sleptMinutes": 80
        }
      }
    ]
  }
]
```

`messages` is `null` when nobody wrote in the chat that day. In `mealsAndNaps`, `meals` or `naps` is
`null` when that service could not answer: the report still opens (see "Fail soft" below).

**Errors** have one shape: `{ "statusCode": 403, "message": "..." }`.

| Status | When |
| --- | --- |
| 400 | invalid body or query, a malformed id or day, a day in the future, an admin without `?classroom=`, a PATCH with nothing to change |
| 401 | no token or a wrong token; on the webhook: a wrong signature, or a timestamp more than 5 minutes off |
| 403 | the role may not call the route, another family's child, or a child of another class |
| 404 | no such child, report or announcement |
| 502 / 503 | children-service or users-service answered with an error / did not answer in time |
| 503 | the webhook: `MESSAGING_WEBHOOK_SECRET` is not set |

## The webhook from messaging-service

`POST /webhooks/messaging` receives `message.created`, `conversation.read` and `ping`.

1. `WebhookSignatureGuard` computes HMAC-SHA256(`MESSAGING_WEBHOOK_SECRET`, `"<X-Webhook-Timestamp>.<raw body>"`)
   and compares it with `X-Webhook-Signature` in constant time. The timestamp must be within 5 minutes,
   so an old request cannot be replayed. The raw bytes are used (`rawBody: true` in `main.ts`).
2. The body is checked by `WebhookEventDto` (id `evt_<24 hex>`, type, createdAt, data).
3. `message.created` adds one to `fromFamily` or `fromStaff` of the child's day (a Cairo day) in one atomic
   update that also records the event id. The same event sent twice is counted once: messaging-service
   retries after a timeout even when the first try got through.

Answers: `200 { "received": true, "type": "message.created", "counted": true }`
(`counted: false` for a duplicate), `{ "received": true, "type": "ping" }`, or `ignored: true` for other types.

## Fail soft: meals and naps

children-service and users-service decide who may see a child, so when they are down a report is
refused (502/503): "fail closed". Meals and naps are extra detail, so when Ali's services are down or
slow (3 seconds) the report still opens with `meals: null` or `naps: null`, a warning goes to the log,
and the page says "not available right now": "fail soft". A class day costs one call to each service;
a parent's page costs one call per child. The caller's own token is passed on, so Ali's services apply
their own rules.

## Database (`reports_db`)

| Collection | Fields | Indexes |
| --- | --- | --- |
| `reports` | childId, day (YYYY-MM-DD), childName, classroom, mood, note, needs, teacherId, teacherName, createdAt, updatedAt | `{childId, day}` unique, `{classroom, day}` |
| `announcements` | title, body, pinned, authorId, authorName, createdAt, updatedAt | `{pinned, createdAt}` |
| `messageactivities` | childId, day, childName, classroom, fromFamily, fromStaff, lastMessageAt, eventIds, createdAt, updatedAt | `{childId, day}` unique |

## Environment variables

| Name | Needed | Meaning |
| --- | --- | --- |
| `PORT` | no (4008) | port to listen on |
| `MONGO_URI` | yes | MongoDB connection string with the database `reports_db` |
| `JWT_SECRET` | yes | the same secret auth-service signs tokens with |
| `FRONTEND_ORIGIN` | no | websites allowed to call from a browser, comma separated |
| `CHILDREN_SERVICE_URL`, `USERS_SERVICE_URL` | yes | Hala's and Shahd's services |
| `CHILDREN_SERVICE_TIMEOUT_MS`, `USERS_SERVICE_TIMEOUT_MS` | no (5000) | how long to wait for them |
| `MESSAGING_WEBHOOK_SECRET` | yes, for the webhook | the secret messaging-service gave when the webhook was added |
| `MEALS_SERVICE_URL`, `NAPS_SERVICE_URL` | no (4005, 4006) | Ali's services |
| `MEALS_SERVICE_TIMEOUT_MS`, `NAPS_SERVICE_TIMEOUT_MS` | no (3000) | how long to wait for them |

## Run it

```bash
cd services/reports-service
npm install
cp .env.example .env    # fill in MONGO_URI, JWT_SECRET and MESSAGING_WEBHOOK_SECRET
npm run start:dev       # http://localhost:4008, Swagger on /docs
```

To connect the webhook: log in as admin, open `admin/webhooks`, add `http://localhost:4008/webhooks/messaging`
with the event `message.created`, copy the secret it shows into `MESSAGING_WEBHOOK_SECRET`, and restart reports-service.

## Tests

```bash
npm test        # 51 tests: unit tests and e2e tests with an in-memory database and fake team services
npm run lint
```

## Folder layout

```
src/
  main.ts                  starts Nest (with rawBody for the webhook signature) and Swagger
  common/                  guards, ValidationPipe, LoggingInterceptor, AllExceptionsFilter, RequestIdMiddleware
  clients/                 children-service and users-service calls
  reports/                 daily reports: routes, access rules, ParseDayPipe, schema, DTOs
  announcements/           announcements: routes, schema, DTOs
  activity/                the webhook: signature guard, event DTO, message counts
  day-summary/             meals and naps from Ali's services (fail soft)
  health/                  GET /health
test/                      e2e tests and their helpers
```
