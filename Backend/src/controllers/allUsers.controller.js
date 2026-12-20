const asyncHandler = require("../utils/asyncHandler");
const Rate = require("../models/rate.model");
const Subject = require("../models/subject.model");
const Class = require("../models/class.model");
const Booking = require("../models/booking.model");
const Trial = require("../models/trial.model");
const Chat = require("../models/chat.model");
const Settings = require("../models/settings.model");
const Message = require("../models/message.model");
const Friendship = require("../models/friendship.model");
const Auth = require("../models/auth.model");
const Schedule = require("../models/schedule.model");
const Invite = require("../models/invite.model");
const { getIO, isUserOnline } = require("../services/socket.service");
const { checkChatAccess } = require("../utils/chatHelper");
const { expireOverdueBookings } = require("../utils/bookingHelper");

// GET /api/admin/subjects
const getSubjectsController = asyncHandler(async (req, res) => {
  const subjects = await Subject.find().sort({ name: 1 }).lean();
  const rates = await Rate.find().lean();
  const rateMapBySubId = new Map();
  const rateMapByName = new Map();
  rates.forEach((r) => {
    if (r.subject) rateMapBySubId.set(r.subject.toString(), r.weeklyFullRate);
    if (r.subjectName)
      rateMapByName.set(r.subjectName.toLowerCase(), r.weeklyFullRate);
  });

  const enrichedSubjects = subjects.map((sub) => {
    const rateVal =
      sub.weeklyFullRate ||
      rateMapBySubId.get(sub._id.toString()) ||
      rateMapByName.get(sub.name?.toLowerCase()) ||
      7000;
    const monthlyRateVal = sub.monthlyFullRate || rateVal * 4;
    return {
      ...sub,
      weeklyFullRate: rateVal,
      monthlyFullRate: monthlyRateVal,
    };
  });

  return res.status(200).json({ subjects: enrichedSubjects });
});

// GET /api/admin/rates
const getRatesController = asyncHandler(async (req, res) => {
  const rates = await Rate.find().populate("subject").sort({ subjectName: 1 });
  return res.status(200).json({ rates });
});

// GET /api/student/bookings/:id
const getBookingDetail = asyncHandler(async (req, res) => {
  const userId = req.user._id.toString();
  const bookingId = req.params.id;

  await expireOverdueBookings();

  const booking = await Booking.findById(bookingId)
    .populate(
      "teacher",
      "fullName email picture phone city country teachingStatus",
    )
    .populate("student", "fullName email picture phone city country");

  if (!booking) {
    // Check if this ID is a Trial
    const trial = await Trial.findById(bookingId)
      .populate(
        "teacher",
        "fullName email picture phone city country teachingStatus",
      )
      .populate("student", "fullName email picture phone city country");

    if (trial) {
      const isStudentTrial = trial.student?._id?.toString() === userId;
      const isTeacherTrial = trial.teacher?._id?.toString() === userId;
      const isAdminTrial = req.user.role.includes("admin");

      if (!isStudentTrial && !isTeacherTrial && !isAdminTrial) {
        return res.status(403).json({ message: "Access denied to this trial" });
      }

      const trialObj = trial.toObject();
      trialObj.isTrial = true;
      trialObj.type = "trial";
      trialObj.totalPrice = 0;
      trialObj.daysPerWeek = 1;
      trialObj.startDate = trial.date;
      trialObj.classes = [
        {
          _id: trial._id,
          date: trial.date,
          day: trial.day,
          startTime: trial.startTime,
          endTime: trial.endTime,
          duration: trial.duration,
          status: trial.status === "completed" ? "completed" : "scheduled",
        },
      ];
      trialObj.chat = [];

      return res.status(200).json({ booking: trialObj });
    }

    return res.status(404).json({ message: "Booking not found" });
  }

  // Security check: Only the student or teacher of this booking (or admin) can view
  const isStudent = booking.student._id.toString() === userId;
  const isTeacher = booking.teacher._id.toString() === userId;
  const isAdmin = req.user.role.includes("admin");

  if (!isStudent && !isTeacher && !isAdmin) {
    return res.status(403).json({ message: "Access denied to this booking" });
  }

  const classes = await Class.find({ booking: bookingId }).sort({
    date: 1,
    startTime: 1,
  });

  const chatMessages = await Chat.find({ booking: bookingId })
    .populate("sender", "fullName picture")
    .sort({ createdAt: 1 });

  const bookingObj = booking.toObject();

  // VISIBILITY RULE for Student:
  // "Student sees ONLY Total Price. Example: '1500 / week'. He never sees commission breakdown."
  if (isStudent && !isAdmin) {
    delete bookingObj.commission;
    delete bookingObj.teacherShare;
  }

  bookingObj.classes = classes;
  bookingObj.chat = chatMessages;

  return res.status(200).json({ booking: bookingObj });
});

