const Booking = require("../models/booking.model");
const Class = require("../models/class.model");
const Trial = require("../models/trial.model");
const Auth = require("../models/auth.model");
const Topup = require("../models/topup.model");
const Wallet = require("../models/wallet.model");
const Review = require("../models/review.model");
const { emitToUser, emitToAdmin } = require("../services/socket.service");
const { expireOverdueBookings } = require("../utils/bookingHelper");
const asyncHandler = require("../utils/asyncHandler");

// GET /api/student/dashboard
const getDashboard = asyncHandler(async (req, res) => {
  const studentId = req.user._id;
  const today = new Date(new Date().setHours(0, 0, 0, 0));

  await expireOverdueBookings();

  // 1. Upcoming Classes rule:
  // a) Trial Classes where Trial Status = accepted AND date >= today
  const trialClasses = await Trial.find({
    student: studentId,
    status: "accepted",
    date: { $gte: today },
  })
    .populate("teacher", "fullName picture email")
    .sort({ date: 1, startTime: 1 });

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
  const activeBookings = await Booking.find({
    student: studentId,
    status: "active",
  }).select("_id subject grade");

  const activeBookingIds = activeBookings.map((b) => b._id);

  const paidClasses = await Class.find({
    student: studentId,
    booking: { $in: activeBookingIds },
    status: "scheduled",
    date: { $gte: today },
  })
    .populate("teacher", "fullName picture email")
    .populate("booking", "subject grade")
    .sort({ date: 1, startTime: 1 });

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
  const paidBookings = await Booking.find({
    student: studentId,
    status: { $in: ["active", "completed"] },
  });
  const totalSpent = paidBookings.reduce(
    (acc, curr) => acc + (curr.totalPrice || 0),
    0,
  );

  // Fetch all bookings for student
  const allBookings = await Booking.find({ student: studentId })
    .populate("teacher", "fullName picture email")
    .sort({ createdAt: -1 });

  // Exclude cancelled bookings from dashboard stats and recent bookings
  const activeDashboardBookings = allBookings.filter((b) => {
    const isCancelled =
      b.status?.toLowerCase() === "cancelled" ||
      b.status?.toLowerCase() === "canceled";
    return !isCancelled;
  });

  const recentBookings = activeDashboardBookings.slice(0, 5);
  const totalBookings = activeDashboardBookings.length;

  return res.status(200).json({
    stats: {
      totalBookings,
      totalSpent,
      upcomingClassesCount: upcomingClasses.length,
    },
    upcomingClasses,
    recentBookings,
  });
});

// GET /api/student/bookings
const getBookings = asyncHandler(async (req, res) => {
  const studentId = req.user._id;
  const { status, page, limit } = req.query;

  await expireOverdueBookings();

  const allBookings = await Booking.find({ student: studentId })
    .populate("teacher", "fullName email picture city country")
    .sort({ updatedAt: -1, createdAt: -1 })
    .lean();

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

    // Default ("All"): Do not include cancelled bookings so they do not appear when not filtering by Cancelled
    return !isCancelled;
  });

  const bookingIds = filtered.map((b) => b._id);
  const classes = await Class.find({ booking: { $in: bookingIds } })
    .sort({ date: 1, startTime: 1 })
    .lean();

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
    return res.status(200).json({
      bookings: paginated,
      total: enriched.length,
      page: pageNum,
      totalPages: Math.ceil(enriched.length / limitNum),
    });
  }

  return res.status(200).json({ bookings: enriched, total: enriched.length });
});

// GET /api/student/wallet - Fetch student wallet balance and history
const getStudentWallet = asyncHandler(async (req, res) => {
  const studentId = req.user._id;
  const student = await Auth.findById(studentId);

  const transactions = await Wallet.find({
    user: studentId,
    role: "student",
  }).sort({ createdAt: -1 });

  const topups = await Topup.find({ student: studentId }).sort({
    createdAt: -1,
  });

  return res.status(200).json({
    balance: student?.studentWallet || 0,
    transactions,
    topups,
  });
});

