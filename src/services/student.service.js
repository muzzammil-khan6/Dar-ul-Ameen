const bookingDao = require("../dao/bookingDao");
const classDao = require("../dao/classDao");
const chatDao = require("../dao/chatDao");
const trialDao = require("../dao/trialDao");
const authDao = require("../dao/authDao");
const topupDao = require("../dao/topupDao");
const walletDao = require("../dao/walletDao");
const settingsDao = require("../dao/settingsDao");
const { emitToUser, emitToAdmin } = require("./socket.service");
const { expireOverdueBookings } = require("./booking.service");
const AppError = require("../utils/AppError");

async function getDashboard(studentId) {
  const today = new Date(new Date().setHours(0, 0, 0, 0));

  await expireOverdueBookings();

  // 1. Upcoming Classes rule:
  // a) Trial Classes where Trial Status = accepted AND date >= today
  const trialClasses = await trialDao.findAll(
    {
      student: studentId,
      status: "accepted",
      date: { $gte: today },
    },
    {
      populate: { path: "teacher", select: "fullName picture email" },
      sort: { date: 1, startTime: 1 },
    },
  );

  const formattedTrials = trialClasses.map((t) => ({
    _id: t._id,
    isTrial: true,
    type: "trial",
    subject: t.subject,
    grade: t.grade,
    date: t.date,
    day: t.day,
    startTime: t.startTime,
    endTime: t.endTime,
    duration: t.duration,
    teacher: t.teacher,
    status: t.status,
  }));

  // b) Paid Classes where Booking Status = active (Payment Done & Admin Approved) AND Class Status = scheduled AND Class Date >= today
  const activeBookings = await bookingDao.findAll(
    {
      student: studentId,
      status: "active",
    },
    { select: "_id subject grade" },
  );

  const activeBookingIds = activeBookings.map((b) => b._id);

  const paidClasses = await classDao.findAll(
    {
      student: studentId,
      booking: { $in: activeBookingIds },
      status: "scheduled",
      date: { $gte: today },
    },
    {
      populate: [
        { path: "teacher", select: "fullName picture email" },
        { path: "booking", select: "subject grade" },
      ],
      sort: { date: 1, startTime: 1 },
    },
  );

  const formattedPaid = paidClasses.map((c) => ({
    _id: c._id,
    isTrial: false,
    type: "paid",
    booking: c.booking,
    subject: c.booking?.subject,
    grade: c.booking?.grade,
    date: c.date,
    day: c.day,
    startTime: c.startTime,
    endTime: c.endTime,
    teacher: c.teacher,
    status: c.status,
  }));

  // Combine and sort chronologically by date and startTime
  const allUpcoming = [...formattedTrials, ...formattedPaid].sort((a, b) => {
    const dateA = new Date(a.date).getTime();
    const dateB = new Date(b.date).getTime();
    if (dateA !== dateB) return dateA - dateB;
    return a.startTime.localeCompare(b.startTime);
  });

  const upcomingClasses = allUpcoming.slice(0, 5);

  // Total spent (active + completed bookings)
  const paidBookings = await bookingDao.findAll({
    student: studentId,
    status: { $in: ["active", "completed"] },
  });
  const totalSpent = paidBookings.reduce(
    (acc, curr) => acc + (curr.totalPrice || 0),
    0,
  );

  // Fetch all bookings for student
  const allBookings = await bookingDao.findAll(
    { student: studentId },
    {
      populate: { path: "teacher", select: "fullName picture email" },
      sort: { createdAt: -1 },
    },
  );

  // Exclude cancelled bookings from dashboard stats and recent bookings
  const activeDashboardBookings = allBookings.filter((b) => {
    const isCancelled =
      b.status?.toLowerCase() === "cancelled" ||
      b.status?.toLowerCase() === "canceled";
    return !isCancelled;
  });

  const recentBookings = activeDashboardBookings.slice(0, 5);
  const totalBookings = activeDashboardBookings.length;

  return {
    stats: {
      totalBookings,
      totalSpent,
      upcomingClassesCount: upcomingClasses.length,
    },
    upcomingClasses,
    recentBookings,
  };
}

