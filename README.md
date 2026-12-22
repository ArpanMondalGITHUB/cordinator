This is a small web app for a cordinator which manages requests.
it store request in a local SQLite databse and assign them to the three agents based on skill, priority and remaining capacity.


## Getting Started

You need Node.js version 24.

Install the packages:

```bash
npm install
```
Start the app for development, then open http://localhost:3000:

```bash
npm run dev
```
Run Test
```bash
npm run test
```

Build and start the production version:

```bash
npm run build
npm start
```

The first time when the app needs data, it creates `data/quickops.db` and loads the agents and requests from `data/seed.json`.
New requests and assignments are saved in that file, so they are still there after a restart.

To reset the data, stop the server and delete every file that starts with `data/quickops.db`

## API routes

All routes answer with JSON.

| Method | Path | Body | Success | Errors |
|---|---|---|---|---|
| GET | `/api/agents` | none | `200`: list of agents with used and remaining points | none expected |
| GET | `/api/requests` | none | `200`: list of requests with assignment and unassigned reason | `400`: invalid filter value |
| POST | `/api/requests` | new request (see below) | `201`: the created request | `400`: invalid JSON, or not an object<br>`415`: `Content-Type` is not `application/json`<br>`422`: a field breaks a rule |
| POST | `/api/assignments/run` | none | `200`: summary of the run | `500`: the run failed and nothing was changed |

Every error in this table has an `error` message. A `422` also has a message for each wrong field:

```json
{
  "error": "Validation failed",
  "fields": { "title": "Title must be 3 to 120 characters" }
}
```

### Filters for `GET /api/requests`

Both are optional and can be used together.

| Filter | Allowed values |
|---|---|
| `priority` | `1`, `2`, `3` |
| `status` | `assigned`, `unassigned` |

### Body for `POST /api/requests`

| Field | Rule |
|---|---|
| `title` | text, 3 to 120 characters (spaces at both ends are removed) |
| `priority` | `1`, `2` or `3` (1 is the most urgent) |
| `skill` | `api`, `ui`, `data` or `security` |
| `effortPoints` | whole number from 1 to 5 |

All fields are required, and other fields are rejected. The server creates `id` and `createdAt`.

### Examples

These are written for a Bash terminal. On Windows, use Git Bash.

List the agents:

```bash
curl localhost:3000/api/agents
```

List the unassigned requests with priority 2:

```bash
curl "localhost:3000/api/requests?priority=2&status=unassigned"
```

Create a request:

```bash
curl -X POST localhost:3000/api/requests \
  -H "Content-Type: application/json" \
  -d '{"title":"Fix login","priority":1,"skill":"ui","effortPoints":2}'
```

Run the assignment:

```bash
curl -X POST localhost:3000/api/assignments/run
```

The answer for the first run on the seed data:

```json
{
  "assignedCount": 6,
  "assigned": [
    { "requestId": "R101", "agentId": "A2" },
    { "requestId": "R103", "agentId": "A3" },
    { "requestId": "R102", "agentId": "A1" },
    { "requestId": "R107", "agentId": "A1" },
    { "requestId": "R104", "agentId": "A2" },
    { "requestId": "R109", "agentId": "A2" }
  ],
  "unassigned": [
    { "requestId": "R105", "reason": "no_matching_skill" },
    { "requestId": "R106", "reason": "no_capacity" },
    { "requestId": "R108", "reason": "no_capacity" }
  ]
}
```



## Design Notes

### Data model

There are two SQLite tables:

- **`agents`**: ID, name, skills (saved as JSON text) and capacity points.
- **`requests`**: ID, title, priority, skill, effort points, created time, `assigned_agent_id` and `unassigned_reason`.

The assignment is stored on the request itself, because a request can have only one agent.
A request is always in one of three states:

| State | `assigned_agent_id` | `unassigned_reason` |
|---|---|---|
| Waiting, not tried yet | empty | empty |
| Assigned | agent ID | empty |
| Tried, but not assigned | empty | `no_matching_skill` or `no_capacity` |

Used points are not stored. They are added up from the assigned requests, so they can never disagree with the assignments.
The database also checks the rules itself: for example, a request cannot have both an agent and a reason.

### Algorithm

The rules are in `lib/assignment.ts`, in a function that does not use the database, so it is easy to test.

1. Work out how many points each agent has left, counting existing assignments.
2. Take only the unassigned requests. Sort them by priority, then created time, then ID.
3. For each request:
   - If no agent has the skill, record `no_matching_skill`.
   - If agents have the skill but none has enough points left, record `no_capacity`.
   - Otherwise, choose the agent with the most points left after the assignment. If there is a tie, the lowest agent ID wins.
4. Take the points from the chosen agent before handling the next request.

Reading, assigning and saving happen in one database transaction, so a run is saved completely or not at all.
Existing assignments are never changed, so a second run without new requests gives the same state.

### Assumptions

- A request that could not be assigned is tried again on the next run, and its reason can change.
- Points are never given back, because requests cannot be marked as done.
- A new urgent request does not take the place of an older assignment.
- New request IDs continue the seed numbering: `R110`, `R111` and so on.
- Times are stored and shown in UTC.
- The app runs as one server on one computer, with a local database file.

### One improvement with more time

I would let the coordinator mark a request as done. This would give the points back to the agent,
so waiting requests with `no_capacity` could be assigned on the next run. Right now, once the agents are full, they stay full.

## Screenshots

![The queue on a computer after running the assignment](docs/screenshot.png)

<details>
<summary>On a phone</summary>

<img src="docs/screenshot-mobile.png" alt="The queue on a phone" width="375">

</details>

