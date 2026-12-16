const Class = require("../models/class.model");
const Booking = require("../models/booking.model");
const Wallet = require("../models/wallet.model");
const { emitToUser, emitToAdmin } = require("../services/socket.service");
const { computeClassStatusAndMeet } = require("../utils/classHelper");
const asyncHandler = require("../utils/asyncHandler");
const { dateObjConvertor } = require("../utils/dateObjConvertor");

// GET /api/classes/:id - Get single class session with dynamic Meet Link & timing
const getClassById = asyncHandler(async (req, res) => {
  const userId = req.user._id.toString();
  const classId = req.params.id;

  const classRecord = await Class.findById(classId)
    .populate("teacher", "fullName email picture city country")
    .populate("student", "fullName email picture phone city country")
    .populate("booking", "subject grade status totalPrice");

  if (!classRecord) {
    return res.status(404).json({ message: "Class session not found" });
  }

  const isStudent =
    (classRecord.student?._id || classRecord.student).toString() === userId;
  const isTeacher =
    (classRecord.teacher?._id || classRecord.teacher).toString() === userId;
  const isAdmin = req.user.role?.includes("admin");

  if (!isStudent && !isTeacher && !isAdmin) {
    return res.status(403).json({ message: "Unauthorized to view this class" });
  }

  const userRole = isTeacher ? "teacher" : "student";
  const timingInfo = await computeClassStatusAndMeet(classRecord, userRole);

  return res.status(200).json({
    classRecord,
    ...timingInfo,
  });
});

// PUT /api/classes/:id/complete - Teacher marks class as completed
const completeClass = asyncHandler(async (req, res) => {
  const teacherId = req.user._id.toString();
  const classId = req.params.id;

  const classRecord = await Class.findById(classId);
  if (!classRecord) {
    return res.status(404).json({ message: "Class session not found" });
  }

  if (
    classRecord.teacher.toString() !== teacherId &&
    !req.user.role.includes("admin")
  ) {
    return res
      .status(403)
      .json({ message: "Unauthorized to update this class" });
  }

  if (classRecord.status === "completed") {
    return res
      .status(400)
      .json({ message: "Class is already marked as completed" });
  }

  // Rule: Teacher can Mark Complete ONLY after Class End Time
  const now = new Date();
  const startDateTime = dateObjConvertor(
    classRecord.date,
    classRecord.startTime,
  );
  let endDateTime = dateObjConvertor(classRecord.date, classRecord.endTime);
  if (endDateTime <= startDateTime) {
    endDateTime = new Date(endDateTime.getTime() + 24 * 60 * 60 * 1000);
  }

  if (now <= endDateTime) {
    return res.status(400).json({
      message: "Class can only be marked complete after class end time",
    });
  }

  classRecord.status = "completed";
  classRecord.completedAt = new Date();
  await classRecord.save();

  // Check if ALL classes in this booking are completed
  const remainingIncomplete = await Class.countDocuments({
    booking: classRecord.booking,
    status: { $ne: "completed" },
  });

  let bookingCompleted = false;

  if (remainingIncomplete === 0) {
    const booking = await Booking.findById(classRecord.booking);
    if (booking && booking.status !== "completed") {
      booking.status = "completed";
      await booking.save();
      bookingCompleted = true;

      // Unlock teacher earnings from 'pending' to 'available'
      await Wallet.updateMany(
        {
          booking: booking._id,
          user: booking.teacher,
          type: "earning",
          status: "pending",
        },
        { status: "available" },
      );

      emitToUser(booking.student, "bookingUpdated", {
        booking,
        action: "completed",
        message: "All classes completed!",
      });
      emitToUser(booking.teacher, "bookingUpdated", {
        booking,
        action: "completed",
        message:
          "All classes completed! Earnings are now available in your wallet.",
      });
      emitToUser(booking.teacher, "walletUpdated", {
        action: "earning_available",
        message: "Earnings unlocked and added to available balance!",
      });
    }
  }

  emitToUser(classRecord.student, "classUpdated", {
    classRecord,
    action: "completed",
    message: "Class session marked as completed",
  });
  emitToUser(classRecord.teacher, "classUpdated", {
    classRecord,
    action: "completed",
    message: "Class session marked as completed",
  });
  emitToAdmin("classUpdated", {
    classRecord,
    action: "completed",
  });

  emitToUser(classRecord.student, "dashboardUpdated", { role: "student" });
  emitToUser(classRecord.teacher, "dashboardUpdated", { role: "teacher" });

  return res.status(200).json({
    message: bookingCompleted
      ? "Class completed! All classes finished, booking is now completed."
      : "Class marked as completed successfully.",
    classRecord,
    bookingCompleted,
  });
});

module.exports = {
  getClassById,
  completeClass,
};
