const Trial = require("../models/trial.model");
const Booking = require("../models/booking.model");
const Auth = require("../models/auth.model");
const Schedule = require("../models/schedule.model");
const { emitToUser, emitToAdmin } = require("../services/socket.service");
const {
  getNextDayOccurrence,
  checkTimeOverlap,
} = require("../utils/seatHelper");
const asyncHandler = require("../utils/asyncHandler");
const { computeTrialStatusAndMeet } = require("../utils/trilaHelper");
const { dateObjConvertor } = require("../utils/dateObjConvertor");

// POST /api/trials - Student books a free trial
const createTrial = asyncHandler(async (req, res) => {
  const studentId = req.user._id;
  let { teacherId, subject, grade, day, seat, startTime, endTime } = req.body;

  if (!seat && startTime && endTime) {
    seat = { startTime, endTime };
  }

  if (
    !teacherId ||
    !subject ||
    !grade ||
    !day ||
    !seat ||
    !seat.startTime ||
    !seat.endTime
  ) {
    return res.status(400).json({
      message:
        "Teacher, subject, grade, day, and seat (startTime & endTime) are required.",
    });
  }

  // Verify Teacher exists, is approved, not blocked
  const teacher = await Auth.findOne({
    _id: teacherId,
    role: "teacher",
    teachingStatus: "approved",
    isBlocked: { $ne: true },
  });
  if (!teacher) {
    return res
      .status(404)
      .json({ message: "Teacher not found or not approved." });
  }

  // Verify Teacher Schedule
  const schedule = await Schedule.findOne({ teacher: teacherId });
  if (!schedule) {
    return res
      .status(400)
      .json({ message: "Teacher has not configured their schedule yet." });
  }

  // Verify day is among teacher's selected days
  if (!schedule.selectedDays.includes(day)) {
    return res
      .status(400)
      .json({ message: `Teacher is not available on ${day}.` });
  }

  // Verify subject & grade
  const subDoc = schedule.subjects.find((s) => s.name === subject);
  if (!subDoc) {
    return res
      .status(400)
      .json({ message: `Teacher does not teach ${subject}.` });
  }
  if (
    subDoc.grades &&
    subDoc.grades.length > 0 &&
    !subDoc.grades.includes(grade)
  ) {
    return res
      .status(400)
      .json({ message: `Teacher does not teach ${subject} for ${grade}.` });
  }

  // RULE 2: Only 1 Trial per Student per Teacher for same subject.
  const existingTrial = await Trial.findOne({
    student: studentId,
    teacher: teacherId,
    subject,
    status: { $in: ["pending", "accepted", "completed"] },
  });
  if (existingTrial) {
    return res.status(400).json({
      message: "You already took a trial with this teacher",
      alreadyTaken: true,
      trialStatus: existingTrial.status,
    });
  }

  // RULE 7: Availability check - check conflicting Trials
  const conflictingTrials = await Trial.find({
    teacher: teacherId,
    day,
    status: { $in: ["pending", "accepted"] },
  });
  for (const t of conflictingTrials) {
    if (
      checkTimeOverlap(seat.startTime, seat.endTime, t.startTime, t.endTime)
    ) {
      return res.status(409).json({
        message:
          "Is time par pehle se Trial / Booking hai, doosra time ya din dekho",
      });
    }
  }

  // Check conflicting Paid Bookings
  const conflictingPaidBookings = await Booking.find({
    teacher: teacherId,
    status: {
      $in: [
        "pending",
        "accepted_by_teacher",
        "payment_done, waiting_for_admin",
        "active",
        "confirmed",
      ],
    },
  });
  for (const b of conflictingPaidBookings) {
    if (
      b.timeSlot &&
      checkTimeOverlap(
        seat.startTime,
        seat.endTime,
        b.timeSlot.startTime,
        b.timeSlot.endTime,
      )
    ) {
      return res.status(409).json({
        message:
          "Is time par pehle se Trial / Booking hai, doosra time ya din dekho",
      });
    }
  }

  // Student conflict check across active trials
  const studentActiveTrials = await Trial.find({
    student: studentId,
    day,
    status: { $in: ["pending", "accepted"] },
  });
  for (const t of studentActiveTrials) {
    if (
      checkTimeOverlap(seat.startTime, seat.endTime, t.startTime, t.endTime)
    ) {
      return res.status(409).json({
        message:
          "You already have another trial scheduled at this time. Please choose another slot.",
      });
    }
  }

  const studentActiveBookings = await Booking.find({
    student: studentId,
    status: {
      $in: [
        "pending",
        "accepted_by_teacher",
        "payment_done, waiting_for_admin",
        "active",
        "confirmed",
      ],
    },
  });
  for (const b of studentActiveBookings) {
    if (
      b.timeSlot &&
      checkTimeOverlap(
        seat.startTime,
        seat.endTime,
        b.timeSlot.startTime,
        b.timeSlot.endTime,
      )
    ) {
      return res.status(409).json({
        message:
          "You already have a paid package booked at this time. Please choose another slot.",
      });
    }
  }

  const duration = schedule.duration;
  const trialDate = getNextDayOccurrence(day);

  const trial = await Trial.create({
    student: studentId,
    teacher: teacherId,
    subject,
    grade,
    day,
    date: trialDate,
    startTime: seat.startTime,
    endTime: seat.endTime,
    duration,
    status: "pending",
  });

  emitToUser(teacherId, "trialUpdated", {
    trial,
    action: "created",
    message: "New free trial request received!",
  });
  emitToAdmin("trialUpdated", {
    trial,
    action: "created",
  });

  return res.status(201).json({
    message: "Free trial requested successfully.",
    trial,
  });
});

