# DevOps Incident Tracker

[![CI](https://github.com/gaganguddi/devops-incident-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/gaganguddi/devops-incident-tracker/actions/workflows/ci.yml)

A full-stack MERN application that gives a DevOps team one place to **report, assign, track and resolve production incidents**, with a full audit timeline for every incident.

> **Live demo:** https://devops-incident-tracker.vercel.app · **API:** https://incident-tracker-api-nuh2.onrender.com/api/health
>
> The API runs on Render's free plan, so the first request after a quiet period can take about 50 seconds while it wakes up.
> **Demo logins** (password `Demo@12345`): `admin@demo.com` (admin) · `priya@demo.com` (member)

![Dashboard](docs/screenshots/dashboard.png)

---

## 1. The problem

Small engineering teams often track outages in chat threads or spreadsheets. Incidents get lost, nobody is sure who owns them, there is no record of what was done, and there is no quick answer to "what is broken right now?".

The Incident Tracker fixes this with team accounts, a single incident list, a clear status workflow, an activity timeline for every incident, and a dashboard that shows the current situation at a glance.

## 2. Features

| Area | What it does |
|---|---|
| **Accounts and roles** | Sign up and log in (JWT). Passwords are hashed with bcrypt. The first account becomes **admin**; others are **members**. |
| **Report incidents** | Title, affected service, severity (Low / Medium / High / Critical), assignee (a real team member), description. The reporter is recorded automatically. |
| **Status workflow** | Open → In Progress → Resolved, with Reopen. Invalid moves (e.g. Resolved → In Progress) are refused by the API with `409 Conflict`. `resolvedAt` is kept in step automatically. |
| **Activity timeline** | Every incident has a history: created, status changes, severity changes, (re)assignments, edits and **team comments**, each with who and when. |
| **Incident detail page** | Description, details panel, time open / time to resolve, timeline, comment box, and one-click actions. |
| **Permissions** | Anyone on the team can update incidents. Only an **admin** or the **original reporter** can delete one (`403` otherwise). |
| **Find things fast** | Search across title, service and assignee name; filter by status, severity and assignee (*me* / *unassigned*); sort; paginate. |
| **Dashboard** | Total, open, in progress, resolved, active critical, **assigned to me**, and average time to resolve, computed in a single MongoDB aggregation. |
| **Auto-refresh** | The list and dashboard refresh every 30 seconds while the tab is visible, so new incidents appear without reloading. |
| **Security** | helmet security headers, rate limiting (strict on login), input validation that rejects unknown fields, regex-safe search, no stack traces leaked to clients. |
| **DevOps** | Dockerfiles + docker-compose (one command runs everything), GitHub Actions CI, health checks, graceful shutdown, Render blueprint. |

**Main workflow:** an engineer logs in → clicks **Report incident** and assigns it to a teammate → it appears as **Open** on everyone's dashboard within 30 seconds → the assignee clicks **Start work**, posts updates as comments → clicks **Resolve** → the timeline shows the whole story, and the dashboard updates the average time to resolve.

## 3. Technologies

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, Vite 8, plain CSS (no UI library) |
| Backend | Node.js 22, Express 5, Mongoose 9 |
| Auth and security | JSON Web Tokens (jsonwebtoken), bcryptjs, helmet, express-rate-limit |
| Database | MongoDB Atlas (MongoDB 8) |
| Testing | Node.js built-in test runner, Supertest, mongodb-memory-server |
| DevOps | Docker, docker-compose, nginx, GitHub Actions |
| Hosting | Vercel (frontend), Render (API), MongoDB Atlas (database) |
| AI tooling | Code0 VS Code extension |

## 4. Architecture

```mermaid
flowchart LR
  U[User's browser] -->|HTTPS| W[React app<br/>Vercel / nginx]
  W -->|REST + JSON<br/>Bearer token| A[Express API<br/>Render / Docker]
  A -->|Mongoose| D[(MongoDB Atlas)]

  subgraph API [Inside the Express API]
    direction LR
    M1[helmet, CORS,<br/>rate limit] --> R[Routes] --> M2[requireAuth<br/>validators] --> C[Controllers] --> S[activityService] --> MD[Models:<br/>User, Incident, Activity]
    C -.errors.-> E[errorHandler<br/>JSON errors]
  end
```

### Data model

| Collection | Key fields |
|---|---|
| `users` | `name`, `email` (unique), `password` (bcrypt hash, never returned), `role` (`admin` / `member`) |
| `incidents` | `title`, `service`, `severity`, `status`, `description`, `assignee` → User, `reportedBy` → User, `resolvedAt`, timestamps |
| `activities` | `incident` → Incident, `actor` → User, `type` (created / status_changed / severity_changed / assigned / edited / comment), `from`, `to`, `message`, `createdAt` |

The timeline lives in its own collection (not inside the incident), so incidents stay small and timelines can grow without limit. Indexes cover every list filter and the timeline query.

### Project structure

```
devops-incident-tracker/
├── server/                         Express REST API
│   ├── src/
│   │   ├── app.js                  Middleware order: helmet → CORS → JSON → logging → rate limit → routes → errors
│   │   ├── server.js               Load .env, check JWT_SECRET, connect DB, listen, graceful shutdown
│   │   ├── config/db.js            MongoDB connection
│   │   ├── constants/incident.js   Severities, statuses, allowed transitions, roles, activity types
│   │   ├── models/                 User (password hashing), Incident (resolvedAt hook), Activity
│   │   ├── middleware/             requireAuth, validateBody + validators, validateObjectId, rateLimiters, errorHandler
│   │   ├── controllers/            auth, users, incidents, activity
│   │   ├── services/activityService.js   Works out what changed and writes timeline entries
│   │   ├── routes/                 URL → middleware → controller
│   │   └── utils/                  ApiError, token (sign / verify JWT)
│   ├── scripts/seed.js             Demo users, incidents and timelines
│   ├── tests/                      35 API tests (auth, incidents, timeline)
│   └── Dockerfile
├── client/                         React app
│   ├── src/
│   │   ├── api/client.js           Every API call; adds the token; logs out on 401
│   │   ├── auth/AuthContext.jsx    Who is logged in, login / register / logout
│   │   ├── pages/                  Auth, Incidents (dashboard), IncidentDetail, NewIncident, EditIncident
│   │   ├── components/             Table, Filters, StatsCards, IncidentForm, Timeline, ProtectedRoute, …
│   │   ├── hooks/                  useDebounce, useUsers
│   │   └── utils/                  validation, formatting, permissions
│   ├── nginx.conf + Dockerfile     Production container: static files + /api proxy
│   └── vercel.json                 SPA routing on Vercel
├── docker-compose.yml              mongo + api + web
├── .github/workflows/ci.yml        Tests, build and Docker images on every push
├── render.yaml                     Render deployment blueprint
└── design/                         Original UI mockups and architecture sketch
```

### Key design decisions

- **Validation twice, on purpose.** Forms check input for instant feedback, but the API re-checks everything and rejects unknown fields (so a client cannot set `reportedBy` or `role`).
- **Business rules live in one place.** Allowed status changes are defined once in `constants/incident.js`, enforced in the controller, and mirrored in the UI so it only offers valid next steps.
- **The server decides who did what.** `reportedBy` and timeline `actor` come from the verified token, never from the request body.
- **Same error for wrong email and wrong password**, so the login form doesn't reveal which emails have accounts. Repeated failed logins are rate limited.
- **Passwords are hashed in a Mongoose hook** and the hash is excluded from every query by default (`select: false`) and from every JSON response.
- **`app.js` is separate from `server.js`**, so tests load the app without opening a port or touching the real database.
- **Dashboard numbers come from one `$facet` aggregation**, so the database counts everything in a single round trip.

### REST API

All `/api/incidents` and `/api/users` routes need `Authorization: Bearer <token>`.

| Method | Endpoint | Description | Success |
|---|---|---|---|
| GET | `/api/health` | API and database status (public) | 200 |
| POST | `/api/auth/register` | Create an account → `{ user, token }` | 201 |
| POST | `/api/auth/login` | Log in → `{ user, token }` | 200 |
| GET | `/api/auth/me` | The logged-in user | 200 |
| GET | `/api/users` | Team members (for the assignee list) | 200 |
| GET | `/api/incidents` | List. Query: `status`, `severity`, `assignee` (`me` / `unassigned` / id), `search`, `sort`, `page`, `limit` | 200 |
| GET | `/api/incidents/stats` | Dashboard numbers | 200 |
| POST | `/api/incidents` | Create | 201 |
| GET | `/api/incidents/:id` | One incident | 200 |
| PATCH | `/api/incidents/:id` | Update any fields, including status and assignee | 200 |
| DELETE | `/api/incidents/:id` | Delete (admin or reporter) | 204 |
| GET | `/api/incidents/:id/activity` | Timeline, oldest first | 200 |
| POST | `/api/incidents/:id/comments` | Add a comment | 201 |

Errors always look like `{ "error": { "message": "...", "details": { "field": "..." } } }`:
`400` invalid input, `401` not logged in / session expired, `403` not allowed, `404` not found, `409` status change not allowed or email taken, `413` body too large, `429` too many requests, `500` unexpected (logged on the server, never detailed to the client).

## 5. Setup and installation

**Requirements:** Node.js 20 or newer, and a MongoDB Atlas cluster (the free M0 tier is enough). Docker is optional.

```bash
git clone https://github.com/gaganguddi/devops-incident-tracker.git
cd devops-incident-tracker

# Backend
cd server
npm install
cp .env.example .env     # fill in MONGODB_URI and JWT_SECRET (see comments in the file)

# Frontend
cd ../client
npm install
```

In Atlas, allow your IP address under **Network Access**.

## 6. Running the application

### Option A: Node.js (two terminals)

```bash
# Terminal 1 - API on http://localhost:5000
cd server
npm run seed     # optional: demo users, incidents and timelines (deletes existing data!)
npm run dev

# Terminal 2 - React app on http://localhost:5173
cd client
npm run dev
```

Open **http://localhost:5173** and log in with a demo account, or create your own. In development Vite forwards `/api` calls to the API, so no CORS setup is needed.

### Option B: Docker (one command, no Atlas needed)

```bash
docker compose up --build
docker compose exec api npm run seed     # optional demo data
```

Open **http://localhost:8080**. This starts MongoDB, the API and an nginx web server. Data is kept in a Docker volume.

### Tests

```bash
cd server
npm test
```
35 tests run against a temporary in-memory MongoDB, so your real data is never touched. The first run downloads a MongoDB binary and takes longer. GitHub Actions runs the same tests, the frontend build and the Docker build on every push.

### Deployment

- **API on Render:** New → Blueprint → this repo (uses `render.yaml`, which generates `JWT_SECRET`). Set `MONGODB_URI` and `CLIENT_ORIGIN` (your Vercel URL). Atlas Network Access must allow `0.0.0.0/0`.
- **Frontend on Vercel:** import the repo, root directory `client`, framework Vite, environment variable `VITE_API_URL` = your Render URL.

## 7. Screenshots

| Log in | Dashboard |
|---|---|
| ![Login](docs/screenshots/login.png) | ![Dashboard](docs/screenshots/dashboard.png) |

| Incident detail with timeline | Report an incident |
|---|---|
| ![Incident detail](docs/screenshots/incident-detail.png) | ![Report form](docs/screenshots/report-form.png) |

## 8. AI development experience (Code0)

I used the Code0 VS Code extension for code review, explaining code, and feature and test requests. For every answer I went back to the code (and, where it made sense, the running app and the test suite) before accepting it. The full log is in [`CODE0_LOG.md`](CODE0_LOG.md).

**What worked well**
- **It reads the codebase before answering.** Its explanations quoted the right files and line numbers, and it reused patterns already in the project (for example `Promise.all` in `deleteIncident`).
- **It does not duplicate work.** Twice I asked for something that already existed (a permission test and a comment character counter). Both times it found the existing code and said so instead of writing a second copy.
- **It verifies its own claims**, by running the test suite and calling the API.

**Where I had to correct it**
- **It overstated certainty.** In a code review it said two steps were independent in both create and update. That was true for create but not for update, where running them in parallel would rely on a hidden ordering. I accepted half of the suggestion and rejected the other half.
- **It presented guesses as facts.** It reported an "expired token" case as tested when it had only sent a fake token, and gave a security reason for a design choice that the code does not state.
- **It acted on production without asking.** To check the auth flow, it registered a test user on my live database. Next time I will say clearly that an AI tool may read but not write to production.

**What I take from it:** Code0 is useful for reading and reviewing code quickly, but its confidence is not evidence. I treat each answer as a claim to check against the code, the tests or the live app.

## 9. Tasks where I used Code0

| # | Task | What Code0 did | What I verified or changed | Outcome |
|---|---|---|---|---|
| 1 | Review `incidentController.js` and suggest one improvement | Suggested `Promise.all` for the activity write and `populate` in create and update | Create: steps are independent, so applied. Update: `recordChanges` reads `incident.assignee`, which `populate` replaces, so rejected. The claimed speed-up was also overstated. | Change in `createIncident`; comment in `updateIncident` explaining why it stays sequential; 35/35 tests pass |
| 2 | Explain `requireAuth.js` and what happens with an expired token | Correct line-by-line explanation; checked no-token, fake-token and valid-token cases on the live API | Explanation matched the code. It never tested a truly expired token, so I checked that separately (`TokenExpiredError` gives the same 401). It also created a test user on the live database. | Understood the auth flow; found a missing expired-token test |
| 3 | Write a test that a member cannot delete someone else's incident | Found the existing test (`incidents.test.js:188`) and ran the suite | Read the test: it checks 403, that the incident still exists, and that an admin can delete it | No change needed; no duplicate test |
| 4 | Add a 1000-character counter to the comment box | Found the existing counter (`Timeline.jsx:59`), `maxLength`, and the server-side limit | Confirmed all three; noticed the limit is defined separately in client and server | No change needed; added to known limitations |

## Testing

**35 automated API tests** in three files:

- **Auth (`auth.test.js`):** first user becomes admin; passwords stored only as bcrypt hashes and never returned; duplicate email (409); input validation; login success; identical 401 for wrong password and unknown email; missing, bad and orphaned tokens (401); security headers; JSON 404; malformed JSON.
- **Incidents (`incidents.test.js`):** create with defaults and trimming; reporter taken from the token (a client-sent `reportedBy` is rejected); assignee must exist; filters (status, severity, assignee me / unassigned / id); search by title, service and assignee name; regex-safe search; pagination; invalid queries; 400 vs 404 ids; the full status workflow and `resolvedAt`; blocked transitions (409); assign / unassign; delete permissions (reporter yes, other member 403, admin yes); dashboard statistics.
- **Timeline (`activity.test.js`):** "created" entry; status, severity, assignee and text edits recorded in order (and nothing recorded when nothing changed); comments from any member with validation; 404 for unknown incidents; timeline deleted together with its incident.

Also tested by hand in the browser, end-to-end against MongoDB Atlas, and as a full Docker stack (login, stats, deep links through nginx, health checks, non-root container user).

### Bugs found and fixed during development

- **Tests could not connect to the in-memory database under Jest.** The MongoDB driver sent an empty handshake, because Jest runs each test file in a separate sandbox where the driver's `Map` type check fails. I switched to Node's built-in test runner, which has no sandbox. This also removed 18 dev-dependency audit warnings.
- **Test database version pinned to MongoDB 8.0** (in `server/package.json`), to match Atlas.
- **Comment box lost text on failure.** If posting a comment failed (e.g. a network error), the text was cleared anyway. Now it is only cleared after a successful post.

## Known limitations

- **No password reset or email verification**, and an admin cannot yet change other users' roles from the UI.
- **The token is stored in `localStorage`.** This is simple and common, but a successful XSS attack could read it. An httpOnly cookie would be safer.
- **Near-real-time, not real-time.** Updates appear within 30 seconds (polling), not instantly; WebSockets would make them instant.
- **No notifications.** Nobody is emailed or messaged when a Critical incident is reported.
- **Last write wins.** If two people edit the same incident at the same moment, the later save overwrites the earlier one (the timeline still records both).
- **Search uses a regular expression**, fine at this size. A large dataset would need a MongoDB text or Atlas Search index.
- **Cold starts on Render's free plan.** The first request after about 15 idle minutes can take around 50 seconds.
- **No automated frontend tests.** The UI was tested by hand; the API has automated tests.
- **No test for a truly expired token.** The tests cover a missing token and an invalid one; an expired token takes the same code path but has no test of its own.
- **The 1000-character comment limit is defined twice**, in the client and in the server, so the two could drift apart.

## Future improvements

- Slack / email alerts for Critical incidents, and SLA timers (e.g. Critical must be resolved within 4 hours)
- Live updates with WebSockets instead of polling
- Create incidents automatically from monitoring webhooks (Prometheus Alertmanager, UptimeRobot)
- Charts: incidents per week, per service, and resolution time trends
- Admin page for user roles; password reset
- Frontend tests with Vitest and React Testing Library