// GET /api/student/payment-settings - Return platform payment settings (JazzCash, Easypaisa, Bank)
const getPaymentSettings = asyncHandler(async (req, res) => {
  let settings = await Settings.findOne();
  if (!settings) {
    settings = await Settings.create({});
  }

  return res.status(200).json({
    jazzcashNumber: settings.jazzcashNumber || "03001234567",
    jazzcashTitle: settings.jazzcashTitle || "Dar-ul-Ameen Official",
    easypaisaNumber: settings.easypaisaNumber || "03451234567",
    easypaisaTitle: settings.easypaisaTitle || "Dar-ul-Ameen Official",
    bankName: settings.bankName || "Meezan Bank",
    bankAccountNumber: settings.bankAccountNumber || "01020304050607",
    bankAccountTitle: settings.bankAccountTitle || "Dar-ul-Ameen",
  });
});

// GET /api/chat/list - Get 1v1 conversation contacts for logged in user
const getChatList = asyncHandler(async (req, res) => {
  const myId = req.user._id;

  // 1. Find all distinct users who have exchanged messages with current user
  const sentReceivers = await Message.distinct("receiver", { sender: myId });
  const receivedSenders = await Message.distinct("sender", {
    receiver: myId,
  });

  // 2. Find all accepted friends
  const friendships = await Friendship.find({
    $or: [{ requester: myId }, { recipient: myId }],
    status: "accepted",
  });
  const friendIds = friendships.map((f) =>
    f.requester.toString() === myId.toString()
      ? f.recipient.toString()
      : f.requester.toString(),
  );

  // 3. Find connected teachers or students (active or completed 1v1 classes)
  const bookings = await Booking.find({
    $or: [{ student: myId }, { teacher: myId }],
    status: { $nin: ["cancelled", "payment_rejected", "expired"] },
  }).select("student teacher");

  const trials = await Trial.find({
    $or: [{ student: myId }, { teacher: myId }],
    status: { $nin: ["cancelled", "rejected"] },
  }).select("student teacher");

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
    return res.status(200).json({ chats: [] });
  }

  const partners = await Auth.find({
    _id: { $in: partnerIds },
    isBlocked: { $ne: true },
  }).select("fullName email picture role city country teachingStatus lastSeen");

  // Fetch block/mute relationships
  const allFriendships = await Friendship.find({
    $or: [
      { requester: myId, recipient: { $in: partnerIds } },
      { recipient: myId, requester: { $in: partnerIds } },
    ],
  }).lean();

  const friendshipMap = new Map();
  allFriendships.forEach((f) => {
    const otherId =
      f.requester.toString() === myId.toString()
        ? f.recipient.toString()
        : f.requester.toString();
    friendshipMap.set(otherId, f);
  });

  const partnerObjectIds = partnerIds.map(
    (id) => new mongoose.Types.ObjectId(id),
  );

  // Batch query 1: Unread message counts for all partners in 1 aggregate query
  const unreadCounts = await Message.aggregate([
    {
      $match: {
        receiver: myId,
        sender: { $in: partnerObjectIds },
        isSeen: false,
      },
    },
    {
      $group: {
        _id: "$sender",
        count: { $sum: 1 },
      },
    },
  ]);
  const unreadMap = new Map();
  unreadCounts.forEach((u) => unreadMap.set(u._id.toString(), u.count));

  // Batch query 2: Latest message for all conversations in 1 aggregate query
  const latestMessages = await Message.aggregate([
    {
      $match: {
        $or: [
          { sender: myId, receiver: { $in: partnerObjectIds } },
          { receiver: myId, sender: { $in: partnerObjectIds } },
        ],
      },
    },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: {
          $cond: [{ $eq: ["$sender", myId] }, "$receiver", "$sender"],
        },
        lastMsg: { $first: "$$ROOT" },
      },
    },
  ]);
  const lastMsgMap = new Map();
  latestMessages.forEach((m) => lastMsgMap.set(m._id.toString(), m.lastMsg));

  // Build chat list with O(1) in-memory lookups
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

  return res.status(200).json({ chats: chatList });
});

