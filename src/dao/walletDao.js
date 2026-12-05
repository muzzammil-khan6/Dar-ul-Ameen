const Wallet = require("../models/wallet.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Wallet);

module.exports = {
  ...baseDao,
};
