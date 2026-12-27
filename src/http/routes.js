"use strict";
const express = require("express");
const {
  createLoanSchema, loanIdParamsSchema, loginSchema,
  createItemSchema, updateItemSchema, itemIdParamsSchema,
} = require("./schemas");
const { ValidationError, NotFoundError } = require("../errors");
const { requireRole } = require("./auth-middleware");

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

function createRoutes({ lendingService, authService, authenticate, userRepo }) {
  const router = express.Router();

  router.post("/auth/login", async (req, res) => {
    const credentials = validate(loginSchema, req.body);
    const result = await authService.login(credentials);
    res.json(result);                                         // 200 + token
  });

  router.get("/auth/me", authenticate, async (req, res) => {   // middleware authenticate gắn req.user
    const user = await userRepo.findById(req.user.id);
    if (!user) throw new NotFoundError("user", req.user.id);
    res.json({ id: user.id, username: user.username, displayName: user.display_name, role: user.role });
  });

  router.get("/items", async (req, res) => {
    const items = await lendingService.listItemsWithAvailability();
    res.json({ items });
  });

  router.post("/items", authenticate, requireRole("admin"), async (req, res) => {
    const item = await lendingService.createItem(validate(createItemSchema, req.body));
    res.status(201).json(item);
  });

  router.patch("/items/:itemId", authenticate, requireRole("admin"), async (req, res) => {   // PATCH = sửa một phần
    const { itemId } = validate(itemIdParamsSchema, req.params);
    const changes = validate(updateItemSchema, req.body);
    res.json(await lendingService.updateItem(itemId, changes));
  });

  router.post("/loans", authenticate, requireRole("editor"), async (req, res) => {
    const { itemId } = validate(createLoanSchema, req.body);
    const loan = await lendingService.createLoan({ userId: req.user.id, itemId });  // userId từ TOKEN
    res.status(201).json(loan);                           // 3. 201 Created
  });

  router.get("/me/loans", authenticate, async (req, res) => {
    const loans = await lendingService.listUserLoans(req.user.id);
    res.json({ loans });
  })

  router.get("/loans/:loanId", authenticate, async (req, res) => {
    const { loanId } = validate(loanIdParamsSchema, req.params);
    const loan = await lendingService.getLoanForUser(loanId, req.user.id);
    res.json(loan);
  })

  router.post("/loans/:loanId/return", authenticate, requireRole("editor"), async (req, res) => {
    const { loanId } = validate(loanIdParamsSchema, req.params);
    const loan = await lendingService.returnLoan(loanId, req.user.id);
    res.json(loan);
  });

  router.get("/loans/:loanId/audit", authenticate, async (req, res) => {
    const { loanId } = validate(loanIdParamsSchema, req.params);
    const events = await lendingService.listLoanAudit(loanId, req.user.id);
    res.json({ events });
  });

  return router;
}

module.exports = { createRoutes };