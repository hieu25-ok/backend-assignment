"use strict";
const { Pool } = require("pg");
const { MongoClient } = require("mongodb");
const config = require("./config");

async function connectDatabases() {
  const pg = new Pool({ connectionString: config.databaseUrl });
  await pg.query("SELECT 1");                  // thử ngay: sai cấu hình → lỗi lúc khởi động, không phải lúc demo

  const mongoClient = new MongoClient(config.mongoUri, { serverSelectionTimeoutMS: 2000 });
  await mongoClient.connect();
  const mongo = mongoClient.db(config.mongoDbName);

  async function close() {                     // dùng khi tắt server
    await pg.end();
    await mongoClient.close();
  }
  return { pg, mongo, close };
}

module.exports = { connectDatabases };