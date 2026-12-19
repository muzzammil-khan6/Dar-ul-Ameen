const express = require("express");
const router = express.Router();

const teacherControllers = require("../controllers/teacher.controller");
const authMiddleware = require("../middlewares/auth.middleware");
const teacherApprovalMiddleware = require("../middlewares/teacherGuard.middleware");

router.use(authMiddleware("teacher"));

// Routes that DO NOT apply teacherApprovalMiddleware (as requested in Section 3):
// Schedule View, Schedule Edit, Profile, Pending-Approval, and all /auth/* APIs.
router.get("/schedule", teacherControllers.getSchedule);
router.put("/schedule", teacherControllers.updateSchedule);
router.post("/schedule/card", teacherControllers.addOrUpdateSubjectCard);
router.delete(
  "/schedule/card/:subjectName",
  teacherControllers.deleteSubjectCard,
);
router.put("/schedule/days", teacherControllers.updateDays);
router.post("/schedule/slot", teacherControllers.addSlot);
router.delete("/schedule/slot/:id", teacherControllers.deleteSlot);

// Routes that DO apply teacherApprovalMiddleware:
// Dashboard, Bookings, Wallet, Reviews
router.get(
  "/dashboard",
  teacherApprovalMiddleware,
  teacherControllers.getDashboard,
);
router.get(
  "/bookings",
  teacherApprovalMiddleware,
  teacherControllers.getBookings,
);
router.get("/wallet", teacherApprovalMiddleware, teacherControllers.getWallet);
router.post(
  "/wallet/withdraw",
  teacherApprovalMiddleware,
  teacherControllers.requestWithdraw,
);
router.get(
  "/reviews",
  teacherApprovalMiddleware,
  teacherControllers.getReviews,
);

module.exports = router;
