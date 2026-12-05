const Settings = require("../models/settings.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Settings);

module.exports = {
  ...baseDao,
};
