const Schedule = require("../models/schedule.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Schedule);

module.exports = {
  ...baseDao,
};
