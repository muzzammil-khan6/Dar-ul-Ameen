const Friendship = require("../models/friendship.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Friendship);

module.exports = {
  ...baseDao,

  findBetweenUsers(userAId, userBId, extraFilter = {}) {
    return baseDao.findOne({
      $or: [
        { requester: userAId, recipient: userBId },
        { requester: userBId, recipient: userAId },
      ],
      ...extraFilter,
    });
  },
};
