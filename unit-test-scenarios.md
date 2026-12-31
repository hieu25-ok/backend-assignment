# Unit test scenarios

Run with `npm test`. The tests use no network and no database.

| Category | Scenario | Expected | Test |
|---|---|---|---|
| Success | A unit is available | The loan is returned | `lending-service.test.js`: "returns the loan when a unit was reserved" |
| Invalid input | Item with a blank name | Rejected by the schema (400) | `schemas.test.js`: "rejects blank name" |
| Unauthenticated | A request is sent without a token | Rejected by the authenticate middleware (401) | `auth-middleware.test.js`: rejects a request without a token (401) |
| Forbidden role | A viewer tries to borrow an item | Rejected by requireRole middleware(403) | `auth-middleware.test.js`: "rejects a viewer when editor is required (403)" |
| Foreign ownership | Bob returns Alice's loan | Rejected by returnLoan(404) | `lending-service.test.js`: "rejects a foreign loan with 404 and changes nothing" |

## Not covered by unit tests

- real SQL, prevent race condition.
- response not reveal password-hash.