# messaging-service

The parent-teacher chat of the nursery. Each child has one conversation: the child's parent on one side,
the teachers of the child's class on the other. New messages reach open pages at once (Socket.IO), and
every chat event is sent to webhook subscribers, such as reports-service, signed and retried.

- **Owner:** Saif (Member 5)
- **Port:** 4007
- **Stack:** NestJS 12 (ES modules), Mongoose 9, Socket.IO, MongoDB Atlas (its own database, `messaging_db`)
- **Calls:** children-service (Hala) `GET /children/:id`, `/children/parent/:parentId` and `/children/classroom/:classroom`
  to learn whose child it is and their class; users-service (Shahd) `GET /users/:id` to learn a teacher's class
- **Called by:** the frontend pages `parent/chat`, `teacher/chat` and `admin/webhooks`
- **Sends to:** every webhook an admin adds (reports-service `POST /webhooks/messaging` in this project)
- **Swagger:** http://localhost:4007/docs

## Routes and who may call them

Every route except `/health` needs a login token from auth-service: `Authorization: Bearer <token>`.

| Method and path | What it does | admin | teacher | parent |
| --- | --- | --- | --- | --- |
| `GET /messages/threads` | my conversations, newest first, with unread counts | all | own class | own children |
| `GET /messages/unread` | how many messages I have not read | no | yes | yes |
| `GET /messages/child/:childId?before=&limit=` | a page of one child's messages, oldest first | yes | own class | own child |
| `POST /messages/child/:childId` | send a message `{ "text": "..." }` | no | own class | own child |
| `PATCH /messages/child/:childId/read` | mark the conversation as read for my side | no | own class | own child |
| `GET /messages/webhooks` | list webhooks (the secret is never shown again, only `…last4`) | yes | no | no |
| `POST /messages/webhooks` | add a webhook; answers with its secret once | yes | no | no |
| `PATCH /messages/webhooks/:id` | change url, events, description or `active` | yes | no | no |
| `DELETE /messages/webhooks/:id` | delete a webhook and its deliveries | yes | no | no |
| `POST /messages/webhooks/:id/ping` | send a test event `ping` | yes | no | no |
| `GET /messages/webhooks/:id/deliveries?limit=` | the last deliveries, with every try | yes | no | no |
| `POST /messages/webhooks/deliveries/:deliveryId/redeliver` | send a failed delivery again | yes | no | no |
| `GET /health` | `{ "status": "ok" }` when MongoDB answers | open | | |

**Send a message**

```http
POST /messages/child/6b24618b7da18dd95ffcbe49
Authorization: Bearer <parent token>
Content-Type: application/json

{ "text": "Good morning, did Omar eat his breakfast?" }
```

```json
{
  "_id": "6b2498c1d0f3b7a3c4e1a001",
  "childId": "6b24618b7da18dd95ffcbe49",
  "senderId": "6b2460e7c2c59ff22207e011",
  "senderName": "Salma ahmed",
  "senderRole": "parent",
  "text": "Good morning, did Omar eat his breakfast?",
  "createdAt": "2026-12-18T07:15:02.410Z",
  "updatedAt": "2026-12-18T07:15:02.410Z"
}
```

**Add a webhook**

```http
POST /messages/webhooks
Authorization: Bearer <admin token>

{ "url": "http://localhost:4008/webhooks/messaging", "events": ["message.created"], "description": "Daily reports" }
```

```json
{
  "_id": "6b249a10d0f3b7a3c4e1a0f0",
  "url": "http://localhost:4008/webhooks/messaging",
  "events": ["message.created"],
  "active": true,
  "description": "Daily reports",
  "secretHint": "…9a2e",
  "createdBy": "6b2460e7c2c59ff22207e001",
  "createdAt": "2026-12-18T02:40:16.120Z",
  "updatedAt": "2026-12-18T02:40:16.120Z",
  "secret": "whsec_… (48 hex characters, shown only this once)"
}
```

**Errors** have one shape: `{ "statusCode": 403, "message": "..." }`.

