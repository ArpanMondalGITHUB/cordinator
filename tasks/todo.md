# QuickOps – Step-by-step TODO

Tick each box `[x]` when done. Do the tasks **in order**. Do not skip the checkpoints.
Read `tasks/plan.md` first – it explains the words and the algorithm.

All commands are run in a terminal inside the project folder `C:\Users\Arpan Mondal\cordinator`.

---

## Phase 0 – Setup

### Task 1: Install the packages we need
**What:** Add the database library, validation library, and test runner.
**Steps:**
- [x] Run `npm install better-sqlite3 zod`
- [x] Run `npm install -D @types/node@^24 vitest @types/better-sqlite3`
  (Vitest 5 needs `@types/node` version 22 or 24+, and the starter project has version 20. You have Node 24, so we move the types to 24. Without this you get an `ERESOLVE` error.)
- [x] In `package.json` → `"scripts"`, add `"test": "vitest run"` and `"test:watch": "vitest"`
- [x] Create `vitest.config.ts` with `test: { environment: "node" }` and an alias `@` → project root (so `@/lib/...` imports work in tests)
**Done when:**
- [x] `npm run test` runs (it is OK that it says "no test files found")
- [x] `npm run dev` still starts and opens http://localhost:3000
**If `better-sqlite3` install fails:** uninstall it and plan to use `node:sqlite` (see plan.md section 3).
**Files:** `package.json`, `vitest.config.ts`
**Size:** XS

### Task 2: Add the seed file and ignore the database file
**Steps:**
- [x] Create folder `data/`
- [x] Copy `D:\seed.json` to `data/seed.json` (do not change its content)
- [x] Add `data/*.db` and `data/*.db-*` to `.gitignore`
**Done when:**
- [x] `data/seed.json` has 3 agents and 9 requests
- [x] `git status` does not show any `.db` file later
**Files:** `data/seed.json`, `.gitignore`
**Size:** XS

---

## Phase 1 – The brain (assignment rules)

### Task 3: Write the shared types
**What:** One file that describes our data so TypeScript can help us.
**Steps:**
- [x] Create `lib/types.ts` with:
  - `Skill = "api" | "ui" | "data" | "security"` (also export an array `SKILLS`)
  - `Priority = 1 | 2 | 3`
  - `UnassignedReason = "no_matching_skill" | "no_capacity"`
  - `Agent { id, name, skills: Skill[], capacityPoints }`
  - `Request { id, title, priority, skill, effortPoints, createdAt, assignedAgentId: string | null, unassignedReason: UnassignedReason | null }`
  - `AssignmentSummary { assignedCount, assigned: {requestId, agentId}[], unassigned: {requestId, reason}[] }`
**Done when:**
- [x] `npx tsc --noEmit` shows no errors
**Files:** `lib/types.ts`
**Size:** XS

### Task 4: Write the tests for the algorithm FIRST (they will fail – that is expected)
**What:** Describe in tests what "correct" means before writing the code.
**Steps:** create `tests/assignment.test.ts` with these tests:
- [x] **Skill mismatch:** a `security` request with no security agent → unassigned, reason `no_matching_skill`
- [x] **Not enough capacity:** skill exists but every matching agent has too little room → `no_capacity`
- [x] **Most room left wins:** two eligible agents → the one with more capacity left *after* assignment gets it
- [x] **Tie-breaking:** two agents end with the same room → lowest ID (`A2` before `A3`) gets it
- [x] **Sort order:** priority first, then createdAt, then id (make two requests with same priority and time, different ids)
- [x] **Capacity is used across requests:** after one request uses an agent, the next request sees less capacity
- [x] **Existing assignments are never changed** and their effort counts against the agent
- [x] **Idempotent rerun:** run once, feed the result back in, run again → 0 new assignments, same state
- [x] **Full seed example:** run on `data/seed.json` → exactly the result in plan.md section 7 (R101→A2, R103→A3, R102→A1, R107→A1, R104→A2, R109→A2; R105 no_matching_skill; R106 & R108 no_capacity)
- [x] **Retry:** a request that was `no_capacity` gets assigned on a later run if capacity is free
**Done when:**
- [ ] `npm run test` runs and these tests **fail** (because the function does not exist yet)
**Files:** `tests/assignment.test.ts`
**Size:** S

