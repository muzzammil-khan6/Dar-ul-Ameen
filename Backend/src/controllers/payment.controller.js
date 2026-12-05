const paymentService = require("../services/payment.service");
const asyncHandler = require("../utils/asyncHandler");

// POST /api/payments/pay - Pay for booking (Student)
const payForBooking = asyncHandler(async (req, res) => {
  const result = await paymentService.payForBooking({
    studentId: req.user._id.toString(),
    userRoles: req.user.role,
    bookingId: req.body.bookingId,
    paymentMethod: req.body.paymentMethod || "wallet",
    transactionId: req.body.transactionId,
    paymentProof: req.body.paymentProof,
  });

  return res.status(200).json(result);
});

module.exports = {
  payForBooking,
};
