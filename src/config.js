"use strict";

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);  // fail fast
  return value;
}

module.exports = {
  port: Number(process.env.PORT ?? 3000),            // ?? = nếu undefined/null thì lấy 3000
  databaseUrl: required("DATABASE_URL"),
  mongoUri: required("MONGODB_URI"),
  mongoDbName: process.env.MONGODB_DB ?? "workshop",
};