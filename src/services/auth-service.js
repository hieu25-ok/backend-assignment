"use strict";
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { UnauthorizedError } = require("../errors");

const TOKEN_TTL_SECONDS = 15 * 60;                  // token sống 15 phút

function createAuthService({ userRepo, jwtSecret }) {
  return {
    async login({ username, password }) {
      const user = await userRepo.findByUsername(username);
      const passwordOk = user ? await bcrypt.compare(password, user.password_hash) : false;
      if (!passwordOk) {
        // CÙNG một lỗi cho "sai user" và "sai mật khẩu" → không lộ username nào tồn tại
        throw new UnauthorizedError("invalidCredentials", "Invalid username or password");
      }

      const accessToken = jwt.sign(
        { sub: String(user.id), role: user.role },  // payload: KHÔNG có mật khẩu/bí mật
        jwtSecret,
        { algorithm: "HS256", expiresIn: TOKEN_TTL_SECONDS }
      );

      return {
        accessToken,
        tokenType: "Bearer",
        expiresIn: TOKEN_TTL_SECONDS,
        user: { id: user.id, username: user.username, displayName: user.display_name, role: user.role },
      };                                            // KHÔNG trả password_hash ra ngoài
    },
  };
}

module.exports = { createAuthService };