### Task 5: Write the assignment function
**What:** `runAssignment(agents, requests)` in `lib/assignment.ts`. Pure function – no database.
**Steps (follow plan.md section 7):**
- [x] Compute remaining capacity for each agent from already-assigned requests
- [x] Filter requests where `assignedAgentId === null`
- [x] Sort: priority ↑, createdAt ↑, id ↑ (copy the array, do not change the input)
- [x] For each: find skill matches → none? `no_matching_skill`
- [x] Find matches with enough room → none? `no_capacity`
- [x] Pick highest (remaining − effort); tie → lowest id (`a.id.localeCompare(b.id)`)
- [x] Update that agent's remaining capacity in a local map
- [x] Return `{ requests: updatedRequests, summary }`
**Done when:**
- [x] `npm run test` → **all** assignment tests pass
**Files:** `lib/assignment.ts`
**Size:** S

### Task 6: Input validation for new requests
**What:** A zod schema that checks the form/API input.
**Steps:**
- [x] Create `lib/validation.ts` with `createRequestSchema`:
  - title: string, `.trim()`, min 3, max 120
  - priority: integer, 1 to 3
  - skill: enum of `SKILLS`
  - effortPoints: integer, 1 to 5
  - `.strict()` so unknown fields (like `id`, `createdAt`) give an error
- [x] Export a helper that turns zod errors into `{ field: message }` (easy for the UI)
- [x] Create `tests/validation.test.ts`: valid input passes; title "ab" fails; 121 chars fails; "   abc   " is trimmed and passes; priority 0 / 4 / 1.5 / "1" fail; skill "design" fails; effort 0 / 6 fail; missing fields fail; extra `id` fails
**Done when:**
- [x] `npm run test` → all validation tests pass
**Files:** `lib/validation.ts`, `tests/validation.test.ts`
**Size:** S

### ✅ Checkpoint A (after Tasks 1–6)
- [x] `npm run test` – everything green
- [x] `npx tsc --noEmit` – no type errors
- [x] You can explain the seed example table in plan.md out loud
- [x] Commit: `git add . && git commit -m "Add assignment algorithm and validation with tests"`

---

## Phase 2 – Saving data (SQLite)

### Task 7: Open the database, create tables, seed once
**What:** `lib/db.ts`
**Steps:**
- [x] Function `openDb(path)` that opens SQLite (`data/quickops.db` by default, `:memory:` in tests)
- [x] Turn on `PRAGMA journal_mode = WAL` and `PRAGMA foreign_keys = ON`
- [x] Create the `agents` and `requests` tables with `CREATE TABLE IF NOT EXISTS` (see plan.md section 6). Add `CHECK` rules (priority 1–3, effort 1–5, skill in list)
- [x] Function `seedIfEmpty(db, seed)`: if `SELECT COUNT(*) FROM agents` is 0 → insert all agents and requests from seed.json inside one transaction
- [x] Function `getDb()` that keeps **one** connection on `globalThis` (so hot reload does not open many) and creates the `data/` folder if missing
**Done when:**
- [x] Calling `getDb()` creates `data/quickops.db` with 3 agents and 9 requests
- [x] Calling it again does **not** add duplicates
**Files:** `lib/db.ts`
**Size:** S

### Task 8: Repository functions (all DB reads and writes)
**What:** `lib/repository.ts` – the only place with SQL queries.
**Steps:**
- [x] `listAgents(db)` → agents + `usedPoints` + `remainingPoints`
- [x] `listRequests(db, { priority?, status? })` → sorted same way as the algorithm; convert snake_case columns to camelCase
- [x] `createRequest(db, input)` → make next id (`R` + (highest number + 1)), `createdAt = new Date().toISOString()`, insert, return it
- [x] `runAssignmentAndSave(db)` → inside **one transaction**: read all, call `runAssignment`, update only the rows that changed, return summary
**Done when:** tests below pass
**Files:** `lib/repository.ts`
**Size:** M

### Task 9: Tests for saving data
**Steps:** create `tests/repository.test.ts` (use a temp file, never the real db):
- [x] Seed runs once: open twice → still 3 agents / 9 requests
- [x] **Survives restart:** create request + run assignment, close the DB, open the same file again → the new request and assignments are still there
- [x] New ID is unique and increases (R110, then R111)
- [x] Run twice → second summary has `assignedCount: 0`, and the DB rows are exactly equal before/after
- [x] Filters work: `priority=1`, `status=assigned`, `status=unassigned`
**Done when:**
- [x] `npm run test` – all green
**Files:** `tests/repository.test.ts`
**Size:** S

### ✅ Checkpoint B (after Tasks 7–9)
- [x] All tests green, no type errors
- [x] Commit: `git commit -am "Add SQLite persistence with seed-once and repository"` (use `git add .` first for new files)

