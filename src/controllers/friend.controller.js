const asyncHandler = require("../utils/asyncHandler");
const friendService = require("../services/friend.service");

// GET /api/friends/suggestions - People You May Know (1v1 ONLY)
const getSuggestions = asyncHandler(async (req, res) => {
  const result = await friendService.getSuggestions(req.user, req.query);
  return res.status(200).json(result);
});

// GET /api/friends/search - Find people by Full Name, Email, or Phone Number
const searchPeople = asyncHandler(async (req, res) => {
  const result = await friendService.searchPeople(req.user, req.query);
  return res.status(200).json(result);
});

// GET /api/friends/requests - Get pending received and sent friend requests
const getFriendRequests = asyncHandler(async (req, res) => {
  const result = await friendService.getFriendRequests(req.user._id);
  return res.status(200).json(result);
});

// POST /api/friends/request/:targetUserId - Send 1v1 Friend Request
const sendFriendRequest = asyncHandler(async (req, res) => {
  const result = await friendService.sendFriendRequest(
    req.user,
    req.params.targetUserId,
  );
  return res.status(result.statusCode).json(result.payload);
});

// PUT /api/friends/accept/:friendshipId - Accept Friend Request
const acceptFriendRequest = asyncHandler(async (req, res) => {
  const friendship = await friendService.acceptFriendRequest(
    req.user,
    req.params.friendshipId,
  );
  return res.status(200).json({
    message: "Friend request accepted! 1v1 Chat unlocked.",
    friendship,
  });
});

// PUT /api/friends/decline/:friendshipId - Decline Friend Request
const declineFriendRequest = asyncHandler(async (req, res) => {
  await friendService.declineFriendRequest(
    req.user._id,
    req.params.friendshipId,
  );
  return res.status(200).json({ message: "Friend request declined" });
});

module.exports = {
  getSuggestions,
  searchPeople,
  getFriendRequests,
  sendFriendRequest,
  acceptFriendRequest,
  declineFriendRequest,
};
