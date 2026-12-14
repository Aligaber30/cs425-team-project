# Screenshots

Taken from the built website (production build) with sample names, running against a stand-in for the services.
Each one shows the rendering type of the page.

## Sign-up and login (CSR)

| Sign-up form | Login form |
| --- | --- |
| ![Sign-up form](screenshots/01-signup.png) | ![Login form](screenshots/02-login.png) |

## Admin pages

**Sign-up requests (SSR).** The server fills the table before the page reaches the browser. The green "Live alerts on" badge
shows the live stream is connected. The message at the bottom right appeared the moment a new request arrived, with no refresh.

![Sign-up requests with a live alert](screenshots/03-admin-requests-live-alert.png)

**Users (CSR).** List with a role filter, add user, and delete with a confirmation step. The admin's own row cannot be deleted.

![Users list](screenshots/04-admin-users.png)

## Public pages

**Our staff (ISR).** Built once and rebuilt in the background about once a minute. It shows only names and classrooms.

![Our staff](screenshots/05-staff-isr.png)

**About (SSG).** Built once when the site is built. (The map box is empty in this picture because the computer that took it
could not reach Google Maps.)

![About](screenshots/06-about-ssg.png)

## On a phone (390 pixels wide)

| Our staff | Login |
| --- | --- |
| ![Our staff on a phone](screenshots/07-staff-phone.png) | ![Login on a phone](screenshots/08-login-phone.png) |

## Still to add by hand

- The Swagger page at `http://localhost:4001/docs` and `http://localhost:4002/docs`.
- The MongoDB Atlas collections (`auth_db` and `users_db`), after the final deployment.
- The live website address, after the final deployment.
