# learning-service

Lesson plans and the children's grades.

- **Owner:** Eyad Amgad (Member 4)
- **Port:** 4010
- **Database:** `learning_db`
- **Stack:** NestJS 12 (ES modules), Mongoose 9, the same as children-service
- **Calls:** children-service `GET /children/:id` (Hala) before a grade is saved or shown
- **Called by:** the pages `teacher/lessons`, `parent/lessons` and `parent/grades`

Copy `.env.example` to `.env`, fill it in, then:

```bash
npm install
npm run start:dev   # http://localhost:4010/health shows {"status":"ok"}
npm test            # no database or children-service needed
npm run lint
npm run build
```

Routes, schemas and the integration: [docs/eyad/README.md](../../docs/eyad/README.md).