---

## Phase 3 – API routes

> Before this phase, read `node_modules/next/dist/docs/app/getting-started/route-handlers.md` and
> `node_modules/next/dist/docs/app/api-reference/functions/connection.md`.
> Remember: call `await connection()` at the top of every GET. Do **not** use `export const dynamic`.

### Task 10: GET /api/agents and GET /api/requests
**Steps:**
- [ ] `app/api/agents/route.ts` → `GET` returns `listAgents()` as JSON
- [ ] `app/api/requests/route.ts` → `GET` reads `?priority=` and `?status=` from the URL
  - invalid value (e.g. `priority=9`, `status=maybe`) → **400** `{ error: "..." }`
**Done when:**
- [ ] Open http://localhost:3000/api/agents in the browser → 3 agents
- [ ] http://localhost:3000/api/requests?priority=1 → only priority 1
- [ ] http://localhost:3000/api/requests?priority=9 → 400 with a clear message
**Files:** `app/api/agents/route.ts`, `app/api/requests/route.ts`
**Size:** S

### Task 11: POST /api/requests (create)
**Steps:**
- [ ] Read the body with `await request.json()` inside `try/catch` → broken JSON gives **400** `{ error: "Invalid JSON body" }`
- [ ] Body is not an object (e.g. `[]` or `"hi"`) → **400**
- [ ] Validate with `createRequestSchema` → errors give **422** `{ error: "Validation failed", fields: { title: "..." } }`
- [ ] Success → **201** with the created request
**Done when (test with curl in Git Bash):**
- [ ] `curl -X POST localhost:3000/api/requests -H "Content-Type: application/json" -d '{"title":"Fix login","priority":1,"skill":"ui","effortPoints":2}'` → 201
- [ ] `-d '{"title":"x"}'` → 422 with field messages
- [ ] `-d 'not json'` → 400
**Files:** `app/api/requests/route.ts`
**Size:** S

### Task 12: POST /api/assignments/run
**Steps:**
- [ ] `app/api/assignments/run/route.ts` → `POST` calls `runAssignmentAndSave()` and returns the summary
- [ ] Wrap in `try/catch` → unexpected error gives **500** `{ error: "..." }` (and log it on the server)
**Done when:**
- [ ] First `curl -X POST localhost:3000/api/assignments/run` on fresh seed → `assignedCount: 6`, unassigned R105, R106, R108
- [ ] Second call → `assignedCount: 0`, same unassigned list
- [ ] Stop the server (Ctrl+C), start again, `GET /api/requests` → assignments still there
**Files:** `app/api/assignments/run/route.ts`
**Size:** XS

### ✅ Checkpoint C (after Tasks 10–12)
- [ ] All curl checks above work
- [ ] `npm run build` succeeds (this catches the "pre-rendered at build time" problem)
- [ ] Delete `data/quickops.db`, start again → seed loads fresh
- [ ] Commit: `git commit -m "Add API routes"`

---

## Phase 4 – The page (UI)

### Task 13: Show the queue (read-only)
**Steps:**
- [ ] Replace the starter content in `app/page.tsx` with a title "QuickOps Queue" and `<QueueView />`
- [ ] `components/QueueView.tsx` (`"use client"`): on load, `fetch("/api/requests")` and `fetch("/api/agents")`; keep them in state; show "Loading…" while waiting, and a red error box if fetch fails
- [ ] `components/RequestTable.tsx`: columns **ID, Title, Priority, Skill, Effort, Created, Assigned to / Reason**
  - Priority label: `P1 · High`, `P2 · Medium`, `P3 · Low` with colour
  - Assigned: agent **name** + id (e.g. "Dev (A2)")
  - Unassigned: friendly text – `no_matching_skill` → "No agent has this skill", `no_capacity` → "Agents with this skill are full", `null` → "Waiting – not run yet"
- [ ] `components/AgentSummary.tsx`: each agent with skills and "used / capacity" points
**Done when:**
- [ ] http://localhost:3000 shows all 9 seed requests and 3 agents
**Files:** `app/page.tsx`, `components/QueueView.tsx`, `components/RequestTable.tsx`, `components/AgentSummary.tsx`
**Size:** M

### Task 14: Filters
**Steps:**
- [ ] Two dropdowns: **Priority** (All / P1 / P2 / P3) and **Assignment** (All / Assigned / Unassigned)
- [ ] Filtering can be done on the client from the loaded list (simple and fast) – show "Showing X of Y"
- [ ] Empty result → message "No requests match these filters"
**Done when:**
- [ ] Each filter combination shows the right rows
**Files:** `components/QueueView.tsx` (or a small `Filters.tsx`)
**Size:** S

