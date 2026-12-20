const express = require("express");
const router = express.Router();

const allUsersControllers = require("../controllers/allUsers.controller");
const authMiddleware = require("../middlewares/auth.middleware");

router.use(authMiddleware());

router.get("/admin/subjects", allUsersControllers.getSubjectsController);
router.get("/admin/rates", allUsersControllers.getRatesController);

router.get("/student/bookings/:id", allUsersControllers.getBookingDetail);
router.get("/student/payment-settings", allUsersControllers.getPaymentSettings);

router.get("/chat/list", allUsersControllers.getChatList);
router.get("/chat/:userId/messages", allUsersControllers.getMessages);
router.post("/chat/send", allUsersControllers.sendMessage);
router.put("/chat/:userId/seen", allUsersControllers.markSeen);
router.post("/chat/:userId/block", allUsersControllers.blockUser);
router.post("/chat/:userId/unblock", allUsersControllers.unblockUser);
router.post("/chat/:userId/mute", allUsersControllers.muteUser);
router.post("/chat/:userId/unmute", allUsersControllers.unmuteUser);

router.get("/friends/suggestions", allUsersControllers.getSuggestions);
router.get("/friends/search", allUsersControllers.searchPeople);
router.get("/friends/requests", allUsersControllers.getFriendRequests);
router.post(
  "/friends/request/:targetUserId",
  allUsersControllers.sendFriendRequest,
);
router.put(
  "/friends/accept/:friendshipId",
  allUsersControllers.acceptFriendRequest,
);
router.put(
  "/friends/decline/:friendshipId",
  allUsersControllers.declineFriendRequest,
);

module.exports = router;
