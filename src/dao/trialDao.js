const Trial = require("../models/trial.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Trial);

module.exports = {
  ...baseDao,
};
