const AppError = require("../utils/AppError");

const handleCastErrorDB = (err) => {
  const message = `Invalid ${err.path}: ${err.value}`;
  return new AppError(message, 400);
};

const handleDuplicateFieldsDB = (err) => {
  const field = Object.keys(err.keyValue || {})[0];
  const value = err.keyValue ? err.keyValue[field] : "";
  const message = `Duplicate value '${value}' for field '${field}'. Please use another value!`;
  return new AppError(message, 400);
};

const handleValidationErrorDB = (err) => {
  const errors = Object.values(err.errors || {}).map((el) => el.message);
  const message = `Invalid input data: ${errors.join(". ")}`;
  return new AppError(message, 400);
};

const handleJWTError = () =>
  new AppError("Invalid token. Please log in again!", 401);

const handleJWTExpiredError = () =>
  new AppError("Your token has expired! Please log in again.", 401);

const errorHandler = (err, req, res, next) => {
  let error = err;
  error.statusCode = error.statusCode || 500;
  error.status =
    error.status || (`${error.statusCode}`.startsWith("4") ? "fail" : "error");
  error.message = error.message || "Internal Server Error";

  if (err.name === "CastError") error = handleCastErrorDB(err);
  if (err.code === 11000) error = handleDuplicateFieldsDB(err);
  if (err.name === "ValidationError") error = handleValidationErrorDB(err);
  if (err.name === "JsonWebTokenError") error = handleJWTError();
  if (err.name === "TokenExpiredError") error = handleJWTExpiredError();

  if (!error.isOperational) {
    console.error("UNHANDLED ERROR 💥:", err);
  }

  const response = {
    status: error.status,
    message: error.message,
  };

  for (const key of Object.keys(error)) {
    if (
      ![
        "name",
        "message",
        "statusCode",
        "status",
        "isOperational",
        "stack",
      ].includes(key)
    ) {
      response[key] = error[key];
    }
  }

  res.status(error.statusCode).json(response);
};

module.exports = errorHandler;
