const Review = require("../models/review.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Review);

module.exports = {
  ...baseDao,
};
