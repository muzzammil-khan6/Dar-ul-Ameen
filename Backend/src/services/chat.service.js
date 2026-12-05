const messageDao = require("../dao/messageDao");
const friendshipDao = require("../dao/friendshipDao");
const authDao = require("../dao/authDao");
const bookingDao = require("../dao/bookingDao");
const trialDao = require("../dao/trialDao");
const { getIO, isUserOnline } = require("./socket.service");
const AppError = require("../utils/AppError");

// Helper to determine if two users are allowed to chat 1v1
async function checkChatAccess(userAId, userBId) {
  if (userAId.toString() === userBId.toString()) {
    return { allowed: false, reason: "self" };
  }

  const friendship = await friendshipDao.findBetweenUsers(userAId, userBId);

  if (friendship && friendship.status === "blocked") {
    return {
      allowed: false,
      reason: "blocked",
      blockedBy: friendship.blockedBy,
      friendship,
    };
  }

  if (friendship && friendship.status === "accepted") {
    return { allowed: true, reason: "friends", friendship };
  }

  // Check 1v1 Teacher - Student relationship via active or past Booking
  const sharedBooking = await bookingDao.findOne({
    $or: [
      { teacher: userAId, student: userBId },
      { teacher: userBId, student: userAId },
    ],
    status: {
      $in: [
        "pending",
        "accepted_by_teacher",
        "payment_done, waiting_for_admin",
        "active",
        "confirmed",
        "completed",
      ],
    },
  });
  if (sharedBooking) {
    return { allowed: true, reason: "teacher_student_booking", friendship };
  }

  // Check 1v1 Teacher - Student relationship via active or past Trial
  const sharedTrial = await trialDao.findOne({
    $or: [
      { teacher: userAId, student: userBId },
      { teacher: userBId, student: userAId },
    ],
    status: { $in: ["pending", "accepted", "completed"] },
  });
  if (sharedTrial) {
    return { allowed: true, reason: "teacher_student_trial", friendship };
  }

  // Check if students have same teacher
  const userABookings = await bookingDao.findAll(
    {
      student: userAId,
      status: { $nin: ["cancelled", "payment_rejected", "expired"] },
    },
    { select: "teacher" },
  );
  const userATrials = await trialDao.findAll(
    {
      student: userAId,
      status: { $nin: ["cancelled", "rejected"] },
    },
    { select: "teacher" },
  );

  const aTeachers = [
    ...userABookings.map((b) => b.teacher.toString()),
    ...userATrials.map((t) => t.teacher.toString()),
  ];

  if (aTeachers.length > 0) {
    const userBShared = await bookingDao.findOne({
      student: userBId,
      teacher: { $in: aTeachers },
      status: { $nin: ["cancelled", "payment_rejected", "expired"] },
    });
    if (userBShared) {
      return { allowed: true, reason: "same_teacher", friendship };
    }
  }

  // Check if existing message history exists
  const existingMsg = await messageDao.findOne({
    $or: [
      { sender: userAId, receiver: userBId },
      { sender: userBId, receiver: userAId },
    ],
  });
  if (existingMsg) {
    return { allowed: true, reason: "existing_chat", friendship };
  }

  return {
    allowed: false,
    reason: "not_connected",
    friendship: friendship || null,
  };
}

