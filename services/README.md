# services

One folder per NestJS microservice. Every service has its own database and its own `.env` (never committed).

| Folder | Port | Owner | What it does |
| --- | --- | --- | --- |
| `api-gateway` | 4000 | Shahd (shared by the team) | the one address the website calls; forwards each request to the right service |
| `auth-service` | 4001 | Shahd (shared by the team) | the shared Authentication Service: login and the JWT |
| `registration-service` | 4011 | Shahd | sign-up requests, admin approval and rejection, resubmission |
| `notifications-service` | 4012 | Shahd | admin notification centre, live admin alert (SSE) |
| `users-service` | 4002 | Shahd (shared by the team) | user accounts |
| `children-service` | 4003 | Hala | children |
| `attendance-service` | 4004 | Hala | check-in and check-out |
| `activities-service` | 4009 | Eyad | what each class is doing now, live classroom board (long polling) |
| `learning-service` | 4010 | Eyad | lesson plans and grades |
| `messaging-service` | 4007 | Saif | parent-teacher chat (live over Socket.IO), sends chat events to webhooks |
| `reports-service` | 4008 | Saif | daily reports and announcements; receives messaging-service's webhooks |
| `_shared-auth` | none | Shahd | the guard files everyone copies (see its README) |

## Set up the database (MongoDB Atlas, free, about 10 minutes)

One free Atlas cluster is enough. Each service uses its own database inside it (`users_db`, `registration_db`, `notifications_db`, and so on; auth-service has none).
Databases and collections are created automatically the first time a service saves something.

1. Go to https://www.mongodb.com/cloud/atlas and sign up (a Google account works).
2. Create a project (for example `wws-nursery`), then **Create a cluster**. Choose the free **M0** tier, any provider, and the region closest to you.
3. **Database Access** (left menu), **Add New Database User**. Choose a username such as `wws_app` and a password with letters and digits only (no `@`, `:` or `/`). Give it the role **Read and write to any database**. Write the password down.
4. **Network Access**, **Add IP Address**, **Allow access from anywhere** (`0.0.0.0/0`). This is needed so your deployed services can connect too.
5. **Database** (left menu), **Connect** on your cluster, **Drivers**. Copy the connection string. It looks like `mongodb+srv://wws_app:<password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority`.
6. Replace `<password>` with your real password and put the database name before the `?`:
   - users-service: `...mongodb.net/users_db?retryWrites=true&w=majority`
   - registration-service: `...mongodb.net/registration_db?retryWrites=true&w=majority`
   - notifications-service: `...mongodb.net/notifications_db?retryWrites=true&w=majority`
   - auth-service has no database, so it needs no `MONGO_URI`
7. In each service folder copy `.env.example` to `.env` and paste the string into `MONGO_URI`.
8. Make two secrets and put the **same** values in every service's `.env` file. In a terminal run this twice and use one result for `JWT_SECRET` and the other for `INTERNAL_API_KEY`:

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

9. Start users-service (`npm run start:dev`). It must print `users-service is running on http://localhost:4002` with no red error. Then run `npm run seed:admin` once. It prints `Admin ... created.`
10. In Atlas, **Browse Collections** should now show `users_db` with a `users` collection that holds your admin.
11. Start registration-service, notifications-service and auth-service in more terminals (users-service must already run), then `api-gateway` (`npm run start:dev` in `services/api-gateway`), then the frontend (`npm run dev` in `frontend`). Log in at http://localhost:3000/login with the admin email and password from `.env`.

**If you see `querySrv ECONNREFUSED`:** your internet or DNS blocks the short `mongodb+srv://` address (this happens on some Egyptian networks).
In Atlas, **Connect**, **Drivers**, turn **Legacy URI String** on and copy the long `mongodb://...` string instead. Put the database name right after the last `/`
and before the `?`, for example `.../users_db?ssl=true&replicaSet=...`. It works the same way.

If a service cannot connect, the usual causes are a wrong password in the string, a missing `0.0.0.0/0` rule in Network Access,
or a special character in the password.

Never commit a `.env` file. The repository is public.
