const asyncHandler = require("../utils/asyncHandler");
const sessionModel = require("../models/sessions.model");
const Rate = require("../models/rate.model");
const Subject = require("../models/subject.model");
const Class = require("../models/class.model");
const Booking = require("../models/booking.model");
const Trial = require("../models/trial.model");
const Chat = require("../models/chat.model");
const Settings = require("../models/settings.model");
const { expireOverdueBookings } = require("../utils/bookingHelper");

// 1. logout - Logout from one device
// POST /api/auth/logout
const logoutController = asyncHandler(async (req, res) => {
  const user = req.user;

  const logoutQuery = {
    userID: user._id,
    revoked: false,
  };
  if (req.session?._id) {
    logoutQuery._id = req.session._id;
  } else {
    logoutQuery.ip = req.ip;
    logoutQuery.userAgent = req.headers["user-agent"];
  }

  await sessionModel.findOneAndUpdate(logoutQuery, {
    revoked: true,
  });

  res.clearCookie("refreshToken");
  res.status(200).json({ message: "User logged out successfully" });
});

// 2. logoutAll - Logout from all devices
// POST /api/auth/logoutAll
const logoutAllController = asyncHandler(async (req, res) => {
  const user = req.user;

  await sessionModel.updateMany(
    {
      userID: user._id,
      revoked: false,
    },
    { revoked: true },
  );

  res.clearCookie("refreshToken");

  res
    .status(200)
    .json({ message: "User logged out from all sessions successfully" });
});

// 3. changeRole - Change role later (Student <-> Teacher). Admin role cannot be changed. After changeRole, generate a new token.
// PUT /api/auth/change-role
const changeActiveRoleController = asyncHandler(async (req, res) => {
  const user = req.user;
  const targetRole = req.query.role || req.body.role;

  if (!["student", "teacher"].includes(targetRole)) {
    return res.status(400).json({ message: "Role missing or invalid" });
  }

  if (user.role.includes("admin") || targetRole === "admin") {
    return res.status(403).json({ message: "Admin role cannot be changed" });
  }

  // If user does not have this role yet, add it
  if (!user.role.includes(targetRole)) {
    user.role.push(targetRole);
    if (targetRole === "teacher") {
      user.teachingStatus = "pending";
    }
    await user.save();
  }

  let rejectionNotice = null;
  if (targetRole === "teacher" && user.teachingStatus === "rejected") {
    return res.status(403).json({
      message:
        "Your application for the teaching role has been rejected by the admin. You can only use student features.",
    });
  }

  const sessionQuery = {
    userID: user._id,
    revoked: false,
  };
  if (req.session?._id) {
    sessionQuery._id = req.session._id;
  }

  let session = await sessionModel.findOneAndUpdate(
    sessionQuery,
    { activeRole: targetRole },
    { returnDocument: "after" },
  );

  if (!session) {
    session = await sessionModel.create({
      userID: user._id,
      refreshTokenHash: "placeholder",
      ip: req.ip || "127.0.0.1",
      userAgent: req.headers["user-agent"] || "unknown",
      activeRole: targetRole,
    });
  }

  const accessToken = jwt.sign(
    {
      Id: user._id,
      sessionId: session._id,
    },
    process.env.JWT_SECRET,
    { expiresIn: "15m" },
  );

  const refreshToken = jwt.sign(
    {
      Id: user._id,
      sessionId: session._id,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
  session.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
  await session.save();

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.status(200).json({
    message: "Role successfully changed",
    rejectionNotice,
    accessToken,
    refreshToken,
    session,
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone || user.phoneNumber || "",
      city: user.city || "",
      country: user.country || "",
      preferredLanguage: user.preferredLanguage || "English",
      bio: user.bio || "",
      picture: user.picture,
      role: targetRole,
      roles: user.role,
      teachingStatus: user.teachingStatus,
      isBlocked: user.isBlocked,
      studentWallet: user.studentWallet || 0,
      referralCode: user.referralCode,
    },
  });
});

// 4. myProfile - Get my profile
// GET /api/auth/my-profile
const myProfileController = asyncHandler(async (req, res) => {
  const user = req.user;

  res.status(200).json({
    message: "Profile Successfully fetched",
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone || user.phoneNumber || "",
      city: user.city || "",
      country: user.country || "",
      preferredLanguage: user.preferredLanguage || "English",
      bio: user.bio || "",
      picture: user.picture,
      role: req.session ? req.session.activeRole : user.role[0],
      roles: user.role,
      teachingStatus: user.teachingStatus,
      isBlocked: user.isBlocked,
      studentWallet: user.studentWallet || 0,
      referralCode: user.referralCode,
    },
  });
});

// 5. updateProfile - Update profile (bio, photo, etc.)
// POST /api/auth/update-profile
const updateProfileController = asyncHandler(async (req, res) => {
  const user = await authModel.findById(req.user._id).select("+password");
  if (!user) {
    return res.status(404).json({ message: "User account not found" });
  }

  const {
    fullName,
    phone,
    phoneNumber,
    city,
    country,
    preferredLanguage,
    bio,
    picture,
    previousPassword,
    newPassword,
  } = req.body;

  if (previousPassword || newPassword) {
    if (!previousPassword || !newPassword) {
      return res.status(400).json({
        message:
          "Both previous and new passwords are required to change password",
      });
    }

    const isMatch = await bcrypt.compare(previousPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid previous password" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
  }

  if (fullName) user.fullName = fullName;
  if (phone || phoneNumber) {
    user.phone = phone || phoneNumber;
    user.phoneNumber = phone || phoneNumber;
  }
  if (city !== undefined) user.city = city;
  if (country !== undefined) user.country = country;
  if (preferredLanguage) user.preferredLanguage = preferredLanguage;
  if (bio !== undefined) user.bio = bio;
  if (picture) user.picture = picture;

  await user.save();

  res.status(200).json({
    message: "Profile Successfully updated",
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      city: user.city,
      country: user.country,
      preferredLanguage: user.preferredLanguage,
      bio: user.bio,
      picture: user.picture,
      role: req.session ? req.session.activeRole : user.role[0],
      roles: user.role,
      teachingStatus: user.teachingStatus,
      isBlocked: user.isBlocked,
      studentWallet: user.studentWallet || 0,
      referralCode: user.referralCode,
    },
  });
});

