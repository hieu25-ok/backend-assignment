# Equipment Lending – Hackathon Trial

A small local backend for lending equipment. A user browses the catalog, borrows one available unit of an item and lists their own loans. If no unit is available, the loan is rejected.

- **PostgreSQL** stores users and items (`trial_users`, `trial_items`).
- **MongoDB** stores loans (`trial_loans`).

## Requirements

- Node.js 24 and npm
- Docker Desktop with the course `compose.yaml` (PostgreSQL 17 on port 55432, MongoDB 8.0 on port 27028)

## Setup from a clean checkout

1. Start the databases in the folder that contains the course `compose.yaml`:
   ```
   docker compose up -d --wait
   ```
2. Install dependencies:
   ```
   npm install
   ```
3. Create the configuration file (the example values match the course Compose file):
   ```
   cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
   ```
4. Create the tables, collection, index and test data. The script is repeatable: every run resets the data to the same state.
   ```
   npm run setup-db
   ```
5. Start the server on http://localhost:3000:
   ```
   npm start
   ```
6. Run the unit tests (no database or network needed):
   ```
   npm test
   ```

## Configuration

| Variable | Example | Meaning |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `DATABASE_URL` | `postgresql://student:workshop-only@127.0.0.1:55432/workshop` | PostgreSQL connection |
| `MONGODB_URI` | `mongodb://student:workshop-only@127.0.0.1:27028/workshop?authSource=admin` | MongoDB connection |
| `MONGODB_DB` | `workshop` | MongoDB database name |

`.env` is ignored by Git. The passwords above are the public local workshop passwords only.

## Test data (after `npm run setup-db`)

| Users | Items |
|---|---|
| 1 Alice | 1 Projector (total 1) |
| 2 Bob | 2 Laptop (total 3) |
| | 3 Camera (total 2) |

There are no loans after setup.

## API

| Method | Path | Description | Success | Errors |
|---|---|---|---|---|
| GET | `/health` | Service and database health | 200 | 503 |
| GET | `/items` | Items with available quantity | 200 | 500 |
| POST | `/loans` | Borrow one unit: body `{ "userId": 1, "itemId": 1 }` | 201 | 400, 404, 409 |
| GET | `/users/:userId/loans` | Loans of one user, newest first | 200 | 400, 404 |

The server sets the loan `id` and `createdAt`; the client cannot send them (unknown fields are rejected).

### Error format

```json
{
  "error": {
    "code": "invalidInput",
    "message": "Request data is invalid",
    "details": [{ "field": "userId", "message": "Invalid input: expected number, received string" }]
  }
}
```

| Status | `code` | When |
|---|---|---|
| 400 | `invalidInput` | Wrong type, missing field, unknown field, invalid path parameter |
| 400 | `invalidJson` | Body is not valid JSON |
| 404 | `userNotFound`, `itemNotFound` | Referenced user or item does not exist |
| 404 | `notFound` | Unknown route |
| 409 | `itemUnavailable` | No unit of the item is available |
| 500 | `internalError` | Unexpected error (details are logged on the server only) |
| 503 | – | `/health` when a database is unreachable |

### Examples (demo scenario, run after `npm run setup-db`)

```
curl http://localhost:3000/items
curl -X POST http://localhost:3000/loans -H "Content-Type: application/json" -d '{"userId":1,"itemId":1}'   # 201: last Projector unit
curl -X POST http://localhost:3000/loans -H "Content-Type: application/json" -d '{"userId":2,"itemId":1}'   # 409: no unit left
curl -X POST http://localhost:3000/loans -H "Content-Type: application/json" -d '{"userId":"1","itemId":1}' # 400: wrong type
curl http://localhost:3000/users/1/loans                                                                   # 200: one loan
curl http://localhost:3000/users/999/loans                                                                 # 404: unknown user
```

## Architecture and data flow

```
HTTP request
  → src/http/routes.js          HTTP layer: validates input with zod schemas, returns status codes
  → src/services/lending-service.js   application rules: user exists, item exists, unit available
  → src/repositories/*.js       data access: SQL (pg) and MongoDB queries
  → PostgreSQL (users, items) / MongoDB (loans)
```

- Repositories are passed into the service (dependency injection), so the service can be unit-tested with fake repositories.
- Errors thrown by the service (`NotFoundError`, `ConflictError`) are turned into HTTP responses by one error handler in `src/app.js`.
- SQL statements are parameterized (`$1`, `$2`).

### Where validation happens

1. **HTTP layer (zod):** types, required fields, positive integers, unknown fields → 400.
2. **Service layer:** business rules – user and item exist (cross-database references are checked here because there is no foreign key between PostgreSQL and MongoDB) → 404; a unit is available → 409.
3. **Database:** `CHECK` constraints in PostgreSQL (`name` 1–120 characters and not only whitespace, `total > 0`) as the last safety net.

## Execution plan (MongoDB)

Query used by `GET /users/:userId/loans`:

```js
db.trial_loans.find({ userId: 1 }).sort({ createdAt: -1 })
```

Index: `{ userId: 1, createdAt: -1 }` named `trial_loans_user_idx` (created by `npm run setup-db`).

Measured with 10,000 loans (1,000 users × 10 loans) and Alice (`userId: 1`):

| | Without index | With index |
|---|---|---|
| Winning plan | `SORT` → `COLLSCAN` | `FETCH` → `IXSCAN` (`trial_loans_user_idx`) |
| `nReturned` | 10 | 10 |
| `totalKeysExamined` | 0 | 10 |
| `totalDocsExamined` | 10,000 | 10 |

- Without the index MongoDB had to read every document in the collection and then sort the matches in memory.
- With the compound index it read only the 10 matching index keys and fetched 10 documents. The keys are already ordered by `createdAt`, so the plan has no `SORT` stage.
- Impact on writes: every loan insert must also update this index, which costs a little extra time and storage. Loans are read per user more often than they are written, so the trade-off is acceptable.

To reproduce:

```
npm run setup-db
npm run seed-plan      # adds 998 users, a bulk item and 10,000 loans, and drops the index
```

Then in `mongosh` (database `workshop`) run the query above with `.explain("executionStats")`, create the index with
`db.trial_loans.createIndex({ userId: 1, createdAt: -1 }, { name: "trial_loans_user_idx" })` and run it again.
Run `npm run setup-db` afterwards to restore the demo data.

## Tests

`npm test` runs unit tests for the lending service with fake repositories (no network, no databases):

| Scenario | Expected |
|---|---|
| No unit available | `409 itemUnavailable` and no loan is created |
| Unit available | Loan is created with the given user and item |
| Unknown user | `NotFoundError` and no loan is created |

## Limitations

- **Concurrency:** availability is checked (`countDocuments` in MongoDB) and the loan is inserted in two separate steps, and the item total lives in another database. Two concurrent requests for the last unit could both succeed (race condition). A fix would keep loans or an active-loan counter in PostgreSQL and use one conditional `UPDATE ... WHERE active_loans < total`, which the database executes atomically.
- **No authentication:** the client sends `userId` in the request (trial shortcut).
- **Cross-database references** are checked by the application only; deleting a user or item in PostgreSQL would leave orphan loans in MongoDB.
- Loans cannot be returned.

## AI use

<!-- Describe honestly which parts were written or explained with AI help and how you verified them. -->
