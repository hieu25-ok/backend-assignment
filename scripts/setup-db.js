"use strict";
const { connectDatabases } = require("../src/db");   // dùng lại module kết nối của app
const bcrypt = require("bcryptjs");


async function setupPostgres(pg) {
  await pg.query("DROP TABLE IF EXISTS trial_loans, trial_items, trial_users");   // cấu trúc bảng đổi → xóa rồi tạo lại
  await pg.query(`
    CREATE TABLE trial_users (
      id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      username      text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9_]{3,30}$'),
      display_name  text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 120),
      password_hash text NOT NULL,                       -- chỉ lưu HASH, không lưu mật khẩu
      role          text NOT NULL CHECK (role IN ('admin', 'editor', 'viewer'))
    )`);

  await pg.query(`
    CREATE TABLE trial_items (
      id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      name         text    NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120 AND name ~ '\\S'),
      total        integer NOT NULL CHECK (total BETWEEN 1 AND 100),
      active_loans integer NOT NULL DEFAULT 0,
      CHECK (active_loans BETWEEN 0 AND total)         -- lưới an toàn cuối cùng
    )`);
  await pg.query(`
    CREATE TABLE trial_loans (
      id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),     -- DB tự sinh id khó đoán
      item_id    integer NOT NULL REFERENCES trial_items(id),    -- giờ đã có FK thật
      owner_id   integer NOT NULL REFERENCES trial_users(id),
      status     text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'returned')),
      created_at timestamptz NOT NULL DEFAULT now(),
      returned_at timestamptz                         
    )`);
  await pg.query("CREATE INDEX trial_loans_owner_idx ON trial_loans (owner_id, created_at DESC)");

  const users = [
    ["alice", "Alice", "editor"],
    ["bob", "Bob", "editor"],
    ["viewer", "Viewer", "viewer"],
    ["admin", "Admin", "admin"],
  ];
  for (const [username, displayName, role] of users) {
    const hash = await bcrypt.hash("demo-pass", 10);
    await pg.query(
      "INSERT INTO trial_users (username, display_name, password_hash, role) VALUES ($1, $2, $3, $4)",
      [username, displayName, hash, role]
    );
  }
  await pg.query(
    "INSERT INTO trial_items (name, total) VALUES ($1, $2), ($3, $4), ($5, $6)",
    ["Projector", 1, "Laptop", 3, "Camera", 2]
  );
}

async function setupMongo(mongo) {
  await mongo.collection("trial_loans").drop();   // collection cũ của trial
  const events = mongo.collection("trial_audit_events");
  await events.drop();
  await events.createIndex({ loanId: 1, at: 1 }, { name: "trial_audit_loan_idx" });   // lọc theo loan + đã sắp xếp
}

async function main() {
  const db = await connectDatabases();
  try {
    await setupPostgres(db.pg);
    await setupMongo(db.mongo);
    console.log("Setup done: users alice(1), bob(2) editor, viewer(3), admin(4) / password demo-pass; items Projector(1), Laptop(3), Camera(2); 0 loans");
  } finally {
    await db.close();                          // finally: đóng kết nối kể cả khi bị lỗi
  }
}

main().catch((err) => {
  console.error("Setup failed:", err.message);
  process.exit(1);
});