// GET /api/admin/subjects
const getSubjectsController = asyncHandler(async (req, res) => {
  const subjects = await Subject.find().sort({ name: 1 }).lean();
  const rates = await Rate.find().lean();
  const rateMapBySubId = new Map();
  const rateMapByName = new Map();
  rates.forEach((r) => {
    if (r.subject) rateMapBySubId.set(r.subject.toString(), r.weeklyFullRate);
    if (r.subjectName)
      rateMapByName.set(r.subjectName.toLowerCase(), r.weeklyFullRate);
  });

  const enrichedSubjects = subjects.map((sub) => {
    const rateVal =
      sub.weeklyFullRate ||
      rateMapBySubId.get(sub._id.toString()) ||
      rateMapByName.get(sub.name?.toLowerCase()) ||
      7000;
    const monthlyRateVal = sub.monthlyFullRate || rateVal * 4;
    return {
      ...sub,
      weeklyFullRate: rateVal,
      monthlyFullRate: monthlyRateVal,
    };
  });

  return res.status(200).json({ subjects: enrichedSubjects });
});

// GET /api/admin/rates
const getRatesController = asyncHandler(async (req, res) => {
  const rates = await Rate.find().populate("subject").sort({ subjectName: 1 });
  return res.status(200).json({ rates });
});

// GET /api/student/bookings/:id
const getBookingDetail = asyncHandler(async (req, res) => {
  const userId = req.user._id.toString();
  const bookingId = req.params.id;

  await expireOverdueBookings();

  const booking = await Booking.findById(bookingId)
    .populate(
      "teacher",
      "fullName email picture phone city country teachingStatus",
    )
    .populate("student", "fullName email picture phone city country");

  if (!booking) {
    // Check if this ID is a Trial
    const trial = await Trial.findById(bookingId)
      .populate(
        "teacher",
        "fullName email picture phone city country teachingStatus",
      )
      .populate("student", "fullName email picture phone city country");

    if (trial) {
      const isStudentTrial = trial.student?._id?.toString() === userId;
      const isTeacherTrial = trial.teacher?._id?.toString() === userId;
      const isAdminTrial = req.user.role.includes("admin");

      if (!isStudentTrial && !isTeacherTrial && !isAdminTrial) {
        return res.status(403).json({ message: "Access denied to this trial" });
      }

      const trialObj = trial.toObject();
      trialObj.isTrial = true;
      trialObj.type = "trial";
      trialObj.totalPrice = 0;
      trialObj.daysPerWeek = 1;
      trialObj.startDate = trial.date;
      trialObj.classes = [
        {
          _id: trial._id,
          date: trial.date,
          day: trial.day,
          startTime: trial.startTime,
          endTime: trial.endTime,
          duration: trial.duration,
          status: trial.status === "completed" ? "completed" : "scheduled",
        },
      ];
      trialObj.chat = [];

      return res.status(200).json({ booking: trialObj });
    }

    return res.status(404).json({ message: "Booking not found" });
  }

  // Security check: Only the student or teacher of this booking (or admin) can view
  const isStudent = booking.student._id.toString() === userId;
  const isTeacher = booking.teacher._id.toString() === userId;
  const isAdmin = req.user.role.includes("admin");

  if (!isStudent && !isTeacher && !isAdmin) {
    return res.status(403).json({ message: "Access denied to this booking" });
  }

  const classes = await Class.find({ booking: bookingId }).sort({
    date: 1,
    startTime: 1,
  });

  const chatMessages = await Chat.find({ booking: bookingId })
    .populate("sender", "fullName picture")
    .sort({ createdAt: 1 });

  const bookingObj = booking.toObject();

  // VISIBILITY RULE for Student:
  // "Student sees ONLY Total Price. Example: '1500 / week'. He never sees commission breakdown."
  if (isStudent && !isAdmin) {
    delete bookingObj.commission;
    delete bookingObj.teacherShare;
  }

  bookingObj.classes = classes;
  bookingObj.chat = chatMessages;

  return res.status(200).json({ booking: bookingObj });
});

// GET /api/student/payment-settings - Return platform payment settings (JazzCash, Easypaisa, Bank)
const getPaymentSettings = asyncHandler(async (req, res) => {
  let settings = await Settings.findOne();
  if (!settings) {
    settings = await Settings.create({});
  }

  return res.status(200).json({
    jazzcashNumber: settings.jazzcashNumber || "03001234567",
    jazzcashTitle: settings.jazzcashTitle || "Dar-ul-Ameen Official",
    easypaisaNumber: settings.easypaisaNumber || "03451234567",
    easypaisaTitle: settings.easypaisaTitle || "Dar-ul-Ameen Official",
    bankName: settings.bankName || "Meezan Bank",
    bankAccountNumber: settings.bankAccountNumber || "01020304050607",
    bankAccountTitle: settings.bankAccountTitle || "Dar-ul-Ameen",
  });
});

module.exports = {
  logoutController,
  logoutAllController,
  myProfileController,
  updateProfileController,
  changeActiveRoleController,
  getRatesController,
  getSubjectsController,
  getBookingDetail,
  getPaymentSettings,
};
