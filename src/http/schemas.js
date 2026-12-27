"use strict";
const { z } = require("zod");

const dbId = z.number().int().positive().max(2147483647);   // giới hạn của integer trong PostgreSQL

const itemFields = {
  name: z.string().trim().min(1).max(120),        // trim trước → "   " thành "" → bị từ chối
  total: z.number().int().min(1).max(100),
};

const createItemSchema = z.object(itemFields).strict();

const updateItemSchema = z
  .object(itemFields)
  .partial()                                      // mọi field thành không bắt buộc
  .strict()
  .refine((data) => Object.keys(data).length > 0, "Provide at least one field to update");   // cấm {}

const itemIdParamsSchema = z
  .object({
    itemId: z.string().regex(/^\d+$/).transform(Number).pipe(dbId),   // URL luôn là chuỗi: "2" → 2 → kiểm tra
  })
  .strict();

const createLoanSchema = z
  .object({
    itemId: dbId,
  })
  .strict();                               // có trường lạ (vd createdAt, id) → lỗi

const loanIdParamsSchema = z
  .object({
    loanId: z.uuid(),
  })
  .strict();

const loginSchema = z
  .object({
    username: z.string().trim().min(1).max(30),   // trim: bỏ khoảng trắng thừa 2 đầu
    password: z.string().min(1).max(200),         // giới hạn độ dài → chống gửi chuỗi khổng lồ
  })
  .strict();

module.exports = { createLoanSchema, loanIdParamsSchema, loginSchema, createItemSchema, updateItemSchema, itemIdParamsSchema };

