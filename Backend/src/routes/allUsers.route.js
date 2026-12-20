const express = require("express");
const router = express.Router();

const allUsersControllers = require("../controllers/allUsers.controller");
const authMiddleware = require("../middlewares/auth.middleware");

router.use(authMiddleware());

router.get("/admin/subjects", allUsersControllers.getSubjectsController);
router.get("/admin/rates", allUsersControllers.getRatesController);

router.get("/student/bookings/:id", allUsersControllers.getBookingDetail);
router.get("/student/payment-settings", allUsersControllers.getPaymentSettings);

module.exports = router;
