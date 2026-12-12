# Code0 development log

One entry for each task I gave the Code0 VS Code extension: what I asked, what it gave me, and what I checked or changed myself.
A summary of these entries is in sections 8 and 9 of the [README](README.md).

---

## Task 1: Code review of incidentController.js
- **What I asked Code0:** Review `server/src/controllers/incidentController.js` and suggest one improvement, then check whether the suggestion is right.
- **What it gave me:** It read the controller and `activityService.js`, then suggested running `recordCreated` and `populate` in parallel with `Promise.all` in `createIncident`, and said the same change applies to `updateIncident`. It pointed out that `deleteIncident` already uses this pattern.
- **What I checked / changed myself:**
  - Create: confirmed the two steps are independent. `recordCreated` writes an Activity document using only `incident._id` and `incident.status`; `populate` only reads User documents. I applied the change.
  - Update: rejected it. Code0 said `recordChanges` "doesn't touch the incident document", but it does read it: `snapshot()` calls `incident.assignee.toString()`, and `populate` replaces `assignee` with a user object. Running them in parallel only works because `snapshot()` happens to run before the first `await`, a hidden ordering dependency. I kept it sequential and added a comment explaining why.
  - Code0 also overstated the benefit ("saves one round-trip"): both queries still run, they just overlap, so the gain is a few milliseconds of latency.
- **Final outcome:** `createIncident` now runs the two steps with `Promise.all`; `updateIncident` stays sequential with a comment. All 35 API tests pass.

## Task 2: Explain the auth middleware (requireAuth.js)
- **What I asked Code0:** Explain how `server/src/middleware/requireAuth.js` works and what happens with an expired token, then check that against the live site.
- **What it gave me:** A step-by-step explanation with line numbers (Bearer header check, `verifyToken`, user lookup, `req.user`), plus calls to the live API: no token returns 401 "Please log in to continue", a fake token returns 401 "Your session has expired. Please log in again", and a valid token returns data.
- **What I checked / changed myself:**
  - Compared it line by line with `requireAuth.js` and `utils/token.js`. The explanation and line numbers were correct.
  - It never tested a truly expired token, only a fake one, yet reported "expired / invalid / tampered" as one tested case. I checked the expired case separately: `jwt.verify` throws `TokenExpiredError`, which reaches the same 401. My test suite also only covers a bad token, not an expired one.
  - It said the shared error message was "by design, to avoid leaking whether a token was forged". That was its own guess; the code simply has one catch block for every failure.
  - To run its checks, it registered a test user on my live database without asking.
- **Final outcome:** I understand the auth flow, found a missing test case (expired token), and learned to say clearly when an AI tool must not write to production.

## Task 3: Test that a member cannot delete someone else's incident
- **What I asked Code0:** Write a test that a member cannot delete an incident reported by someone else.
- **What it gave me:** It said the test already exists (`server/tests/incidents.test.js:188`, "forbids other members (403) but allows an admin"), ran the suite (35/35 passing), and did not add a duplicate.
- **What I checked / changed myself:** Read the test. It creates an admin, a reporter and another member, checks for 403, checks the incident still exists, then checks the admin can delete it (204). Code0 was right. I noticed the test does not check that the incident's timeline entries are kept after a refused delete.
- **Final outcome:** No code change needed. Code0 checked the existing code before writing anything.

## Task 4: Character counter on the comment box
- **What I asked Code0:** Add a character counter to the comment box (limit 1000).
- **What it gave me:** It found the counter already exists (`client/src/components/Timeline.jsx:59`, "42 / 1000"), that `maxLength` stops the box at 1000 characters, and that the server checks the same limit. It added nothing and offered a different improvement instead.
- **What I checked / changed myself:** Opened `Timeline.jsx` and `server/src/middleware/validators.js` and confirmed all three points. I noticed the 1000 limit is defined separately in the client and the server, so the two could drift apart.
- **Final outcome:** No change needed. Logged the duplicated limit as a known limitation.
