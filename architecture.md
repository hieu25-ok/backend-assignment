# Architecture

## Layers

HTTP request → routes → service → repositories → PostgreSQL / MongoDB

- **Routes** (`src/http`) check the token, the role and the input, and choose the status code.
- **Service** (`src/services`) contains the business rules, such as "only the owner can see a loan".
- **Repositories** (`src/repositories`) are the only place with SQL and MongoDB queries.

The service receives its repositories as parameters, so unit tests can use fakes instead of databases.

## Data distribution

**In PostgreSQL** users, items and loans because they are related and changes together.
- Foreign keys guarantee that every loan has an existing user and item.
- A transaction changes the loan and the item counter together.
- A conditional `UPDATE` checks and changes a row atomically.

**MongoDB** stores the audit event. The application only adds events and never changes them. Each event is an independent document, read by its loan, so it needs no joins. MongoDB has no foreign key to PostgreSQL, so the application supplies the correct `loanId` and `actorId`.

## Consistency rules

1. **Active loans never exceed the total** In createIfAvailable :`UPDATE... SET active_loans = active_loans + 1 WHERE id = $1 AND active_loans < total`. 
2. **A loan returned only once** Return only loan is active, UPDATE statement has condition: `status='ative'`, so the second return changes no row, the counter does not decrease again and the API returns 409.
3. **creating a loan needs a transaction** It increase the counter and insert the loan. If insert fails the counter will rollback.
4. **CHECK(the last safety net)** Even if the app has a bug, PostgreSQL rejects an invalid counter.

## Authentication and authorization

- Passwords are stored as bcrypt hashes.
- After login user get a JWT signed with HS256, which contains user id, the role, the expiry time(15 minutes).
- The user id always comes from the verified token, never from the request body, so a user cannot borrow as someone else.
- A loan of another user give 404 instead of 403, a 403 would reveal that the loan exists.

## Indexes

**PostgreSQL** `trial_loans (owner_id, created_at DESC)` supports `GET /me/loans`.With 10000 loans, the query read 12 pages instead of 104. The price is extra storage, extra time for write.
**MongoDB** `{ loanId: 1, at: 1}` supports `GET /loans/:loanId/audit`. It find the events of one loan, ordered by time.

## Failure between the two databases

One transaction cannot cover both databases. The loan is committed in PostgreSQL first, then audit event is written in MongoDB.
If MongoDB goes down while the server is running, the loan still succeeds. The error is logged, but the audit event is lost.
I chose this because the loan is the main data. Returning an error after commit would be misleading, the user might try to borrow again. 
A better solution is a **transactional outbox**: save the event in a PostgreSQL table in the same transaction as the loan. A background worker then copies it to MongoDB and retries after a failure. The worker may send an event twice, so each event needs a unique id.