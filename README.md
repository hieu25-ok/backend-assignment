# Equipment Lending – Hackathon Trial

A small local backend for lending equipment. Users log in, browse the catalog, borrow one unit of an item and return it. Admins manage the items. An item can never have more active loans than its total, even when requests arrive at the same time.

- **PostgreSQL** stores users, items and loans.
- **MongoDB** stores the audit events of loans.

More documentation: [API (OpenAPI)](openapi.yaml) · [Architecture](architecture.md) · [Unit test scenarios](unit-test-scenarios.md)

## Requirements

- Node.js 24 and npm
- Docker Desktop with the course `compose.yaml` (PostgreSQL 17 on port 55432, MongoDB 8.0 on port 27028)

## Run from a clean checkout

1. Start the databases in the folder that contains the course `compose.yaml`:
   ```
   docker compose up -d --wait
   ```
2. In this project, install the dependencies:
   ```
   npm install
   ```
3. Create the configuration file (PowerShell: `Copy-Item .env.example .env`):
   ```
   cp .env.example .env
   ```
4. Create the tables, indexes and test data. **Every run deletes the old data** and restores the same starting state:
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

| Variable | Meaning |
|---|---|
| `PORT` | HTTP port, default `3000` |
| `DATABASE_URL` | PostgreSQL connection |
| `MONGODB_URI` | MongoDB connection |
| `MONGODB_DB` | MongoDB database name, default `workshop` |
| `JWT_SECRET` | Key that signs the access tokens, at least 32 characters |

The values in `.env.example` match the course Compose file and are only for local use. `.env` is ignored by Git.

## Test data

All users have the password `demo-pass` (stored as a bcrypt hash).

| User | Role | Can do |
|---|---|---|
| `alice`, `bob` | editor | browse items; borrow, see and return their own loans |
| `viewer` | viewer | browse items; see their own loans |
| `admin` | admin | browse items; create and change items; see their own loans |

Items: 1 Projector (total 1), 2 Laptop (total 3), 3 Camera (total 2). There are no loans after setup.

## API overview

Send the token from `POST /auth/login` in the header `Authorization: Bearer <token>`. It is valid for 15 minutes.

| Method | Path | Access | Success | Errors |
|---|---|---|---|---|
| GET | `/health` | public | 200 | 503 |
| POST | `/auth/login` | public | 200 | 400, 401 |
| GET | `/auth/me` | logged in | 200 | 401, 404 |
| GET | `/items` | public | 200 | |
| POST | `/items` | admin | 201 | 400, 401, 403 |
| PATCH | `/items/:itemId` | admin | 200 | 400, 401, 403, 404, 409 |
| POST | `/loans` | editor | 201 | 400, 401, 403, 404, 409 |
| GET | `/me/loans` | logged in | 200 | 401, 404 |
| GET | `/loans/:loanId` | owner | 200 | 400, 401, 404 |
| POST | `/loans/:loanId/return` | owner with role editor | 200 | 400, 401, 403, 404, 409 |
| GET | `/loans/:loanId/audit` | owner | 200 | 400, 401, 404 |

All errors except `/health` use one format:

```json
{ "error": { "code": "itemUnavailable", "message": "Item 1 has no available units" } }
```

Validation errors also contain `details` with the wrong fields. A loan of another user returns the same `404 loanNotFound` as a loan that does not exist.

## Demo

Run `npm run setup-db` first.

| # | Who | Request | Body | Expected |
|---|---|---|---|---|
| 1 | – | `POST /auth/login` | `{"username":"alice","password":"demo-pass"}` | 200 and a token (repeat for `bob` and `admin`) |
| 2 | alice | `POST /loans` | `{"itemId":1}` | 201, last Projector (PostgreSQL) |
| 3 | bob | `POST /loans` | `{"itemId":1}` | 409 `itemUnavailable` |
| 4 | bob | `GET /loans/<id of alice's loan>` | | 404 `loanNotFound` |
| 5 | alice | `POST /loans/<id>/return` | | 200, status `returned` |
| 6 | alice | `GET /loans/<id>/audit` | | 200, `loan.created` then `loan.returned` (MongoDB) |
| 7 | admin | `POST /items` | `{"name":"Tripod","total":2}` | 201 |

**Concurrency:** with the server running and the Projector available, run this in a second terminal:

```
npm run race-demo
```

Alice and Bob request the last Projector at the same time: exactly one gets 201 and the other 409. Then the winner returns the loan twice at the same time: exactly one request gets 200 and the other 409.

## Index measurement

`npm run seed-plan` adds 10,000 loans of 1,000 users and prints the plan of the query behind `GET /me/loans` without and with the index `trial_loans_owner_idx (owner_id, created_at DESC)`. Run `npm run setup-db` before and after it.

| | Without index | With index |
|---|---|---|
| Access | `Seq Scan` | `Bitmap Index Scan` |
| Rows read and thrown away | 9,990 | 0 |
| Pages read (`Buffers`) | 104 | 12 |

The price is that every new loan must also be written to the index.

## Limitations

- An audit event is written after the loan is committed. If MongoDB is down, the loan succeeds, the error is logged and the event is lost. A transactional outbox in PostgreSQL would fix this.
- The role is read from the token, so a changed role takes effect only after the old token expires (at most 15 minutes). There is no logout.
- Login attempts are not rate limited.
- Lists are not paginated.
- Unit tests use fake repositories. The SQL that prevents over-lending is checked by `race-demo`, not by `npm test`.

## AI use

I used AI to learn the topic, and AI wrote most of the code. I ran the unit tests, broke the code on purpose to check that the tests fail, tested the API with Insomnia and ran race-demo