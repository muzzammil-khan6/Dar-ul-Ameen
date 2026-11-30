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

module.exports = AppError;