### Task 15: Create-request form
**Steps:**
- [ ] `components/CreateRequestForm.tsx`: fields Title (text), Priority (select), Skill (select), Effort (number 1–5)
- [ ] Check on the client too (same rules) and show the error under each field
- [ ] On submit: disable the button + show "Saving…"; `POST /api/requests`
- [ ] 201 → green "Request R110 added", clear form, reload list
- [ ] 422 → show server field errors under the fields; other errors → red message
**Done when:**
- [ ] Adding a valid request shows it in the list; invalid input shows clear messages and nothing is saved
**Files:** `components/CreateRequestForm.tsx`, `components/QueueView.tsx`
**Size:** S

### Task 16: Run assignment button + result summary
**Steps:**
- [ ] `components/RunAssignmentButton.tsx`: button "Run assignment"; while running → disabled + "Running…"
- [ ] On success show a box: "Assigned 6 requests." + list of unassigned with reasons ("R105 – No agent has this skill")
- [ ] If nothing new: "No new assignments. 3 requests still waiting." 
- [ ] Reload requests and agents after running
- [ ] On error → red message, button usable again
**Done when:**
- [ ] Click once → 6 assigned; click again → 0 new, page unchanged
**Files:** `components/RunAssignmentButton.tsx`, `components/QueueView.tsx`
**Size:** S

### Task 17: Make it work on a phone-size screen
**Steps:**
- [ ] On small screens (`< md`) show each request as a **card** instead of a table row (or a horizontally scrollable table)
- [ ] Form and filters stack vertically; buttons are full width and easy to tap
- [ ] Use labels on every input (accessibility) and `aria-live="polite"` on the messages
**Done when:**
- [ ] In the browser DevTools phone view (375px wide) everything is readable and usable, no sideways scroll of the page
**Files:** `components/RequestTable.tsx`, other components (CSS classes only)
**Size:** S

### ✅ Checkpoint D (after Tasks 13–17)
- [ ] Full flow works: open page → add request → run assignment → see results → restart server → still there
- [ ] `npm run test`, `npm run lint`, `npm run build` all pass
- [ ] Commit: `git commit -m "Add queue UI"`

---

## Phase 5 – Finish and submit

### Task 18: Write the README
**Steps:** replace the starter `README.md` with:
- [ ] What the project is (2–3 lines)
- [ ] **Setup and run:** `npm install`, `npm run dev`, `npm run test`, `npm run build && npm start`; how to reset data (delete `data/quickops.db`)
- [ ] **API routes** table (method, path, body, responses, error codes) with curl examples
- [ ] **Design Notes:** data model, algorithm (short version of plan.md section 7), assumptions (plan.md section 12), one improvement with more time (e.g. "mark requests done to free capacity" or "show an assignment history/audit log")
- [ ] Screenshot of the queue: `docs/screenshot.png` (desktop) and optional mobile one
- [ ] **Time spent** and **incomplete items** (be honest)
**Files:** `README.md`, `docs/screenshot.png`
**Size:** S

### Task 19: Final check from a clean copy
**Steps:**
- [ ] `git clone` the repo into a new folder (or delete `node_modules` and `data/quickops.db`)
- [ ] Follow ONLY the README commands – does it work?
- [ ] `npm run test`, `npm run lint`, `npm run build` all pass
- [ ] Commit `AGENTS.md` too (Next.js re-writes it, keep the tree clean)

### Task 20: Submit
- [ ] Push to GitHub (or make a ZIP without `node_modules`, `.next`, `data/*.db`)
- [ ] Send the link with: screenshot, time spent, incomplete items

### ✅ Checkpoint E – Done
- [ ] Every requirement in the brief is ticked:
  - [ ] Seed loads on first run only; data survives restart
  - [ ] List agents and requests as JSON, with assignments and reasons
  - [ ] Create request with validation + server-made id/createdAt; useful HTTP errors
  - [ ] Run assignment returns assigned count + unassigned IDs; rerun is safe and changes nothing
  - [ ] UI: table/cards, priority + assignment filters, form, run button, loading/validation/success/error feedback, works on narrow screen
  - [ ] Tests: skill mismatch, no capacity, tie-break, idempotent rerun, validation
  - [ ] README with setup, routes, Design Notes, screenshot, time, incomplete items
