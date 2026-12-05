const bookingDao = require("../dao/bookingDao");
const classDao = require("../dao/classDao");
const scheduleDao = require("../dao/scheduleDao");
const chatDao = require("../dao/chatDao");
const authDao = require("../dao/authDao");
const walletDao = require("../dao/walletDao");
const trialDao = require("../dao/trialDao");
const { emitToUser, emitToAdmin } = require("./socket.service");
const { checkTimeOverlap } = require("../utils/seatHelper");
const {
  calculateRateForSubject,
  getCommissionSettings,
  calculateCommission,
} = require("./pricing.service");
const AppError = require("../utils/AppError");

// Helper to get day name
const dayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

// Helper to expire any bookings accepted by teacher over 24 hours ago without student payment
async function expireOverdueBookings() {
  try {
    const overdue = await bookingDao.findAll({
      status: "accepted_by_teacher",
      expiresAt: { $lt: new Date() },
    });

    for (const b of overdue) {
      b.status = "expired";
      await bookingDao.save(b);

      emitToUser(b.student, "bookingUpdated", {
        booking: b,
        action: "expired",
        message: "Booking expired after 24 hours without payment.",
      });
      emitToUser(b.teacher, "bookingUpdated", {
        booking: b,
        action: "expired",
        message: "Booking expired after 24 hours without student payment.",
      });
      emitToAdmin("bookingUpdated", {
        booking: b,
        action: "expired",
      });
    }
  } catch (err) {
    console.error("Error auto-expiring overdue bookings:", err.message);
  }
}

// Helper to generate class sessions for monthly package (multiplying weekly schedule by 4 weeks)
function generateClasses(booking, teacherSchedule, startDate) {
  const classes = [];
  const start = new Date(startDate || Date.now());

  // Generate 4 full weeks of classes matching the teacher's selected days (4 recurring weekly cycles)
  for (let week = 0; week < 4; week++) {
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const classDate = new Date(start);
      classDate.setDate(start.getDate() + week * 7 + dayOffset);
      const dayName = dayNames[classDate.getDay()];

      if (teacherSchedule.selectedDays.includes(dayName)) {
        // Find matching slot for that day and selected timing
        let slot =
          teacherSchedule.timeSlots.find(
            (s) =>
              s.day === dayName &&
              s.startTime === booking.timeSlot?.startTime &&
              s.endTime === booking.timeSlot?.endTime,
          ) ||
          teacherSchedule.timeSlots.find((s) => s.day === dayName) ||
          booking.timeSlot;

        classes.push({
          booking: booking._id,
          teacher: booking.teacher,
          student: booking.student,
          date: classDate,
          day: dayName,
          startTime: booking.timeSlot?.startTime || slot?.startTime || "16:00",
          endTime: booking.timeSlot?.endTime || slot?.endTime || "17:00",
          status: "scheduled",
        });
      }
    }
  }

  // Sort classes chronologically
  classes.sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );
  return classes;
}

