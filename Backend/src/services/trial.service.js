const trialDao = require("../dao/trialDao");
const bookingDao = require("../dao/bookingDao");
const authDao = require("../dao/authDao");
const scheduleDao = require("../dao/scheduleDao");
const { emitToUser, emitToAdmin } = require("./socket.service");
const {
  getNextDayOccurrence,
  checkTimeOverlap,
  timeToMinutes,
} = require("../utils/seatHelper");
const AppError = require("../utils/AppError");

// Helper to convert date + time string to Date object
function getSlotDateTime(dateVal, timeStr) {
  const d = new Date(dateVal);
  const totalMins = timeToMinutes(timeStr);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  d.setHours(hours, mins, 0, 0);
  return d;
}

// Helper to calculate countdown string
function calculateCountdown(startDateTime, now) {
  const diffMs = startDateTime.getTime() - now.getTime();
  if (diffMs <= 0) return "Class starting now";
  const totalMinutes = Math.floor(diffMs / (1000 * 60));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const mins = totalMinutes % 60;

  if (days > 0) {
    return `Class in ${days} day${days > 1 ? "s" : ""}, ${hours} hour${hours > 1 ? "s" : ""}, ${mins} min${mins !== 1 ? "s" : ""}`;
  }
  if (hours > 0) {
    return `Class in ${hours} hour${hours > 1 ? "s" : ""}, ${mins} min${mins !== 1 ? "s" : ""}`;
  }
  return `Class in ${mins} min${mins !== 1 ? "s" : ""}`;
}

// Fast Helper to compute dynamic timing attributes per Trial without blocking external API calls
function computeTrialStatusAndMeet(trial, userRole = "student") {
  if (trial.status !== "accepted") {
    return {
      countdown: null,
      meetLink: null,
      canJoin: false,
      canComplete: false,
      canCancel: trial.status === "pending",
      timingState: trial.status,
    };
  }

  const now = new Date();
  const startDateTime = getSlotDateTime(trial.date, trial.startTime);
  let endDateTime = getSlotDateTime(trial.date, trial.endTime);
  if (endDateTime <= startDateTime) {
    endDateTime = new Date(endDateTime.getTime() + 24 * 60 * 60 * 1000);
  }

  if (now < startDateTime) {
    return {
      countdown: calculateCountdown(startDateTime, now),
      meetLink: null,
      canJoin: false,
      canComplete: false,
      canCancel: userRole === "student",
      timingState: "before",
    };
  }

  if (now >= startDateTime && now <= endDateTime) {
    return {
      countdown: "Live Now",
      meetLink: trial.meetLink,
      canJoin: Boolean(trial.meetLink),
      canComplete: false,
      canCancel: false,
      timingState: "live",
    };
  }

  return {
    countdown: "Class Ended",
    meetLink: null,
    canJoin: false,
    canComplete: userRole === "teacher",
    canCancel: false,
    timingState: "after",
  };
}

