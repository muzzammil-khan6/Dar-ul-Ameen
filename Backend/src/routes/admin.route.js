const express = require("express");
const router = express.Router();

//Local Modules
const adminControllers = require("../controllers/admin.controller");
const authMiddleware = require("../middlewares/auth.middleware");

router.use(authMiddleware("admin"));

// ==========================================
// RESTFUL ADMIN ROUTES (Per Section 8)
// ==========================================

// Dashboard stats
router.get("/dashboard", adminControllers.getDashboardController);

// Teachers management
router.get("/teachers", adminControllers.getAllTeachersController);
router.put("/teachers/:id/approve", adminControllers.approveTeacherController);
router.put("/teachers/:id/reject", adminControllers.rejectTeacherController);
router.put(
  "/teachers/:id/block",
  adminControllers.toggleBlockTeacherController,
);

// Subjects (GET is public/accessible by Teachers and Students; POST, PUT & DELETE are admin-only)
router.post("/subjects", adminControllers.createSubjectController);
router.put("/subjects/:id", adminControllers.updateSubjectController);
router.delete("/subjects/:id", adminControllers.deleteSubjectController);

// Rates (GET is accessible by Teachers to calculate rates; POST & DELETE are admin-only)
router.post("/rates", adminControllers.createRateController);
router.delete("/rates/:id", adminControllers.deleteRateController);

// Bookings
router.get("/bookings", adminControllers.getBookingsController);
router.put(
  "/bookings/:id/approve-payment",
  adminControllers.approveBookingPaymentController,
);
router.put(
  "/bookings/:id/reject-payment",
  adminControllers.rejectBookingPaymentController,
);

// Wallet Topup Requests
router.get("/wallet-requests", adminControllers.getWalletRequestsController);
router.put(
  "/wallet-requests/:id/approve",
  adminControllers.approveWalletRequestController,
);
router.put(
  "/wallet-requests/:id/reject",
  adminControllers.rejectWalletRequestController,
);

// Payments
router.get("/payments", adminControllers.getPaymentsController);

// Withdrawals
router.get("/withdraws", adminControllers.getWithdrawsController);
router.put(
  "/withdraws/:id/approve",
  adminControllers.approveWithdrawController,
);
router.put("/withdraws/:id/reject", adminControllers.rejectWithdrawController);

// Settings
router.get("/settings", adminControllers.getSettingsController);
router.put("/settings/commission", adminControllers.updateCommissionController);

module.exports = router;
