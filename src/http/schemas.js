"use strict";
const { z } = require("zod");

const createLoanSchema = z
  .object({
    itemId: z.number().int().positive(),
  })
  .strict();                               // có trường lạ (vd createdAt, id) → lỗi

const loanIdParamsSchema = z
  .object({
    loanId: z.string().regex(/^[a-f0-9]{24}$/i, "Must be a 24-character hex id"),  // định dạng ObjectId
  })
  .strict();

const loginSchema = z
  .object({
    username: z.string().trim().min(1).max(30),   // trim: bỏ khoảng trắng thừa 2 đầu
    password: z.string().min(1).max(200),         // giới hạn độ dài → chống gửi chuỗi khổng lồ
  })
  .strict();

module.exports = { createLoanSchema, loanIdParamsSchema, loginSchema };

