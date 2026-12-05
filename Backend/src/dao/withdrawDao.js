const Withdraw = require("../models/withdraw.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Withdraw);

module.exports = {
  ...baseDao,
};
