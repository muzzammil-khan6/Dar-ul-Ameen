const Auth = require("../models/auth.model");
const createBaseDao = require("../utils/baseDao");

const baseDao = createBaseDao(Auth);

module.exports = {
  ...baseDao,

  findByEmail(email, options = {}) {
    return baseDao.findOne({ email: email.toLowerCase().trim() }, options);
  },

  findByEmailWithPassword(email) {
    return baseDao.findOne(
      { email: email.toLowerCase().trim() },
      { select: "+password" },
    );
  },

  findByIdWithPassword(id) {
    return baseDao.findById(id, { select: "+password" });
  },

  findApprovedTeacherById(teacherId, options = {}) {
    return baseDao.findOne(
      {
        _id: teacherId,
        role: "teacher",
        teachingStatus: "approved",
        isBlocked: { $ne: true },
      },
      options,
    );
  },
};
