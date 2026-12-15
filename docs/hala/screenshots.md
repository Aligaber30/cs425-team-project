# Screenshots

Taken from the production build of the website (`npm run build` then `npm start`) running against the real
children-service and attendance-service on MongoDB Atlas. The children and records in them were test data
created for the screenshots and deleted afterwards. Each caption names the page's rendering method.

## Teacher: QR attendance (CSR + live feed)

A scan of Yusuf's code: the green box confirms the check-in, the stat tiles and today's list update, and the
dark message at the bottom right is the live update that every teacher's screen receives. The green
"Live updates on" badge shows the WebSocket connection is open.

![Teacher QR scan with live update](screenshots/03-teacher-scan-csr-live.png)

## Parent: attendance (ISR + live feed)

"The nursery today" is the ISR part: counts for the whole nursery, rebuilt at most once a minute, with the
time it was built. Below it, the parent picks a child and sees that child's history. While the page was open
a teacher checked Omar out, and "Omar was picked up at 11:11 PM." appeared without a refresh.

![Parent attendance](screenshots/06-parent-attendance-isr-live.png)

## Admin: children (CSR)

Search, filter by class, add, edit and delete children. Each row can open the child's QR card. The parent
column shows the parent's name from users-service; here it says "Unknown parent" because the test parents were
not real accounts.

![Admin children](screenshots/01-admin-children-csr.png)

The QR card, ready to print and give to the family. The code inside is what the teacher scans.

![QR card](screenshots/02-admin-child-qr-card.png)

## Parent: my children (SSR)

Built on the server for each request with the parent's own login: only this parent's children, each with
their QR card.

![Parent children](screenshots/04-parent-children-ssr.png)

## Attendance rules (SSG)

Plain text, the same for everyone, built once.

![Attendance rules](screenshots/05-attendance-rules-ssg.png)

## On a phone (390 px wide)

| Teacher scan | Parent attendance |
| --- | --- |
| ![Teacher scan on a phone](screenshots/07-teacher-scan-phone.png) | ![Parent attendance on a phone](screenshots/08-parent-attendance-phone.png) |
