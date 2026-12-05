const reviewDao = require("../dao/reviewDao");
const bookingDao = require("../dao/bookingDao");
const AppError = require("../utils/AppError");

async function createReview({ studentId, userRoles, bookingId, rating, comment }) {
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

  const booking = await bookingDao.findById(bookingId);
  if (!booking) {
    throw new AppError("Booking not found", 404);
  }

  if (
    booking.student.toString() !== studentId &&
    !userRoles?.includes("admin")
  ) {
    throw new AppError("Unauthorized to review this booking", 403);
  }

  // Only on completed booking
  if (booking.status !== "completed") {
    throw new AppError("Reviews can only be given for completed bookings", 400);
  }

  // One review per booking
  const existing = await reviewDao.findOne({ booking: bookingId });
  if (existing) {
    throw new AppError("You have already reviewed this booking", 400);
  }

  const review = await reviewDao.create({
    booking: bookingId,
    student: booking.student,
    teacher: booking.teacher,
    rating: numRating,
    comment: comment.trim(),
  });

  return review;
}

module.exports = {
  createReview,
};