async function createTrial({ studentId, teacherId, subject, grade, day, seat, startTime, endTime }) {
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
    throw new AppError(
      "Teacher, subject, grade, day, and seat (startTime & endTime) are required.",
      400,
    );
  }

  const teacher = await authDao.findApprovedTeacherById(teacherId);
  if (!teacher) {
    throw new AppError("Teacher not found or not approved.", 404);
  }

  const schedule = await scheduleDao.findOne({ teacher: teacherId });
  if (!schedule) {
    throw new AppError("Teacher has not configured their schedule yet.", 400);
  }

  if (!schedule.selectedDays.includes(day)) {
    throw new AppError(`Teacher is not available on ${day}.`, 400);
  }

  const subDoc = schedule.subjects.find((s) => s.name === subject);
  if (!subDoc) {
    throw new AppError(`Teacher does not teach ${subject}.`, 400);
  }
  if (
    subDoc.grades &&
    subDoc.grades.length > 0 &&
    !subDoc.grades.includes(grade)
  ) {
    throw new AppError(`Teacher does not teach ${subject} for ${grade}.`, 400);
  }

  const existingTrial = await trialDao.findOne({
    student: studentId,
    teacher: teacherId,
    subject,
    status: { $in: ["pending", "accepted", "completed"] },
  });
  if (existingTrial) {
    throw new AppError(
      "You already took a trial with this teacher",
      400,
      undefined,
      {
        alreadyTaken: true,
        trialStatus: existingTrial.status,
      },
    );
  }

  const conflictingTrials = await trialDao.findAll({
    teacher: teacherId,
    day,
    status: { $in: ["pending", "accepted"] },
  });
  for (const t of conflictingTrials) {
    if (
      checkTimeOverlap(seat.startTime, seat.endTime, t.startTime, t.endTime)
    ) {
      throw new AppError(
        "Is time par pehle se Trial / Booking hai, doosra time ya din dekho",
        409,
      );
    }
  }

  const conflictingPaidBookings = await bookingDao.findAll({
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
      throw new AppError(
        "Is time par pehle se Trial / Booking hai, doosra time ya din dekho",
        409,
      );
    }
  }

  const studentActiveTrials = await trialDao.findAll({
    student: studentId,
    day,
    status: { $in: ["pending", "accepted"] },
  });
  for (const t of studentActiveTrials) {
    if (
      checkTimeOverlap(seat.startTime, seat.endTime, t.startTime, t.endTime)
    ) {
      throw new AppError(
        "You already have another trial scheduled at this time. Please choose another slot.",
        409,
      );
    }
  }

  const studentActiveBookings = await bookingDao.findAll({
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
      throw new AppError(
        "You already have a paid package booked at this time. Please choose another slot.",
        409,
      );
    }
  }

  const duration = schedule.duration;
  const trialDate = getNextDayOccurrence(day);

  const trial = await trialDao.create({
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

  return trial;
}

async function acceptTrial({ teacherId, trialId }) {
  const trial = await trialDao.findOne({ _id: trialId, teacher: teacherId });
  if (!trial) {
    throw new AppError("Trial not found", 404);
  }

  if (trial.status !== "pending") {
    throw new AppError(`Trial cannot be accepted from '${trial.status}' status`, 400);
  }

  trial.status = "accepted";
  await trialDao.save(trial);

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

  return trial;
}

async function rejectTrial({ teacherId, trialId, reason }) {
  const trial = await trialDao.findOne({ _id: trialId, teacher: teacherId });
  if (!trial) {
    throw new AppError("Trial not found", 404);
  }

  if (trial.status !== "pending") {
    throw new AppError(`Trial cannot be rejected from '${trial.status}' status`, 400);
  }

  trial.status = "rejected";
  trial.rejectionReason = reason || "Teacher unavailable at requested time";
  await trialDao.save(trial);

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

  return trial;
}

async function cancelTrial({ userId, trialId, reason }) {
  const trial = await trialDao.findById(trialId);
  if (!trial) {
    throw new AppError("Trial not found", 404);
  }

  const isStudent = trial.student.toString() === userId.toString();
  const isTeacher = trial.teacher.toString() === userId.toString();

  if (!isStudent && !isTeacher) {
    throw new AppError("Unauthorized to cancel this trial", 403);
  }

  if (["completed", "cancelled", "rejected"].includes(trial.status)) {
    throw new AppError(`Cannot cancel a ${trial.status} trial`, 400);
  }

  if (isStudent && trial.status === "accepted") {
    const now = new Date();
    const startDateTime = getSlotDateTime(trial.date, trial.startTime);
    if (now >= startDateTime) {
      throw new AppError("Student can cancel trial only before start time", 400);
    }
  }

  trial.status = "cancelled";
  trial.cancelledBy = isStudent ? "student" : "teacher";
  trial.cancellationReason = reason || "Cancelled by user";
  await trialDao.save(trial);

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

  return trial;
}

async function completeTrial({ teacherId, trialId }) {
  const trial = await trialDao.findOne({ _id: trialId, teacher: teacherId });
  if (!trial) {
    throw new AppError("Trial not found", 404);
  }

  if (trial.status !== "accepted") {
    throw new AppError("Only accepted trials can be marked completed", 400);
  }

  const now = new Date();
  const startDateTime = getSlotDateTime(trial.date, trial.startTime);
  let endDateTime = getSlotDateTime(trial.date, trial.endTime);
  if (endDateTime <= startDateTime) {
    endDateTime = new Date(endDateTime.getTime() + 24 * 60 * 60 * 1000);
  }

  if (now <= endDateTime) {
    throw new AppError("Teacher can mark complete only after class end time", 400);
  }

  trial.status = "completed";
  trial.completedAt = new Date();
  await trialDao.save(trial);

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

  return trial;
}

async function getTrialById({ userId, userRoles, trialId }) {
  const trial = await trialDao.findById(trialId, {
    populate: [
      { path: "teacher", select: "fullName email picture city country" },
      { path: "student", select: "fullName email picture phone city country" },
    ],
  });

  if (!trial) {
    throw new AppError("Trial not found", 404);
  }

  const isStudent =
    (trial.student?._id || trial.student).toString() === userId;
  const isTeacher =
    (trial.teacher?._id || trial.teacher).toString() === userId;
  const isAdmin = userRoles?.includes("admin");

  if (!isStudent && !isTeacher && !isAdmin) {
    throw new AppError("Unauthorized to view this trial", 403);
  }

  const userRole = isTeacher ? "teacher" : "student";
  const timingInfo = await computeTrialStatusAndMeet(trial, userRole);

  return {
    trial,
    ...timingInfo,
  };
}

async function getStudentTrials({ studentId, status }) {
  const allTrials = await trialDao.findAll(
    { student: studentId },
    {
      populate: { path: "teacher", select: "fullName email picture city country" },
      sort: { updatedAt: -1, createdAt: -1 },
    },
  );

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

  return enhancedTrials;
}

async function getTeacherTrials({ teacherId, status }) {
  const allTrials = await trialDao.findAll(
    { teacher: teacherId },
    {
      populate: {
        path: "student",
        select: "fullName email picture phone city country",
      },
      sort: { updatedAt: -1, createdAt: -1 },
    },
  );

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

  return enhancedTrials;
}

module.exports = {
  createTrial,
  acceptTrial,
  rejectTrial,
  cancelTrial,
  completeTrial,
  getTrialById,
  getStudentTrials,
  getTeacherTrials,
  computeTrialStatusAndMeet,
  getSlotDateTime,
  calculateCountdown,
};
