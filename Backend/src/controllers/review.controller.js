const Review = require("../models/review.model");
const Booking = require("../models/booking.model");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

// POST /api/reviews - Create review (Student)
const createReview = asyncHandler(async (req, res) => {
  const studentId = req.user._id.toString();
  const { bookingId, rating, comment } = req.body;

  if (!bookingId || !rating || !comment) {
    throw new AppError(
      "Booking ID, rating (1-5), and comment are required",
      400,
    );
  }

  const numRating = Number(rating);
  if (!numRating || numRating < 1 || numRating > 5) {
    throw new AppError("Rating must be between 1 and 5", 400);
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError("Booking not found", 404);
  }

  if (
    booking.student.toString() !== studentId &&
    !req.user.role.includes("admin")
  ) {
    throw new AppError("Unauthorized to review this booking", 403);
  }

  // Only on completed booking
  if (booking.status !== "completed") {
    throw new AppError("Reviews can only be given for completed bookings", 400);
  }

  // One review per booking
  const existing = await Review.findOne({ booking: bookingId });
  if (existing) {
    throw new AppError("You have already reviewed this booking", 400);
  }

  const review = await Review.create({
    booking: bookingId,
    student: booking.student,
    teacher: booking.teacher,
    rating: numRating,
    comment: comment.trim(),
  });

  return res.status(201).json({
    message: "Review submitted successfully!",
    review,
  });
});

module.exports = {
  createReview,
};