// GET /api/chat/:userId/messages - Get 1v1 message history
const getMessages = asyncHandler(async (req, res) => {
  const myId = req.user._id;
  const { userId } = req.params;

  const partner = await Auth.findById(userId).select(
    "fullName email picture role city country teachingStatus lastSeen",
  );
  if (!partner) {
    return res.status(404).json({ message: "User not found" });
  }

  // Check 1v1 Chat Access Rule
  const access = await checkChatAccess(myId, userId);
  if (!access.allowed && access.reason === "blocked") {
    // Still allow viewing history if blocked, but flag it
  }

  // Mark all unread incoming messages as seen
  const unreadUpdated = await Message.updateMany(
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

  const messages = await Message.find({
    $or: [
      { sender: myId, receiver: userId },
      { sender: userId, receiver: myId },
    ],
  })
    .sort({ createdAt: 1 })
    .lean();

  const friendship = access.friendship;
  const isMuted =
    friendship?.isMutedBy?.some((uid) => uid.toString() === myId.toString()) ||
    false;
  const isBlocked = friendship?.status === "blocked";
  const blockedByMe =
    isBlocked && friendship?.blockedBy?.toString() === myId.toString();

  return res.status(200).json({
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
  });
});

// POST /api/chat/send - Send 1v1 message
const sendMessage = asyncHandler(async (req, res) => {
  const myId = req.user._id;
  const { receiverId, message, imageUrl } = req.body;

  if (!receiverId) {
    return res.status(400).json({ message: "Receiver ID is required" });
  }

  if ((!message || !message.trim()) && !imageUrl) {
    return res
      .status(400)
      .json({ message: "Message text or image is required" });
  }

  const receiver = await Auth.findById(receiverId);
  if (!receiver) {
    return res.status(404).json({ message: "Receiver not found" });
  }

  // Verify 1v1 Chat Access Rule
  const access = await checkChatAccess(myId, receiverId);
  if (!access.allowed) {
    if (access.reason === "blocked") {
      return res
        .status(403)
        .json({ message: "Cannot send message. User is blocked." });
    }
    return res.status(403).json({
      message:
        "You can only chat with users you have a connection with (same teacher/class or accepted friend request). Please send a friend request first.",
      requireFriendRequest: true,
    });
  }

  const newMsg = await Message.create({
    sender: myId,
    receiver: receiverId,
    message: message ? message.trim() : "",
    imageUrl: imageUrl || null,
    isDelivered: true,
    deliveredAt: new Date(),
    isSeen: false,
  });

  // Real-time delivery via Socket.io
  const io = getIO();
  if (io) {
    io.to(`user_${receiverId}`).emit("newMessage", newMsg);
    io.to(`user_${myId}`).emit("newMessage", newMsg);
  }

  return res.status(201).json({
    message: "Message sent successfully",
    data: newMsg,
  });
});

// PUT /api/chat/:userId/seen - Mark messages as seen
const markSeen = asyncHandler(async (req, res) => {
  const myId = req.user._id;
  const { userId } = req.params;

  const result = await Message.updateMany(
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

  return res.status(200).json({ success: true, count: result.modifiedCount });
});

// POST /api/chat/:userId/block - Block a user
const blockUser = asyncHandler(async (req, res) => {
  const myId = req.user._id;
  const { userId } = req.params;

  let friendship = await Friendship.findOne({
    $or: [
      { requester: myId, recipient: userId },
      { requester: userId, recipient: myId },
    ],
  });

  if (friendship) {
    friendship.status = "blocked";
    friendship.blockedBy = myId;
    await friendship.save();
  } else {
    friendship = await Friendship.create({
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

  return res
    .status(200)
    .json({ message: "User blocked successfully", friendship });
});

// POST /api/chat/:userId/unblock - Unblock a user
const unblockUser = asyncHandler(async (req, res) => {
  const myId = req.user._id;
  const { userId } = req.params;

  const friendship = await Friendship.findOne({
    $or: [
      { requester: myId, recipient: userId },
      { requester: userId, recipient: myId },
    ],
    status: "blocked",
  });

  if (friendship) {
    if (
      friendship.blockedBy &&
      friendship.blockedBy.toString() !== myId.toString()
    ) {
      return res.status(403).json({
        message: "You were blocked by the other user and cannot unblock them.",
      });
    }
    friendship.status = "accepted";
    friendship.blockedBy = null;
    await friendship.save();
  }

  return res
    .status(200)
    .json({ message: "User unblocked successfully", friendship });
});

// POST /api/chat/:userId/mute - Mute chat
const muteUser = asyncHandler(async (req, res) => {
  const myId = req.user._id;
  const { userId } = req.params;

  let friendship = await Friendship.findOne({
    $or: [
      { requester: myId, recipient: userId },
      { requester: userId, recipient: myId },
    ],
  });

  if (!friendship) {
    friendship = await Friendship.create({
      requester: myId,
      recipient: userId,
      status: "accepted",
      isMutedBy: [myId],
    });
  } else {
    if (!friendship.isMutedBy.some((id) => id.toString() === myId.toString())) {
      friendship.isMutedBy.push(myId);
      await friendship.save();
    }
  }

  return res.status(200).json({ message: "Chat muted", isMuted: true });
});

// POST /api/chat/:userId/unmute - Unmute chat
const unmuteUser = asyncHandler(async (req, res) => {
  const myId = req.user._id;
  const { userId } = req.params;

  const friendship = await Friendship.findOne({
    $or: [
      { requester: myId, recipient: userId },
      { requester: userId, recipient: myId },
    ],
  });

  if (friendship && friendship.isMutedBy) {
    friendship.isMutedBy = friendship.isMutedBy.filter(
      (id) => id.toString() !== myId.toString(),
    );
    await friendship.save();
  }

  return res.status(200).json({ message: "Chat unmuted", isMuted: false });
});

// GET /api/friends/suggestions - People You May Know (1v1 ONLY)
const getSuggestions = asyncHandler(async (req, res) => {
  // Helper to normalize phone numbers for accurate matching
  const normalizePhone = (p) => {
    if (!p) return "";
    const digits = p.toString().replace(/\D/g, "");
    if (digits.length >= 10) {
      return digits.slice(-10);
    }
    return digits;
  };

  const myId = req.user._id;
  const myCity = (req.user.city || "").trim().toLowerCase();
  const myCountry = (req.user.country || "").trim().toLowerCase();
  const myPhone = req.user.phone || req.user.phoneNumber || "";
  const myPhoneNorm = normalizePhone(myPhone);

  const q = (req.query.q || req.query.query || req.query.search || "").trim();
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const skip = (page - 1) * limit;

  // 1. Existing friendships / blocks
  const myFriendships = await Friendship.find({
    $or: [{ requester: myId }, { recipient: myId }],
  });

  const acceptedFriendIds = new Set();
  const blockedUserIds = new Set();
  const pendingSentMap = new Map(); // targetId -> friendshipId
  const pendingReceivedMap = new Map(); // targetId -> friendshipId

  myFriendships.forEach((f) => {
    const isRequester = f.requester.toString() === myId.toString();
    const otherId = isRequester
      ? f.recipient.toString()
      : f.requester.toString();

    if (f.status === "accepted") {
      acceptedFriendIds.add(otherId);
    } else if (f.status === "blocked") {
      blockedUserIds.add(otherId);
    } else if (f.status === "pending") {
      if (isRequester) {
        pendingSentMap.set(otherId, f._id);
      } else {
        pendingReceivedMap.set(otherId, f._id);
      }
    }
  });

  // 2. Phone contacts from Invites stored in Database
  const myInvites = await Invite.find({ inviter: myId });
  const myInvitedPhones = new Set();
  myInvites.forEach((inv) => {
    if (inv.invitedPhone) {
      const norm = normalizePhone(inv.invitedPhone);
      if (norm) myInvitedPhones.add(norm);
    }
  });

  const usersWhoInvitedMyPhone = new Set();
  if (myPhoneNorm) {
    const phoneVariants = [myPhone, myPhoneNorm];
    if (myPhone.startsWith("+92")) phoneVariants.push("0" + myPhone.slice(3));
    if (myPhone.startsWith("0")) phoneVariants.push("+92" + myPhone.slice(1));

    const invitesToMe = await Invite.find({
      invitedPhone: { $in: phoneVariants },
    }).lean();

    invitesToMe.forEach((inv) => {
      if (normalizePhone(inv.invitedPhone) === myPhoneNorm && inv.inviter) {
        usersWhoInvitedMyPhone.add(inv.inviter.toString());
      }
    });
  }

  // 3. My Learning / Teaching Context
  const myBookings = await Booking.find({
    $or: [{ student: myId }, { teacher: myId }],
    status: { $nin: ["cancelled", "payment_rejected", "expired"] },
  })
    .populate("teacher", "fullName")
    .lean();

  const myTrials = await Trial.find({
    $or: [{ student: myId }, { teacher: myId }],
    status: { $nin: ["cancelled", "rejected"] },
  })
    .populate("teacher", "fullName")
    .lean();

  // Gather my teachers (id -> name)
  const myTeachersMap = new Map();
  myBookings.forEach((b) => {
    if (b.teacher?._id) {
      myTeachersMap.set(
        b.teacher._id.toString(),
        b.teacher.fullName || "Teacher",
      );
    }
  });
  myTrials.forEach((t) => {
    if (t.teacher?._id) {
      myTeachersMap.set(
        t.teacher._id.toString(),
        t.teacher.fullName || "Teacher",
      );
    }
  });

  // Gather my subjects
  const mySubjects = new Set();
  myBookings.forEach((b) => {
    if (b.subject) mySubjects.add(b.subject.toLowerCase());
  });
  myTrials.forEach((t) => {
    if (t.subject) mySubjects.add(t.subject.toLowerCase());
  });

  // If teacher, add subjects from Schedule
  const mySchedule = await Schedule.findOne({ teacher: myId });
  if (mySchedule && mySchedule.subjects) {
    mySchedule.subjects.forEach((s) => {
      if (s.name) mySubjects.add(s.name.toLowerCase());
    });
  }

  // Gather my time slots: Array of { startTime, endTime, day }
  const myTimeSlots = [];
  myBookings.forEach((b) => {
    if (b.timeSlot?.startTime) {
      myTimeSlots.push({
        startTime: b.timeSlot.startTime,
        endTime: b.timeSlot.endTime,
        day: b.timeSlot.day,
      });
    }
  });
  myTrials.forEach((t) => {
    if (t.startTime) {
      myTimeSlots.push({
        startTime: t.startTime,
        endTime: t.endTime,
        day: t.day,
      });
    }
  });

  // 4. Find candidates (all users excluding self, accepted friends, and blocked users)
  const excludeIds = [
    myId,
    ...Array.from(acceptedFriendIds),
    ...Array.from(blockedUserIds),
  ];

  const candidateFilter = {
    _id: { $nin: excludeIds },
    isBlocked: { $ne: true },
  };

  if (q) {
    const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const searchRegex = new RegExp(escapedQ, "i");
    const rawDigits = q.replace(/\D/g, "");
    const orList = [
      { fullName: searchRegex },
      { email: searchRegex },
      { phone: searchRegex },
      { phoneNumber: searchRegex },
    ];
    if (rawDigits.length >= 3) {
      orList.push({ phone: { $regex: rawDigits } });
      orList.push({ phoneNumber: { $regex: rawDigits } });
      if (rawDigits.startsWith("0") && rawDigits.length >= 4) {
        orList.push({ phone: { $regex: rawDigits.slice(1) } });
        orList.push({ phoneNumber: { $regex: rawDigits.slice(1) } });
      }
      if (rawDigits.startsWith("92") && rawDigits.length >= 5) {
        orList.push({ phone: { $regex: rawDigits.slice(2) } });
        orList.push({ phoneNumber: { $regex: rawDigits.slice(2) } });
      }
    }
    candidateFilter.$or = orList;
  }

  const candidateUsers = await Auth.find(candidateFilter)
    .select(
      "fullName email picture city country phone phoneNumber role lastSeen",
    )
    .limit(q ? 30 : 50)
    .lean();

  if (candidateUsers.length === 0) {
    return res.status(200).json({ suggestions: [], total: 0, hasMore: false });
  }

  const candidateIds = candidateUsers.map((u) => u._id);

  // Fetch candidate bookings and trials
  const candBookings = await Booking.find({
    $or: [
      { student: { $in: candidateIds } },
      { teacher: { $in: candidateIds } },
    ],
    status: { $nin: ["cancelled", "payment_rejected", "expired"] },
  })
    .populate("teacher", "fullName")
    .lean();

  const candTrials = await Trial.find({
    $or: [
      { student: { $in: candidateIds } },
      { teacher: { $in: candidateIds } },
    ],
    status: { $nin: ["cancelled", "rejected"] },
  })
    .populate("teacher", "fullName")
    .lean();

  // Candidate Bookings Map: userId -> list of bookings
  const candBookingsMap = new Map();
  candBookings.forEach((b) => {
    const uId = (b.student?._id || b.student || "").toString();
    if (!candBookingsMap.has(uId)) candBookingsMap.set(uId, []);
    candBookingsMap.get(uId).push(b);
  });

  // Candidate Trials Map: userId -> list of trials
  const candTrialsMap = new Map();
  candTrials.forEach((t) => {
    const uId = (t.student?._id || t.student || "").toString();
    if (!candTrialsMap.has(uId)) candTrialsMap.set(uId, []);
    candTrialsMap.get(uId).push(t);
  });

  // Mutual friends map: candidateId -> count of mutual accepted friends
  const candFriendships = await Friendship.find({
    $or: [
      { requester: { $in: candidateIds }, status: "accepted" },
      { recipient: { $in: candidateIds }, status: "accepted" },
    ],
  }).lean();

  const candFriendsMap = new Map(); // candidateId -> Set of friendIds
  candFriendships.forEach((f) => {
    const rId = f.requester.toString();
    const recId = f.recipient.toString();
    if (candidateIds.some((id) => id.toString() === rId)) {
      if (!candFriendsMap.has(rId)) candFriendsMap.set(rId, new Set());
      candFriendsMap.get(rId).add(recId);
    }
    if (candidateIds.some((id) => id.toString() === recId)) {
      if (!candFriendsMap.has(recId)) candFriendsMap.set(recId, new Set());
      candFriendsMap.get(recId).add(rId);
    }
  });

  // Score and generate reasons for each candidate based on phone numbers, city, and country stored in DB
  const scoredSuggestions = [];

  for (const cand of candidateUsers) {
    const cId = cand._id.toString();
    let score = 0;
    let reason = "";
    let priority = 5;

    const candCity = (cand.city || "").trim().toLowerCase();
    const candCountry = (cand.country || "").trim().toLowerCase();
    const candPhone = cand.phone || cand.phoneNumber || "";
    const candPhoneNorm = normalizePhone(candPhone);

    const userBookings = candBookingsMap.get(cId) || [];
    const userTrials = candTrialsMap.get(cId) || [];

    // 0. Search Query Match (Highest Score - 150)
    if (q) {
      const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchRegex = new RegExp(escapedQ, "i");
      const digits = q.replace(/\D/g, "");
      if (digits.length >= 3 && candPhone.replace(/\D/g, "").includes(digits)) {
        score = 150;
        priority = 1;
        reason = `Matched by Phone (${candPhone})`;
      } else if (cand.email && searchRegex.test(cand.email)) {
        score = 145;
        priority = 1;
        reason = `Matched by Email (${cand.email})`;
      } else if (cand.fullName && searchRegex.test(cand.fullName)) {
        score = 140;
        priority = 1;
        reason = `Matched by Name (${cand.fullName})`;
      } else if (candPhone && searchRegex.test(candPhone)) {
        score = 150;
        priority = 1;
        reason = `Matched by Phone (${candPhone})`;
      }
    }

    // 1. Phone number match from Invites / Contacts in Database (Score 100)
    if (score < 100) {
      if (candPhoneNorm && myInvitedPhones.has(candPhoneNorm)) {
        score = 100;
        priority = 1;
        reason = "From Your Phone Contacts";
      } else if (usersWhoInvitedMyPhone.has(cId)) {
        score = 100;
        priority = 1;
        reason = "Connected via Phone Contact";
      }
    }

    // 2. Same City and Same Country match stored in Database (Score 90)
    if (
      score < 90 &&
      candCity &&
      myCity &&
      candCity === myCity &&
      candCountry &&
      myCountry &&
      candCountry === myCountry
    ) {
      score = 90;
      priority = 2;
      reason = `Same City & Country - ${cand.city}, ${cand.country}`;
    }

    // 3. Same City match stored in Database (Score 85)
    if (score < 85 && candCity && myCity && candCity === myCity) {
      score = 85;
      priority = 2;
      reason = `Both from ${cand.city}`;
    }

    // 4. Same Teacher match (Score 80)
    if (score < 80) {
      let sharedTeacherName = null;
      for (const b of userBookings) {
        const tId = (b.teacher?._id || b.teacher || "").toString();
        if (myTeachersMap.has(tId)) {
          sharedTeacherName = myTeachersMap.get(tId);
          break;
        }
      }
      if (!sharedTeacherName) {
        for (const t of userTrials) {
          const tId = (t.teacher?._id || t.teacher || "").toString();
          if (myTeachersMap.has(tId)) {
            sharedTeacherName = myTeachersMap.get(tId);
            break;
          }
        }
      }
      if (sharedTeacherName) {
        score = 80;
        priority = 3;
        reason = `Same Teacher - ${sharedTeacherName}`;
      }
    }

    // 5. Same Country match stored in Database (Score 75)
    if (score < 75 && candCountry && myCountry && candCountry === myCountry) {
      score = 75;
      priority = 3;
      reason = `Both from ${cand.country}`;
    }

    // 6. Same Time Slot match (Score 70)
    if (score < 70) {
      let matchingSlot = null;
      for (const b of userBookings) {
        if (b.timeSlot?.startTime) {
          const match = myTimeSlots.find(
            (ms) =>
              ms.startTime === b.timeSlot.startTime &&
              ms.endTime === b.timeSlot.endTime,
          );
          if (match) {
            matchingSlot = match;
            break;
          }
        }
      }
      if (!matchingSlot) {
        for (const t of userTrials) {
          if (t.startTime) {
            const match = myTimeSlots.find(
              (ms) => ms.startTime === t.startTime && ms.endTime === t.endTime,
            );
            if (match) {
              matchingSlot = match;
              break;
            }
          }
        }
      }
      if (matchingSlot) {
        score = 70;
        priority = 4;
        reason = `Same Time Slot (${matchingSlot.startTime} - ${matchingSlot.endTime})`;
      }
    }

    // 7. Same Course / Subject match (Score 65)
    if (score < 65) {
      let sharedSubject = null;
      for (const b of userBookings) {
        if (b.subject && mySubjects.has(b.subject.toLowerCase())) {
          sharedSubject = b.subject;
          break;
        }
      }
      if (!sharedSubject) {
        for (const t of userTrials) {
          if (t.subject && mySubjects.has(t.subject.toLowerCase())) {
            sharedSubject = t.subject;
            break;
          }
        }
      }
      if (sharedSubject) {
        score = 65;
        priority = 4;
        reason = `Both study ${sharedSubject}`;
      }
    }

    // 8. Mutual Friends match (Score 60)
    if (score < 60) {
      const candFriends = candFriendsMap.get(cId) || new Set();
      let mutualCount = 0;
      for (const fid of candFriends) {
        if (acceptedFriendIds.has(fid)) {
          mutualCount++;
        }
      }
      if (mutualCount > 0) {
        score = 60 + mutualCount;
        priority = 5;
        reason = `${mutualCount} mutual friend${mutualCount > 1 ? "s" : ""}`;
      }
    }

    // 9. Fallback: Matching based on phone number or location stored in DB (Score 50)
    if (score === 0) {
      score = 50;
      priority = 5;
      if (cand.city && cand.country) {
        reason = `Based in ${cand.city}, ${cand.country}`;
      } else if (cand.city) {
        reason = `Based in ${cand.city}`;
      } else if (cand.country) {
        reason = `Based in ${cand.country}`;
      } else if (candPhone) {
        reason = `Phone Contact (${candPhone})`;
      } else {
        reason = "Member of Dar-ul-Ameen";
      }
    }

    // Connection Status with current user
    let connectionStatus = "none";
    let friendshipId = null;

    if (pendingSentMap.has(cId)) {
      connectionStatus = "pending_sent";
      friendshipId = pendingSentMap.get(cId);
    } else if (pendingReceivedMap.has(cId)) {
      connectionStatus = "pending_received";
      friendshipId = pendingReceivedMap.get(cId);
    }

    scoredSuggestions.push({
      user: {
        _id: cand._id,
        fullName: cand.fullName,
        email: cand.email,
        picture: cand.picture,
        city: cand.city,
        country: cand.country,
        phone: cand.phone || cand.phoneNumber,
        role: Array.isArray(cand.role) ? cand.role[0] : cand.role,
      },
      reason,
      priority,
      score,
      connectionStatus,
      friendshipId,
    });
  }

  // Sort by score descending (Highest Priority first)
  scoredSuggestions.sort((a, b) => b.score - a.score);

  const total = scoredSuggestions.length;
  const paginated = scoredSuggestions.slice(skip, skip + limit);
  const hasMore = skip + limit < total;

  return res.status(200).json({
    suggestions: paginated,
    total,
    hasMore,
    page,
    limit,
  });
});

// GET /api/friends/search - Find people by Full Name, Email, or Phone Number
const searchPeople = asyncHandler(async (req, res) => {
  const myId = req.user._id;
  const query = (
    req.query.q ||
    req.query.query ||
    req.query.search ||
    ""
  ).trim();

  // 1. Existing friendships / blocks
  const myFriendships = await Friendship.find({
    $or: [{ requester: myId }, { recipient: myId }],
  });

  const acceptedFriendIds = new Set();
  const blockedUserIds = new Set();
  const pendingSentMap = new Map();
  const pendingReceivedMap = new Map();

  myFriendships.forEach((f) => {
    const isRequester = f.requester.toString() === myId.toString();
    const otherId = isRequester
      ? f.recipient.toString()
      : f.requester.toString();

    if (f.status === "accepted") {
      acceptedFriendIds.add(otherId);
    } else if (f.status === "blocked") {
      blockedUserIds.add(otherId);
    } else if (f.status === "pending") {
      if (isRequester) {
        pendingSentMap.set(otherId, f._id);
      } else {
        pendingReceivedMap.set(otherId, f._id);
      }
    }
  });

  // 2. Build Search Filter
  const filter = {
    _id: { $nin: [myId, ...Array.from(blockedUserIds)] },
    isBlocked: { $ne: true },
  };

  if (query) {
    const escapedQ = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const searchRegex = new RegExp(escapedQ, "i");
    const rawDigits = query.replace(/\D/g, "");
    const orList = [
      { fullName: searchRegex },
      { email: searchRegex },
      { phone: searchRegex },
      { phoneNumber: searchRegex },
    ];
    if (rawDigits.length >= 3) {
      orList.push({ phone: { $regex: rawDigits } });
      orList.push({ phoneNumber: { $regex: rawDigits } });
      if (rawDigits.startsWith("0") && rawDigits.length >= 4) {
        orList.push({ phone: { $regex: rawDigits.slice(1) } });
        orList.push({ phoneNumber: { $regex: rawDigits.slice(1) } });
      }
      if (rawDigits.startsWith("92") && rawDigits.length >= 5) {
        orList.push({ phone: { $regex: rawDigits.slice(2) } });
        orList.push({ phoneNumber: { $regex: rawDigits.slice(2) } });
      }
    }
    filter.$or = orList;
  }

  const matchedUsers = await Auth.find(filter)
    .select(
      "fullName email picture city country phone phoneNumber role bio lastSeen",
    )
    .limit(30)
    .lean();

  const myCity = (req.user.city || "").trim().toLowerCase();
  const myCountry = (req.user.country || "").trim().toLowerCase();

  const results = matchedUsers.map((u) => {
    const uId = u._id.toString();
    const uPhone = u.phone || u.phoneNumber || "";
    const isFriend = acceptedFriendIds.has(uId);
    let connectionStatus = "none";
    let friendshipId = null;

    if (isFriend) {
      connectionStatus = "friends";
    } else if (pendingSentMap.has(uId)) {
      connectionStatus = "pending_sent";
      friendshipId = pendingSentMap.get(uId);
    } else if (pendingReceivedMap.has(uId)) {
      connectionStatus = "pending_received";
      friendshipId = pendingReceivedMap.get(uId);
    }

    // Reason matching
    let reason = "";
    if (query) {
      const escapedQ = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchRegex = new RegExp(escapedQ, "i");
      const rawDigits = query.replace(/\D/g, "");
      const cleanPhoneDigits = uPhone.replace(/\D/g, "");
      const phoneMatched =
        (rawDigits.length >= 3 && cleanPhoneDigits.includes(rawDigits)) ||
        (rawDigits.startsWith("0") &&
          rawDigits.length >= 4 &&
          cleanPhoneDigits.includes(rawDigits.slice(1))) ||
        (rawDigits.startsWith("92") &&
          rawDigits.length >= 5 &&
          cleanPhoneDigits.includes(rawDigits.slice(2))) ||
        searchRegex.test(uPhone);

      if (phoneMatched) {
        reason = `Matched by Phone (${uPhone})`;
      } else if (u.email && searchRegex.test(u.email)) {
        reason = `Matched by Email (${u.email})`;
      } else if (u.fullName && searchRegex.test(u.fullName)) {
        reason = `Matched by Full Name (${u.fullName})`;
      }
    }

    if (!reason) {
      const candCity = (u.city || "").trim().toLowerCase();
      const candCountry = (u.country || "").trim().toLowerCase();
      if (candCity && myCity && candCity === myCity) {
        reason =
          candCountry && myCountry && candCountry === myCountry
            ? `Same City & Country - ${u.city}, ${u.country}`
            : `Both from ${u.city}`;
      } else if (candCountry && myCountry && candCountry === myCountry) {
        reason = `Both from ${u.country}`;
      } else if (uPhone) {
        reason = `Phone Contact (${uPhone})`;
      } else {
        reason = "Member of Dar-ul-Ameen";
      }
    }

    return {
      user: {
        _id: u._id,
        fullName: u.fullName,
        email: u.email,
        picture: u.picture,
        city: u.city,
        country: u.country,
        phone: uPhone,
        role: Array.isArray(u.role) ? u.role[0] : u.role,
        lastSeen: u.lastSeen,
      },
      reason,
      connectionStatus,
      friendshipId,
      isFriend,
    };
  });

  return res.status(200).json({
    results,
    total: results.length,
    query,
  });
});

// GET /api/friends/requests - Get pending received and sent friend requests
const getFriendRequests = asyncHandler(async (req, res) => {
  const myId = req.user._id;

  const received = await Friendship.find({
    recipient: myId,
    status: "pending",
  })
    .populate("requester", "fullName picture city country role lastSeen")
    .sort({ createdAt: -1 });

  const sent = await Friendship.find({
    requester: myId,
    status: "pending",
  })
    .populate("recipient", "fullName picture city country role lastSeen")
    .sort({ createdAt: -1 });

  return res.status(200).json({ received, sent });
});

// POST /api/friends/request/:targetUserId - Send 1v1 Friend Request
const sendFriendRequest = asyncHandler(async (req, res) => {
  const myId = req.user._id;
  const { targetUserId } = req.params;

  if (myId.toString() === targetUserId.toString()) {
    return res
      .status(400)
      .json({ message: "You cannot send a friend request to yourself" });
  }

  const targetUser = await Auth.findById(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ message: "User not found" });
  }

  let friendship = await Friendship.findOne({
    $or: [
      { requester: myId, recipient: targetUserId },
      { requester: targetUserId, recipient: myId },
    ],
  });

  if (friendship) {
    if (friendship.status === "accepted") {
      return res.status(400).json({ message: "You are already friends" });
    }
    if (friendship.status === "blocked") {
      return res
        .status(403)
        .json({ message: "Cannot send friend request. User is blocked." });
    }
    if (friendship.status === "pending") {
      if (friendship.requester.toString() === myId.toString()) {
        return res.status(400).json({ message: "Friend request already sent" });
      } else {
        // If the other user already sent a request, accept it automatically!
        friendship.status = "accepted";
        await friendship.save();

        const io = getIO();
        if (io) {
          io.to(`user_${targetUserId}`).emit("friendRequestAccepted", {
            byUser: req.user,
            friendship,
          });
        }

        return res.status(200).json({
          message:
            "Friend request accepted! You are now connected for 1v1 chat.",
          friendship,
          status: "accepted",
        });
      }
    }

    // If previously declined, renew to pending
    friendship.requester = myId;
    friendship.recipient = targetUserId;
    friendship.status = "pending";
    await friendship.save();
  } else {
    friendship = await Friendship.create({
      requester: myId,
      recipient: targetUserId,
      status: "pending",
    });
  }

  // Real-time notification via Socket.io
  const io = getIO();
  if (io) {
    io.to(`user_${targetUserId}`).emit("friendRequestReceived", {
      fromUser: {
        _id: req.user._id,
        fullName: req.user.fullName,
        picture: req.user.picture,
        city: req.user.city,
      },
      friendshipId: friendship._id,
    });
  }

  return res.status(201).json({
    message: "Friend request sent successfully",
    friendship,
    status: "pending",
  });
});

// PUT /api/friends/accept/:friendshipId - Accept Friend Request (Unlocks 1v1 Chat)
const acceptFriendRequest = asyncHandler(async (req, res) => {
  const myId = req.user._id;
  const { friendshipId } = req.params;

  const friendship = await Friendship.findById(friendshipId);
  if (!friendship) {
    return res.status(404).json({ message: "Friend request not found" });
  }

  if (friendship.recipient.toString() !== myId.toString()) {
    return res.status(403).json({
      message: "Unauthorized: You are not the recipient of this request",
    });
  }

  friendship.status = "accepted";
  await friendship.save();

  // Notify requester in real-time
  const io = getIO();
  if (io) {
    io.to(`user_${friendship.requester}`).emit("friendRequestAccepted", {
      byUser: req.user,
      friendship,
    });
  }

  return res.status(200).json({
    message: "Friend request accepted! 1v1 Chat unlocked.",
    friendship,
  });
});

// PUT /api/friends/decline/:friendshipId - Decline Friend Request
const declineFriendRequest = asyncHandler(async (req, res) => {
  const myId = req.user._id;
  const { friendshipId } = req.params;

  const friendship = await Friendship.findById(friendshipId);
  if (!friendship) {
    return res.status(404).json({ message: "Friend request not found" });
  }

  if (friendship.recipient.toString() !== myId.toString()) {
    return res.status(403).json({
      message: "Unauthorized: You are not the recipient of this request",
    });
  }

  friendship.status = "declined";
  await friendship.save();

  return res.status(200).json({ message: "Friend request declined" });
});

module.exports = {
  getRatesController,
  getSubjectsController,
  getBookingDetail,
  getPaymentSettings,
  getChatList,
  getMessages,
  sendMessage,
  markSeen,
  blockUser,
  unblockUser,
  muteUser,
  unmuteUser,
  getSuggestions,
  searchPeople,
  getFriendRequests,
  sendFriendRequest,
  acceptFriendRequest,
  declineFriendRequest,
};