// POST /api/student/wallet/topup - Student submits topup request
const requestWalletTopup = asyncHandler(async (req, res) => {
  const studentId = req.user._id;
  const {
    amount,
    paymentMethod = "JazzCash",
    transactionId,
    screenshot,
  } = req.body;

  const numAmount = Number(amount);
  if (!numAmount || numAmount <= 0) {
    return res.status(400).json({
      message: "Please provide a valid topup amount greater than 0",
    });
  }

  if (!transactionId || !transactionId.trim()) {
    return res.status(400).json({ message: "Transaction ID is required" });
  }

  if (!screenshot) {
    return res
      .status(400)
      .json({ message: "Screenshot proof of transaction is required" });
  }

  const topup = await Topup.create({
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

  return res.status(201).json({
    message:
      "Wallet top-up request submitted successfully. Waiting for admin approval.",
    topup,
  });
});
// POST /api/reviews - Create review (Student)
const createReview = asyncHandler(async (req, res) => {
  const studentId = req.user._id.toString();
  const { bookingId, rating, comment } = req.body;

  if (!bookingId || !rating || !comment) {
    return res.status(400).json({
      message: "Booking ID, rating (1-5), and comment are required",
    });
  }

  const numRating = Number(rating);
  if (!numRating || numRating < 1 || numRating > 5) {
    return res.status(400).json({
      message: "Rating must be between 1 and 5",
    });
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    return res.status(404).json({ message: "Booking not found" });
  }

  if (
    booking.student.toString() !== studentId &&
    !req.user.role.includes("admin")
  ) {
    return res
      .status(403)
      .json({ message: "Unauthorized to review this booking" });
  }

  // Only on completed booking
  if (booking.status !== "completed") {
    return res.status(400).json({
      message: "Reviews can only be given for completed bookings",
    });
  }

  // One review per booking
  const existing = await Review.findOne({ booking: bookingId });
  if (existing) {
    return res
      .status(400)
      .json({ message: "You have already reviewed this booking" });
  }

  const review = await Review.create({
    booking: bookingId,
    student: booking.student,
    teacher: booking.teacher,
    rating: numRating,
    comment: comment.trim(),
  });

  return res.status(201).json({
    message: "Review submitted successfully!",
    review,
  });
});

// POST /api/payments/pay - Pay for booking (Student)
const payForBooking = asyncHandler(async (req, res) => {
  const studentId = req.user._id.toString();
  const {
    bookingId,
    paymentMethod = "wallet",
    transactionId,
    paymentProof,
  } = req.body;

  if (!bookingId) {
    return res.status(400).json({ message: "Booking ID is required" });
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    return res.status(404).json({ message: "Booking not found" });
  }

  if (
    booking.student.toString() !== studentId &&
    !req.user.role?.includes("admin")
  ) {
    return res
      .status(403)
      .json({ message: "Unauthorized to pay for this booking" });
  }

  // Check double payment or inappropriate status
  if (
    booking.isPaid ||
    booking.status === "active" ||
    booking.status === "completed"
  ) {
    return res.status(400).json({ message: "This booking is already paid" });
  }

  if (
    booking.status !== "accepted_by_teacher" &&
    booking.status !== "confirmed"
  ) {
    return res.status(400).json({
      message: `Payment can only be made after teacher accepts the booking. Current status: ${booking.status}`,
    });
  }

  // Check 24-hour expiration
  if (booking.expiresAt && new Date() > new Date(booking.expiresAt)) {
    booking.status = "expired";
    await booking.save();
    return res.status(400).json({
      message: "This booking request has expired (24-hour limit exceeded).",
    });
  }

  const studentUser = await Auth.findById(booking.student);
  if (!studentUser) {
    return res.status(404).json({ message: "Student account not found" });
  }

  // Option A: Pay from Wallet (Main Method)
  if (paymentMethod === "wallet") {
    const studentBalance = studentUser.studentWallet || 0;
    if (studentBalance < booking.totalPrice) {
      return res.status(400).json({
        message:
          "Insufficient wallet balance. Please add money to your wallet.",
        insufficientBalance: true,
        currentBalance: studentBalance,
        requiredAmount: booking.totalPrice,
      });
    }

    // Deduct from Wallet
    studentUser.studentWallet -= booking.totalPrice;
    await studentUser.save();

    // Create Transaction type=booking_payment, status=pending_admin
    await Wallet.create({
      user: studentUser._id,
      role: "student",
      booking: booking._id,
      type: "booking_payment",
      amount: booking.totalPrice,
      status: "pending_admin",
      description: `Payment for booking #${booking._id} (${booking.subject}) via Student Wallet`,
    });

    // Update Booking Status = payment_done, waiting_for_admin
    booking.status = "payment_done, waiting_for_admin";
    booking.paymentMethod = "wallet";
    booking.isPaid = false; // Confirmed upon Admin approval
    await booking.save();

    emitToUser(studentUser._id, "walletUpdated", {
      balance: studentUser.studentWallet,
      action: "deduct",
      amount: booking.totalPrice,
    });

    emitToUser(booking.student, "bookingUpdated", {
      booking,
      action: "payment_done, waiting_for_admin",
      message: "Payment successful. Waiting for Admin approval.",
    });
    emitToUser(booking.teacher, "bookingUpdated", {
      booking,
      action: "payment_done, waiting_for_admin",
      message: "Student paid from wallet. Waiting for Admin approval.",
    });
    emitToAdmin("bookingUpdated", {
      booking,
      action: "payment_done, waiting_for_admin",
      message: "New payment received from student wallet.",
    });

    return res.status(200).json({
      message: "Payment successful from wallet. Waiting for Admin Approval.",
      booking,
      walletBalance: studentUser.studentWallet,
    });
  }

  // Option B: Pay via JazzCash / Easypaisa / Manual Proof Directly
  if (
    paymentMethod === "manual" ||
    paymentMethod === "jazzcash" ||
    paymentMethod === "easypaisa"
  ) {
    if (!transactionId || !transactionId.trim()) {
      return res.status(400).json({
        message: "Transaction ID is required for direct payment submission.",
      });
    }
    if (!paymentProof) {
      return res.status(400).json({
        message: "Screenshot proof of transaction is required.",
      });
    }

    booking.status = "payment_done, waiting_for_admin";
    booking.paymentMethod = "manual";
    booking.transactionId = transactionId.trim();
    booking.paymentProof = paymentProof;
    booking.isPaid = false;
    await booking.save();

    emitToUser(booking.student, "bookingUpdated", {
      booking,
      action: "payment_done, waiting_for_admin",
      message: "Payment proof submitted. Waiting for Admin approval.",
    });
    emitToUser(booking.teacher, "bookingUpdated", {
      booking,
      action: "payment_done, waiting_for_admin",
      message: "Student submitted payment proof. Waiting for Admin approval.",
    });
    emitToAdmin("bookingUpdated", {
      booking,
      action: "payment_done, waiting_for_admin",
      message: "New manual payment proof received.",
    });

    return res.status(200).json({
      message:
        "Payment proof submitted successfully. Waiting for Admin Approval.",
      booking,
    });
  }

  return res.status(400).json({
    message: "Invalid payment method specified. Use 'wallet' or 'manual'.",
  });
});

module.exports = {
  getDashboard,
  getBookings,
  getStudentWallet,
  requestWalletTopup,
  createReview,
  payForBooking,
};
