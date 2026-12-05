const Booking = require("../models/booking.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Booking);

module.exports = {
  ...baseDao,
};
