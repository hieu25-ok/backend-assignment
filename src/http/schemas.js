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

  const loginSchema = z
  .object({
    username: z.string().trim().min(1).max(30),   // trim: bỏ khoảng trắng thừa 2 đầu
    password: z.string().min(1).max(200),         // giới hạn độ dài → chống gửi chuỗi khổng lồ
  })
  .strict();

module.exports = { createLoanSchema, userIdParamsSchema, loginSchema }; 

