const reviewService = require("../services/review.service");
const asyncHandler = require("../utils/asyncHandler");

// POST /api/reviews - Create review (Student)
const createReview = asyncHandler(async (req, res) => {
  const review = await reviewService.createReview({
    studentId: req.user._id.toString(),
    userRoles: req.user.role,
    bookingId: req.body.bookingId,
    rating: req.body.rating,
    comment: req.body.comment,
  });

  return res.status(201).json({
    message: "Review submitted successfully!",
    review,
  });
});

module.exports = {
  createReview,
};
