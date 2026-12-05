const Invite = require("../models/invite.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Invite);

module.exports = {
  ...baseDao,
};