// PUT /api/trials/:id/accept - Teacher accepts trial
const acceptTrial = asyncHandler(async (req, res) => {
  const teacherId = req.user._id;
  const { id } = req.params;

  const trial = await Trial.findOne({ _id: id, teacher: teacherId });
  if (!trial) {
    return res.status(404).json({ message: "Trial not found" });
  }

  if (trial.status !== "pending") {
    return res.status(400).json({
      message: `Trial cannot be accepted from '${trial.status}' status`,
    });
  }

  // Trial Status = accepted. Do NOT show [Complete] / [Cancel] button yet. Do NOT create a permanent Class.
  trial.status = "accepted";
  await trial.save();

  emitToUser(trial.student, "trialUpdated", {
    trial,
    action: "accepted",
    message: "Teacher accepted your trial request!",
  });
  emitToUser(trial.teacher, "trialUpdated", {
    trial,
    action: "accepted",
    message: "You accepted the trial request.",
  });
  emitToAdmin("trialUpdated", {
    trial,
    action: "accepted",
  });

  return res.status(200).json({
    message: "Trial request accepted successfully",
    trial,
  });
});

// PUT /api/trials/:id/reject - Teacher rejects trial
const rejectTrial = asyncHandler(async (req, res) => {
  const teacherId = req.user._id;
  const { id } = req.params;
  const { reason } = req.body;

  const trial = await Trial.findOne({ _id: id, teacher: teacherId });
  if (!trial) {
    return res.status(404).json({ message: "Trial not found" });
  }

  if (trial.status !== "pending") {
    return res.status(400).json({
      message: `Trial cannot be rejected from '${trial.status}' status`,
    });
  }

  trial.status = "rejected";
  trial.rejectionReason = reason || "Teacher unavailable at requested time";
  await trial.save();

  emitToUser(trial.student, "trialUpdated", {
    trial,
    action: "rejected",
    message: "Teacher declined your trial request.",
  });
  emitToUser(trial.teacher, "trialUpdated", {
    trial,
    action: "rejected",
    message: "Trial request rejected.",
  });
  emitToAdmin("trialUpdated", {
    trial,
    action: "rejected",
  });

  return res.status(200).json({
    message: "Trial request rejected",
    trial,
  });
});

// PUT /api/trials/:id/cancel - Student or Teacher cancels trial
const cancelTrial = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { id } = req.params;
  const { reason } = req.body;

  const trial = await Trial.findById(id);
  if (!trial) {
    return res.status(404).json({ message: "Trial not found" });
  }

  const isStudent = trial.student.toString() === userId.toString();
  const isTeacher = trial.teacher.toString() === userId.toString();

  if (!isStudent && !isTeacher) {
    return res
      .status(403)
      .json({ message: "Unauthorized to cancel this trial" });
  }

  if (["completed", "cancelled", "rejected"].includes(trial.status)) {
    return res.status(400).json({
      message: `Cannot cancel a ${trial.status} trial`,
    });
  }

  // Cancel Rule: Student can Cancel Trial ONLY before Start Time
  if (isStudent && trial.status === "accepted") {
    const now = new Date();
    const startDateTime = dateObjConvertor(trial.date, trial.startTime);
    if (now >= startDateTime) {
      return res.status(400).json({
        message: "Student can cancel trial only before start time",
      });
    }
  }

  trial.status = "cancelled";
  trial.cancelledBy = isStudent ? "student" : "teacher";
  trial.cancellationReason = reason || "Cancelled by user";
  await trial.save();

  emitToUser(trial.student, "trialUpdated", {
    trial,
    action: "cancelled",
    message: "Trial was cancelled.",
  });
  emitToUser(trial.teacher, "trialUpdated", {
    trial,
    action: "cancelled",
    message: "Trial was cancelled.",
  });
  emitToAdmin("trialUpdated", {
    trial,
    action: "cancelled",
  });

  return res.status(200).json({
    message: "Trial cancelled successfully",
    trial,
  });
});

