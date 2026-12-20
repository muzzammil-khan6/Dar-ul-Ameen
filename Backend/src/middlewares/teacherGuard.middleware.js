const AppError = require("../utils/AppError");

const teacherApprovalMiddleware = (req, res, next) => {
  try {
    const session = req.session;
    const user = req.user;

    if (!session || session.activeRole !== "teacher") {
      return next(new AppError("Access denied: Teacher role required", 403));
    }

    if (user.isBlocked) {
      return next(
        new AppError("Your account has been blocked by Admin.", 403, "BLOCKED"),
      );
    }

    if (user.teachingStatus === "pending") {
      return next(
        new AppError(
          "Your profile is under review. Admin has not approved you yet. You will get access after approval.",
          403,
          "PENDING_APPROVAL",
        ),
      );
    }

    if (user.teachingStatus === "rejected") {
      return next(
        new AppError(
          "Your teaching request was rejected. Access denied.",
          403,
          "REJECTED",
        ),
      );
    }

    next();
  } catch (error) {
    // Unexpected failure -> server error, not an auth failure (401 would log the user out)
    next(error);
  }
};

module.exports = teacherApprovalMiddleware;
