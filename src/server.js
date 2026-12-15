"use strict";
const config = require("./config");
const { connectDatabases } = require("./db");
const { createApp } = require("./app");

async function main() {
  const db = await connectDatabases();
  const app = createApp({ ...db, jwtSecret: config.jwtSecret });  // ...db = pg, mongo, close
  const server = app.listen(config.port, () => {
    console.log(`Listening on http://localhost:${config.port}`);
  });

  process.on("SIGINT", async () => {            // Ctrl+C → đóng kết nối gọn gàng
    server.close();
    await db.close();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error("Startup failed:", err.message);
  process.exit(1);                              // exit code ≠ 0 = khởi động thất bại
});