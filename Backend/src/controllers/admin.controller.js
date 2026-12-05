const asyncHandler = require("../utils/asyncHandler");
const adminService = require("../services/admin.service");

// 1. Fetch Teacher Approvals - Get list of pending teachers
const requestsController = asyncHandler(async (req, res) => {
  const pendingTeachers = await adminService.getPendingTeacherRequests();

  if (pendingTeachers.length === 0) {
    return res.status(200).json({
      message: "No pending teaching requests found",
      count: 0,
      requests: [],
    });
  }

  return res.status(200).json({
    message: "Pending teaching requests successfully fetched",
    count: pendingTeachers.length,
    requests: pendingTeachers,
  });
});

// 2. Accept Teacher - Approve teacher
const approveTeacherController = asyncHandler(async (req, res) => {
  const teacher = await adminService.approveTeacher(req.params.id);

  return res.status(200).json({
    message: `Teacher ${teacher.fullName} successfully approved.`,
    user: {
      id: teacher._id,
      fullName: teacher.fullName,
      email: teacher.email,
      role: "teacher",
      teachingStatus: teacher.teachingStatus,
    },
  });
});

// 3. Reject Teacher - Reject teacher
const rejectTeacherController = asyncHandler(async (req, res) => {
  const teacher = await adminService.rejectTeacher(req.params.id);

  return res.status(200).json({
    message: `Teacher request for ${teacher.fullName} was rejected.`,
    user: {
      id: teacher._id,
      fullName: teacher.fullName,
      email: teacher.email,
      role: "teacher",
      teachingStatus: teacher.teachingStatus,
    },
  });
});

// Block / Unblock teacher
const toggleBlockTeacherController = asyncHandler(async (req, res) => {
  const teacher = await adminService.toggleBlockTeacher(req.params.id);

  return res.status(200).json({
    message: `Teacher ${teacher.fullName} has been ${
      teacher.isBlocked ? "blocked" : "unblocked"
    } successfully.`,
    teacher: {
      id: teacher._id,
      fullName: teacher.fullName,
      email: teacher.email,
      isBlocked: teacher.isBlocked,
    },
  });
});

// GET /api/admin/teachers - Get all teachers
const getAllTeachersController = asyncHandler(async (req, res) => {
  const teachers = await adminService.getAllTeachers();
  return res.status(200).json({ teachers });
});

// GET /api/admin/dashboard - Get admin stats
const getDashboardController = asyncHandler(async (req, res) => {
  const result = await adminService.getDashboard();
  return res.status(200).json(result);
});

// GET /api/admin/subjects
const getSubjectsController = asyncHandler(async (req, res) => {
  const subjects = await adminService.getSubjects();
  return res.status(200).json({ subjects });
});

// POST /api/admin/subjects
const createSubjectController = asyncHandler(async (req, res) => {
  const result = await adminService.createSubject(req.body);
  return res.status(201).json({
    message: "Subject created successfully with rate",
    subject: result.subject,
    rate: result.rate,
  });
});

// PUT /api/admin/subjects/:id
const updateSubjectController = asyncHandler(async (req, res) => {
  const subject = await adminService.updateSubject(req.params.id, req.body);
  return res.status(200).json({
    message: "Subject updated successfully",
    subject,
  });
});

// DELETE /api/admin/subjects/:id
const deleteSubjectController = asyncHandler(async (req, res) => {
  await adminService.deleteSubject(req.params.id);
  return res.status(200).json({ message: "Subject deleted successfully" });
});

// GET /api/admin/rates
const getRatesController = asyncHandler(async (req, res) => {
  const rates = await adminService.getRates();
  return res.status(200).json({ rates });
});

// POST /api/admin/rates
const createRateController = asyncHandler(async (req, res) => {
  const rate = await adminService.createRate(req.body);
  return res.status(201).json({
    message: "Rate saved successfully",
    rate,
  });
});

// DELETE /api/admin/rates/:id
const deleteRateController = asyncHandler(async (req, res) => {
  await adminService.deleteRate(req.params.id);
  return res.status(200).json({ message: "Rate deleted successfully" });
});

