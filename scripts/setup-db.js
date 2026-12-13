"use strict";
const { connectDatabases } = require("../src/db");   // dùng lại module kết nối của app

async function setupPostgres(pg) {
  await pg.query(`
    CREATE TABLE IF NOT EXISTS trial_users (
      id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 120)
    )`);
  // IF NOT EXISTS: chạy lần 2 không lỗi vì bảng đã có
  // GENERATED ALWAYS AS IDENTITY: DB tự sinh id 1, 2, 3… (bản chuẩn SQL của serial)

  await pg.query(`
    CREATE TABLE IF NOT EXISTS trial_items (
      id    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      name  text    NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120 AND name ~ '\\S'),
      total integer NOT NULL CHECK (total > 0)
    )`);
  // name ~ '\S': regex "chứa ít nhất 1 ký tự KHÔNG phải khoảng trắng" → chặn "   " và tab
  // trong chuỗi JS phải viết '\\S' để SQL nhận được '\S'

  await pg.query("TRUNCATE trial_users, trial_items RESTART IDENTITY");
  // xóa sạch dữ liệu cũ + đặt lại bộ đếm id về 1 → mỗi lần chạy cho RA CÙNG một kết quả

  await pg.query(
    "INSERT INTO trial_users (display_name) VALUES ($1), ($2)",
    ["Alice", "Bob"]                          // $1, $2 = parameterized query, không ghép chuỗi
  );
  await pg.query(
    "INSERT INTO trial_items (name, total) VALUES ($1, $2), ($3, $4), ($5, $6)",
    ["Projector", 1, "Laptop", 3, "Camera", 2]   // Projector chỉ có 1 cái (đề yêu cầu)
  );
}

async function setupMongo(mongo) {
  const loans = mongo.collection("trial_loans");
  await loans.deleteMany({});
  await loans.createIndex(                          // tạo nếu chưa có; đã có thì bỏ qua → vẫn repeatable
    { userId: 1, createdAt: -1 },
    { name: "trial_loans_user_idx" }
  );
}

async function main() {
  const db = await connectDatabases();
  try {
    await setupPostgres(db.pg);
    await setupMongo(db.mongo);
    console.log("Setup done: users Alice(1), Bob(2); items Projector(1 unit), Laptop(3), Camera(2); 0 loans");
  } finally {
    await db.close();                          // finally: đóng kết nối kể cả khi bị lỗi
  }
}

main().catch((err) => {
  console.error("Setup failed:", err.message);
  process.exit(1);
});