# Documentation: Shahd Eldaly (Member 1)

My part of the CS425 team project: `auth-service`, `users-service`, a live admin alert, and the pages for login,
sign-up, staff, About, and the admin pages for requests and users. I also built the shared page layout the team uses.

| File | What is in it |
| --- | --- |
| [auth-and-users-design.md](auth-and-users-design.md) | why two services, the flow, the live alert, SSR and the login cookie, NestJS building blocks, tests |
| [api-reference.md](api-reference.md) | every route of both services with who may call it, inputs, answers and errors |
| [diagrams.md](diagrams.md) | system diagram, sign-up and login sequences, how each page is rendered |
| [screenshots.md](screenshots.md) | the pages as they look, desktop and phone |

How to run everything: `services/README.md` (database steps) and the README inside each service.
Rules the team follows for the shared layout: `frontend/LAYOUT.md`.

## What I was asked to build, and where it is

| Requirement | Where |
| --- | --- |
| At least 2 NestJS microservices | `services/auth-service`, `services/users-service` |
| One real-time feature, different from teammates | live admin alert with Server-Sent Events (`GET /auth/requests/stream`) |
| CSR, SSR, SSG and ISR pages | `/login` `/signup` `/admin/users` (CSR), `/admin/requests` (SSR), `/about` (SSG), `/staff` (ISR) |
| NestJS building blocks | table in each service README, summary in the design document |
| Tests | `npm run test:e2e` in each service (16 and 16 tests) |
