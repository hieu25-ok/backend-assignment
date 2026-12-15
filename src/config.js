"use strict";

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);  // fail fast
  return value;
}

function requiredSecret(name) {
  const value = required(name);
  if (value.length < 32) throw new Error(`${name} must be at least 32 characters`);  // khóa ngắn → dễ đoán
  return value;
}

module.exports = {
  port: Number(process.env.PORT ?? 3000),            // ?? = nếu undefined/null thì lấy 3000
  databaseUrl: required("DATABASE_URL"),
  mongoUri: required("MONGODB_URI"),
  mongoDbName: process.env.MONGODB_DB ?? "workshop",
  jwtSecret: requiredSecret("JWT_SECRET"),
};