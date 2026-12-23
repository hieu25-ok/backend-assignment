"use strict";

async function withTransaction(pg, work) {
  const client = await pg.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);     // chạy phần việc riêng, đưa client cho nó dùng
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { withTransaction };