const Sessions = require("../models/sessions.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Sessions);

module.exports = {
  ...baseDao,
};
