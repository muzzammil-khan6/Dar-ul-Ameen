const friendshipDao = require("../dao/friendshipDao");
const authDao = require("../dao/authDao");
const bookingDao = require("../dao/bookingDao");
const trialDao = require("../dao/trialDao");
const scheduleDao = require("../dao/scheduleDao");
const inviteDao = require("../dao/inviteDao");
const { getIO } = require("./socket.service");
const AppError = require("../utils/AppError");

// Helper to normalize phone numbers for accurate matching
function normalizePhone(p) {
  if (!p) return "";
  const digits = p.toString().replace(/\D/g, "");
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
}

const classifyFriendships = (myFriendships, myId) => {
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

  return {
    acceptedFriendIds,
    blockedUserIds,
    pendingSentMap,
    pendingReceivedMap,
  };
};

const buildSearchOrFilter = (q) => {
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
  return orList;
};

// People You May Know (1v1 ONLY)
const getSuggestions = async (user, query) => {
  const myId = user._id;
  const myCity = (user.city || "").trim().toLowerCase();
  const myCountry = (user.country || "").trim().toLowerCase();
  const myPhone = user.phone || user.phoneNumber || "";
  const myPhoneNorm = normalizePhone(myPhone);

  const q = (query.q || query.query || query.search || "").trim();
  const page = parseInt(query.page, 10) || 1;
  const limit = parseInt(query.limit, 10) || 10;
  const skip = (page - 1) * limit;

  // 1. Existing friendships / blocks
  const myFriendships = await friendshipDao.findAll({
    $or: [{ requester: myId }, { recipient: myId }],
  });
  const {
    acceptedFriendIds,
    blockedUserIds,
    pendingSentMap,
    pendingReceivedMap,
  } = classifyFriendships(myFriendships, myId);

  // 2. Phone contacts from Invites stored in Database
  const myInvites = await inviteDao.findAll({ inviter: myId });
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

    const invitesToMe = await inviteDao.findAll(
      { invitedPhone: { $in: phoneVariants } },
      { lean: true },
    );

    invitesToMe.forEach((inv) => {
      if (normalizePhone(inv.invitedPhone) === myPhoneNorm && inv.inviter) {
        usersWhoInvitedMyPhone.add(inv.inviter.toString());
      }
    });
  }

  // 3. My Learning / Teaching Context
  const myBookings = await bookingDao.findAll(
    {
      $or: [{ student: myId }, { teacher: myId }],
      status: { $nin: ["cancelled", "payment_rejected", "expired"] },
    },
    { populate: { path: "teacher", select: "fullName" }, lean: true },
  );

  const myTrials = await trialDao.findAll(
    {
      $or: [{ student: myId }, { teacher: myId }],
      status: { $nin: ["cancelled", "rejected"] },
    },
    { populate: { path: "teacher", select: "fullName" }, lean: true },
  );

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

  const mySubjects = new Set();
  myBookings.forEach((b) => {
    if (b.subject) mySubjects.add(b.subject.toLowerCase());
  });
  myTrials.forEach((t) => {
    if (t.subject) mySubjects.add(t.subject.toLowerCase());
  });

  const mySchedule = await scheduleDao.findOne({ teacher: myId });
  if (mySchedule && mySchedule.subjects) {
    mySchedule.subjects.forEach((s) => {
      if (s.name) mySubjects.add(s.name.toLowerCase());
    });
  }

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

  // 4. Find candidates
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
    candidateFilter.$or = buildSearchOrFilter(q);
  }

  const candidateUsers = await authDao.findAll(candidateFilter, {
    select: "fullName email picture city country phone phoneNumber role lastSeen",
    limit: q ? 30 : 50,
    lean: true,
  });

  if (candidateUsers.length === 0) {
    return { suggestions: [], total: 0, hasMore: false };
  }

  const candidateIds = candidateUsers.map((u) => u._id);

  const candBookings = await bookingDao.findAll(
    {
      $or: [
        { student: { $in: candidateIds } },
        { teacher: { $in: candidateIds } },
      ],
      status: { $nin: ["cancelled", "payment_rejected", "expired"] },
    },
    { populate: { path: "teacher", select: "fullName" }, lean: true },
  );

  const candTrials = await trialDao.findAll(
    {
      $or: [
        { student: { $in: candidateIds } },
        { teacher: { $in: candidateIds } },
      ],
      status: { $nin: ["cancelled", "rejected"] },
    },
    { populate: { path: "teacher", select: "fullName" }, lean: true },
  );

  const candBookingsMap = new Map();
  candBookings.forEach((b) => {
    const uId = (b.student?._id || b.student || "").toString();
    if (!candBookingsMap.has(uId)) candBookingsMap.set(uId, []);
    candBookingsMap.get(uId).push(b);
  });

  const candTrialsMap = new Map();
  candTrials.forEach((t) => {
    const uId = (t.student?._id || t.student || "").toString();
    if (!candTrialsMap.has(uId)) candTrialsMap.set(uId, []);
    candTrialsMap.get(uId).push(t);
  });

  const candFriendships = await friendshipDao.findAll(
    {
      $or: [
        { requester: { $in: candidateIds }, status: "accepted" },
        { recipient: { $in: candidateIds }, status: "accepted" },
      ],
    },
    { lean: true },
  );

  const candFriendsMap = new Map();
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

    if (score < 85 && candCity && myCity && candCity === myCity) {
      score = 85;
      priority = 2;
      reason = `Both from ${cand.city}`;
    }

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

    if (score < 75 && candCountry && myCountry && candCountry === myCountry) {
      score = 75;
      priority = 3;
      reason = `Both from ${cand.country}`;
    }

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

  scoredSuggestions.sort((a, b) => b.score - a.score);

  const total = scoredSuggestions.length;
  const paginated = scoredSuggestions.slice(skip, skip + limit);
  const hasMore = skip + limit < total;

  return {
    suggestions: paginated,
    total,
    hasMore,
    page,
    limit,
  };
};

