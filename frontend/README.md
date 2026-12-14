# WWS Nursery frontend (Next.js)

One shared website for the whole team. Every member adds the pages for their own services.

## Run it on your laptop

1. Open a terminal in this `frontend` folder.
2. Copy `.env.example` to `.env.local` (on Windows: `copy .env.example .env.local`).
3. Run `npm install` (first time only).
4. Run `npm run dev`.
5. Open http://localhost:3000 in your browser. You should see the WWS Nursery home page.

## Read these first

- `LAYOUT.md`: how a page is put together and where your files go.
- `DESIGN.md`: colours, fonts and the shared CSS classes.
- http://localhost:3000/styleguide: every shared building block, live.

## Who builds what

Every page already exists as a placeholder, so nobody has to create files or edit the menus. Find your page, open its `page.js`, and replace the whole file with your real page. The placeholder shows the owner, the service and the rendering type (CSR, SSR, SSG or ISR) it should use.

| Folder under `src/app` | Pages |
|---|---|
| `login`, `signup`, `staff`, `admin/requests`, `admin/users`, `page.js` (Home), `about` | Member 1 |
| `attendance-rules`, `admin/children`, `teacher/scan`, `parent/children`, `parent/attendance` | Member 2 |
| `daily-routine`, `teacher/meals`, `teacher/naps`, `parent/day`, `parent/meals` | Member 3 |
| `help`, `announcements`, `teacher/reports`, `teacher/chat`, `parent/reports`, `parent/chat` | Member 4 |
| `learning`, `teacher/activities`, `teacher/lessons`, `teacher/board`, `parent/lessons`, `parent/grades` | Member 5 |

## Rules so we do not get merge conflicts

- Only edit your own pages. Put your own components in `src/features/<your-service>/`, not in `src/components`.
- Shared files (`layout.js`, `Header.js`, `DashboardShell.js`, `globals.css`, `lib/`) are owned by Member 1. If you need a change there, ask first.
- To call a service use `apiFetch('children', '/children')` from `src/lib/api.js`. It adds the login ticket for you.
- Service addresses come from `.env.local`. Never commit `.env.local`.
- ISR pages should show data that is the same for everyone (menus, lesson plans, class summaries), not private data about one parent.
- Work on your own branch, commit from your own GitHub account, and open a pull request into `main`.
