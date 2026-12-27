"use strict";
const { createItemSchema, updateItemSchema, itemIdParamsSchema } = require("../src/http/schemas");

const isValid = (schema, data) => schema.safeParse(data).success;

describe("item schemas", () => {
  test("trims the name of a valid item", () => {
    expect(createItemSchema.parse({ name: "  Tripod ", total: 2 })).toEqual({ name: "Tripod", total: 2 });
  });

  test.each([                                     // 1 test chạy cho từng dòng dữ liệu
    ["blank name", { name: "   ", total: 2 }],
    ["total of zero", { name: "Tripod", total: 0 }],
    ["total above 100", { name: "Tripod", total: 101 }],
    ["total as text", { name: "Tripod", total: "2" }],
    ["unknown field", { name: "Tripod", total: 2, active_loans: 0 }],
  ])("rejects %s", (_label, data) => {            // %s = tên ở cột đầu
    expect(isValid(createItemSchema, data)).toBe(false);
  });

  test("an update needs at least one field", () => {
    expect(isValid(updateItemSchema, {})).toBe(false);
    expect(isValid(updateItemSchema, { total: 5 })).toBe(true);
  });

  test("an id must fit into a PostgreSQL integer", () => {
    expect(itemIdParamsSchema.parse({ itemId: "2" })).toEqual({ itemId: 2 });
    expect(isValid(itemIdParamsSchema, { itemId: "abc" })).toBe(false);
    expect(isValid(itemIdParamsSchema, { itemId: "99999999999" })).toBe(false);
  });
});