// Find people by Full Name, Email, or Phone Number
const searchPeople = async (user, rawQuery) => {
  const myId = user._id;
  const query = (
    rawQuery.q ||
    rawQuery.query ||
    rawQuery.search ||
    ""
  ).trim();

  const myFriendships = await friendshipDao.findAll({
    $or: [{ requester: myId }, { recipient: myId }],
  });
  const {
    acceptedFriendIds,
    blockedUserIds,
    pendingSentMap,
    pendingReceivedMap,
  } = classifyFriendships(myFriendships, myId);

  const filter = {
    _id: { $nin: [myId, ...Array.from(blockedUserIds)] },
    isBlocked: { $ne: true },
  };

  if (query) {
    filter.$or = buildSearchOrFilter(query);
  }

  const matchedUsers = await authDao.findAll(filter, {
    select:
      "fullName email picture city country phone phoneNumber role bio lastSeen",
    limit: 30,
    lean: true,
  });

  const myCity = (user.city || "").trim().toLowerCase();
  const myCountry = (user.country || "").trim().toLowerCase();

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

  return {
    results,
    total: results.length,
    query,
  };
};

// Get pending received and sent friend requests
const getFriendRequests = async (myId) => {
  const received = await friendshipDao.findAll(
    { recipient: myId, status: "pending" },
    {
      populate: {
        path: "requester",
        select: "fullName picture city country role lastSeen",
      },
      sort: { createdAt: -1 },
    },
  );

  const sent = await friendshipDao.findAll(
    { requester: myId, status: "pending" },
    {
      populate: {
        path: "recipient",
        select: "fullName picture city country role lastSeen",
      },
      sort: { createdAt: -1 },
    },
  );

  return { received, sent };
};

// Send 1v1 Friend Request
const sendFriendRequest = async (user, targetUserId) => {
  const myId = user._id;

  if (myId.toString() === targetUserId.toString()) {
    throw new AppError("You cannot send a friend request to yourself", 400);
  }

  const targetUser = await authDao.findById(targetUserId);
  if (!targetUser) {
    throw new AppError("User not found", 404);
  }

  let friendship = await friendshipDao.findBetweenUsers(myId, targetUserId);

  if (friendship) {
    if (friendship.status === "accepted") {
      throw new AppError("You are already friends", 400);
    }
    if (friendship.status === "blocked") {
      throw new AppError("Cannot send friend request. User is blocked.", 403);
    }
    if (friendship.status === "pending") {
      if (friendship.requester.toString() === myId.toString()) {
        throw new AppError("Friend request already sent", 400);
      } else {
        friendship.status = "accepted";
        await friendshipDao.save(friendship);

        const io = getIO();
        if (io) {
          io.to(`user_${targetUserId}`).emit("friendRequestAccepted", {
            byUser: user,
            friendship,
          });
        }

        return {
          statusCode: 200,
          payload: {
            message:
              "Friend request accepted! You are now connected for 1v1 chat.",
            friendship,
            status: "accepted",
          },
        };
      }
    }

    friendship.requester = myId;
    friendship.recipient = targetUserId;
    friendship.status = "pending";
    await friendshipDao.save(friendship);
  } else {
    friendship = await friendshipDao.create({
      requester: myId,
      recipient: targetUserId,
      status: "pending",
    });
  }

  const io = getIO();
  if (io) {
    io.to(`user_${targetUserId}`).emit("friendRequestReceived", {
      fromUser: {
        _id: user._id,
        fullName: user.fullName,
        picture: user.picture,
        city: user.city,
      },
      friendshipId: friendship._id,
    });
  }

  return {
    statusCode: 201,
    payload: {
      message: "Friend request sent successfully",
      friendship,
      status: "pending",
    },
  };
};

// Accept Friend Request
const acceptFriendRequest = async (user, friendshipId) => {
  const myId = user._id;

  const friendship = await friendshipDao.findById(friendshipId);
  if (!friendship) {
    throw new AppError("Friend request not found", 404);
  }

  if (friendship.recipient.toString() !== myId.toString()) {
    throw new AppError(
      "Unauthorized: You are not the recipient of this request",
      403,
    );
  }

  friendship.status = "accepted";
  await friendshipDao.save(friendship);

  const io = getIO();
  if (io) {
    io.to(`user_${friendship.requester}`).emit("friendRequestAccepted", {
      byUser: user,
      friendship,
    });
  }

  return friendship;
};

// Decline Friend Request
const declineFriendRequest = async (myId, friendshipId) => {
  const friendship = await friendshipDao.findById(friendshipId);
  if (!friendship) {
    throw new AppError("Friend request not found", 404);
  }

  if (friendship.recipient.toString() !== myId.toString()) {
    throw new AppError(
      "Unauthorized: You are not the recipient of this request",
      403,
    );
  }

  friendship.status = "declined";
  await friendshipDao.save(friendship);
};

module.exports = {
  getSuggestions,
  searchPeople,
  getFriendRequests,
  sendFriendRequest,
  acceptFriendRequest,
  declineFriendRequest,
};