| Status | When |
| --- | --- |
| 400 | invalid body or query, a malformed id, an empty or too long message (1000 characters at most), a PATCH with nothing to change, a ping or redeliver to a switched-off webhook, a redeliver of a delivery that has not failed |
| 401 | no token, a wrong or expired token |
| 403 | the role may not call the route, another family's child, or a child of another class |
| 404 | no such child, webhook or delivery |
| 502 / 503 | children-service or users-service answered with an error / did not answer in time |

## Live chat (Socket.IO)

The browser connects through the API Gateway: `io('http://localhost:4000', { path: '/messages/socket.io', auth: { token } })`.
The server puts each connection in one room, chosen from the token, never by the browser:
a parent in `parent:<id>`, a teacher in `class:<their class>`, an admin in `admins`.

| Event (server to browser) | Data |
| --- | --- |
| `message:new` | `{ childId, childName, classroom, message }` (the saved message) |
| `conversation:read` | `{ childId, by: "parent" or "teacher" }` |
| `chat:error` | `{ message }`, then the socket is closed (bad or missing token) |

## Webhooks (the real-time method between services)

| Event | Data (the message text is never sent) |
| --- | --- |
| `message.created` | `{ messageId, childId, childName, classroom, senderRole, sentAt }` |
| `conversation.read` | `{ childId, childName, classroom, readBy: "parent" or "teacher", readAt }` |
| `ping` | `{ message: "Hello from messaging-service" }` |

Each event is saved as a delivery in MongoDB first, then sent by a background sender, so nothing is
lost if the service restarts. Each request carries:

| Header | Value |
| --- | --- |
| `X-Webhook-Id` | the event id `evt_<24 hex>`, the same on every try (subscribers use it to skip duplicates) |
| `X-Webhook-Event` | `message.created`, `conversation.read` or `ping` |
| `X-Webhook-Timestamp` | Unix seconds when the request was signed |
| `X-Webhook-Signature` | `sha256=` + HMAC-SHA256(secret, `"<timestamp>.<raw body>"`) in hex |
| `X-Webhook-Attempt` | 1 to 4 |

A 2xx answer within 5 seconds is a success. Anything else is tried again after 5 s, 30 s and 2 min
(4 tries in all), then the delivery is `failed` and an admin can send it again from `admin/webhooks`.
Redirects are not followed. Deliveries are removed after 30 days.

## Environment variables

| Name | Needed | Meaning |
| --- | --- | --- |
| `PORT` | no (4007) | port to listen on |
| `MONGO_URI` | yes | MongoDB connection string with the database `messaging_db` |
| `JWT_SECRET` | yes | the same secret auth-service signs tokens with |
| `FRONTEND_ORIGIN` | no | websites allowed to call from a browser, comma separated |
| `CHILDREN_SERVICE_URL`, `USERS_SERVICE_URL` | yes | Hala's and Shahd's services |
| `CHILDREN_SERVICE_TIMEOUT_MS`, `USERS_SERVICE_TIMEOUT_MS` | no (5000) | how long to wait for them |
| `WEBHOOK_RETRY_DELAYS_MS` | no (`5000,30000,120000`) | waits between tries |
| `WEBHOOK_TIMEOUT_MS` | no (5000) | how long to wait for a subscriber |
| `WEBHOOK_POLL_MS` | no (1000) | how often the sender looks for due deliveries |

## Run it

```bash
cd services/messaging-service
npm install
cp .env.example .env    # fill in MONGO_URI and JWT_SECRET
npm run start:dev       # http://localhost:4007, Swagger on /docs
```

## Tests

```bash
npm test        # 55 tests: unit tests and e2e tests with an in-memory database and fake team services
npm run lint
```

The webhook e2e tests start a real HTTP subscriber and check the signature, the retries, the failure
after 4 tries, redeliver, and that a switched-off webhook gets nothing.

## Folder layout

```
src/
  main.ts                  starts Nest, Swagger and the Socket.IO adapter
  common/                  guards, ValidationPipe, LoggingInterceptor, AllExceptionsFilter, RequestIdMiddleware
  clients/                 children-service and users-service calls
  messages/                REST routes, ChatGateway (Socket.IO), schemas and DTOs
  webhooks/                webhook routes, WebhookSender (the queue), signature, schemas and DTOs
  health/                  GET /health
test/                      e2e tests and their helpers
```
