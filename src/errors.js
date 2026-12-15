"use strict";

class AppError extends Error {                     // lỗi nghiệp vụ: mang theo status + code
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

class ValidationError extends AppError {
  constructor(details) {
    super(400, "invalidInput", "Request data is invalid", details);
  }
}

class NotFoundError extends AppError {
  constructor(entity, id) {
    super(404, `${entity}NotFound`, `${entity} ${id} does not exist`);   // "userNotFound"
  }
}

class ConflictError extends AppError {
  constructor(code, message) {
    super(409, code, message);
  }
}

class UnauthorizedError extends AppError {        // 401: chưa xác thực / xác thực sai
  constructor(code = "unauthenticated", message = "Authentication is required") {
    super(401, code, message);
  }
}

class ForbiddenError extends AppError {           // 403: đã xác thực nhưng không đủ quyền (dùng ở A3)
  constructor(message = "You do not have permission for this operation") {
    super(403, "forbidden", message);
  }
}

module.exports = { AppError, ValidationError, NotFoundError, ConflictError, UnauthorizedError, ForbiddenError };
