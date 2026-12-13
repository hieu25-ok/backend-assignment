"use strict";
const { connectDatabases } = require("../src/db");

const USERS = 1000;
const LOANS = 10000;
const INDEX_NAME = "trial_loans_user_idx";

async function main() {
  const db = await connectDatabases();
  try {
    // PostgreSQL: thêm user 3..1000 (Alice=1, Bob=2 đã có từ setup-db)
    await db.pg.query(
      "INSERT INTO trial_users (display_name) SELECT $2 || n FROM generate_series(3, $1::int) AS n",
      [USERS, "User "]
    );
    // 1 item số lượng lớn để 10 000 loan vẫn hợp lệ (không vượt total)
    const { rows } = await db.pg.query(
      "INSERT INTO trial_items (name, total) VALUES ($1, $2) RETURNING id",   // RETURNING: lấy id DB vừa sinh
      ["Bulk test item", LOANS]
    );
    const bulkItemId = rows[0].id;

    // MongoDB: loan thứ i thuộc user (i % 1000) + 1 → mỗi user đúng 10 loan
    const loans = db.mongo.collection("trial_loans");
    const docs = Array.from({ length: LOANS }, (_, i) => ({
      userId: (i % USERS) + 1,
      itemId: bulkItemId,
      createdAt: new Date(Date.UTC(2026, 0, 1) + i * 60000),   // mỗi loan cách nhau 1 phút
    }));
    await loans.insertMany(docs);                               // ghi 10 000 document trong 1 lệnh

    // Xóa index (nếu có) để luôn đo được plan "TRƯỚC" → repeatable
    const indexes = await loans.indexes();
    if (indexes.some((ix) => ix.name === INDEX_NAME)) await loans.dropIndex(INDEX_NAME);

    console.log(`Plan data ready: ${USERS} users, ${LOANS} loans (Alice = userId 1 has 10). Index dropped.`);
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});