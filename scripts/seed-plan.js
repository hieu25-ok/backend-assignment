"use strict";
const { connectDatabases } = require("../src/db");

const USERS = 1000;
const LOANS = 10000;
const QUERY = "SELECT * FROM trial_loans WHERE owner_id = 1 ORDER BY created_at DESC";

async function printPlan(pg, title) {
  await pg.query("ANALYZE trial_loans");           // refresh the statistics used by the query planner
  const { rows } = await pg.query(`EXPLAIN (ANALYZE, BUFFERS) ${QUERY}`);
  console.log(`\n--- ${title} ---`);
  for (const row of rows) console.log(row["QUERY PLAN"]);
}

async function main() {
  const { pg, close } = await connectDatabases();
  try {
    // users 5..1000 (1-4 come from setup-db); "x" is not a valid hash, so nobody can log in with them
    await pg.query(
      `INSERT INTO trial_users (username, display_name, password_hash, role)
       SELECT 'user' || n, 'User ' || n, 'x', 'viewer' FROM generate_series(5, $1::int) AS n`,
      [USERS]
    );
    // returned loans do not count as active, so no item total is exceeded
    await pg.query(
      `INSERT INTO trial_loans (item_id, owner_id, status, created_at, returned_at)
       SELECT 3, (n % $1::int) + 1, 'returned', now() - n * interval '1 minute', now()
         FROM generate_series(1, $2::int) AS n`,
      [USERS, LOANS]
    );

    await pg.query("DROP INDEX trial_loans_owner_idx");
    await printPlan(pg, "WITHOUT INDEX");

    await pg.query("CREATE INDEX trial_loans_owner_idx ON trial_loans (owner_id, created_at DESC)");
    await printPlan(pg, "WITH INDEX");
  } finally {
    await close();
  }
}

main().catch((err) => {
  console.error("Seed failed (run setup-db first):", err.message);
  process.exitCode = 1;
});