const asyncHandler = require("../utils/asyncHandler");
const teacherService = require("../services/teacher.service");

// GET /api/teacher/schedule - VIEW ONLY (No teacherApprovalMiddleware)
const getSchedule = asyncHandler(async (req, res) => {
  const scheduleData = await teacherService.getSchedule(req.user._id);

  if (!scheduleData) {
    return res.status(200).json({
      schedule: null,
      bookedSlots: [],
      message: "No schedule found. Please configure your schedule.",
    });
  }

  return res.status(200).json({
    schedule: scheduleData,
    bookedSlots: scheduleData.bookedSlots,
  });
});

// PUT /api/teacher/schedule - EDIT ONLY 5-Step Wizard
const updateSchedule = asyncHandler(async (req, res) => {
  const scheduleData = await teacherService.updateSchedule(req.user, req.body);
  return res.status(200).json({
    message: "Schedule updated successfully!",
    schedule: scheduleData,
    bookedSlots: scheduleData?.bookedSlots || [],
  });
});

// POST /api/teacher/schedule/card - Add or update a subject card
const addOrUpdateSubjectCard = asyncHandler(async (req, res) => {
  const scheduleData = await teacherService.addOrUpdateSubjectCard(
    req.user,
    req.body,
  );
  return res.status(200).json({
    message: "Subject card saved successfully",
    schedule: scheduleData,
    bookedSlots: scheduleData?.bookedSlots || [],
  });
});

// DELETE /api/teacher/schedule/card/:subjectName - Delete a subject card
const deleteSubjectCard = asyncHandler(async (req, res) => {
  const scheduleData = await teacherService.deleteSubjectCard(
    req.user._id,
    req.params.subjectName,
  );
  return res.status(200).json({
    message: `Subject "${req.params.subjectName}" deleted successfully`,
    schedule: scheduleData,
    bookedSlots: scheduleData?.bookedSlots || [],
  });
});

// PUT /api/teacher/schedule/days - Update days per week and selected days
const updateDays = asyncHandler(async (req, res) => {
  const scheduleData = await teacherService.updateDays(req.user._id, req.body);
  return res.status(200).json({
    message: "Teaching days updated successfully",
    schedule: scheduleData,
    bookedSlots: scheduleData?.bookedSlots || [],
  });
});

// POST /api/teacher/schedule/slot - Add a new time slot
const addSlot = asyncHandler(async (req, res) => {
  const scheduleData = await teacherService.addSlot(req.user._id, req.body);
  return res.status(200).json({
    message: "Time slot added successfully across all teaching days",
    schedule: scheduleData,
    bookedSlots: scheduleData?.bookedSlots || [],
  });
});

// DELETE /api/teacher/schedule/slot/:id
const deleteSlot = asyncHandler(async (req, res) => {
  const scheduleData = await teacherService.deleteSlot(
    req.user._id,
    req.params.id,
  );
  return res.status(200).json({
    message: "Time slot deleted successfully from all days",
    timeSlots: scheduleData?.timeSlots || [],
    schedule: scheduleData,
    bookedSlots: scheduleData?.bookedSlots || [],
  });
});

// GET /api/teacher/dashboard (TeacherApprovalMiddleware)
const getDashboard = asyncHandler(async (req, res) => {
  const result = await teacherService.getDashboard(req.user._id);
  return res.status(200).json(result);
});

// GET /api/teacher/bookings (TeacherApprovalMiddleware)
const getBookings = asyncHandler(async (req, res) => {
  const result = await teacherService.getBookings(req.user._id, req.query);
  return res.status(200).json(result);
});

// GET /api/teacher/wallet (TeacherApprovalMiddleware)
const getWallet = asyncHandler(async (req, res) => {
  const result = await teacherService.getWallet(req.user._id);
  return res.status(200).json(result);
});

// POST /api/teacher/wallet/withdraw (TeacherApprovalMiddleware)
const requestWithdraw = asyncHandler(async (req, res) => {
  const withdrawDoc = await teacherService.requestWithdraw(
    req.user._id,
    req.body,
  );
  return res.status(201).json({
    message: "Withdrawal request submitted successfully",
    withdraw: withdrawDoc,
  });
});

// GET /api/teacher/reviews (TeacherApprovalMiddleware)
const getReviews = asyncHandler(async (req, res) => {
  const result = await teacherService.getReviews(req.user._id);
  return res.status(200).json(result);
});

module.exports = {
  getSchedule,
  updateSchedule,
  deleteSlot,
  addOrUpdateSubjectCard,
  deleteSubjectCard,
  updateDays,
  addSlot,
  getDashboard,
  getBookings,
  getWallet,
  requestWithdraw,
  getReviews,
};
