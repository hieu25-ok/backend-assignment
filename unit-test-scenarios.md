# Unit test scenarios

Run with `npm test`. The tests use no network and no database.

| Category | Scenario | Expected | Test |
|---|---|---|---|
| Success | A unit is available | The loan is returned | `lending-service.test.js`: "returns the loan when a unit was reserved" |
| Invalid input | Item with a blank name | Rejected by the schema (400) | `schemas.test.js`: "rejects blank name" |
| Unauthenticated | User sign in with out a token | Rejected by the authenticate middleware (401) | `auth-middleware.test.js`: rejects a request without a token (401) |
| Forbidden role |  | Rejected by requireRole middleware(403) | `auth-middleware.test.js`: "rejects a viewer when editor is required (403)" |
| Foreign ownership | Bob returns Alice's loan | Rejected by returnLoan(404) | `lending-service.test.js`: "rejects a foreign loan with 404 and changes nothing" |

## Not covered by unit tests

- real SQL, prevent race condition.
- wrong user name and password have the same error 401.
- response not reveal password-hash.