"use strict";
const { z } = require("zod");

const createLoanSchema = z
  .object({
    userId: z.number().int().positive(),   // phải là SỐ, nguyên, > 0  → "1" hay 1.5 bị loại
    itemId: z.number().int().positive(),
  })
  .strict();                               // có trường lạ (vd createdAt, id) → lỗi

  const userIdParamsSchema = z
  .object({
    userId: z.coerce.number().int().positive(),   // coerce: "1" (chuỗi) → 1 (số) RỒI mới kiểm tra
  })
  .strict();

module.exports = { createLoanSchema, userIdParamsSchema };