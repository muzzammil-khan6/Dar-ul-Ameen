class AppError extends Error {
  constructor(message, statusCode, status, extraData = {}) {
    super(message);
    this.statusCode = statusCode || 500;
    this.status =
      status || (`${this.statusCode}`.startsWith("4") ? "fail" : "error");
    this.isOperational = true;

    if (extraData && typeof extraData === "object") {
      Object.assign(this, extraData);
    }

    Error.captureStackTrace(this, this.constructor);
  }
}

class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, 404);
  }
}

class ValidationError extends AppError {
  constructor(message = "Invalid data") {
    super(message, 400);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized, please login again") {
    super(message, 401);
  }
}

AppError.AppError = AppError;
AppError.NotFoundError = NotFoundError;
AppError.ValidationError = ValidationError;
AppError.UnauthorizedError = UnauthorizedError;

module.exports = AppError;
