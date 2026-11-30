const Booking = require("../models/booking.model");
const Payment = require("../models/payment.model");
const Wallet = require("../models/wallet.model");
const Auth = require("../models/auth.model");
const { emitToUser, emitToAdmin } = require("../services/socket.service");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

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
    throw new AppError("Booking ID is required", 400);
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError("Booking not found", 404);
  }

  if (
    booking.student.toString() !== studentId &&
    !req.user.role?.includes("admin")
  ) {
    throw new AppError("Unauthorized to pay for this booking", 403);
  }

  // Check double payment or inappropriate status
  if (
    booking.isPaid ||
    booking.status === "active" ||
    booking.status === "completed"
  ) {
    throw new AppError("This booking is already paid", 400);
  }

  if (
    booking.status !== "accepted_by_teacher" &&
    booking.status !== "confirmed"
  ) {
    throw new AppError(
      `Payment can only be made after teacher accepts the booking. Current status: ${booking.status}`,
      400,
    );
  }

  // Check 24-hour expiration
  if (booking.expiresAt && new Date() > new Date(booking.expiresAt)) {
    booking.status = "expired";
    await booking.save();
    throw new AppError(
      "This booking request has expired (24-hour limit exceeded).",
      400,
    );
  }

  const studentUser = await Auth.findById(booking.student);
  if (!studentUser) {
    throw new AppError("Student account not found", 404);
  }

  // Option A: Pay from Wallet (Main Method)
  if (paymentMethod === "wallet") {
    const studentBalance = studentUser.studentWallet || 0;
    if (studentBalance < booking.totalPrice) {
      throw new AppError(
        "Insufficient wallet balance. Please add money to your wallet.",
        400,
        "fail",
        {
          insufficientBalance: true,
          currentBalance: studentBalance,
          requiredAmount: booking.totalPrice,
        },
      );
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
      throw new AppError(
        "Transaction ID is required for direct payment submission.",
        400,
      );
    }
    if (!paymentProof) {
      throw new AppError(
        "Screenshot proof of transaction is required.",
        400,
      );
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

  throw new AppError(
    "Invalid payment method specified. Use 'wallet' or 'manual'.",
    400,
  );
});

module.exports = {
  payForBooking,
};
