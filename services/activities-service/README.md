# activities-service

What each class is doing now. Feeds the live classroom board (`teacher/board`) with HTTP long polling.

- **Owner:** Eyad Amgad (Member 4)
- **Port:** 4009
- **Database:** `activities_db`
- **Stack:** NestJS 12 (ES modules), Mongoose 9, the same as children-service
- **Called by:** the pages `teacher/activities` and `teacher/board`

Copy `.env.example` to `.env`, fill it in, then:

```bash
npm install
npm run start:dev   # http://localhost:4009/health shows {"status":"ok"}
npm test            # no database needed
npm run lint
npm run build
```

Routes, schema and the board's event flow: [docs/eyad/README.md](../../docs/eyad/README.md).
