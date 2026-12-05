const trialService = require("../services/trial.service");
const asyncHandler = require("../utils/asyncHandler");

// POST /api/trials - Student books a free trial
const createTrial = asyncHandler(async (req, res) => {
  const trial = await trialService.createTrial({
    studentId: req.user._id,
    teacherId: req.body.teacherId,
    subject: req.body.subject,
    grade: req.body.grade,
    day: req.body.day,
    seat: req.body.seat,
    startTime: req.body.startTime,
    endTime: req.body.endTime,
  });

  return res.status(201).json({
    message: "Free trial requested successfully.",
    trial,
  });
});

// PUT /api/trials/:id/accept - Teacher accepts trial
const acceptTrial = asyncHandler(async (req, res) => {
  const trial = await trialService.acceptTrial({
    teacherId: req.user._id,
    trialId: req.params.id,
  });

  return res.status(200).json({
    message: "Trial request accepted successfully",
    trial,
  });
});

// PUT /api/trials/:id/reject - Teacher rejects trial
const rejectTrial = asyncHandler(async (req, res) => {
  const trial = await trialService.rejectTrial({
    teacherId: req.user._id,
    trialId: req.params.id,
    reason: req.body.reason,
  });

  return res.status(200).json({
    message: "Trial request rejected",
    trial,
  });
});

// PUT /api/trials/:id/cancel - Student or Teacher cancels trial
const cancelTrial = asyncHandler(async (req, res) => {
  const trial = await trialService.cancelTrial({
    userId: req.user._id,
    trialId: req.params.id,
    reason: req.body.reason,
  });

  return res.status(200).json({
    message: "Trial cancelled successfully",
    trial,
  });
});

// PUT /api/trials/:id/complete - Teacher marks trial completed
const completeTrial = asyncHandler(async (req, res) => {
  const trial = await trialService.completeTrial({
    teacherId: req.user._id,
    trialId: req.params.id,
  });

  return res.status(200).json({
    message: "Trial class marked as completed",
    trial,
  });
});

// GET /api/trials/:id - Fetch single trial with live countdown & Meet info
const getTrialById = asyncHandler(async (req, res) => {
  const data = await trialService.getTrialById({
    userId: req.user._id.toString(),
    userRoles: req.user.role,
    trialId: req.params.id,
  });

  return res.status(200).json(data);
});

// GET /api/trials/student - Student fetches their trials
const getStudentTrials = asyncHandler(async (req, res) => {
  const trials = await trialService.getStudentTrials({
    studentId: req.user._id,
    status: req.query.status,
  });

  return res.status(200).json({ trials });
});

// GET /api/trials/teacher - Teacher fetches their trial requests
const getTeacherTrials = asyncHandler(async (req, res) => {
  const trials = await trialService.getTeacherTrials({
    teacherId: req.user._id,
    status: req.query.status,
  });

  return res.status(200).json({ trials });
});

module.exports = {
  createTrial,
  acceptTrial,
  rejectTrial,
  cancelTrial,
  completeTrial,
  getTrialById,
  getStudentTrials,
  getTeacherTrials,
  computeTrialStatusAndMeet: trialService.computeTrialStatusAndMeet,
  getSlotDateTime: trialService.getSlotDateTime,
  calculateCountdown: trialService.calculateCountdown,
};
