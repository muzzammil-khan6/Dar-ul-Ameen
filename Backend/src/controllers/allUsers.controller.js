const asyncHandler = require("../utils/asyncHandler");
const Rate = require("../models/rate.model");
const Subject = require("../models/subject.model");
const Class = require("../models/class.model");
const Booking = require("../models/booking.model");
const Trial = require("../models/trial.model");
const Chat = require("../models/chat.model");
const Settings = require("../models/settings.model");
const { expireOverdueBookings } = require("../utils/bookingHelper");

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
  getRatesController,
  getSubjectsController,
  getBookingDetail,
  getPaymentSettings,
};
