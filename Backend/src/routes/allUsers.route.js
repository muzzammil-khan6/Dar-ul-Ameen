const express = require("express");
const router = express.Router();

const allUsersControllers = require("../controllers/allUsers.controller");
const authMiddleware = require("../middlewares/auth.middleware");

router.use(authMiddleware());

router.post("/auth/logout", allUsersControllers.logoutController);
router.post("/auth/logoutAll", allUsersControllers.logoutAllController);
router.get("/auth/my-profile", allUsersControllers.myProfileController);
router.put("/auth/change-role", allUsersControllers.changeActiveRoleController);
router.post(
  "/auth/update-profile",
  allUsersControllers.updateProfileController,
);

router.get("/admin/subjects", allUsersControllers.getSubjectsController);
router.get("/admin/rates", allUsersControllers.getRatesController);

router.get("/student/bookings/:id", allUsersControllers.getBookingDetail);
router.get("/student/payment-settings", allUsersControllers.getPaymentSettings);

module.exports = router;
