const express = require("express");
const router = express.Router();

const studentControllers = require("../controllers/student.controller");
const authMiddleware = require("../middlewares/auth.middleware");

router.use(authMiddleware("student"));

router.get("/dashboard", studentControllers.getDashboard);
router.get("/bookings", studentControllers.getBookings);

// Student Wallet endpoints
router.get("/wallet", studentControllers.getStudentWallet);
router.post("/wallet/topup", studentControllers.requestWalletTopup);
router.post("/reviews", studentControllers.createReview);
router.post("/pay", studentControllers.payForBooking);

module.exports = router;
