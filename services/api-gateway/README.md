# api-gateway

The **API Gateway** of the team project: NestJS on **port 4000**. The website talks to this one address only.
The gateway looks at the first part of each address and forwards the request, unchanged, to the right microservice
(for example `/children/...` goes to children-service). It has no database and no business logic.

Shared by the whole team, so it is not counted as anyone's own service. Started by Shahd.

## What it does

| Job | How |
| --- | --- |
| One address for the website | forwards by address prefix (see `src/gateway/routes.ts`), keeping method, path, query, body and the login header |
| Live streams (SSE) | forwarded piece by piece with no time limit, so the admin alert works through the gateway |
| Live feed (Socket.IO / WebSocket) | `/socket.io` goes to attendance-service: WebSocket upgrades and the long-polling fallback are forwarded, with no time limit and no rate limit. The browser connects with `io('http://localhost:4000', { auth: { token } })` |
| Keeps internal routes private | every address starting with `/internal` answers 404 and never reaches a service |
| One set of CORS headers | the gateway answers the browser's CORS check; the services' own CORS headers are dropped |
| Request id | gives each request an `x-request-id` and passes it on, so one request can be followed across services |
| Rate limit | 600 requests a minute per visitor address (answer 429); health checks and streams are not counted |
| Clear errors | `502` when a service is down, `504` when it takes too long, in the same shape as the services |
| Status page | `GET /health` asks every service for its `/health` and lists which are up; `GET /` shows the routes |

Login is still checked **inside each service** (with the shared `JWT_SECRET`), so a service stays safe even if it is called directly.

## Addresses and services

| Address starts with | Goes to | Environment variable (default) |
| --- | --- | --- |
| `/auth` | auth-service | `AUTH_SERVICE_URL` (http://localhost:4001) |
| `/users` | users-service | `USERS_SERVICE_URL` (http://localhost:4002) |
| `/registrations` | registration-service | `REGISTRATION_SERVICE_URL` (http://localhost:4011) |
| `/notifications` | notifications-service | `NOTIFICATIONS_SERVICE_URL` (http://localhost:4012) |
| `/children` | children-service | `CHILDREN_SERVICE_URL` (http://localhost:4003) |
| `/attendance` and `/socket.io` | attendance-service | `ATTENDANCE_SERVICE_URL` (http://localhost:4004) |
| `/meals` | meals-service | `MEALS_SERVICE_URL` (http://localhost:4005) |
| `/naps` | naps-service | `NAPS_SERVICE_URL` (http://localhost:4006) |
| `/messages` | messaging-service | `MESSAGING_SERVICE_URL` (http://localhost:4007) |
| `/reports` | reports-service | `REPORTS_SERVICE_URL` (http://localhost:4008) |
| `/activities` | activities-service | `ACTIVITIES_SERVICE_URL` (http://localhost:4009) |
| `/lessons` and `/grades` | learning-service | `LEARNING_SERVICE_URL` (http://localhost:4010) |

### Plug in your service (teammates, 2 minutes)

1. Open `src/gateway/routes.ts`.
2. Change the `prefixes` of your line to the first part of your service's addresses (for example your controller is `@Controller('attendance')`, so the prefix is `/attendance`). Or add a new line.
3. Run the gateway. Nothing else changes: the website calls `http://localhost:4000/attendance/...`.

## Run it

```
cd services/api-gateway
npm install
copy .env.example .env      (optional: every value has a default for a laptop)
npm run start:dev
```

You should see `api-gateway is running on http://localhost:4000`. Open http://localhost:4000/health to see which services are up.

Then point the website at it: in `frontend/.env.local` set `NEXT_PUBLIC_API_URL=http://localhost:4000`.

## NestJS building blocks used

- **Modules:** `AppModule`, `GatewayModule`. **Controller:** `GatewayController` (`/` and `/health`).
- **Provider and dependency injection:** `GatewayService` (builds the forwarding rules from `ConfigService`, decides which service gets a request, checks service health).
- **Middleware:** `RequestIdMiddleware`, plus the forwarding and rate-limit handlers registered in `setup-app.ts`.
- **Exception filter:** `AllExceptionsFilter` (one error shape everywhere).
- **Config:** `@nestjs/config` (`ConfigModule`, `ConfigService`). **Lifecycle:** `enableShutdownHooks`.

## Tests

```
npm run test:e2e
```

Fourteen HTTP tests use a stand-in service and cover forwarding (path, query, body, login header), service errors passed through,
request ids, internal routes blocked, `502` for a service that is down, the CORS rule, the live stream arriving piece by piece, the Socket.IO live feed over WebSocket and long polling (`test/live-feed.e2e-spec.ts`),
the health page and the rate limit.
