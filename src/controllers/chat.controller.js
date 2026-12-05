const asyncHandler = require("../utils/asyncHandler");
const chatService = require("../services/chat.service");

// GET /api/chat/list - Get 1v1 conversation contacts for logged in user
const getChatList = asyncHandler(async (req, res) => {
  const chats = await chatService.getChatList(req.user._id);
  return res.status(200).json({ chats });
});

// GET /api/chat/:userId/messages - Get 1v1 message history
const getMessages = asyncHandler(async (req, res) => {
  const result = await chatService.getMessages(req.user._id, req.params.userId);
  return res.status(200).json(result);
});

// POST /api/chat/send - Send 1v1 message
const sendMessage = asyncHandler(async (req, res) => {
  const newMsg = await chatService.sendMessage(req.user._id, req.body);
  return res.status(201).json({
    message: "Message sent successfully",
    data: newMsg,
  });
});

// PUT /api/chat/:userId/seen - Mark messages as seen
const markSeen = asyncHandler(async (req, res) => {
  const count = await chatService.markSeen(req.user._id, req.params.userId);
  return res.status(200).json({ success: true, count });
});

// POST /api/chat/:userId/block - Block a user
const blockUser = asyncHandler(async (req, res) => {
  const friendship = await chatService.blockUser(
    req.user._id,
    req.params.userId,
  );
  return res
    .status(200)
    .json({ message: "User blocked successfully", friendship });
});

// POST /api/chat/:userId/unblock - Unblock a user
const unblockUser = asyncHandler(async (req, res) => {
  const friendship = await chatService.unblockUser(
    req.user._id,
    req.params.userId,
  );
  return res
    .status(200)
    .json({ message: "User unblocked successfully", friendship });
});

// POST /api/chat/:userId/mute - Mute chat
const muteUser = asyncHandler(async (req, res) => {
  const isMuted = await chatService.muteUser(req.user._id, req.params.userId);
  return res.status(200).json({ message: "Chat muted", isMuted });
});

// POST /api/chat/:userId/unmute - Unmute chat
const unmuteUser = asyncHandler(async (req, res) => {
  const isMuted = await chatService.unmuteUser(req.user._id, req.params.userId);
  return res.status(200).json({ message: "Chat unmuted", isMuted });
});

module.exports = {
  getChatList,
  getMessages,
  sendMessage,
  markSeen,
  blockUser,
  unblockUser,
  muteUser,
  unmuteUser,
};
