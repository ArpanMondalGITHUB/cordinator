# Implementation Plan: QuickOps Request Queue

This plan is written for a beginner. Every step says **what** we build, **why**, and **how to check it works**.
The step-by-step checklist you tick off while working is in `tasks/todo.md`.

---

## 1. What are we building? (in plain words)

QuickOps is a small team that gets "requests" (jobs like "fix the API timeout").
There are 3 helpers, called **agents**. Each agent:

- knows some **skills** (for example `api`, `ui`, `data`)
- has a limited **capacity** (how many "effort points" of work they can hold)

We build one web app where a **coordinator** (the person using the app) can:

1. See all requests in a list (table on big screens, cards on phones).
2. Add a new request with a form.
3. Filter the list by priority and by "assigned / unassigned".
4. Click **Run assignment** – the app automatically gives each waiting request to the best agent.
5. See *why* a request could not be given to anyone (`no_matching_skill` or `no_capacity`).

All data is saved in a **SQLite** file on disk, so it is still there after you stop and restart the server.

---

## 2. Words you will see

| Word | Meaning |
|---|---|
| Agent | A helper person. Has `id`, `name`, `skills`, `capacityPoints`. |
| Request | A job. Has `id`, `title`, `priority` (1 = most urgent), `skill`, `effortPoints`, `createdAt`. |
| Assignment | "Request R101 goes to agent A2". |
| Unassigned reason | Why a request has no agent: `no_matching_skill` or `no_capacity`. |
| Remaining capacity | Agent capacity minus effort of all requests already given to that agent. |
| Seed | The starting data from `seed.json`, loaded the very first time the app runs. |
| Idempotent | Running the same action twice gives the same result the second time (nothing changes). |
| Route handler | A Next.js file (`route.ts`) that answers HTTP calls like `GET /api/requests`. |

---

## 3. The tools (tech stack) and why

