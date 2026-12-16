const Friendship = require("../models/friendship.model");
const Booking = require("../models/booking.model");
const Trial = require("../models/trial.model");
const Message = require("../models/message.model");

// Helper to determine if two users are allowed to chat 1v1
async function checkChatAccess(userAId, userBId) {
  if (userAId.toString() === userBId.toString()) {
    return { allowed: false, reason: "self" };
  }

  const friendship = await Friendship.findOne({
    $or: [
      { requester: userAId, recipient: userBId },
      { requester: userBId, recipient: userAId },
    ],
  });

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
  const sharedBooking = await Booking.findOne({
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
  const sharedTrial = await Trial.findOne({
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
  const userABookings = await Booking.find({
    student: userAId,
    status: { $nin: ["cancelled", "payment_rejected", "expired"] },
  }).select("teacher");
  const userATrials = await Trial.find({
    student: userAId,
    status: { $nin: ["cancelled", "rejected"] },
  }).select("teacher");

  const aTeachers = [
    ...userABookings.map((b) => b.teacher.toString()),
    ...userATrials.map((t) => t.teacher.toString()),
  ];

  if (aTeachers.length > 0) {
    const userBShared = await Booking.findOne({
      student: userBId,
      teacher: { $in: aTeachers },
      status: { $nin: ["cancelled", "payment_rejected", "expired"] },
    });
    if (userBShared) {
      return { allowed: true, reason: "same_teacher", friendship };
    }
  }

  // Check if existing message history exists
  const existingMsg = await Message.findOne({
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

module.exports = checkChatAccess;
