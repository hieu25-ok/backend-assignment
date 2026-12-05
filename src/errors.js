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

module.exports = { AppError, ValidationError, NotFoundError, ConflictError };