"use strict";
const express = require("express");
const { createLoanSchema, userIdParamsSchema, loginSchema } = require("./schemas");
const { ValidationError, NotFoundError } = require("../errors");

function validate(schema, data) {                 // dùng lại cho mọi route sau này
  const result = schema.safeParse(data);          // safeParse: KHÔNG throw, trả { success, data | error }
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join(".") || "(body)",    // trường bị lỗi, vd "userId"
      message: issue.message,
    }));
    throw new ValidationError(details);           // → error handler → 400
  }
  return result.data;                             // dữ liệu ĐÃ được kiểm tra
}

function createRoutes({ lendingService, authService, authenticate, userRepo  }) {
  const router = express.Router();

  router.post("/auth/login", async (req, res) => {
    const credentials = validate(loginSchema, req.body);
    const result = await authService.login(credentials);
    res.json(result);                                         // 200 + token
  });

  router.get("/auth/me", authenticate, async (req, res) => {   // middleware authenticate gắn req.user
    const user = await userRepo.findById(req.user.id);
    if (!user) throw new NotFoundError("user", req.user.id);
    res.json({id: user.id, username: user.username, displayName: user.display_name, role: user.role});
  });

  router.get("/items", async (req, res) => {
    const items = await lendingService.listItemsWithAvailability();
    res.json({ items });
  });

  router.post("/loans", authenticate, async (req, res) => {
    const input = validate(createLoanSchema, req.body);   // 1. validate
    const loan = await lendingService.createLoan(input);  // 2. luật nghiệp vụ
    res.status(201).json(loan);                           // 3. 201 Created
  });

  router.get("/users/:userId/loans", authenticate, async (req, res) => {    // :userId = phần biến trong URL
    const { userId } = validate(userIdParamsSchema, req.params);
    const loans = await lendingService.listUserLoans(userId);
    res.json({ loans });
  });

  return router;
}

module.exports = { createRoutes };