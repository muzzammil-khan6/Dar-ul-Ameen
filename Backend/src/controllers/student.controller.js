const studentService = require("../services/student.service");
const asyncHandler = require("../utils/asyncHandler");

// GET /api/student/dashboard
const getDashboard = asyncHandler(async (req, res) => {
  const data = await studentService.getDashboard(req.user._id);
  return res.status(200).json(data);
});

// GET /api/student/bookings
const getBookings = asyncHandler(async (req, res) => {
  const data = await studentService.getBookings({
    studentId: req.user._id,
    status: req.query.status,
    page: req.query.page,
    limit: req.query.limit,
  });
  return res.status(200).json(data);
});

// GET /api/student/bookings/:id
const getBookingDetail = asyncHandler(async (req, res) => {
  const data = await studentService.getBookingDetail({
    userId: req.user._id.toString(),
    userRoles: req.user.role,
    bookingId: req.params.id,
  });
  return res.status(200).json(data);
});

// GET /api/student/wallet - Fetch student wallet balance and history
const getStudentWallet = asyncHandler(async (req, res) => {
  const data = await studentService.getStudentWallet(req.user._id);
  return res.status(200).json(data);
});

// POST /api/student/wallet/topup - Student submits topup request
const requestWalletTopup = asyncHandler(async (req, res) => {
  const topup = await studentService.requestWalletTopup({
    studentId: req.user._id,
    amount: req.body.amount,
    paymentMethod: req.body.paymentMethod,
    transactionId: req.body.transactionId,
    screenshot: req.body.screenshot,
  });

  return res.status(201).json({
    message:
      "Wallet top-up request submitted successfully. Waiting for admin approval.",
    topup,
  });
});

// GET /api/student/payment-settings - Return platform payment settings
const getPaymentSettings = asyncHandler(async (req, res) => {
  const data = await studentService.getPaymentSettings();
  return res.status(200).json(data);
});

module.exports = {
  getDashboard,
  getBookings,
  getBookingDetail,
  getStudentWallet,
  requestWalletTopup,
  getPaymentSettings,
};
