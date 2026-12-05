const Chat = require("../models/chat.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Chat);

module.exports = {
  ...baseDao,
};
