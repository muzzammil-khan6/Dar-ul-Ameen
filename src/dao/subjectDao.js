const Subject = require("../models/subject.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Subject);

module.exports = {
  ...baseDao,
};
