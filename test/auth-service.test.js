"use strict";
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { createAuthService } = require("../src/services/auth-service");

const jwtSecret = "test-secret-that-is-at-least-32-chars";
const alice = {
    id: 1, username: "alice", display_name: "Alice", role: "editor",
    password_hash: bcrypt.hashSync("demo-pass", 4),        // 4 = băm nhanh, chỉ dùng trong test
};

function serviceWith(user) {                             // user = thứ repo giả sẽ "tìm thấy"
    const userRepo = { findByUsername: jest.fn().mockResolvedValue(user) };
    return createAuthService({ userRepo, jwtSecret });
}

describe("authService.login", () => {
    test("returns a token with the user id and role", async () => {
        const result = await serviceWith(alice).login({ username: "alice", password: "demo-pass" });
        const payload = jwt.verify(result.accessToken, jwtSecret, { algorithms: ["HS256"] });
        expect(payload).toMatchObject({ sub: "1", role: "editor" });
    });

    test("gives the same error for an unknown user and a wrong password", async () => {
        // Gợi ý: user không tồn tại = serviceWith(null). Bắt lỗi bằng .catch((e) => e)
        // rồi so sánh code và message, giống test "a foreign loan and a missing loan..."
        const unknownUserError = await serviceWith(null)
            .login({ username: "unknown", password: "demo-pass" })
            .catch((e) => e);
        const wrongpasswordError = await serviceWith(alice)
            .login({ username: "alice", password: "wrong-pass" })
            .catch((e) => e);
        expect(unknownUserError).toMatchObject({ code: "invalidCredentials" });
        expect(wrongpasswordError).toMatchObject({ code: "invalidCredentials" });
        expect(unknownUserError.code).toEqual(wrongpasswordError.code);
        expect(unknownUserError.message).toEqual(wrongpasswordError.message);
        expect(unknownUserError.message).toMatch(/invalid username or password/i);
    });

    test("never returns the password hash", async () => {
        // Gợi ý: JSON.stringify(result) và expect(...).not.toContain(...)
        const result = await serviceWith(alice)
            .login({ username: "alice", password: "demo-pass" });
        expect(JSON.stringify(result)).not.toContain(alice.password_hash);
    });
});