async function createBooking({
  studentId,
  teacherId,
  subject,
  grade,
  startDate,
  timeSlot,
}) {
  await expireOverdueBookings();

  // Start date defaults to today's date
  if (!startDate) {
    const today = new Date();
    startDate = today.toISOString().split("T")[0];
  }

  if (!teacherId || !subject || !grade || !timeSlot) {
    throw new AppError(
      "All booking details (teacher, subject, grade, timeSlot) are required",
      400,
    );
  }

  const teacher = await authDao.findApprovedTeacherById(teacherId);
  if (!teacher) {
    throw new AppError("Teacher not found or not approved", 404);
  }

  // Check if an active request already exists for this time slot with this teacher
  const activeBookingInSameSlot = await bookingDao.findOne({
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
    "timeSlot.startTime": timeSlot.startTime,
    "timeSlot.endTime": timeSlot.endTime,
  });

  if (activeBookingInSameSlot) {
    const isSameStudent =
      activeBookingInSameSlot.student.toString() === studentId.toString();
    throw new AppError(
      isSameStudent
        ? "You already have an active request for this time slot. Please choose another time slot or cancel the previous request."
        : "This time slot is already booked for this teacher. Please choose another time slot.",
      409,
      undefined,
      {
        existingBookingId: activeBookingInSameSlot._id,
        status: activeBookingInSameSlot.status,
      },
    );
  }

  const schedule = await scheduleDao.findOne({ teacher: teacherId });
  if (!schedule) {
    throw new AppError("Teacher schedule is not available", 400);
  }

  // Availability Check for Paid Booking across teacher's selectedDays
  const activeTeacherTrials = await trialDao.findAll({
    teacher: teacherId,
    status: { $in: ["pending", "accepted"] },
  });
  for (const t of activeTeacherTrials) {
    if (
      schedule.selectedDays.includes(t.day) &&
      checkTimeOverlap(
        timeSlot.startTime,
        timeSlot.endTime,
        t.startTime,
        t.endTime,
      )
    ) {
      const isStudentOwnTrial =
        t.student.toString() === studentId.toString() &&
        t.subject?.toLowerCase() === subject.toLowerCase();

      if (!isStudentOwnTrial) {
        throw new AppError(
          "Is time par pehle se Trial / Booking hai, doosra time ya din dekho",
          409,
        );
      }
    }
  }

  const activeTeacherPaid = await bookingDao.findAll({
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
  for (const b of activeTeacherPaid) {
    if (
      b.timeSlot &&
      checkTimeOverlap(
        timeSlot.startTime,
        timeSlot.endTime,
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

  // Student conflict check across active trials and bookings
  const studentTrials = await trialDao.findAll({
    student: studentId,
    status: { $in: ["pending", "accepted"] },
  });
  for (const t of studentTrials) {
    if (
      schedule.selectedDays.includes(t.day) &&
      checkTimeOverlap(
        timeSlot.startTime,
        timeSlot.endTime,
        t.startTime,
        t.endTime,
      )
    ) {
      const isConvertingOwnTrial =
        t.teacher.toString() === teacherId.toString() &&
        t.subject?.toLowerCase() === subject.toLowerCase();

      if (!isConvertingOwnTrial) {
        throw new AppError(
          "You already have another class scheduled at this time. Please choose another slot.",
          409,
        );
      }
    }
  }

  const studentBookings = await bookingDao.findAll({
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
  for (const b of studentBookings) {
    if (
      b.timeSlot &&
      checkTimeOverlap(
        timeSlot.startTime,
        timeSlot.endTime,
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

  const daysPerWeek = schedule.daysPerWeek;
  const duration = schedule.duration;

  // Backend calculates the exact price from Admin Rate Formula
  const totalPrice = await calculateRateForSubject(
    subject,
    daysPerWeek,
    duration,
  );

  // Get Admin commission %
  const settings = await getCommissionSettings();
  const { commission, teacherShare } = calculateCommission(
    totalPrice,
    settings.commissionPercentage,
  );

  // Do NOT generate classes here! Classes are created ONLY upon Admin Payment Approval.
  const start = new Date(startDate);
  const end = new Date(start);
  end.setDate(end.getDate() + 28); // 4-week monthly duration

  const booking = await bookingDao.create({
    student: studentId,
    teacher: teacherId,
    subject,
    grade,
    startDate: start,
    endDate: end,
    timeSlot,
    daysPerWeek,
    duration,
    totalPrice,
    commission,
    teacherShare,
    status: "pending",
    isPaid: false,
  });

  // Mark previous cancelled bookings for this student with this teacher in this same time slot as rebooked
  await bookingDao.updateMany(
    {
      student: studentId,
      teacher: teacherId,
      _id: { $ne: booking._id },
      "timeSlot.startTime": timeSlot.startTime,
      "timeSlot.endTime": timeSlot.endTime,
      status: { $in: ["cancelled", "canceled", "payment_rejected", "expired"] },
    },
    {
      $set: { isRebooked: true, rebookedAt: new Date() },
    },
  );

  const bookingObj = booking.toObject();
  delete bookingObj.commission;
  delete bookingObj.teacherShare;

  emitToUser(teacherId, "bookingUpdated", {
    booking: bookingObj,
    action: "created",
    message: "New booking request received!",
  });
  emitToAdmin("bookingUpdated", {
    booking: bookingObj,
    action: "created",
  });

  return bookingObj;
}

async function acceptBooking({ teacherId, bookingId }) {
  await expireOverdueBookings();

  const booking = await bookingDao.findOne({
    _id: bookingId,
    teacher: teacherId,
  });
  if (!booking) {
    throw new AppError("Booking not found", 404);
  }

  if (booking.status !== "pending") {
    throw new AppError(
      `Booking cannot be accepted from '${booking.status}' status`,
      400,
    );
  }

  booking.status = "accepted_by_teacher";
  booking.acceptedAt = new Date();
  booking.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await bookingDao.save(booking);

  emitToUser(booking.student, "bookingUpdated", {
    booking,
    action: "accepted",
    message: "Teacher accepted your booking! Please proceed to pay.",
  });
  emitToUser(booking.teacher, "bookingUpdated", {
    booking,
    action: "accepted",
    message: "You accepted the booking.",
  });
  emitToAdmin("bookingUpdated", {
    booking,
    action: "accepted",
  });

  return booking;
}

async function rejectBooking({ teacherId, bookingId, reason }) {
  const booking = await bookingDao.findOne({
    _id: bookingId,
    teacher: teacherId,
  });
  if (!booking) {
    throw new AppError("Booking not found", 404);
  }

  if (booking.status !== "pending") {
    throw new AppError(
      `Booking cannot be rejected from '${booking.status}' status`,
      400,
    );
  }

  booking.status = "cancelled";
  booking.cancelledBy = "teacher";
  booking.cancellationReason = reason || "Rejected by teacher";
  await bookingDao.save(booking);

  await classDao.updateMany(
    { booking: bookingId, status: "scheduled" },
    { status: "cancelled" },
  );

  emitToUser(booking.student, "bookingUpdated", {
    booking,
    action: "rejected",
    message: "Teacher rejected your booking request.",
  });
  emitToUser(booking.teacher, "bookingUpdated", {
    booking,
    action: "rejected",
    message: "Booking rejected.",
  });
  emitToAdmin("bookingUpdated", {
    booking,
    action: "rejected",
  });

  return booking;
}

async function cancelBooking({ userId, userRoles, bookingId, reason }) {
  const booking = await bookingDao.findById(bookingId);
  if (!booking) {
    throw new AppError("Booking not found", 404);
  }

  const isStudent = booking.student.toString() === userId;
  const isTeacher = booking.teacher.toString() === userId;
  const isAdmin = userRoles?.includes("admin");

  if (!isStudent && !isTeacher && !isAdmin) {
    throw new AppError("Unauthorized to cancel this booking", 403);
  }

  if (
    ["completed", "cancelled", "payment_rejected", "expired"].includes(
      booking.status,
    )
  ) {
    throw new AppError(`Cannot cancel a ${booking.status} booking`, 400);
  }

  // Cancellation before payment or while waiting for payment
  if (
    booking.status === "pending" ||
    booking.status === "accepted_by_teacher" ||
    booking.status === "confirmed"
  ) {
    booking.status = "cancelled";
    booking.cancelledBy = isStudent
      ? "student"
      : isTeacher
        ? "teacher"
        : "admin";
    booking.cancellationReason = reason || "Cancelled before payment";
    await bookingDao.save(booking);

    await classDao.updateMany(
      { booking: bookingId, status: "scheduled" },
      { status: "cancelled" },
    );

    emitToUser(booking.student, "bookingUpdated", {
      booking,
      action: "cancelled",
      message: "Booking cancelled successfully",
    });
    emitToUser(booking.teacher, "bookingUpdated", {
      booking,
      action: "cancelled",
      message: "Booking was cancelled",
    });
    emitToAdmin("bookingUpdated", {
      booking,
      action: "cancelled",
    });

    return {
      message: "Booking cancelled successfully",
      booking,
    };
  }

  // Cancellation while payment is pending admin approval
  if (booking.status === "payment_done, waiting_for_admin") {
    booking.status = "cancelled";
    booking.cancelledBy = isStudent
      ? "student"
      : isTeacher
        ? "teacher"
        : "admin";
    booking.cancellationReason = reason || "Cancelled by user";
    await bookingDao.save(booking);

    // If paid via wallet, automatically refund back to student wallet
    if (booking.paymentMethod === "wallet") {
      const updatedStudent = await authDao.updateById(
        booking.student,
        { $inc: { studentWallet: booking.totalPrice } },
        { returnDocument: "after" },
      );

      await walletDao.create({
        user: booking.student,
        role: "student",
        booking: booking._id,
        type: "refund",
        amount: booking.totalPrice,
        status: "completed",
        description: `Refund for cancelled booking #${booking._id}`,
      });

      emitToUser(booking.student, "walletUpdated", {
        balance: updatedStudent?.studentWallet || 0,
        action: "refund",
        amount: booking.totalPrice,
      });
    }

    emitToUser(booking.student, "bookingUpdated", {
      booking,
      action: "cancelled",
      message: "Booking cancelled. Any wallet deductions refunded.",
    });
    emitToUser(booking.teacher, "bookingUpdated", {
      booking,
      action: "cancelled",
      message: "Booking cancelled.",
    });
    emitToAdmin("bookingUpdated", {
      booking,
      action: "cancelled",
    });

    return {
      message: "Booking cancelled. Any wallet deductions have been refunded.",
      booking,
    };
  }

  // Cancellation when active (already approved and paid)
  if (booking.status === "active") {
    booking.status = "cancelled";
    booking.cancelledBy = isStudent
      ? "student"
      : isTeacher
        ? "teacher"
        : "admin";
    booking.cancellationReason = reason || "Cancelled after payment";
    await bookingDao.save(booking);

    // Refund to Student Wallet
    const updatedStudent = await authDao.updateById(
      booking.student,
      { $inc: { studentWallet: booking.totalPrice } },
      { returnDocument: "after" },
    );

    await walletDao.create({
      user: booking.student,
      role: "student",
      booking: booking._id,
      type: "refund",
      amount: booking.totalPrice,
      status: "completed",
      description: `Refund for cancelled booking #${booking._id}`,
    });

    // Void pending teacher earnings
    await walletDao.updateMany(
      { booking: booking._id, user: booking.teacher, type: "earning" },
      { status: "rejected" },
    );

    await classDao.updateMany(
      { booking: bookingId, status: "scheduled" },
      { status: "cancelled" },
    );

    emitToUser(booking.student, "walletUpdated", {
      balance: updatedStudent?.studentWallet || 0,
      action: "refund",
      amount: booking.totalPrice,
    });
    emitToUser(booking.student, "bookingUpdated", {
      booking,
      action: "cancelled",
      message: "Booking cancelled. Refund credited to your wallet.",
    });
    emitToUser(booking.teacher, "bookingUpdated", {
      booking,
      action: "cancelled",
      message: "Booking was cancelled.",
    });
    emitToAdmin("bookingUpdated", {
      booking,
      action: "cancelled",
    });

    return {
      message:
        "Booking cancelled. Full refund has been credited to Student Wallet.",
      booking,
    };
  }

  throw new AppError("Unable to cancel booking", 400);
}

async function sendChat({ user, session, bookingId, message }) {
  const userId = user._id.toString();

  if (!message || !message.trim()) {
    throw new AppError("Message cannot be empty", 400);
  }

  const booking = await bookingDao.findById(bookingId);
  if (!booking) {
    throw new AppError("Booking not found", 404);
  }

  const isStudent = booking.student.toString() === userId;
  const isTeacher = booking.teacher.toString() === userId;
  const isAdmin = user.role.includes("admin");

  if (!isStudent && !isTeacher && !isAdmin) {
    throw new AppError("Access denied: Not a participant of this booking", 403);
  }

  if (
    ["pending", "cancelled", "payment_rejected", "expired"].includes(
      booking.status,
    )
  ) {
    throw new AppError(
      "Chat is only available for active, confirmed, and completed bookings",
      400,
    );
  }

  const chatMsg = await chatDao.create({
    booking: bookingId,
    sender: user._id,
    senderRole: session
      ? session.activeRole
      : isTeacher
        ? "teacher"
        : "student",
    senderName: user.fullName,
    message: message.trim(),
  });

  const populatedMsg = await chatDao.findById(chatMsg._id, {
    populate: { path: "sender", select: "fullName picture" },
  });

  return populatedMsg;
}

module.exports = {
  createBooking,
  acceptBooking,
  rejectBooking,
  cancelBooking,
  sendChat,
  generateClasses,
  expireOverdueBookings,
};
