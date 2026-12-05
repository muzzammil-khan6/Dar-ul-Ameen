const mongoose = require("mongoose");
const Message = require("../models/message.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Message);

module.exports = {
  ...baseDao,

  getUnreadCountsBySenders(receiverId, partnerIds) {
    const partnerObjectIds = partnerIds.map(
      (id) => new mongoose.Types.ObjectId(id),
    );
    return baseDao.aggregate([
      {
        $match: {
          receiver: receiverId,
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
  },

  getLatestMessagesByPartners(userId, partnerIds) {
    const partnerObjectIds = partnerIds.map(
      (id) => new mongoose.Types.ObjectId(id),
    );
    return baseDao.aggregate([
      {
        $match: {
          $or: [
            { sender: userId, receiver: { $in: partnerObjectIds } },
            { receiver: userId, sender: { $in: partnerObjectIds } },
          ],
        },
      },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: {
            $cond: [{ $eq: ["$sender", userId] }, "$receiver", "$sender"],
          },
          lastMsg: { $first: "$$ROOT" },
        },
      },
    ]);
  },
};
