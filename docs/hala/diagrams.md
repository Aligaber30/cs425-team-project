# Diagrams

GitHub draws these automatically from the text.

## 1. The whole system for my part

```mermaid
flowchart LR
  subgraph Browser["Browser (Next.js website)"]
    A["admin/children<br/>CSR"]
    T["teacher/scan<br/>CSR"]
    PC["parent/children<br/>SSR"]
    PA["parent/attendance<br/>ISR + live"]
    R["attendance-rules<br/>SSG"]
  end
  GW["API Gateway :4000<br/>(Shahd)"]
  CS["children-service :4003"]
  AS["attendance-service :4004"]
  CDB[("children-service<br/>database")]
  ADB[("attendance-service<br/>database")]
  US["users-service<br/>(Shahd)"]
  AUTH["auth-service<br/>(Shahd)"]

  A & T & PC & PA -->|"HTTP + login token"| GW
  T & PA <-.->|"WebSocket /socket.io<br/>attendance:update"| GW
  GW --> CS & AS
  AS -->|"GET /children/code/:code<br/>GET /children/:id"| CS
  US -->|"does this parent<br/>still have children?"| CS
  CS --- CDB
  AS --- ADB
  AUTH -.->|"issues the JWT both services check<br/>with the shared JWT_SECRET"| GW
```

## 2. A QR scan and the live update

```mermaid
sequenceDiagram
  actor T as Teacher
  participant W as teacher/scan
  participant G as API Gateway
  participant A as attendance-service
  participant C as children-service
  participant P as parent/attendance
  actor M as Parent

  T->>W: scan or type WWS-0001
  W->>G: POST /attendance/scan {code} + teacher token
  G->>A: forwards
  A->>A: check token and role
  A->>C: GET /children/code/WWS-0001 + teacher token
  C-->>A: the child (name, class, parentId)
  A->>A: today's record: check in, check out or already complete
  A-->>W: {action, message, child, attendance}
  A-)W: attendance:update (room staff)
  A-)P: attendance:update (room parent:<parentId> only)
  P-->>M: "Layla checked in at 8:05 AM."
```

## 3. Who may read a child's attendance

```mermaid
sequenceDiagram
  actor M as Parent
  participant A as attendance-service
  participant C as children-service

  M->>A: GET /attendance/child/:childId + parent token
  A->>C: GET /children/:childId + parent token
  alt the child's parentId is this parent
    C-->>A: 200 the child
    A-->>M: 200 records, newest first
  else someone else's child
    C-->>A: 403
    A-->>M: 403
  end
```

## 4. Scan rules for today's record

```mermaid
stateDiagram-v2
  [*] --> NoRecord
  NoRecord --> CheckedIn: scan (check-in)
  Absent --> CheckedIn: scan (check-in)
  CheckedIn --> PickedUp: scan (check-out)
  PickedUp --> PickedUp: scan (already-complete, no change)
  NoRecord --> Absent: teacher marks absent
```

## 5. How each page is rendered

```mermaid
flowchart TB
  subgraph Build["at build time"]
    R["attendance-rules<br/>SSG: built once"]
  end
  subgraph Background["in the background, at most once a minute"]
    S["parent/attendance top panel<br/>ISR: GET /attendance/summary, counts only"]
  end
  subgraph Server["on the server, every request"]
    PC["parent/children<br/>SSR: login cookie -> children-service with the parent's token"]
  end
  subgraph Client["in the browser"]
    A["admin/children<br/>CSR"]
    T["teacher/scan<br/>CSR + camera + live feed"]
    H["parent/attendance history<br/>loaded with the parent's login + live feed"]
  end
```
