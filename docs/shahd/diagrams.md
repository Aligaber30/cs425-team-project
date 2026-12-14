# Diagrams

GitHub draws these automatically from the text.

## 1. The whole system for my part

```mermaid
flowchart LR
  B[Browser<br/>Next.js website] -->|login, sign-up, requests| A[auth-service<br/>port 4001]
  B -->|users, public staff list| U[users-service<br/>port 4002]
  A -->|x-internal-key| U
  A --> ADB[(auth_db<br/>sign-up requests)]
  U --> UDB[(users_db<br/>accounts + bcrypt hashes)]
  A -. live alert, SSE .-> B
  O[Other members' services<br/>children, attendance, ...] -->|check the JWT with the shared secret| A
```

## 2. Sign-up and approval

```mermaid
sequenceDiagram
  actor P as Parent or teacher
  participant W as Website
  participant A as auth-service
  participant U as users-service
  actor D as Admin
  P->>W: fill in the sign-up form
  W->>A: POST /auth/register
  A->>U: GET /internal/users/exists
  U-->>A: not found
  A-->>W: 201 saved as pending
  A-->>D: live alert request.created
  D->>A: PATCH /auth/requests/:id/approve
  A->>U: POST /internal/users (password hash)
  U-->>A: account created
  A-->>D: live alert request.updated
```

## 3. Login and the token

```mermaid
sequenceDiagram
  actor P as User
  participant W as Website
  participant A as auth-service
  participant U as users-service
  P->>W: email and password
  W->>A: POST /auth/login
  A->>U: POST /internal/users/verify
  U-->>A: user, or 401
  A-->>W: JWT and user
  W->>W: keep the token (browser storage and an HTTP-only cookie)
  W->>A: later calls with Authorization: Bearer token
```

## 4. How each page is rendered

```mermaid
flowchart TB
  subgraph CSR[CSR: built in the browser]
    L[/login/] --- S[/signup/] --- AU[/admin/users/]
  end
  subgraph SSR[SSR: built on the server for each visit]
    AR[/admin/requests/<br/>reads the login cookie]
  end
  subgraph ISR[ISR: built once, rebuilt every 60 seconds]
    ST[/staff/<br/>teachers and classrooms]
  end
  subgraph SSG[SSG: built once when the site is built]
    AB[/about/]
  end
```
