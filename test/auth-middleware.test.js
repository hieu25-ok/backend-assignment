"use strict";
const jwt = require("jsonwebtoken");
const { createAuthenticate, requireRole } = require("../src/http/auth-middleware");

const SECRET = "test-secret-that-is-at-least-32-chars!!";
const authenticate = createAuthenticate({ jwtSecret: SECRET });

function fakeRequest(authorization) {                    // request giả: chỉ cần hàm get()
  return { get: (name) => (name === "Authorization" ? authorization : undefined) };
}

describe("authenticate middleware", () => {
  test("rejects a request without a token (401)", () => {
    const next = jest.fn();
    expect(() => authenticate(fakeRequest(undefined), {}, next))
      .toThrow(expect.objectContaining({ status: 401, code: "unauthenticated" }));
    expect(next).not.toHaveBeenCalled();                 // KHÔNG được cho đi tiếp
  });

  test("rejects a token signed with another secret (401)", () => {
    const forged = jwt.sign({ sub: "1", role: "admin" }, "attacker-secret-attacker-secret-1234");
    const next = jest.fn();                              // ↑ kẻ xấu tự ký token "admin"
    expect(() => authenticate(fakeRequest(`Bearer ${forged}`), {}, next))
      .toThrow(expect.objectContaining({ status: 401, code: "invalidToken" }));
    expect(next).not.toHaveBeenCalled();
  });

  test("rejects an expired token (401)", () => {
    const expired = jwt.sign({ sub: "1", role: "editor", exp: Math.floor(Date.now() / 1000) - 60 }, SECRET);
    expect(() => authenticate(fakeRequest(`Bearer ${expired}`), {}, jest.fn()))
      .toThrow(expect.objectContaining({ code: "tokenExpired" }));
  });

  test("accepts a valid token and sets req.user", () => {
    const token = jwt.sign({ sub: "1", role: "editor" }, SECRET, { expiresIn: 60 });
    const req = fakeRequest(`Bearer ${token}`);
    const next = jest.fn();
    authenticate(req, {}, next);
    expect(req.user).toEqual({ id: 1, role: "editor" });   // sub "1" → số 1
    expect(next).toHaveBeenCalledTimes(1);
  });
});

describe("requireRole middleware", () => {
  test("rejects a viewer when editor is required (403)", () => {
    const next = jest.fn();
    expect(() => requireRole("editor")({ user: { id: 3, role: "viewer" } }, {}, next))
      .toThrow(expect.objectContaining({ status: 403, code: "forbidden" }));
    expect(next).not.toHaveBeenCalled();
  });

  test("lets an editor through", () => {
    const next = jest.fn();
    requireRole("editor")({ user: { id: 1, role: "editor" } }, {}, next);
    expect(next).toHaveBeenCalledTimes(1);
  });
});