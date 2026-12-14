# Frontend layout guide (read this before you build a page)

Goal: every page from every member looks and behaves like one product. `DESIGN.md` says
what the colours and classes are. This file says **where things go and how a page is put together.**
See every building block live at http://localhost:3000/styleguide.

## 1. Anatomy of a page

```
┌─────────────────────────────────────────────────┐
│ Header: logo, menu, login / logout              │  shared, do not edit
├───────────┬─────────────────────────────────────┤
│ Sidebar   │ PageHeader: title, subtitle, buttons│
│ (one per  │ StatTile row (optional)             │
│  role)    │ Panel "Today"                       │
│           │   AsyncView: loading / empty / error│
│ shared    │   ...your content...                │
├───────────┴─────────────────────────────────────┤
│ Footer: public links                            │  shared, do not edit
└─────────────────────────────────────────────────┘
```
Dashboard pages (`/admin/...`, `/teacher/...`, `/parent/...`) already get the header, sidebar and
footer. You only build what goes in the right-hand column. Public pages (`/staff`, `/help`...)
use `<section className="sec"><div className="wrap">...</div></section>`.

## 2. Where files go

```
src/app/<route>/page.js          thin: picks the rendering mode, renders one feature component
src/features/<your-service>/     YOUR code: page components, small components, api helpers
src/components/ui/               shared kit (PageHeader, Panel, StatTile, States, AsyncView, FormField)
src/components/                  shared shell (Header, Footer, DashboardShell). Shahd owns these
src/lib/                         api.js, auth.js, config.js, navItems.js, useFetch.js
```
`page.js` stays tiny. Example (`src/app/teacher/meals/page.js`):
```js
import MealsPage from '@/features/meals/MealsPage';
export default function Page() { return <MealsPage />; }
```
Start from `src/features/_example/ExamplePage.js`: copy it into your feature folder and edit it.

## 3. Build a page in five steps

1. Open your placeholder `page.js` and keep its rendering line (`dynamic`, `revalidate` or `'use client'`).
2. Create `src/features/<your-service>/<Name>Page.js` and render it from `page.js`.
3. Start with `<PageHeader title="..." subtitle="..." />`.
4. Load data with `useFetch(service, path)` and wrap the result in `<AsyncView>`.
5. Put content in `<Panel>`s, numbers in `<StatTile>`s, lists in `<table className="table">`.

## 4. Every page that loads data handles three states

| State | What the user sees | How |
|---|---|---|
| Loading | spinner | `<LoadingState />` |
| Empty | a friendly sentence and, if possible, a button to fix it | `<EmptyState title text action />` |
| Error | what went wrong + "Try again" | `<ErrorState message onRetry />` |

`<AsyncView>` does all three for you. A blank page or raw `undefined` is a bug.

## 5. Rendering mode snippets

```js
// CSR (client): put 'use client' at the top and use useFetch.
// SSR: always fresh from the server, and it can see who is logged in (see below).
export const dynamic = 'force-dynamic';
const session = await getServerSession();            // from '@/lib/server', null when logged out
if (!session) redirect('/login');                     // redirect from 'next/navigation'
const rows = await serverFetch('children', '/children');   // sends the user's token for you
// ISR: rebuilt every 60 seconds, same data for everyone.
export const revalidate = 60;
const res = await fetch(`${SERVICE_URLS.meals}/menu`, { next: { revalidate: 60 } });
// SSG: no fetch and no export, the page is built once.
```
**Logged-in data on SSR pages.** The login token is kept in the browser (`localStorage`) for
client pages and ALSO in an HTTP-only cookie (`wws_token`), which login sets and log out removes.
A server page reads it with `getServerSession()` and calls a service with `serverFetch(service, path)`
(both in `@/lib/server`, a working example is `src/app/admin/requests/page.js`). Rules:
- Use them only in server files (no `'use client'`).
- Check the role yourself (`session.userRole`) and `redirect('/login')` when it is wrong. The service
  checks the token too, so a wrong or expired token gives you a 401 or 403 error to handle.
- A client component can show the data from the server: pass it as a prop, and give it to
  `useFetch(service, path, { initialData })` so the table is not empty on the first paint.
- Someone who logged in before this cookie existed must log in once more.

## 6. Forms

Use `<FormField label="..." error={...} />` for every input, one `form-error-box` for a failed
submit and one `form-success-box` for success. Disable the submit button while sending.

## 7. Definition of done (check before you open a pull request)

- [ ] Looks right at 390px wide (phone) and at desktop width.
- [ ] You can reach and use every control with the keyboard (Tab, Enter).
- [ ] Loading, empty and error states exist.
- [ ] No new colours, fonts or emoji. Only classes and variables from `DESIGN.md`.
- [ ] No `.env` or `.env.local` in your commit.
- [ ] Pull request has a screenshot of your page on a phone and on desktop.

## 8. Do / Don't

- Do change only files in your own `src/features/<service>/` and your own `page.js` files.
- Don't edit `Header`, `Footer`, `DashboardShell`, `globals.css` or `lib/` yourself. Ask Shahd.
- Don't copy page layouts from the old Express/React project. Rebuild them with the kit above.
- Don't write `style={{...}}` colours in your pages. Use classes.