| Tool | Why we use it |
|---|---|
| **Next.js 16.5 (App Router) + TypeScript** | Required by the brief. Gives us both the web page and the API in one project. Already installed. |
| **better-sqlite3** | Simple, fast SQLite library. Saves data to one file: `data/quickops.db`. Next.js already knows to keep it on the server (it is in Next's built‑in `serverExternalPackages` list). |
| **zod** | Checks the input of "create request" (title length, priority 1–3, ...) and gives clear error messages. |
| **Vitest** | Runs our automated tests. Fast and works with TypeScript with almost no setup. |
| **Tailwind CSS 4** | Already set up. Used for styling and making the page work on narrow screens. |

> **Backup plan:** if `better-sqlite3` fails to install on Windows (it needs a native build), use Node's built‑in `node:sqlite` module instead (you have Node 24, so it exists). Only `lib/db.ts` changes.

---

## 4. Important things about THIS Next.js version (read before coding)

This project uses Next.js **16.5** with `cacheComponents: true` in `next.config.ts`. That changes a few things you may have seen in old tutorials:

1. **`export const dynamic = "force-dynamic"` is NOT allowed** in route handlers when Cache Components is on.
2. A `GET` route handler might be **pre-rendered at build time** (turned into a frozen file) if it does not touch request data.
   `better-sqlite3` is *synchronous*, so Next.js could run our DB query during the build and freeze the result.
   **Fix:** at the top of every GET handler (and the page that reads the DB), call `await connection()` from `next/server`. This tells Next.js "wait for a real request".
   (Docs: `node_modules/next/dist/docs/app/api-reference/functions/connection.md`.)
3. Read `node_modules/next/dist/docs/app/getting-started/route-handlers.md` before writing the API.

---

## 5. Architecture decisions

1. **Assignment logic is a pure function** (`lib/assignment.ts`).
   It takes agents + requests in, and returns new assignments out. No database inside.
   *Why:* very easy to test, and the rules are the most important part of the project.
2. **Database code lives in one place** (`lib/db.ts` and `lib/repository.ts`). The API routes call these functions.
3. **Seed only once.** On start, if the `agents` table is empty, we load `data/seed.json`. If it already has rows, we do nothing. This makes restart safe.
4. **Run assignment inside one SQLite transaction.** Either all new assignments are saved, or none. Safe if something crashes halfway.
5. **The UI is one page** (`app/page.tsx`) with client components that call our API with `fetch`.
6. **IDs for new requests are generated on the server**, e.g. `R110`, `R111` … (next number after the highest existing one). `createdAt` = server time in ISO format (UTC).

---

## 6. Data model (database tables)

```
agents
  id              TEXT PRIMARY KEY      -- "A1"
  name            TEXT NOT NULL         -- "Anika"
  skills          TEXT NOT NULL         -- JSON text: ["api","ui"]
  capacity_points INTEGER NOT NULL      -- 4

requests
  id                 TEXT PRIMARY KEY   -- "R101"
  title              TEXT NOT NULL
  priority           INTEGER NOT NULL   -- 1, 2 or 3
  skill              TEXT NOT NULL      -- api | ui | data | security
  effort_points      INTEGER NOT NULL   -- 1..5
  created_at         TEXT NOT NULL      -- ISO date, UTC
  assigned_agent_id  TEXT NULL          -- "A2" or NULL
  unassigned_reason  TEXT NULL          -- no_matching_skill | no_capacity | NULL
```

Rule: a request has **either** an `assigned_agent_id` **or** (maybe) an `unassigned_reason`, never both.
A brand-new request has both as `NULL` (= "pending, not tried yet").

---

## 7. The assignment algorithm (step by step)

1. Work out every agent's **remaining capacity** = capacity − sum of effort of requests already assigned to them.
2. Take **only requests without an agent** (`assigned_agent_id IS NULL`).
3. Sort them: priority (1 first) → `createdAt` (oldest first) → `id` (A→Z).
4. For each request, in that order:
   - a. Find agents whose skills include the request's skill.
     If **none** → reason = `no_matching_skill`. Go to next request.
   - b. From those, keep agents with remaining capacity ≥ request effort.
     If **none** → reason = `no_capacity`. Go to next request.
   - c. Pick the agent with the **highest (remaining − effort)**. If tied → **lowest agent ID**.
   - d. Save the assignment, clear the reason, and subtract the effort from that agent's remaining capacity (so the next request sees the new number).
5. Never touch requests that already had an agent.
6. Return a summary: `{ assignedCount, assigned: [{requestId, agentId}], unassigned: [{requestId, reason}] }`.

### Worked example with the seed data (use this to check your code!)

Start: A1 = 4, A2 = 5, A3 = 3. Sorted order: R101, R103, R105, R102, R106, R107, R108, R104, R109.

| Request | Skill/Effort | Who can do it (left after) | Result | Capacity after |
|---|---|---|---|---|
| R101 | api / 3 | A1 (1), A2 (2) | **A2** | A1 4, A2 2, A3 3 |
| R103 | data / 2 | A2 (0), A3 (1) | **A3** | A1 4, A2 2, A3 1 |
| R105 | security / 1 | nobody has skill | **no_matching_skill** | same |
| R102 | ui / 2 | A1 (2); A3 too small | **A1** | A1 2, A2 2, A3 1 |
| R106 | api / 3 | A1 has 2, A2 has 2 | **no_capacity** | same |
| R107 | ui / 2 | A1 (0) | **A1** | A1 0, A2 2, A3 1 |
| R108 | data / 3 | A2 has 2, A3 has 1 | **no_capacity** | same |
| R104 | api / 1 | A2 (1) | **A2** | A1 0, A2 1, A3 1 |
| R109 | data / 1 | A2 (0), A3 (0) – tie! | **A2** (lowest ID) | A1 0, A2 0, A3 1 |

**Expected first run:** 6 assigned. Left unassigned: R105 (`no_matching_skill`), R106 (`no_capacity`), R108 (`no_capacity`).
**Expected second run:** 0 assigned, same 3 left over, nothing else changes.

---

## 8. API routes (we must document these in the README)

| Method & path | What it does | Success | Errors |
|---|---|---|---|
| `GET /api/agents` | List agents + their used/remaining capacity | 200 JSON array | – |
| `GET /api/requests` | List all requests with assignment + reason. Optional `?priority=1` and `?status=assigned\|unassigned` | 200 JSON array | 400 if a filter value is invalid |
| `POST /api/requests` | Create a request. Body: `{ title, priority, skill, effortPoints }` | 201 + the new request | 400 bad JSON, 422 validation errors (per field), 415 wrong content type |
| `POST /api/assignments/run` | Run the assignment algorithm | 200 + summary | 500 with message if the DB fails |

Validation rules for POST /api/requests:
- `title`: text, trimmed, 3 to 120 characters
- `priority`: whole number 1, 2 or 3
- `skill`: one of `api`, `ui`, `data`, `security`
- `effortPoints`: whole number 1 to 5
- Any extra fields like `id`, `createdAt`, `assignedAgentId` are **ignored / rejected** – the server makes those.

---

## 9. Folder layout (target)

```
cordinator/
  app/
    page.tsx                     ← the queue page
    layout.tsx
    api/
      agents/route.ts
      requests/route.ts
      assignments/run/route.ts
  components/
    QueueView.tsx                ← client component: state, fetching, filters
    RequestTable.tsx             ← table (desktop) / cards (mobile)
    CreateRequestForm.tsx
    RunAssignmentButton.tsx
    AgentSummary.tsx
  lib/
    types.ts                     ← shared TypeScript types
    assignment.ts                ← pure algorithm (the heart)
    validation.ts                ← zod schema for new requests
    db.ts                        ← open SQLite, create tables, seed
    repository.ts                ← read/write functions used by routes
  data/
    seed.json                    ← copy of D:\seed.json
    quickops.db                  ← created automatically (git-ignored)
  tests/
    assignment.test.ts
    validation.test.ts
    repository.test.ts           ← seed once + persistence + rerun
  tasks/
    plan.md   todo.md
  README.md
```

---

## 10. Phases (order of work)

**Phase 0 – Setup:** install packages, copy seed, add test runner.
**Phase 1 – The brain:** types + assignment algorithm + its tests (most important, highest risk → do first).
**Phase 2 – Saving data:** SQLite, tables, seed-once, repository functions + tests.
**Phase 3 – API:** the 4 routes with good errors. Check them with `curl`.
**Phase 4 – UI:** list, filters, form, run button, loading/error/success messages, mobile layout.
**Phase 5 – Finish:** README (setup, routes, Design Notes, time spent, incomplete items), screenshot, final checks, commit.

After each phase there is a **checkpoint** in `todo.md` – stop and make sure everything works before moving on.

---

## 11. Risks and how we handle them

| Risk | Impact | What we do |
|---|---|---|
| `better-sqlite3` native install fails on Windows | High | Switch to built-in `node:sqlite` (only `lib/db.ts` changes). |
| Next.js pre-renders GET routes and shows old data | High | Call `await connection()` first in every GET handler and in the page. |
| Next dev server "hot reload" opens the DB many times | Medium | Keep one DB connection on `globalThis`. |
| Sorting by `createdAt` as text gives wrong order | Medium | Always store full ISO UTC strings (`toISOString()`), which sort correctly as text. Test it. |
| Two people click "Run" at the same time | Low | Run inside one transaction; SQLite allows one writer at a time. |
| Tests overwrite real data | Medium | Tests use an in-memory DB (`:memory:`) or a temp file, never `data/quickops.db`. |

---

## 12. Assumptions (also go into README)

- A request that was `no_capacity` or `no_matching_skill` is still "unassigned", so it is **tried again** on the next run (its reason may change).
- Capacity is never given back (there is no "done" button in this project).
- New request IDs continue the `R` numbering (`R110`, …).
- Time is always stored and shown in UTC.

## 13. Open questions (for you, the human)

- Is `better-sqlite3` OK, or do you prefer `node:sqlite` with no extra package?
- Table on desktop + cards on mobile – OK?
