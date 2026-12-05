const Rate = require("../models/rate.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Rate);

module.exports = {
  ...baseDao,
};
