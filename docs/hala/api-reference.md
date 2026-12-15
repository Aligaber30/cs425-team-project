# API reference: children-service and attendance-service

`children-service` runs on port **4003** and `attendance-service` on port **4004**. Through the team's
API Gateway (port 4000) the same paths work unchanged: `/children/...`, `/attendance/...` and `/socket.io`.

Protected routes need the header `Authorization: Bearer <token>`, with the token from auth-service's
`POST /auth/login`. The token holds `{ sub, role, name }`; `sub` is the user's id. Both services check it
with the team's shared `JWT_SECRET`.

Ready-made requests to try by hand: `services/children-service/children.http` and
`services/attendance-service/attendance.http` (VS Code REST Client).

## children-service (port 4003)

| Method and path | Who | Body or query | Success | Errors |
| --- | --- | --- | --- | --- |
| `POST /children` | admin | `{ code, name, age (whole number 1 to 6), parentId, classroom, photoUrl? }` | `201` the child | `400` bad input, `409` code already used |
| `GET /children` | admin, teacher | none | `200` list of children | |
| `GET /children/:id` | admin, teacher, parent (own child only) | none | `200` one child | `400` malformed id, `403` not their child, `404` |
| `GET /children/code/:code` | admin, teacher, parent (own child only) | none | `200` one child. attendance-service calls this for every QR scan | `403`, `404` no child with that code |
| `GET /children/classroom/:classroom` | admin, teacher | none | `200` children of one class | |
| `GET /children/parent/:parentId` | admin, teacher, parent (only their own id) | none | `200` the parent's children | `403` another parent's id |
| `PATCH /children/:id` | admin | any of the create fields | `200` the updated child | `400`, `404`, `409` |
| `DELETE /children/:id` | admin | none | `200` the deleted child | `400`, `404` |
| `GET /health` | anyone | none | `200 { "status": "ok" }` | `503` MongoDB down or slower than 2 s |

"Own child" means the child's `parentId` equals the `sub` in the parent's token.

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

Error shape: `{ "statusCode": 404, "message": "Child not found" }`. Every answer has an `X-Request-Id` header.

## attendance-service (port 4004)

| Method and path | Who | Body or query | Success | Errors |
| --- | --- | --- | --- | --- |
| `POST /attendance/scan` | admin, teacher | `{ "code": "WWS-0001" }` | `200 { action, message, child, attendance }` (see below), and a live update | `400` no code, `404` unknown code, `502` / `503` children-service problem |
| `POST /attendance` | admin, teacher | `{ childId, date, status: "present" or "absent", checkInTime?, checkOutTime? }` | `201` the record (e.g. marking a child absent) | `400` |
| `GET /attendance` | admin, teacher | optional `?date=2026-12-14` for one day | `200` records, newest first | `400` bad date |
| `GET /attendance/child/:childId` | admin, teacher, parent (own child only) | none | `200` one child's records, newest first | `403` not their child, `404` unknown child |
| `GET /attendance/summary` | anyone, no login | none | `200 { date, atNursery, pickedUp, absent, total, updatedAt }`, counts only, no names or ids | |
| `PATCH /attendance/:id` | admin, teacher | any of the create fields | `200` the updated record | `400`, `404` |
| `DELETE /attendance/:id` | admin | none | `200` the deleted record | `400`, `404` |
| `GET /health` | anyone | none | `200 { "status": "ok" }` | `503` MongoDB down |

For a parent, attendance-service asks children-service `GET /children/:childId` with the parent's own
token; children-service answers `403` if the child is not theirs, and that answer is passed on.

### The QR scan

The scan looks up the child in children-service, then applies these rules to **today's** record:

| Today's record | What happens | `action` |
| --- | --- | --- |
| none yet | created as `present`, checked in now | `check-in` |
| marked `absent` | becomes `present`, checked in now | `check-in` |
| present, no check-in time | checked in now | `check-in` |
| checked in, not out | checked out now | `check-out` |
| checked in and out | nothing changes, no live update | `already-complete` |

```json
{
  "action": "check-in",
  "message": "Mariam checked in successfully.",
  "child": { "_id": "665f...", "code": "WWS-0001", "name": "Mariam", "classroom": "Butterflies" },
  "attendance": { "_id": "6b20...", "childId": "665f...", "date": "2026-12-14T...", "status": "present",
                  "checkInTime": "2026-12-14T06:05:00.000Z", "checkOutTime": null }
}
```

**A record:** `childId` (the child's `_id` in children-service), `date`, `status` (`present` or `absent`),
`checkInTime` and `checkOutTime` (`null` until set), `createdAt`, `updatedAt`.

Error shape: `{ "statusCode": 404, "message": "Record not found", "path": "/attendance/...", "timestamp": "..." }`.
Every answer has an `X-Response-Time` header.

### How children-service errors are passed on

| children-service | attendance-service answers |
| --- | --- |
| `404` | `404` `No child found for code "WWS-0001"` (scan) or `Child not found` |
| `400` / `401` / `403` | the same status and message |
| no answer within `CHILDREN_SERVICE_TIMEOUT_MS` | `503` |
| anything else | `502` |

## Live feed (WebSocket, socket.io)

| | |
| --- | --- |
| Address | attendance-service itself, or the API Gateway (it forwards `/socket.io` and the WebSocket upgrade) |
| Login | `io(url, { auth: { token } })`, or an `Authorization: Bearer` header. No valid token: the server sends `error` `{ message: "Please log in first" }` and closes the connection |
| Event | `attendance:update`, with the same body as the scan answer |
| Who gets it | admins and teachers (room `staff`) get every update; a parent (room `parent:<their id>`) gets only their own child's |
| When | after every `check-in` and `check-out` |

```js
import { io } from 'socket.io-client';

const socket = io('http://localhost:4000', { auth: { token }, transports: ['websocket'] });
socket.on('attendance:update', (u) => console.log(u.action, u.child.name));
```

## Environment variables

| Name | children-service | attendance-service |
| --- | --- | --- |
| `PORT` | default `4003` | default `4004` |
| `MONGO_URI` | required, its own database | required, its own database |
| `JWT_SECRET` | required, same as auth-service | required, same as auth-service |
| `FRONTEND_ORIGIN` | websites allowed to call it (default `http://localhost:3000`) | same, also for the live feed |
| `CHILDREN_SERVICE_URL` | | required, where children-service runs, e.g. `http://localhost:4003` |
| `CHILDREN_SERVICE_TIMEOUT_MS` | | how long a scan waits for children-service (default `5000`, `60000` on Render) |
| `TZ` | | e.g. `Africa/Cairo`, so "today" is the nursery's day |
