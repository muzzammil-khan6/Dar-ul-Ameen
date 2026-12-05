const Payment = require("../models/payment.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Payment);

module.exports = {
  ...baseDao,
};