async function getBookings({ studentId, status, page, limit }) {
  await expireOverdueBookings();

  const allBookings = await bookingDao.findAll(
    { student: studentId },
    {
      populate: { path: "teacher", select: "fullName email picture city country" },
      sort: { updatedAt: -1, createdAt: -1 },
      lean: true,
    },
  );

  // Deduplicate: only one instance of a booking (the latest update) per teacher time slot
  const seenBookingSlots = new Set();
  const latestBookings = [];

  for (const b of allBookings) {
    const teacherId = (b.teacher?._id || b.teacher)?.toString();
    const startTime = b.timeSlot?.startTime || "";
    const endTime = b.timeSlot?.endTime || "";
    const slotKey = `${teacherId}_${startTime}_${endTime}`;
    if (!seenBookingSlots.has(slotKey)) {
      seenBookingSlots.add(slotKey);
      latestBookings.push(b);
    }
  }

  const filtered = latestBookings.filter((b) => {
    const isCancelled =
      b.status?.toLowerCase() === "cancelled" ||
      b.status?.toLowerCase() === "canceled";

    if (status && status !== "All") {
      const queryStatus = status.toLowerCase();
      if (queryStatus === "cancelled" || queryStatus === "canceled") {
        return isCancelled;
      }
      return b.status?.toLowerCase() === queryStatus;
    }

    // Default ("All"): Do not include cancelled bookings
    return !isCancelled;
  });

  const bookingIds = filtered.map((b) => b._id);
  const classes = await classDao.findAll(
    { booking: { $in: bookingIds } },
    {
      sort: { date: 1, startTime: 1 },
      lean: true,
    },
  );

  // Group classes by booking id for O(1) lookup
  const classesByBooking = {};
  for (const c of classes) {
    const bId = c.booking.toString();
    if (!classesByBooking[bId]) classesByBooking[bId] = [];
    classesByBooking[bId].push(c);
  }

  const enriched = filtered.map((b) => {
    const bId = b._id.toString();
    b.classes = classesByBooking[bId] || [];
    return b;
  });

  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  if (!isNaN(pageNum) && !isNaN(limitNum) && limitNum > 0) {
    const startIndex = (pageNum - 1) * limitNum;
    const paginated = enriched.slice(startIndex, startIndex + limitNum);
    return {
      bookings: paginated,
      total: enriched.length,
      page: pageNum,
      totalPages: Math.ceil(enriched.length / limitNum),
    };
  }

  return { bookings: enriched, total: enriched.length };
}

