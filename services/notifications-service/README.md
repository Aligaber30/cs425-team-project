# notifications-service

Port **4012**, database **`notifications_db`**. Owner: Shahd (own service 2 of 2, with `registration-service`).

The admins' notification centre of WWS Nursery. Whenever a sign-up request is created, approved, rejected or sent again,
`registration-service` reports it here. This service saves it, keeps an unread count per admin, and pushes it live to every
open admin page with **Server-Sent Events (SSE)**. If an admin's connection dropped, the notifications they missed are replayed
(`Last-Event-ID`). For an approved parent it also asks Hala's `children-service` whether the parent has a child yet.

Full documentation (endpoints, schema, events, NestJS building blocks, integration): `docs/shahd/README.md`.

## Run

```
copy .env.example .env      (fill in MONGO_URI with the database name notifications_db, JWT_SECRET, INTERNAL_API_KEY)
npm install
npm run start:dev           (prints: notifications-service is running on http://localhost:4012)
```

`JWT_SECRET` and `INTERNAL_API_KEY` must match every other service. Swagger: http://localhost:4012/docs, health: http://localhost:4012/health.

## Test

```
npm run test:e2e            (11 tests, no database needed: an in-memory stand-in is used)
```
