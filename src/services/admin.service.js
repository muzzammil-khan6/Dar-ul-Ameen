const authDao = require("../dao/authDao");
const subjectDao = require("../dao/subjectDao");
const rateDao = require("../dao/rateDao");
const settingsDao = require("../dao/settingsDao");
const bookingDao = require("../dao/bookingDao");
const paymentDao = require("../dao/paymentDao");
const withdrawDao = require("../dao/withdrawDao");
const scheduleDao = require("../dao/scheduleDao");
const walletDao = require("../dao/walletDao");
const classDao = require("../dao/classDao");
const topupDao = require("../dao/topupDao");
const inviteDao = require("../dao/inviteDao");
const { getIO, emitToUser, emitToAdmin } = require("./socket.service");
const { generateClasses, expireOverdueBookings } = require("./booking.service");
const AppError = require("../utils/AppError");

// 1. Get list of pending teachers
const getPendingTeacherRequests = async () => {
  return authDao.findAll({
    role: "teacher",
    teachingStatus: "pending",
  });
};

// 2. Approve teacher
const approveTeacher = async (teacherId) => {
  const teacher = await authDao.findById(teacherId);
  if (!teacher) {
    throw new AppError("Teacher account not found", 404);
  }

  if (
    !teacher.role.includes("teacher") ||
    teacher.teachingStatus !== "pending"
  ) {
    throw new AppError(
      "This user does not have a pending teacher request",
      400,
    );
  }

  teacher.teachingStatus = "approved";
  await authDao.save(teacher);

  await scheduleDao.findOneAndUpdate(
    { teacher: teacherId },
    { isApproved: true },
  );

  return teacher;
};

// 3. Reject teacher
const rejectTeacher = async (teacherId) => {
  const teacher = await authDao.findById(teacherId);
  if (!teacher || !teacher.role.includes("teacher")) {
    throw new AppError("Teacher account not found", 404);
  }

  teacher.teachingStatus = "rejected";
  await authDao.save(teacher);

  await scheduleDao.findOneAndUpdate(
    { teacher: teacherId },
    { isApproved: false },
  );

  return teacher;
};

// Block / Unblock teacher
const toggleBlockTeacher = async (teacherId) => {
  const teacher = await authDao.findById(teacherId);
  if (!teacher) {
    throw new AppError("Teacher not found", 404);
  }

  teacher.isBlocked = !teacher.isBlocked;
  await authDao.save(teacher);

  return teacher;
};

// Get all teachers with their schedules
const getAllTeachers = async () => {
  const teachers = await authDao.findAll(
    { role: "teacher" },
    { select: "-password", sort: { createdAt: -1 } },
  );

  const teacherIds = teachers.map((t) => t._id);
  const schedules = await scheduleDao.findAll({ teacher: { $in: teacherIds } });
  const scheduleMap = new Map();
  for (const s of schedules) {
    scheduleMap.set(s.teacher.toString(), s);
  }

  return teachers.map((t) => {
    const tObj = t.toObject ? t.toObject() : { ...t };
    tObj.schedule = scheduleMap.get(t._id.toString()) || null;
    return tObj;
  });
};

// Get admin dashboard stats
const getDashboard = async () => {
  const totalUsers = await authDao.countDocuments();
  const totalTeachers = await authDao.countDocuments({ role: "teacher" });
  const totalStudents = await authDao.countDocuments({ role: "student" });
  const totalBookings = await bookingDao.countDocuments({
    status: { $nin: ["cancelled", "canceled"] },
  });

  const payments = await paymentDao.findAll({ status: "paid" });
  const totalRevenue = payments.reduce(
    (acc, p) => acc + (p.totalPrice || 0),
    0,
  );
  const commissionEarned = payments.reduce(
    (acc, p) => acc + (p.commission || 0),
    0,
  );
  const teacherShareTotal = payments.reduce(
    (acc, p) => acc + (p.teacherShare || 0),
    0,
  );

  const recentBookings = await bookingDao.findAll(
    { status: { $nin: ["cancelled", "canceled"] } },
    {
      populate: [
        { path: "student", select: "fullName email picture" },
        { path: "teacher", select: "fullName email picture" },
      ],
      sort: { createdAt: -1 },
      limit: 6,
    },
  );

  const pendingApprovalsCount = await authDao.countDocuments({
    role: "teacher",
    teachingStatus: "pending",
  });

  return {
    stats: {
      totalUsers,
      totalTeachers,
      totalStudents,
      totalBookings,
      totalRevenue,
      commissionEarned,
      teacherShareTotal,
      pendingApprovalsCount,
    },
    recentBookings,
  };
};