// PUT /api/trials/:id/complete - Teacher marks trial completed
const completeTrial = asyncHandler(async (req, res) => {
  const teacherId = req.user._id;
  const { id } = req.params;

  const trial = await Trial.findOne({ _id: id, teacher: teacherId });
  if (!trial) {
    return res.status(404).json({ message: "Trial not found" });
  }

  if (trial.status !== "accepted") {
    return res.status(400).json({
      message: `Only accepted trials can be marked completed`,
    });
  }

  // Rule: Teacher can Mark Complete ONLY after Class End Time
  const now = new Date();
  const startDateTime = dateObjConvertor(trial.date, trial.startTime);
  let endDateTime = dateObjConvertor(trial.date, trial.endTime);
  if (endDateTime <= startDateTime) {
    endDateTime = new Date(endDateTime.getTime() + 24 * 60 * 60 * 1000);
  }

  if (now <= endDateTime) {
    return res.status(400).json({
      message: "Teacher can mark complete only after class end time",
    });
  }

  trial.status = "completed";
  trial.completedAt = new Date();
  await trial.save();

  emitToUser(trial.student, "trialUpdated", {
    trial,
    action: "completed",
    message: "Trial class marked as completed.",
  });
  emitToUser(trial.teacher, "trialUpdated", {
    trial,
    action: "completed",
    message: "Trial class marked as completed.",
  });
  emitToAdmin("trialUpdated", {
    trial,
    action: "completed",
  });

  return res.status(200).json({
    message: "Trial class marked as completed",
    trial,
  });
});

// GET /api/trials/:id - Fetch single trial with live countdown & Meet info
const getTrialById = asyncHandler(async (req, res) => {
  const userId = req.user._id.toString();
  const { id } = req.params;

  const trial = await Trial.findById(id)
    .populate("teacher", "fullName email picture city country")
    .populate("student", "fullName email picture phone city country");

  if (!trial) {
    return res.status(404).json({ message: "Trial not found" });
  }

  const isStudent = (trial.student?._id || trial.student).toString() === userId;
  const isTeacher = (trial.teacher?._id || trial.teacher).toString() === userId;
  const isAdmin = req.user.role?.includes("admin");

  if (!isStudent && !isTeacher && !isAdmin) {
    return res.status(403).json({ message: "Unauthorized to view this trial" });
  }

  const userRole = isTeacher ? "teacher" : "student";
  const timingInfo = await computeTrialStatusAndMeet(trial, userRole);

  return res.status(200).json({
    trial,
    ...timingInfo,
  });
});

// GET /api/trials/student - Student fetches their trials
const getStudentTrials = asyncHandler(async (req, res) => {
  const studentId = req.user._id;
  const { status } = req.query;

  const allTrials = await Trial.find({ student: studentId })
    .populate("teacher", "fullName email picture city country")
    .sort({ updatedAt: -1, createdAt: -1 });

  // Deduplicate: only one instance of a trial (the latest update) per time slot
  const seenSlots = new Set();
  const latestTrials = [];

  for (const t of allTrials) {
    const teacherId = (t.teacher?._id || t.teacher)?.toString();
    const slotKey = `${teacherId}_${(t.day || "").toLowerCase()}_${t.startTime}_${t.endTime}`;
    if (!seenSlots.has(slotKey)) {
      seenSlots.add(slotKey);
      latestTrials.push(t);
    }
  }

  const filtered =
    status && status !== "All"
      ? latestTrials.filter(
          (t) => t.status?.toLowerCase() === status.toLowerCase(),
        )
      : latestTrials;

  // Attach countdown, meetLink, canJoin, canComplete, canCancel
  const enhancedTrials = await Promise.all(
    filtered.map(async (t) => {
      const timingInfo = await computeTrialStatusAndMeet(t, "student");
      const obj = t.toObject ? t.toObject() : { ...t };
      return {
        ...obj,
        ...timingInfo,
      };
    }),
  );

  return res.status(200).json({ trials: enhancedTrials });
});

// GET /api/trials/teacher - Teacher fetches their trial requests
const getTeacherTrials = asyncHandler(async (req, res) => {
  const teacherId = req.user._id;
  const { status } = req.query;

  const allTrials = await Trial.find({ teacher: teacherId })
    .populate("student", "fullName email picture phone city country")
    .sort({ updatedAt: -1, createdAt: -1 });

  // Deduplicate: only one instance of a trial (the latest update) per student time slot
  const seenSlots = new Set();
  const latestTrials = [];

  for (const t of allTrials) {
    const studentId = (t.student?._id || t.student)?.toString();
    const slotKey = `${studentId}_${(t.day || "").toLowerCase()}_${t.startTime}_${t.endTime}`;
    if (!seenSlots.has(slotKey)) {
      seenSlots.add(slotKey);
      latestTrials.push(t);
    }
  }

  const filtered =
    status && status !== "All"
      ? latestTrials.filter(
          (t) => t.status?.toLowerCase() === status.toLowerCase(),
        )
      : latestTrials;

  // Attach countdown, meetLink, canJoin, canComplete, canCancel
  const enhancedTrials = await Promise.all(
    filtered.map(async (t) => {
      const timingInfo = await computeTrialStatusAndMeet(t, "teacher");
      const obj = t.toObject ? t.toObject() : { ...t };
      return {
        ...obj,
        ...timingInfo,
      };
    }),
  );

  return res.status(200).json({ trials: enhancedTrials });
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
};