// Get 1v1 conversation contacts for logged in user
const getChatList = async (myId) => {
  // 1. Find all distinct users who have exchanged messages with current user
  const sentReceivers = await messageDao.distinct("receiver", { sender: myId });
  const receivedSenders = await messageDao.distinct("sender", {
    receiver: myId,
  });

  // 2. Find all accepted friends
  const friendships = await friendshipDao.findAll({
    $or: [{ requester: myId }, { recipient: myId }],
    status: "accepted",
  });
  const friendIds = friendships.map((f) =>
    f.requester.toString() === myId.toString()
      ? f.recipient.toString()
      : f.requester.toString(),
  );

  // 3. Find connected teachers or students (active or completed 1v1 classes)
  const bookings = await bookingDao.findAll(
    {
      $or: [{ student: myId }, { teacher: myId }],
      status: { $nin: ["cancelled", "payment_rejected", "expired"] },
    },
    { select: "student teacher" },
  );

  const trials = await trialDao.findAll(
    {
      $or: [{ student: myId }, { teacher: myId }],
      status: { $nin: ["cancelled", "rejected"] },
    },
    { select: "student teacher" },
  );

  const classPartnerIds = [
    ...bookings.map((b) =>
      b.student.toString() === myId.toString()
        ? b.teacher.toString()
        : b.student.toString(),
    ),
    ...trials.map((t) =>
      t.student.toString() === myId.toString()
        ? t.teacher.toString()
        : t.student.toString(),
    ),
  ];

  // Combine unique user IDs
  const allPartnerIdSet = new Set([
    ...sentReceivers.map((id) => id.toString()),
    ...receivedSenders.map((id) => id.toString()),
    ...friendIds,
    ...classPartnerIds,
  ]);
  allPartnerIdSet.delete(myId.toString());

  const partnerIds = Array.from(allPartnerIdSet);
  if (partnerIds.length === 0) {
    return [];
  }

  const partners = await authDao.findAll(
    {
      _id: { $in: partnerIds },
      isBlocked: { $ne: true },
    },
    { select: "fullName email picture role city country teachingStatus lastSeen" },
  );

  // Fetch block/mute relationships
  const allFriendships = await friendshipDao.findAll(
    {
      $or: [
        { requester: myId, recipient: { $in: partnerIds } },
        { recipient: myId, requester: { $in: partnerIds } },
      ],
    },
    { lean: true },
  );

  const friendshipMap = new Map();
  allFriendships.forEach((f) => {
    const otherId =
      f.requester.toString() === myId.toString()
        ? f.recipient.toString()
        : f.requester.toString();
    friendshipMap.set(otherId, f);
  });

  // Batch queries for unread counts and latest messages
  const unreadCounts = await messageDao.getUnreadCountsBySenders(
    myId,
    partnerIds,
  );
  const unreadMap = new Map();
  unreadCounts.forEach((u) => unreadMap.set(u._id.toString(), u.count));

  const latestMessages = await messageDao.getLatestMessagesByPartners(
    myId,
    partnerIds,
  );
  const lastMsgMap = new Map();
  latestMessages.forEach((m) => lastMsgMap.set(m._id.toString(), m.lastMsg));

  const chatList = [];

  for (const p of partners) {
    const pId = p._id.toString();
    const lastMsg = lastMsgMap.get(pId) || null;
    const unreadCount = unreadMap.get(pId) || 0;

    const fs = friendshipMap.get(pId);
    const isMuted =
      fs?.isMutedBy?.some((uid) => uid.toString() === myId.toString()) || false;
    const isBlocked = fs?.status === "blocked";
    const blockedByMe =
      isBlocked && fs?.blockedBy?.toString() === myId.toString();

    chatList.push({
      user: {
        _id: p._id,
        fullName: p.fullName,
        picture: p.picture,
        role: Array.isArray(p.role) ? p.role[0] : p.role,
        city: p.city,
        country: p.country,
        lastSeen: p.lastSeen,
        isOnline: isUserOnline(p._id),
      },
      lastMessage: lastMsg
        ? {
            _id: lastMsg._id,
            message: lastMsg.message,
            imageUrl: lastMsg.imageUrl,
            sender: lastMsg.sender,
            isSeen: lastMsg.isSeen,
            createdAt: lastMsg.createdAt,
          }
        : null,
      unreadCount,
      isMuted,
      isBlocked,
      blockedByMe,
    });
  }

  // Sort by latest message date (most recent first)
  chatList.sort((a, b) => {
    const timeA = a.lastMessage
      ? new Date(a.lastMessage.createdAt).getTime()
      : 0;
    const timeB = b.lastMessage
      ? new Date(b.lastMessage.createdAt).getTime()
      : 0;
    return timeB - timeA;
  });

  return chatList;
};

// Get 1v1 message history
const getMessages = async (myId, userId) => {
  const partner = await authDao.findById(userId, {
    select: "fullName email picture role city country teachingStatus lastSeen",
  });
  if (!partner) {
    throw new AppError("User not found", 404);
  }

  const access = await checkChatAccess(myId, userId);

  // Mark all unread incoming messages as seen
  const unreadUpdated = await messageDao.updateMany(
    { sender: userId, receiver: myId, isSeen: false },
    { $set: { isSeen: true, seenAt: new Date() } },
  );

  if (unreadUpdated.modifiedCount > 0) {
    const io = getIO();
    if (io) {
      io.to(`user_${userId}`).emit("messagesSeen", {
        seenBy: myId.toString(),
        seenAt: new Date(),
      });
    }
  }

  const messages = await messageDao.findAll(
    {
      $or: [
        { sender: myId, receiver: userId },
        { sender: userId, receiver: myId },
      ],
    },
    { sort: { createdAt: 1 }, lean: true },
  );

  const friendship = access.friendship;
  const isMuted =
    friendship?.isMutedBy?.some((uid) => uid.toString() === myId.toString()) ||
    false;
  const isBlocked = friendship?.status === "blocked";
  const blockedByMe =
    isBlocked && friendship?.blockedBy?.toString() === myId.toString();

  return {
    partner: {
      _id: partner._id,
      fullName: partner.fullName,
      picture: partner.picture,
      role: Array.isArray(partner.role) ? partner.role[0] : partner.role,
      city: partner.city,
      country: partner.country,
      lastSeen: partner.lastSeen,
      isOnline: isUserOnline(partner._id),
    },
    messages,
    accessInfo: {
      canChat: access.allowed,
      reason: access.reason,
      isMuted,
      isBlocked,
      blockedByMe,
    },
  };
};

