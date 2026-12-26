"use strict";
const express = require("express");
const { createUserRepository } = require("./repositories/user-repository");
const { AppError } = require("./errors");
const { createItemRepository } = require("./repositories/item-repository");
const { createLoanRepository } = require("./repositories/loan-repository");
const { createLendingService } = require("./services/lending-service");
const { createRoutes } = require("./http/routes");
const { createAuthService } = require("./services/auth-service");
const { createAuthenticate } = require("./http/auth-middleware");
const { createAuditRepository } = require("./repositories/audit-repository");

function createApp({ pg, mongo, jwtSecret }) {
  // "Lắp ráp" các tầng: DB → repository → service → routes
  const itemRepo = createItemRepository(pg);
  const userRepo = createUserRepository(pg);
  const loanRepo = createLoanRepository(pg);
  const auditRepo = createAuditRepository(mongo);
  const lendingService = createLendingService({ itemRepo, loanRepo, userRepo, auditRepo });
  const authService = createAuthService({ userRepo, jwtSecret });
  const authenticate = createAuthenticate({ jwtSecret });

  const app = express();
  app.use(express.json());

  app.get("/health", async (req, res) => {
    try {
      await pg.query("SELECT 1");
      await mongo.command({ ping: 1 });
      res.json({ status: "ok", postgres: "up", mongodb: "up" });
    } catch (err) {
      res.status(503).json({ status: "error", message: "Database unavailable" });
    }
  });

  app.use(createRoutes({ lendingService, authService, authenticate, userRepo }));       // gắn các route nghiệp vụ

  app.use((req, res) => {                          // 404: phải đặt SAU mọi route
    res.status(404).json({ error: { code: "notFound", message: "Route not found" } });
  });

  app.use((err, req, res, next) => {
    if (err instanceof AppError) {                       // lỗi "biết trước" → dùng status của nó
      return res.status(err.status).json({
        error: { code: err.code, message: err.message, details: err.details },
      });
    }
    if (err.type === "entity.parse.failed") {           // express.json() không đọc được body
      return res.status(400).json({ error: { code: "invalidJson", message: "Request body is not valid JSON" } });
    }
    console.error(err);                                  // lỗi KHÔNG biết trước = bug → log + 500
    res.status(500).json({ error: { code: "internalError", message: "Unexpected server error" } });
  });

  return app;
}

module.exports = { createApp };