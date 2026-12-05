const bookingService = require("../services/booking.service");
const asyncHandler = require("../utils/asyncHandler");

// POST /api/bookings - Create new booking (Student)
const createBooking = asyncHandler(async (req, res) => {
  const bookingObj = await bookingService.createBooking({
    studentId: req.user._id,
    teacherId: req.body.teacherId,
    subject: req.body.subject,
    grade: req.body.grade,
    startDate: req.body.startDate,
    timeSlot: req.body.timeSlot,
  });

  return res.status(201).json({
    message:
      "Booking request created successfully. Waiting for teacher acceptance.",
    booking: bookingObj,
  });
});

// PUT /api/bookings/:id/accept - Teacher accepts booking
const acceptBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.acceptBooking({
    teacherId: req.user._id,
    bookingId: req.params.id,
  });

  return res.status(200).json({
    message:
      "Booking accepted. Waiting for student to pay within 24 hours.",
    booking,
  });
});

// PUT /api/bookings/:id/reject - Teacher rejects booking
const rejectBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.rejectBooking({
    teacherId: req.user._id,
    bookingId: req.params.id,
    reason: req.body.reason,
  });

  return res.status(200).json({
    message: "Booking rejected and cancelled",
    booking,
  });
});

// PUT /api/bookings/:id/cancel - Student or Teacher cancels booking
const cancelBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.cancelBooking({
    userId: req.user._id.toString(),
    userRoles: req.user.role,
    bookingId: req.params.id,
    reason: req.body.reason,
  });

  return res.status(200).json(result);
});

// POST /api/bookings/:id/chat - Send chat message
const sendChat = asyncHandler(async (req, res) => {
  const populatedMsg = await bookingService.sendChat({
    user: req.user,
    session: req.session,
    bookingId: req.params.id,
    message: req.body.message,
  });

  return res.status(201).json({
    message: "Message sent",
    chat: populatedMsg,
  });
});

module.exports = {
  createBooking,
  acceptBooking,
  rejectBooking,
  cancelBooking,
  sendChat,
  generateClasses: bookingService.generateClasses,
  expireOverdueBookings: bookingService.expireOverdueBookings,
};