// GET /api/admin/bookings
const getBookingsController = asyncHandler(async (req, res) => {
  const bookings = await adminService.getBookings(req.query.status);
  return res.status(200).json({ bookings });
});

// PUT /api/admin/bookings/:id/approve-payment - Admin approves payment for booking
const approveBookingPaymentController = asyncHandler(async (req, res) => {
  const booking = await adminService.approveBookingPayment(req.params.id);
  return res.status(200).json({
    message: "Payment approved successfully. Classes are confirmed and live!",
    booking,
  });
});

// PUT /api/admin/bookings/:id/reject-payment - Admin rejects payment for booking
const rejectBookingPaymentController = asyncHandler(async (req, res) => {
  const booking = await adminService.rejectBookingPayment(
    req.params.id,
    req.body.reason,
  );
  return res.status(200).json({
    message:
      "Payment rejected. Any wallet deductions have been refunded to the student.",
    booking,
  });
});

// GET /api/admin/payments
const getPaymentsController = asyncHandler(async (req, res) => {
  const payments = await adminService.getPayments();
  return res.status(200).json({ payments });
});

// GET /api/admin/withdraws
const getWithdrawsController = asyncHandler(async (req, res) => {
  const withdraws = await adminService.getWithdraws();
  return res.status(200).json({ withdraws });
});

// PUT /api/admin/withdraws/:id/approve
const approveWithdrawController = asyncHandler(async (req, res) => {
  const withdraw = await adminService.approveWithdraw(
    req.params.id,
    req.body.adminNote,
  );
  return res.status(200).json({
    message: "Withdrawal request approved successfully",
    withdraw,
  });
});

// PUT /api/admin/withdraws/:id/reject
const rejectWithdrawController = asyncHandler(async (req, res) => {
  const withdraw = await adminService.rejectWithdraw(
    req.params.id,
    req.body.adminNote,
  );
  return res.status(200).json({
    message: "Withdrawal request rejected",
    withdraw,
  });
});

// GET /api/admin/settings
const getSettingsController = asyncHandler(async (req, res) => {
  const settings = await adminService.getSettings();
  return res.status(200).json({ settings });
});

// PUT /api/admin/settings/commission
const updateCommissionController = asyncHandler(async (req, res) => {
  const settings = await adminService.updateCommission(req.body);
  return res.status(200).json({
    message: "Platform settings updated successfully",
    settings,
  });
});

// GET /api/admin/wallet-requests - Admin views student wallet topup requests
const getWalletRequestsController = asyncHandler(async (req, res) => {
  const requests = await adminService.getWalletRequests(req.query.status);
  return res.status(200).json({ requests });
});

// PUT /api/admin/wallet-requests/:id/approve - Admin approves wallet topup
const approveWalletRequestController = asyncHandler(async (req, res) => {
  const topup = await adminService.approveWalletRequest(
    req.params.id,
    req.body.adminNote,
  );
  return res.status(200).json({
    message: "Wallet topup approved and credited to student wallet.",
    topup,
  });
});

// PUT /api/admin/wallet-requests/:id/reject - Admin rejects wallet topup
const rejectWalletRequestController = asyncHandler(async (req, res) => {
  const topup = await adminService.rejectWalletRequest(
    req.params.id,
    req.body.adminNote,
  );
  return res.status(200).json({
    message: "Wallet topup request rejected.",
    topup,
  });
});

module.exports = {
  requestsController,
  approveTeacherController,
  rejectTeacherController,
  toggleBlockTeacherController,
  getAllTeachersController,
  getDashboardController,
  getSubjectsController,
  createSubjectController,
  updateSubjectController,
  deleteSubjectController,
  getRatesController,
  createRateController,
  deleteRateController,
  getBookingsController,
  approveBookingPaymentController,
  rejectBookingPaymentController,
  getPaymentsController,
  getWithdrawsController,
  approveWithdrawController,
  rejectWithdrawController,
  getSettingsController,
  updateCommissionController,
  getWalletRequestsController,
  approveWalletRequestController,
  rejectWalletRequestController,
};
