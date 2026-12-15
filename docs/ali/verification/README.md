# Verification scripts (Ali: meals-service and naps-service)

These scripts check the two services against the **running application**, the way a person would: real browsers for the
real-time page, real HTTP calls through the API Gateway for the integration. They are not unit tests and they are not part
of any service; the services' own tests are `npm test` and `npm run test:e2e` in each service folder.

| Script | What it checks | Needs |
| --- | --- | --- |
| `realtime-check.mjs` | A teacher and two parents in three browser windows: a meal or a nap the teacher saves reaches the parent within 5 seconds (5 trials), a corrected meal is replaced, a deleted meal disappears, nothing is shown twice, a parent sees only their own children, request volume | The whole stack, Chrome |
| `realtime-resilience-check.mjs` | A hidden tab stops polling and a shown tab resumes at once, a slow service never gets more than one request in flight, a lost connection shows "Connection lost, retrying" and recovers, a service that is down shows the loading and then the error state with "Try again" | The whole stack, Chrome. **Stops and starts naps-service** |
| `integration-check.mjs` | children-service integration (existing, missing and other families' children, children-service down), API Gateway routing and error propagation (also with meals-service down), shared JWT and roles (expired, forged, edited and garbage tokens) | The whole stack. **Stops and starts children-service and meals-service** |

The scripts that stop services use `netstat` and `taskkill`, so they are written for Windows, and they restart the service
with `node dist/main` (build it first). Run them on a test machine, never against deployed services.

## How to run

1. Start everything as in point 10 of `../README.md` and create the demo accounts used by the scripts:
   admin `admin@demo.local`, teacher `noor@demo.local` ("Miss Noor"), parents `mona@demo.local` (two children, Lina in
   Sunflowers and Omar) and `sara@demo.local` (one child, Yara in Daisies). Passwords: `Demo-Admin-123`,
   `Demo-Teacher-123`, `Demo-Parent-123`. Use an empty meals and naps database.
2. In this folder: `npm install` (only `playwright-core`; it uses the Chrome you already have, set `CHROME_PATH` if it is
   not in the default place).
3. `npm run realtime`, then `npm run realtime:resilience`, then
   `JWT_SECRET=<the secret from the services' .env> npm run integration`.

Each check prints `PASS` or `FAIL` with the measured value, and the last line is the count. `WEBSITE_URL` and `GATEWAY_URL`
can point somewhere other than `http://localhost:3000` and `http://localhost:4000`.
