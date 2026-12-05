const Topup = require("../models/topup.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Topup);

module.exports = {
  ...baseDao,
};