// Get subjects with rates
const getSubjects = async () => {
  const subjects = await subjectDao.findAll(
    {},
    { sort: { name: 1 }, lean: true },
  );
  const rates = await rateDao.findAll({}, { lean: true });
  const rateMapBySubId = new Map();
  const rateMapByName = new Map();
  rates.forEach((r) => {
    if (r.subject) rateMapBySubId.set(r.subject.toString(), r.weeklyFullRate);
    if (r.subjectName) {
      rateMapByName.set(r.subjectName.toLowerCase(), r.weeklyFullRate);
    }
  });

  return subjects.map((sub) => {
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
};

// Create subject + upsert rate
const createSubject = async ({
  name,
  grades,
  weeklyFullRate,
  rate,
  monthlyFullRate,
}) => {
  if (!name || !name.trim()) {
    throw new AppError("Subject name is required", 400);
  }

  let rateNum = Number(weeklyFullRate ?? rate);
  let mRateNum = Number(monthlyFullRate);
  if ((!rateNum || isNaN(rateNum)) && mRateNum && !isNaN(mRateNum)) {
    rateNum = Math.round(mRateNum / 4);
  } else if (rateNum && (!mRateNum || isNaN(mRateNum))) {
    mRateNum = Math.round(rateNum * 4);
  }

  if (!rateNum || isNaN(rateNum) || rateNum <= 0) {
    throw new AppError(
      "Subject benchmark rate is required and must be greater than 0",
      400,
    );
  }

  const trimmedName = name.trim();
  const existing = await subjectDao.findOne({
    name: { $regex: new RegExp(`^${trimmedName}$`, "i") },
  });
  if (existing) {
    throw new AppError("Subject already exists", 400);
  }

  const gradesList = Array.isArray(grades)
    ? grades
    : typeof grades === "string"
      ? grades
          .split(",")
          .map((g) => g.trim())
          .filter(Boolean)
      : ["Class 9", "Class 10", "Class 11", "Class 12", "O Level", "A Level"];

  const subject = await subjectDao.create({
    name: trimmedName,
    grades: gradesList,
    weeklyFullRate: rateNum,
    monthlyFullRate: mRateNum,
  });

  const rateDoc = await rateDao.findOneAndUpdate(
    { subjectName: { $regex: new RegExp(`^${trimmedName}$`, "i") } },
    {
      subject: subject._id,
      subjectName: subject.name,
      weeklyFullRate: rateNum,
      monthlyFullRate: mRateNum,
    },
    { returnDocument: "after", upsert: true },
  );

  const subObj = subject.toObject ? subject.toObject() : { ...subject };
  return {
    subject: {
      ...subObj,
      weeklyFullRate: rateNum,
      monthlyFullRate: mRateNum,
    },
    rate: rateDoc,
  };
};

// Update subject + corresponding rate
const updateSubject = async (
  id,
  { name, grades, weeklyFullRate, rate, monthlyFullRate },
) => {
  const subject = await subjectDao.findById(id);
  if (!subject) {
    throw new AppError("Subject not found", 404);
  }

  const oldName = subject.name;
  if (name && name.trim()) {
    const trimmedName = name.trim();
    const existing = await subjectDao.findOne({
      _id: { $ne: id },
      name: { $regex: new RegExp(`^${trimmedName}$`, "i") },
    });
    if (existing) {
      throw new AppError("Another subject with this name already exists", 400);
    }
    subject.name = trimmedName;
  }

  if (grades !== undefined) {
    subject.grades = Array.isArray(grades)
      ? grades
      : typeof grades === "string"
        ? grades
            .split(",")
            .map((g) => g.trim())
            .filter(Boolean)
        : subject.grades;
  }

  let rateNum =
    weeklyFullRate !== undefined || rate !== undefined
      ? Number(weeklyFullRate ?? rate)
      : null;
  let mRateNum = monthlyFullRate !== undefined ? Number(monthlyFullRate) : null;

  if (rateNum === null && mRateNum !== null) {
    rateNum = Math.round(mRateNum / 4);
  } else if (rateNum !== null && mRateNum === null) {
    mRateNum = Math.round(rateNum * 4);
  }

  if (rateNum !== null) {
    if (isNaN(rateNum) || rateNum <= 0) {
      throw new AppError("Subject rate must be greater than 0", 400);
    }
    subject.weeklyFullRate = rateNum;
    subject.monthlyFullRate = mRateNum;
  }

  await subjectDao.save(subject);

  if (rateNum !== null || subject.name !== oldName) {
    await rateDao.findOneAndUpdate(
      {
        $or: [
          { subject: subject._id },
          { subjectName: { $regex: new RegExp(`^${oldName}$`, "i") } },
        ],
      },
      {
        subject: subject._id,
        subjectName: subject.name,
        ...(rateNum !== null
          ? { weeklyFullRate: rateNum, monthlyFullRate: mRateNum }
          : {}),
      },
      { returnDocument: "after", upsert: true },
    );
  }

  const subObj = subject.toObject ? subject.toObject() : { ...subject };
  return {
    ...subObj,
    weeklyFullRate: subject.weeklyFullRate || rateNum,
    monthlyFullRate: subject.monthlyFullRate || mRateNum,
  };
};

// Delete subject + associated rates
const deleteSubject = async (id) => {
  const subject = await subjectDao.deleteById(id);
  if (!subject) {
    throw new AppError("Subject not found", 404);
  }

  await rateDao.deleteMany({
    $or: [
      { subject: subject._id },
      { subjectName: { $regex: new RegExp(`^${subject.name}$`, "i") } },
    ],
  });
};

// Get all rates
const getRates = async () => {
  return rateDao.findAll({}, { populate: "subject", sort: { subjectName: 1 } });
};

// Create or upsert rate
const createRate = async ({ subjectName, weeklyFullRate, subjectId }) => {
  if (!subjectName || !weeklyFullRate) {
    throw new AppError(
      "Subject name and weekly rate for 7 days/1 hour are required",
      400,
    );
  }

  const rateNum = Number(weeklyFullRate);
  if (rateNum <= 0) {
    throw new AppError("Rate must be greater than 0", 400);
  }

  let subjectDoc = null;
  if (subjectId) {
    subjectDoc = await subjectDao.findById(subjectId);
  } else {
    subjectDoc = await subjectDao.findOne({
      name: { $regex: new RegExp(`^${subjectName.trim()}$`, "i") },
    });
  }

  const rate = await rateDao.findOneAndUpdate(
    { subjectName: { $regex: new RegExp(`^${subjectName.trim()}$`, "i") } },
    {
      subject: subjectDoc ? subjectDoc._id : null,
      subjectName: subjectDoc ? subjectDoc.name : subjectName.trim(),
      weeklyFullRate: rateNum,
    },
    { returnDocument: "after", upsert: true },
  );

  if (subjectDoc) {
    subjectDoc.weeklyFullRate = rateNum;
    await subjectDao.save(subjectDoc);
  }

  return rate;
};

// Delete rate
const deleteRate = async (id) => {
  const rate = await rateDao.deleteById(id);
  if (!rate) {
    throw new AppError("Rate not found", 404);
  }
};

// Get bookings for admin
const getBookings = async (status) => {
  await expireOverdueBookings();
  const query = {};
  if (status && status !== "All") {
    query.status = status;
  } else {
    query.status = { $nin: ["cancelled", "canceled"] };
  }

  if (query.status === "cancelled" || query.status === "canceled") {
    return [];
  }

  return bookingDao.findAll(query, {
    populate: [
      { path: "student", select: "fullName email picture phone city country" },
      { path: "teacher", select: "fullName email picture phone city country" },
    ],
    sort: { createdAt: -1 },
  });
};

// Approve booking payment
const approveBookingPayment = async (bookingId) => {
  const booking = await bookingDao.findById(bookingId);
  if (!booking) {
    throw new AppError("Booking not found", 404);
  }

  if (booking.status !== "payment_done, waiting_for_admin") {
    throw new AppError(
      `Booking payment cannot be approved from '${booking.status}' status. Only bookings with status 'payment_done, waiting_for_admin' can be approved.`,
      400,
    );
  }

  booking.status = "active";
  booking.isPaid = true;
  booking.paidAt = new Date();
  booking.adminApprovedAt = new Date();
  await bookingDao.save(booking);

  const teacherSchedule = await scheduleDao.findOne({
    teacher: booking.teacher,
  });
  if (teacherSchedule) {
    const classRecords = generateClasses(
      booking,
      teacherSchedule,
      booking.startDate,
    );
    if (classRecords.length > 0) {
      await classDao.insertMany(classRecords);
    }
  }

  if (booking.paymentMethod === "wallet") {
    await walletDao.updateMany(
      {
        booking: booking._id,
        user: booking.student,
        type: "booking_payment",
        status: "pending_admin",
      },
      { $set: { status: "approved" } },
    );
  }

  const existingPayment = await paymentDao.findOne({ booking: booking._id });
  if (!existingPayment) {
    await paymentDao.create({
      booking: booking._id,
      student: booking.student,
      teacher: booking.teacher,
      totalPrice: booking.totalPrice,
      commission: booking.commission,
      teacherShare: booking.teacherShare,
      paymentMethod: booking.paymentMethod || "wallet",
      status: "paid",
    });
  } else {
    existingPayment.status = "paid";
    await paymentDao.save(existingPayment);
  }

  const existingTeacherEarning = await walletDao.findOne({
    booking: booking._id,
    user: booking.teacher,
    type: "earning",
  });
  if (!existingTeacherEarning) {
    await walletDao.create({
      user: booking.teacher,
      role: "teacher",
      booking: booking._id,
      type: "earning",
      amount: booking.teacherShare,
      status: "pending",
      description: `Pending earning for Booking #${booking._id} (${booking.subject}) - Unlocks upon class completion`,
    });
  }

  const adminUser = await authDao.findOne({ role: "admin" });
  if (adminUser) {
    const existingCommission = await walletDao.findOne({
      booking: booking._id,
      user: adminUser._id,
      type: "commission",
    });
    if (!existingCommission) {
      await walletDao.create({
        user: adminUser._id,
        role: "admin",
        booking: booking._id,
        type: "commission",
        amount: booking.commission,
        status: "completed",
        description: `Platform commission from Booking #${booking._id}`,
      });
    }
  }

  // Referral reward for first paid booking
  try {
    const studentUser = await authDao.findById(booking.student);
    if (studentUser && studentUser.referredBy) {
      const priorPaidCount = await bookingDao.countDocuments({
        student: studentUser._id,
        isPaid: true,
        _id: { $ne: booking._id },
      });

      if (priorPaidCount === 0) {
        const inviter = await authDao.findById(studentUser.referredBy);
        if (inviter) {
          const inviteRecord = await inviteDao.findOne({
            inviter: inviter._id,
            joinedUser: studentUser._id,
          });

          if (!inviteRecord || inviteRecord.status !== "rewarded") {
            if (inviteRecord) {
              inviteRecord.status = "rewarded";
              inviteRecord.rewardedAt = new Date();
              inviteRecord.rewardAmount = 100;
              await inviteDao.save(inviteRecord);
            } else {
              await inviteDao.create({
                inviter: inviter._id,
                invitedEmail: studentUser.email,
                invitedName: studentUser.fullName,
                status: "rewarded",
                joinedUser: studentUser._id,
                joinedAt: studentUser.createdAt || new Date(),
                rewardedAt: new Date(),
                rewardAmount: 100,
              });
            }

            const inviterRole = inviter.role?.includes("teacher")
              ? "teacher"
              : "student";
            if (inviterRole === "student") {
              inviter.studentWallet = (inviter.studentWallet || 0) + 100;
              await authDao.save(inviter);
            }

            await walletDao.create({
              user: inviter._id,
              role: inviterRole,
              booking: booking._id,
              type: inviterRole === "teacher" ? "earning" : "topup",
              amount: 100,
              status: inviterRole === "teacher" ? "available" : "approved",
              description: `Referral reward bonus: Rs. 100 for inviting ${studentUser.fullName} (First paid booking)`,
            });

            const io = getIO();
            if (io) {
              io.to(`user_${inviter._id}`).emit("notification", {
                type: "referral_reward",
                title: "Reward Earned!",
                message: `You earned Rs. 100 bonus because ${studentUser.fullName} completed their first booking!`,
                amount: 100,
              });
            }
          }
        }
      }
    }
  } catch (rewardErr) {
    console.error(
      "Error processing referral reward on booking approval:",
      rewardErr,
    );
  }

  emitToUser(booking.student, "bookingUpdated", {
    booking,
    action: "payment_approved",
    status: "active",
    message: "Payment approved! Your classes are now active.",
  });
  emitToUser(booking.teacher, "bookingUpdated", {
    booking,
    action: "payment_approved",
    status: "active",
    message: "Payment approved! Classes are now active.",
  });
  emitToAdmin("bookingUpdated", {
    booking,
    action: "payment_approved",
    status: "active",
  });

  emitToUser(booking.student, "classUpdated", {
    bookingId: booking._id,
    action: "classes_created",
  });
  emitToUser(booking.teacher, "classUpdated", {
    bookingId: booking._id,
    action: "classes_created",
  });

  emitToUser(booking.student, "dashboardUpdated", { role: "student" });
  emitToUser(booking.teacher, "dashboardUpdated", { role: "teacher" });
  emitToAdmin("dashboardUpdated", { role: "admin" });

  return booking;
};

// Reject booking payment
const rejectBookingPayment = async (bookingId, reason) => {
  const booking = await bookingDao.findById(bookingId);
  if (!booking) {
    throw new AppError("Booking not found", 404);
  }

  if (booking.status !== "payment_done, waiting_for_admin") {
    throw new AppError(
      `Booking payment cannot be rejected from '${booking.status}' status.`,
      400,
    );
  }

  booking.status = "payment_rejected";
  booking.adminRejectedAt = new Date();
  booking.rejectionReason = reason || "Payment rejected by admin";
  await bookingDao.save(booking);

  if (booking.paymentMethod === "wallet") {
    const updatedStudent = await authDao.updateById(
      booking.student,
      { $inc: { studentWallet: booking.totalPrice } },
      { returnDocument: "after" },
    );

    await walletDao.create({
      user: booking.student,
      role: "student",
      booking: booking._id,
      type: "refund",
      amount: booking.totalPrice,
      status: "completed",
      description: `Automatic refund for rejected booking payment #${booking._id}`,
    });

    await walletDao.updateMany(
      {
        booking: booking._id,
        user: booking.student,
        type: "booking_payment",
      },
      { $set: { status: "rejected" } },
    );

    emitToUser(booking.student, "walletUpdated", {
      balance: updatedStudent?.studentWallet || 0,
      action: "refund",
      amount: booking.totalPrice,
    });
  }

  emitToUser(booking.student, "bookingUpdated", {
    booking,
    action: "payment_rejected",
    status: "payment_rejected",
    message: "Booking payment was rejected by admin.",
  });
  emitToUser(booking.teacher, "bookingUpdated", {
    booking,
    action: "payment_rejected",
    status: "payment_rejected",
    message: "Booking payment was rejected by admin.",
  });
  emitToAdmin("bookingUpdated", {
    booking,
    action: "payment_rejected",
  });

  emitToUser(booking.student, "dashboardUpdated", { role: "student" });
  emitToUser(booking.teacher, "dashboardUpdated", { role: "teacher" });
  emitToAdmin("dashboardUpdated", { role: "admin" });

  return booking;
};

// Get all payments
const getPayments = async () => {
  return paymentDao.findAll(
    {},
    {
      populate: [
        { path: "student", select: "fullName email" },
        { path: "teacher", select: "fullName email" },
        { path: "booking", select: "subject grade status" },
      ],
      sort: { createdAt: -1 },
    },
  );
};

// Get all withdrawals
const getWithdraws = async () => {
  return withdrawDao.findAll(
    {},
    {
      populate: { path: "teacher", select: "fullName email phone picture" },
      sort: { createdAt: -1 },
    },
  );
};

// Approve withdrawal
const approveWithdraw = async (id, adminNote) => {
  const withdraw = await withdrawDao.findById(id);
  if (!withdraw) {
    throw new AppError("Withdraw request not found", 404);
  }

  if (withdraw.status !== "pending") {
    throw new AppError(`Withdraw is already ${withdraw.status}`, 400);
  }

  withdraw.status = "approved";
  withdraw.adminNote = adminNote || "Approved by admin";
  await withdrawDao.save(withdraw);

  await walletDao.create({
    user: withdraw.teacher,
    role: "teacher",
    type: "withdraw",
    amount: withdraw.amount,
    status: "completed",
    description: `Payout processed for withdrawal #${withdraw._id}`,
  });

  emitToUser(withdraw.teacher, "walletUpdated", {
    withdraw,
    action: "withdraw_approved",
    message: `Withdrawal request for PKR ${withdraw.amount} approved!`,
  });
  emitToAdmin("walletUpdated", {
    withdraw,
    action: "withdraw_approved",
  });

  return withdraw;
};

// Reject withdrawal
const rejectWithdraw = async (id, adminNote) => {
  const withdraw = await withdrawDao.findById(id);
  if (!withdraw) {
    throw new AppError("Withdraw request not found", 404);
  }

  if (withdraw.status !== "pending") {
    throw new AppError(`Withdraw is already ${withdraw.status}`, 400);
  }

  withdraw.status = "rejected";
  withdraw.adminNote = adminNote || "Rejected by admin";
  await withdrawDao.save(withdraw);

  emitToUser(withdraw.teacher, "walletUpdated", {
    withdraw,
    action: "withdraw_rejected",
    message: `Withdrawal request for PKR ${withdraw.amount} was rejected.`,
  });
  emitToAdmin("walletUpdated", {
    withdraw,
    action: "withdraw_rejected",
  });

  return withdraw;
};

// Get platform settings
const getSettings = async () => {
  let settings = await settingsDao.findOne();
  if (!settings) {
    settings = await settingsDao.create({
      commissionPercentage: 20,
      platformName: "Dar-ul-Ameen Tutor Booking Platform",
      minWithdrawal: 500,
    });
  }
  return settings;
};

// Update commission and payment settings
const updateCommission = async (body) => {
  const {
    commissionPercentage,
    platformName,
    minWithdrawal,
    jazzcashNumber,
    jazzcashTitle,
    easypaisaNumber,
    easypaisaTitle,
    bankName,
    bankAccountNumber,
    bankAccountTitle,
  } = body;

  let settings = await settingsDao.findOne();
  const isNew = !settings;
  if (isNew) {
    settings = {};
  }

  if (commissionPercentage !== undefined) {
    const commNum = Number(commissionPercentage);
    if (!isNaN(commNum) && commNum >= 0 && commNum <= 100) {
      settings.commissionPercentage = commNum;
    }
  }
  if (platformName) settings.platformName = platformName;
  if (minWithdrawal) settings.minWithdrawal = Number(minWithdrawal);
  if (jazzcashNumber !== undefined) settings.jazzcashNumber = jazzcashNumber;
  if (jazzcashTitle !== undefined) settings.jazzcashTitle = jazzcashTitle;
  if (easypaisaNumber !== undefined) settings.easypaisaNumber = easypaisaNumber;
  if (easypaisaTitle !== undefined) settings.easypaisaTitle = easypaisaTitle;
  if (bankName !== undefined) settings.bankName = bankName;
  if (bankAccountNumber !== undefined)
    settings.bankAccountNumber = bankAccountNumber;
  if (bankAccountTitle !== undefined)
    settings.bankAccountTitle = bankAccountTitle;

  if (isNew) {
    settings = await settingsDao.create(settings);
  } else {
    await settingsDao.save(settings);
  }

  return settings;
};

// Get student wallet topup requests
const getWalletRequests = async (status) => {
  const query = {};
  if (status && status !== "All") {
    query.status = status;
  }
  return topupDao.findAll(query, {
    populate: {
      path: "student",
      select: "fullName email picture phone city country",
    },
    sort: { createdAt: -1 },
  });
};

// Approve wallet topup request
const approveWalletRequest = async (id, adminNote) => {
  const topup = await topupDao.findById(id);
  if (!topup) {
    throw new AppError("Topup request not found", 404);
  }

  if (topup.status !== "pending_admin") {
    throw new AppError(`Topup request is already ${topup.status}`, 400);
  }

  topup.status = "approved";
  topup.adminNote = adminNote || "Approved by admin";
  await topupDao.save(topup);

  const updatedStudent = await authDao.updateById(
    topup.student,
    { $inc: { studentWallet: topup.amount } },
    { returnDocument: "after" },
  );

  await walletDao.create({
    user: topup.student,
    role: "student",
    type: "topup",
    amount: topup.amount,
    status: "approved",
    description: `Wallet Top-up approved via ${topup.paymentMethod} (Txn: ${topup.transactionId})`,
  });

  emitToUser(topup.student, "walletUpdated", {
    balance: updatedStudent?.studentWallet || 0,
    action: "topup_approved",
    amount: topup.amount,
    message: `Top-up of PKR ${topup.amount} approved!`,
  });
  emitToAdmin("walletUpdated", {
    topup,
    action: "topup_approved",
  });

  return topup;
};

// Reject wallet topup request
const rejectWalletRequest = async (id, adminNote) => {
  const topup = await topupDao.findById(id);
  if (!topup) {
    throw new AppError("Topup request not found", 404);
  }

  if (topup.status !== "pending_admin") {
    throw new AppError(`Topup request is already ${topup.status}`, 400);
  }

  topup.status = "rejected";
  topup.adminNote = adminNote || "Rejected by admin";
  await topupDao.save(topup);

  emitToUser(topup.student, "walletUpdated", {
    topup,
    action: "topup_rejected",
    message: `Top-up of PKR ${topup.amount} was rejected by admin.`,
  });
  emitToAdmin("walletUpdated", {
    topup,
    action: "topup_rejected",
  });

  return topup;
};

module.exports = {
  getPendingTeacherRequests,
  approveTeacher,
  rejectTeacher,
  toggleBlockTeacher,
  getAllTeachers,
  getDashboard,
  getSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
  getRates,
  createRate,
  deleteRate,
  getBookings,
  approveBookingPayment,
  rejectBookingPayment,
  getPayments,
  getWithdraws,
  approveWithdraw,
  rejectWithdraw,
  getSettings,
  updateCommission,
  getWalletRequests,
  approveWalletRequest,
  rejectWalletRequest,
};
