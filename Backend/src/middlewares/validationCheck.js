const { validationResult } = require("express-validator");
const AppError = require("../utils/AppError");

const validationCheck = (req, res, next) => {
  const errors = validationResult(req);
  const validationErrors = errors.isEmpty() ? [] : errors.array();
  if (validationErrors.length > 0) {
    throw new AppError(
      validationErrors[0]?.msg || "Validation error",
      400,
      undefined,
      { errors: validationErrors },
    );
  }
  next();
};

module.exports = validationCheck;
