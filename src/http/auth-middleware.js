"use strict";
const jwt = require("jsonwebtoken");
const { UnauthorizedError, ForbiddenError } = require("../errors");

function createAuthenticate({ jwtSecret }) {            // DI: nhận secret từ ngoài
    return function authenticate(req, res, next) {
        const header = req.get("Authorization") ?? "";      // "Bearer eyJhbGciOi..."
        const [scheme, token] = header.split(" ");
        if (scheme !== "Bearer" || !token) {
            throw new UnauthorizedError("unauthenticated", "Missing Bearer token");
        }

        let payload;
        try {
            payload = jwt.verify(token, jwtSecret, { algorithms: ["HS256"] });  // kiểm tra CHỮ KÝ + HẠN
        } catch (err) {
            if (err.name === "TokenExpiredError") {
                throw new UnauthorizedError("tokenExpired", "Access token has expired");
            }
            throw new UnauthorizedError("invalidToken", "Access token is invalid");
        }

        req.user = { id: Number(payload.sub), role: payload.role };   // gắn danh tính vào request
        next();                                                        // cho đi tiếp tới route
    };
}
function requireRole(...allowedRoles) {                 // middleware kiểm tra role
    return function checkRole(req, res, next) {
        if (!req.user) throw new UnauthorizedError();
        if (!allowedRoles.includes(req.user.role)) {
            throw new ForbiddenError(`Requires role: ${allowedRoles.join(" or ")}`);
        }
        next();
    }
}


module.exports = { createAuthenticate, requireRole };