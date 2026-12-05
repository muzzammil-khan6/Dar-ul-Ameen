const Class = require("../models/class.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Class);

module.exports = {
  ...baseDao,
};
