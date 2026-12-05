"use strict";
const express = require("express");
const { createLoanSchema } = require("./schemas");
const { ValidationError } = require("../errors");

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

function createRoutes({ lendingService }) {
  const router = express.Router();

  router.get("/items", async (req, res) => {
    const items = await lendingService.listItemsWithAvailability();
    res.json({ items });
  });

  router.post("/loans", async (req, res) => {
    const input = validate(createLoanSchema, req.body);   // 1. validate
    const loan = await lendingService.createLoan(input);  // 2. luật nghiệp vụ
    res.status(201).json(loan);                           // 3. 201 Created
  });

  return router;
}

module.exports = { createRoutes };