// Send 1v1 message
const sendMessage = async (myId, { receiverId, message, imageUrl }) => {
  if (!receiverId) {
    throw new AppError("Receiver ID is required", 400);
  }

  if ((!message || !message.trim()) && !imageUrl) {
    throw new AppError("Message text or image is required", 400);
  }

  const receiver = await authDao.findById(receiverId);
  if (!receiver) {
    throw new AppError("Receiver not found", 404);
  }

  const access = await checkChatAccess(myId, receiverId);
  if (!access.allowed) {
    if (access.reason === "blocked") {
      throw new AppError("Cannot send message. User is blocked.", 403);
    }
    throw new AppError(
      "You can only chat with users you have a connection with (same teacher/class or accepted friend request). Please send a friend request first.",
      403,
      undefined,
      { requireFriendRequest: true },
    );
  }

  const newMsg = await messageDao.create({
    sender: myId,
    receiver: receiverId,
    message: message ? message.trim() : "",
    imageUrl: imageUrl || null,
    isDelivered: true,
    deliveredAt: new Date(),
    isSeen: false,
  });

  const io = getIO();
  if (io) {
    io.to(`user_${receiverId}`).emit("newMessage", newMsg);
    io.to(`user_${myId}`).emit("newMessage", newMsg);
  }

  return newMsg;
};

// Mark messages as seen
const markSeen = async (myId, userId) => {
  const result = await messageDao.updateMany(
    { sender: userId, receiver: myId, isSeen: false },
    { $set: { isSeen: true, seenAt: new Date() } },
  );

  const io = getIO();
  if (io && result.modifiedCount > 0) {
    io.to(`user_${userId}`).emit("messagesSeen", {
      seenBy: myId.toString(),
      seenAt: new Date(),
    });
  }

  return result.modifiedCount;
};

// Block a user
const blockUser = async (myId, userId) => {
  let friendship = await friendshipDao.findBetweenUsers(myId, userId);

  if (friendship) {
    friendship.status = "blocked";
    friendship.blockedBy = myId;
    await friendshipDao.save(friendship);
  } else {
    friendship = await friendshipDao.create({
      requester: myId,
      recipient: userId,
      status: "blocked",
      blockedBy: myId,
    });
  }

  const io = getIO();
  if (io) {
    io.to(`user_${userId}`).emit("userBlocked", { blockedBy: myId });
  }

  return friendship;
};

// Unblock a user
const unblockUser = async (myId, userId) => {
  const friendship = await friendshipDao.findBetweenUsers(myId, userId, {
    status: "blocked",
  });

  if (friendship) {
    if (
      friendship.blockedBy &&
      friendship.blockedBy.toString() !== myId.toString()
    ) {
      throw new AppError(
        "You were blocked by the other user and cannot unblock them.",
        403,
      );
    }
    friendship.status = "accepted";
    friendship.blockedBy = null;
    await friendshipDao.save(friendship);
  }

  return friendship;
};

// Mute chat
const muteUser = async (myId, userId) => {
  let friendship = await friendshipDao.findBetweenUsers(myId, userId);

  if (!friendship) {
    friendship = await friendshipDao.create({
      requester: myId,
      recipient: userId,
      status: "accepted",
      isMutedBy: [myId],
    });
  } else {
    if (!friendship.isMutedBy.some((id) => id.toString() === myId.toString())) {
      friendship.isMutedBy.push(myId);
      await friendshipDao.save(friendship);
    }
  }

  return true;
};

// Unmute chat
const unmuteUser = async (myId, userId) => {
  const friendship = await friendshipDao.findBetweenUsers(myId, userId);

  if (friendship && friendship.isMutedBy) {
    friendship.isMutedBy = friendship.isMutedBy.filter(
      (id) => id.toString() !== myId.toString(),
    );
    await friendshipDao.save(friendship);
  }

  return false;
};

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