async function getBookingDetail({ userId, userRoles, bookingId }) {
  await expireOverdueBookings();

  const booking = await bookingDao.findById(bookingId, {
    populate: [
      {
        path: "teacher",
        select: "fullName email picture phone city country teachingStatus",
      },
      {
        path: "student",
        select: "fullName email picture phone city country",
      },
    ],
  });

  if (!booking) {
    // Check if this ID is a Trial
    const trial = await trialDao.findById(bookingId, {
      populate: [
        {
          path: "teacher",
          select: "fullName email picture phone city country teachingStatus",
        },
        {
          path: "student",
          select: "fullName email picture phone city country",
        },
      ],
    });

    if (trial) {
      const isStudentTrial = trial.student?._id?.toString() === userId;
      const isTeacherTrial = trial.teacher?._id?.toString() === userId;
      const isAdminTrial = userRoles?.includes("admin");

      if (!isStudentTrial && !isTeacherTrial && !isAdminTrial) {
        throw new AppError("Access denied to this trial", 403);
      }

      const trialObj = trial.toObject();
      trialObj.isTrial = true;
      trialObj.type = "trial";
      trialObj.totalPrice = 0;
      trialObj.daysPerWeek = 1;
      trialObj.startDate = trial.date;
      trialObj.classes = [
        {
          _id: trial._id,
          date: trial.date,
          day: trial.day,
          startTime: trial.startTime,
          endTime: trial.endTime,
          duration: trial.duration,
          status: trial.status === "completed" ? "completed" : "scheduled",
        },
      ];
      trialObj.chat = [];

      return { booking: trialObj };
    }

    throw new AppError("Booking not found", 404);
  }

  // Security check: Only the student or teacher of this booking (or admin) can view
  const isStudent = booking.student._id.toString() === userId;
  const isTeacher = booking.teacher._id.toString() === userId;
  const isAdmin = userRoles?.includes("admin");

  if (!isStudent && !isTeacher && !isAdmin) {
    throw new AppError("Access denied to this booking", 403);
  }

  const classes = await classDao.findAll(
    { booking: bookingId },
    { sort: { date: 1, startTime: 1 } },
  );

  const chatMessages = await chatDao.findAll(
    { booking: bookingId },
    {
      populate: { path: "sender", select: "fullName picture" },
      sort: { createdAt: 1 },
    },
  );

  const bookingObj = booking.toObject();

  if (isStudent && !isAdmin) {
    delete bookingObj.commission;
    delete bookingObj.teacherShare;
  }

  bookingObj.classes = classes;
  bookingObj.chat = chatMessages;

  return { booking: bookingObj };
}

async function getStudentWallet(studentId) {
  const student = await authDao.findById(studentId);

  const transactions = await walletDao.findAll(
    {
      user: studentId,
      role: "student",
    },
    { sort: { createdAt: -1 } },
  );

  const topups = await topupDao.findAll(
    { student: studentId },
    { sort: { createdAt: -1 } },
  );

  return {
    balance: student?.studentWallet || 0,
    transactions,
    topups,
  };
}

async function requestWalletTopup({
  studentId,
  amount,
  paymentMethod = "JazzCash",
  transactionId,
  screenshot,
}) {
  const numAmount = Number(amount);
  if (!numAmount || numAmount <= 0) {
    throw new AppError("Please provide a valid topup amount greater than 0", 400);
  }

  if (!transactionId || !transactionId.trim()) {
    throw new AppError("Transaction ID is required", 400);
  }

  if (!screenshot) {
    throw new AppError("Screenshot proof of transaction is required", 400);
  }

  const topup = await topupDao.create({
    student: studentId,
    amount: numAmount,
    paymentMethod,
    transactionId: transactionId.trim(),
    screenshot,
    status: "pending_admin",
  });

  emitToAdmin("walletUpdated", {
    topup,
    action: "topup_requested",
    message: `New Wallet Top-Up Request received for PKR ${numAmount}`,
  });
  emitToUser(studentId, "walletUpdated", {
    topup,
    action: "topup_requested",
    message: "Top-up request submitted.",
  });

  return topup;
}

async function getPaymentSettings() {
  let settings = await settingsDao.findOne();
  if (!settings) {
    settings = await settingsDao.create({});
  }

  return {
    jazzcashNumber: settings.jazzcashNumber || "03001234567",
    jazzcashTitle: settings.jazzcashTitle || "Dar-ul-Ameen Official",
    easypaisaNumber: settings.easypaisaNumber || "03451234567",
    easypaisaTitle: settings.easypaisaTitle || "Dar-ul-Ameen Official",
    bankName: settings.bankName || "Meezan Bank",
    bankAccountNumber: settings.bankAccountNumber || "01020304050607",
    bankAccountTitle: settings.bankAccountTitle || "Dar-ul-Ameen",
  };
}

module.exports = {
  getDashboard,
  getBookings,
  getBookingDetail,
  getStudentWallet,
  requestWalletTopup,
  getPaymentSettings,
};
