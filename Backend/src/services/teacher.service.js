const scheduleDao = require("../dao/scheduleDao");
const bookingDao = require("../dao/bookingDao");
const classDao = require("../dao/classDao");
const reviewDao = require("../dao/reviewDao");
const walletDao = require("../dao/walletDao");
const withdrawDao = require("../dao/withdrawDao");
const authDao = require("../dao/authDao");
const trialDao = require("../dao/trialDao");
const { emitToUser, emitToAdmin } = require("./socket.service");
const {
  calculateRateForSubject,
  getCommissionSettings,
} = require("./pricing.service");
const { expireOverdueBookings } = require("./booking.service");
const AppError = require("../utils/AppError");

// Helper to calculate gap between slots
function calculateGaps(timeSlots) {
  if (!timeSlots || timeSlots.length === 0) return [];
  const days = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];
  const result = [];

  for (const day of days) {
    const daySlots = timeSlots
      .filter((s) => s.day === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    for (let i = 0; i < daySlots.length; i++) {
      const current = daySlots[i];
      let gapWithNext = null;
      if (i < daySlots.length - 1) {
        const next = daySlots[i + 1];
        if (current.endTime < next.startTime) {
          gapWithNext = `${current.endTime} - ${next.startTime}`;
        }
      }
      result.push({
        _id: current._id,
        day: current.day,
        startTime: current.startTime,
        endTime: current.endTime,
        gapWithNext,
      });
    }
  }
  return result;
}

// Helper to convert "HH:mm" to minutes
function timeToMinutes(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

// Helper to fetch schedule with bookedSlots and gap calculations
async function getScheduleData(teacherId) {
  const schedule = await scheduleDao.findOne({ teacher: teacherId });
  if (!schedule) return null;

  const activeBookings = await bookingDao.findAll(
    {
      teacher: teacherId,
      status: {
        $in: [
          "pending",
          "accepted_by_teacher",
          "payment_done, waiting_for_admin",
          "confirmed",
          "active",
        ],
      },
    },
    { populate: { path: "student", select: "name email" } },
  );

  const activeTrials = await trialDao.findAll(
    {
      teacher: teacherId,
      status: { $in: ["pending", "accepted"] },
    },
    { populate: { path: "student", select: "name email" } },
  );

  const bookedSlots = [];
  for (const b of activeBookings) {
    if (b.timeSlot && b.timeSlot.startTime) {
      bookedSlots.push({
        id: b._id,
        bookingId: b._id,
        type: "Paid Package",
        day: b.timeSlot.day || "All Selected Days",
        startTime: b.timeSlot.startTime,
        endTime: b.timeSlot.endTime,
        subject: b.subject,
        grade: b.grade,
        studentName: b.student?.name || "Student",
        status: b.status,
      });
    }
  }

  for (const t of activeTrials) {
    if (t.startTime) {
      bookedSlots.push({
        id: t._id,
        trialId: t._id,
        type: "Trial Class",
        day: t.day,
        startTime: t.startTime,
        endTime: t.endTime,
        subject: t.subject,
        grade: t.grade,
        studentName: t.student?.name || "Student",
        status: t.status,
      });
    }
  }

  const slotsWithGaps = calculateGaps(schedule.timeSlots);
  const schedObj = schedule.toObject ? schedule.toObject() : { ...schedule };
  const subjectsWithRates = (schedObj.subjects || []).map((sub) => {
    const rateObj = (schedObj.rates || []).find(
      (r) => r.subjectName?.toLowerCase() === sub.name?.toLowerCase(),
    );
    return {
      ...sub,
      rate: rateObj?.calculatedRate || 0,
    };
  });

  return {
    ...schedObj,
    subjects: subjectsWithRates,
    timeSlots: slotsWithGaps,
    bookedSlots,
  };
}

// Get teacher schedule
const getSchedule = async (teacherId) => {
  return getScheduleData(teacherId);
};

// Update 5-Step schedule wizard
const updateSchedule = async (user, body) => {
  const teacherId = user._id;
  const { subjects, daysPerWeek, selectedDays, duration, timeSlots } = body;

  // STEP 1 VALIDATION
  if (!subjects || !Array.isArray(subjects) || subjects.length === 0) {
    throw new AppError("At least one subject is required", 400);
  }
  for (const sub of subjects) {
    if (!sub.grades || sub.grades.length === 0) {
      throw new AppError(
        `At least one grade is required for subject ${sub.name}`,
        400,
      );
    }
  }

  // STEP 2 & 3 VALIDATION
  const daysNum = Number(daysPerWeek);
  if (!daysNum || daysNum < 1 || daysNum > 7) {
    throw new AppError("Days per week must be between 1 and 7", 400);
  }
  if (!selectedDays || selectedDays.length !== daysNum) {
    throw new AppError(
      `You selected ${daysNum} days per week, but provided ${
        selectedDays ? selectedDays.length : 0
      } days`,
      400,
    );
  }

  // STEP 4 VALIDATION
  const durNum = Number(duration);
  if (![20, 30, 40, 50, 60].includes(durNum)) {
    throw new AppError("Duration must be 20, 30, 40, 50, or 60 minutes", 400);
  }

  // STEP 5 VALIDATION
  if (!timeSlots || !Array.isArray(timeSlots) || timeSlots.length === 0) {
    throw new AppError("At least one time slot is required", 400);
  }

  const uniqueTimings = [];
  const seenTimings = new Set();
  for (const slot of timeSlots) {
    if (!slot.startTime || !slot.endTime) continue;
    const key = `${slot.startTime}-${slot.endTime}`;
    if (!seenTimings.has(key)) {
      seenTimings.add(key);
      uniqueTimings.push({ startTime: slot.startTime, endTime: slot.endTime });
    }
  }

  if (uniqueTimings.length === 0) {
    throw new AppError("At least one valid time slot is required", 400);
  }

  for (const timing of uniqueTimings) {
    const startMin = timeToMinutes(timing.startTime);
    const endMin = timeToMinutes(timing.endTime);
    const slotDuration = endMin - startMin;

    if (slotDuration <= durNum) {
      throw new AppError(
        `Slot duration (${slotDuration} mins: ${timing.startTime}-${timing.endTime}) must be more than class duration (${durNum} mins)`,
        400,
      );
    }
  }

  for (let i = 0; i < uniqueTimings.length; i++) {
    for (let j = i + 1; j < uniqueTimings.length; j++) {
      const aStart = timeToMinutes(uniqueTimings[i].startTime);
      const aEnd = timeToMinutes(uniqueTimings[i].endTime);
      const bStart = timeToMinutes(uniqueTimings[j].startTime);
      const bEnd = timeToMinutes(uniqueTimings[j].endTime);

      if (Math.max(aStart, bStart) < Math.min(aEnd, bEnd)) {
        throw new AppError(
          `Time slots overlap: ${uniqueTimings[i].startTime}-${uniqueTimings[i].endTime} and ${uniqueTimings[j].startTime}-${uniqueTimings[j].endTime}`,
          400,
        );
      }
    }
  }

  const synchronizedSlots = [];
  for (const day of selectedDays) {
    for (const timing of uniqueTimings) {
      synchronizedSlots.push({
        day,
        startTime: timing.startTime,
        endTime: timing.endTime,
      });
    }
  }

  const calculatedRates = [];
  for (const sub of subjects) {
    const rate = await calculateRateForSubject(sub.name, daysNum, durNum);
    calculatedRates.push({
      subjectName: sub.name,
      calculatedRate: rate,
    });
  }

  const currentTeacher = await authDao.findById(teacherId);
  const existingSchedule = await scheduleDao.findOne({ teacher: teacherId });
  const isApproved =
    currentTeacher?.teachingStatus === "approved" ||
    user?.teachingStatus === "approved" ||
    Boolean(existingSchedule?.isApproved);

  await scheduleDao.findOneAndUpdate(
    { teacher: teacherId },
    {
      teacher: teacherId,
      subjects,
      daysPerWeek: daysNum,
      selectedDays,
      duration: durNum,
      timeSlots: synchronizedSlots,
      rates: calculatedRates,
      isApproved,
    },
    { returnDocument: "after", upsert: true },
  );

  return getScheduleData(teacherId);
};

// Add or update a subject card
const addOrUpdateSubjectCard = async (user, body) => {
  const teacherId = user._id;
  const { name, grades, duration, rate } = body;

  if (!name || !name.trim()) {
    throw new AppError("Subject name is required", 400);
  }
  if (!grades || !Array.isArray(grades) || grades.length === 0) {
    throw new AppError("At least one grade is required for this subject", 400);
  }

  const schedule = await scheduleDao.findOne({ teacher: teacherId });
  if (!schedule) {
    const dur = [20, 30, 40, 50, 60].includes(Number(duration))
      ? Number(duration)
      : 30;
    const daysNum = 3;
    const defaultDays = ["Monday", "Wednesday", "Friday"];
    const defaultSlots = [];
    for (const day of defaultDays) {
      defaultSlots.push({ day, startTime: "16:00", endTime: "18:00" });
    }

    const calculatedRate =
      rate && Number(rate) > 0
        ? Number(rate)
        : await calculateRateForSubject(name.trim(), daysNum, dur);
    const isApproved = user?.teachingStatus === "approved";

    await scheduleDao.create({
      teacher: teacherId,
      subjects: [{ name: name.trim(), grades }],
      daysPerWeek: daysNum,
      selectedDays: defaultDays,
      duration: dur,
      timeSlots: defaultSlots,
      rates: [{ subjectName: name.trim(), calculatedRate }],
      isApproved,
    });
  } else {
    if (duration && [20, 30, 40, 50, 60].includes(Number(duration))) {
      schedule.duration = Number(duration);
    }

    const existingIdx = schedule.subjects.findIndex(
      (s) => s.name.toLowerCase() === name.trim().toLowerCase(),
    );

    if (existingIdx >= 0) {
      schedule.subjects[existingIdx].grades = grades;
    } else {
      schedule.subjects.push({ name: name.trim(), grades });
    }

    const calculatedRates = [];
    for (const sub of schedule.subjects) {
      let subRate = await calculateRateForSubject(
        sub.name,
        schedule.daysPerWeek,
        schedule.duration,
      );
      if (
        sub.name.toLowerCase() === name.trim().toLowerCase() &&
        rate &&
        Number(rate) > 0
      ) {
        subRate = Number(rate);
      }
      calculatedRates.push({
        subjectName: sub.name,
        calculatedRate: subRate,
      });
    }
    schedule.rates = calculatedRates;
    await scheduleDao.save(schedule);
  }

  return getScheduleData(teacherId);
};

// Delete a subject card
const deleteSubjectCard = async (teacherId, subjectName) => {
  const schedule = await scheduleDao.findOne({ teacher: teacherId });
  if (!schedule) {
    throw new AppError("Schedule not found", 404);
  }

  if (schedule.subjects.length <= 1) {
    throw new AppError(
      "You must have at least one teaching subject. You cannot delete the only subject.",
      400,
    );
  }

  const activeBooking = await bookingDao.findOne({
    teacher: teacherId,
    subject: { $regex: new RegExp(`^${subjectName}$`, "i") },
    status: {
      $in: [
        "pending",
        "accepted_by_teacher",
        "payment_done, waiting_for_admin",
        "confirmed",
        "active",
      ],
    },
  });
  const activeTrial = await trialDao.findOne({
    teacher: teacherId,
    subject: { $regex: new RegExp(`^${subjectName}$`, "i") },
    status: { $in: ["pending", "accepted"] },
  });

  if (activeBooking || activeTrial) {
    throw new AppError(
      `Cannot delete subject "${subjectName}" because there are active bookings or trial requests for it!`,
      400,
    );
  }

  schedule.subjects = schedule.subjects.filter(
    (s) => s.name.toLowerCase() !== subjectName.toLowerCase(),
  );
  schedule.rates = schedule.rates.filter(
    (r) => r.subjectName.toLowerCase() !== subjectName.toLowerCase(),
  );

  await scheduleDao.save(schedule);

  return getScheduleData(teacherId);
};

// Update days per week and selected days
const updateDays = async (teacherId, body) => {
  const { daysPerWeek, selectedDays } = body;

  const daysNum = Number(daysPerWeek);
  if (!daysNum || daysNum < 1 || daysNum > 7) {
    throw new AppError("Days per week must be between 1 and 7", 400);
  }
  if (!selectedDays || selectedDays.length !== daysNum) {
    throw new AppError(
      `You selected ${daysNum} days per week, but provided ${
        selectedDays ? selectedDays.length : 0
      } days`,
      400,
    );
  }

  const schedule = await scheduleDao.findOne({ teacher: teacherId });
  if (!schedule) {
    throw new AppError("Schedule not found", 404);
  }

  const uniqueTimings = [];
  const seen = new Set();
  for (const slot of schedule.timeSlots) {
    if (!slot.startTime || !slot.endTime) continue;
    const key = `${slot.startTime}-${slot.endTime}`;
    if (!seen.has(key)) {
      seen.add(key);
      uniqueTimings.push({ startTime: slot.startTime, endTime: slot.endTime });
    }
  }

  const synchronizedSlots = [];
  for (const day of selectedDays) {
    for (const timing of uniqueTimings) {
      synchronizedSlots.push({
        day,
        startTime: timing.startTime,
        endTime: timing.endTime,
      });
    }
  }

  const calculatedRates = [];
  for (const sub of schedule.subjects) {
    const rate = await calculateRateForSubject(
      sub.name,
      daysNum,
      schedule.duration,
    );
    calculatedRates.push({
      subjectName: sub.name,
      calculatedRate: rate,
    });
  }

  schedule.daysPerWeek = daysNum;
  schedule.selectedDays = selectedDays;
  schedule.timeSlots = synchronizedSlots;
  schedule.rates = calculatedRates;

  await scheduleDao.save(schedule);

  return getScheduleData(teacherId);
};

// Add a new time slot
const addSlot = async (teacherId, body) => {
  const { startTime, endTime } = body;

  if (!startTime || !endTime) {
    throw new AppError("Start time and end time are required", 400);
  }

  const schedule = await scheduleDao.findOne({ teacher: teacherId });
  if (!schedule) {
    throw new AppError(
      "Schedule not found. Please create a schedule first.",
      404,
    );
  }

  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);
  const slotDuration = endMin - startMin;

  if (slotDuration <= 0) {
    throw new AppError("End time must be after start time", 400);
  }

  if (slotDuration <= schedule.duration) {
    throw new AppError(
      `Slot duration (${slotDuration} mins: ${startTime}-${endTime}) must be greater than class duration (${schedule.duration} mins)`,
      400,
    );
  }

  const uniqueTimings = [];
  const seen = new Set();
  for (const slot of schedule.timeSlots) {
    if (!slot.startTime || !slot.endTime) continue;
    const key = `${slot.startTime}-${slot.endTime}`;
    if (!seen.has(key)) {
      seen.add(key);
      uniqueTimings.push({ startTime: slot.startTime, endTime: slot.endTime });
    }
  }

  for (const timing of uniqueTimings) {
    const aStart = timeToMinutes(timing.startTime);
    const aEnd = timeToMinutes(timing.endTime);

    if (Math.max(aStart, startMin) < Math.min(aEnd, endMin)) {
      throw new AppError(
        `Time slot overlaps with existing slot: ${timing.startTime} - ${timing.endTime}`,
        400,
      );
    }
  }

  for (const day of schedule.selectedDays) {
    schedule.timeSlots.push({
      day,
      startTime,
      endTime,
    });
  }

  await scheduleDao.save(schedule);

  return getScheduleData(teacherId);
};

// Delete a time slot
const deleteSlot = async (teacherId, slotId) => {
  const schedule = await scheduleDao.findOne({ teacher: teacherId });
  if (!schedule) {
    throw new AppError("Schedule not found", 404);
  }

  const targetSlot = schedule.timeSlots.find(
    (s) => s._id.toString() === slotId,
  );

  if (targetSlot) {
    const activeBooking = await bookingDao.findOne({
      teacher: teacherId,
      "timeSlot.startTime": targetSlot.startTime,
      "timeSlot.endTime": targetSlot.endTime,
      status: {
        $in: [
          "pending",
          "accepted_by_teacher",
          "payment_done, waiting_for_admin",
          "confirmed",
          "active",
        ],
      },
    });
    const activeTrial = await trialDao.findOne({
      teacher: teacherId,
      startTime: targetSlot.startTime,
      endTime: targetSlot.endTime,
      status: { $in: ["pending", "accepted"] },
    });

    if (activeBooking || activeTrial) {
      throw new AppError(
        `Cannot delete time slot (${targetSlot.startTime} - ${targetSlot.endTime}) because it currently has active bookings or trial requests!`,
        400,
      );
    }

    schedule.timeSlots = schedule.timeSlots.filter(
      (s) =>
        !(
          s.startTime === targetSlot.startTime &&
          s.endTime === targetSlot.endTime
        ),
    );
  } else {
    schedule.timeSlots = schedule.timeSlots.filter(
      (s) => s._id.toString() !== slotId,
    );
  }
  await scheduleDao.save(schedule);

  return getScheduleData(teacherId);
};

// Get teacher dashboard data
const getDashboard = async (teacherId) => {
  await expireOverdueBookings();

  const completedWallets = await walletDao.findAll({
    user: teacherId,
    type: "earning",
    status: "available",
  });
  const approvedWithdraws = await withdrawDao.findAll({
    teacher: teacherId,
    status: "approved",
  });
  const pendingWallets = await walletDao.findAll({
    user: teacherId,
    type: "earning",
    status: "pending",
  });

  const totalEarned = completedWallets.reduce(
    (acc, curr) => acc + curr.amount,
    0,
  );
  const totalWithdrawn = approvedWithdraws.reduce(
    (acc, curr) => acc + curr.amount,
    0,
  );
  const availableBalance = Math.max(0, totalEarned - totalWithdrawn);
  const pendingBalance = pendingWallets.reduce(
    (acc, curr) => acc + curr.amount,
    0,
  );

  const today = new Date(new Date().setHours(0, 0, 0, 0));

  const trialClasses = await trialDao.findAll(
    {
      teacher: teacherId,
      status: "accepted",
      date: { $gte: today },
    },
    {
      populate: { path: "student", select: "fullName email picture" },
      sort: { date: 1, startTime: 1 },
    },
  );

  const formattedTrials = trialClasses.map((t) => ({
    _id: t._id,
    isTrial: true,
    type: "trial",
    subject: t.subject,
    grade: t.grade,
    date: t.date,
    day: t.day,
    startTime: t.startTime,
    endTime: t.endTime,
    duration: t.duration,
    student: t.student,
    status: t.status,
  }));

  const activeBookings = await bookingDao.findAll(
    { teacher: teacherId, status: "active" },
    { select: "_id subject grade" },
  );

  const activeBookingIds = activeBookings.map((b) => b._id);

  const paidClasses = await classDao.findAll(
    {
      teacher: teacherId,
      booking: { $in: activeBookingIds },
      status: "scheduled",
      date: { $gte: today },
    },
    {
      populate: [
        { path: "student", select: "fullName email picture" },
        { path: "booking", select: "subject grade" },
      ],
      sort: { date: 1, startTime: 1 },
    },
  );

  const formattedPaid = paidClasses.map((c) => ({
    _id: c._id,
    isTrial: false,
    type: "paid",
    booking: c.booking,
    subject: c.booking?.subject,
    grade: c.booking?.grade,
    date: c.date,
    day: c.day,
    startTime: c.startTime,
    endTime: c.endTime,
    student: c.student,
    status: c.status,
  }));

  const allUpcoming = [...formattedTrials, ...formattedPaid].sort((a, b) => {
    const dateA = new Date(a.date).getTime();
    const dateB = new Date(b.date).getTime();
    if (dateA !== dateB) return dateA - dateB;
    return a.startTime.localeCompare(b.startTime);
  });

  const upcomingClasses = allUpcoming.slice(0, 5);

  const distinctStudents = await bookingDao.distinct("student", {
    teacher: teacherId,
    status: { $in: ["confirmed", "active", "completed"] },
  });

  const recentBookings = await bookingDao.findAll(
    { teacher: teacherId, status: { $ne: "cancelled" } },
    {
      populate: { path: "student", select: "fullName email picture" },
      sort: { createdAt: -1 },
      limit: 5,
    },
  );

  const settings = await getCommissionSettings();

  return {
    stats: {
      totalEarned,
      availableBalance,
      pendingBalance,
      totalWithdrawn,
      totalStudents: distinctStudents.length,
      commissionPercentage: settings.commissionPercentage,
    },
    upcomingClasses,
    recentBookings,
  };
};

// Get teacher bookings
const getBookings = async (teacherId, { status, page, limit }) => {
  await expireOverdueBookings();

  const query = { teacher: teacherId };
  if (status && status !== "All") {
    query.status = status.toLowerCase();
  } else {
    query.status = { $ne: "cancelled" };
  }

  if (query.status === "cancelled") {
    return { bookings: [], total: 0 };
  }

  const allBookings = await bookingDao.findAll(query, {
    populate: {
      path: "student",
      select: "fullName email picture phone city country",
    },
    sort: { updatedAt: -1, createdAt: -1 },
    lean: true,
  });

  const seenBookingSlots = new Set();
  const latestBookings = [];

  for (const b of allBookings) {
    const studentId = (b.student?._id || b.student)?.toString();
    const startTime = b.timeSlot?.startTime || "";
    const endTime = b.timeSlot?.endTime || "";
    const slotKey = `${studentId}_${startTime}_${endTime}`;

    if (!seenBookingSlots.has(slotKey)) {
      seenBookingSlots.add(slotKey);
      latestBookings.push(b);
    }
  }

  const bookingIds = latestBookings.map((b) => b._id);
  const classes = await classDao.findAll(
    { booking: { $in: bookingIds } },
    { sort: { date: 1, startTime: 1 }, lean: true },
  );

  const classesByBooking = {};
  for (const c of classes) {
    const bId = c.booking.toString();
    if (!classesByBooking[bId]) classesByBooking[bId] = [];
    classesByBooking[bId].push(c);
  }

  const enriched = latestBookings.map((b) => {
    const bId = b._id.toString();
    b.classes = classesByBooking[bId] || [];
    return b;
  });

  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  if (!isNaN(pageNum) && !isNaN(limitNum) && limitNum > 0) {
    const startIndex = (pageNum - 1) * limitNum;
    const paginated = enriched.slice(startIndex, startIndex + limitNum);
    return {
      bookings: paginated,
      total: enriched.length,
      page: pageNum,
      totalPages: Math.ceil(enriched.length / limitNum),
    };
  }

  return { bookings: enriched, total: enriched.length };
};

// Get teacher wallet & ledger
const getWallet = async (teacherId) => {
  const completedWallets = await walletDao.findAll({
    user: teacherId,
    type: "earning",
    status: "available",
  });
  const approvedWithdraws = await withdrawDao.findAll({
    teacher: teacherId,
    status: "approved",
  });
  const pendingWallets = await walletDao.findAll({
    user: teacherId,
    type: "earning",
    status: "pending",
  });

  const totalEarned = completedWallets.reduce(
    (acc, curr) => acc + curr.amount,
    0,
  );
  const totalWithdrawn = approvedWithdraws.reduce(
    (acc, curr) => acc + curr.amount,
    0,
  );
  const balance = Math.max(0, totalEarned - totalWithdrawn);
  const pendingBalance = pendingWallets.reduce(
    (acc, curr) => acc + curr.amount,
    0,
  );

  const withdrawals = await withdrawDao.findAll(
    { teacher: teacherId },
    { sort: { createdAt: -1 } },
  );
  const ledger = await walletDao.findAll(
    { user: teacherId },
    {
      populate: {
        path: "booking",
        select: "subject grade totalPrice teacherShare",
      },
      sort: { createdAt: -1 },
    },
  );

  const settings = await getCommissionSettings();

  return {
    balance,
    pendingBalance,
    totalEarned,
    totalWithdrawn,
    minWithdrawal: settings?.minWithdrawal || 500,
    commissionPercentage: settings?.commissionPercentage ?? 20,
    platformName: settings?.platformName || "Dar-ul-Ameen Tutor Platform",
    withdrawals,
    ledger,
  };
};

// Request withdrawal
const requestWithdraw = async (teacherId, { amount, accountDetails }) => {
  const reqAmount = Number(amount);

  const settings = await getCommissionSettings();
  const minThreshold = Number(settings?.minWithdrawal) || 500;

  if (!reqAmount || reqAmount < minThreshold) {
    throw new AppError(
      `Minimum withdrawal amount is ${minThreshold} PKR as per platform system preferences.`,
      400,
    );
  }
  if (!accountDetails || !accountDetails.trim()) {
    throw new AppError("Payment/Bank account details are required", 400);
  }

  const completedWallets = await walletDao.findAll({
    user: teacherId,
    type: "earning",
    status: "available",
  });
  const approvedWithdraws = await withdrawDao.findAll({
    teacher: teacherId,
    status: "approved",
  });
  const pendingWithdraws = await withdrawDao.findAll({
    teacher: teacherId,
    status: "pending",
  });

  const totalEarned = completedWallets.reduce(
    (acc, curr) => acc + curr.amount,
    0,
  );
  const totalWithdrawn = approvedWithdraws.reduce(
    (acc, curr) => acc + curr.amount,
    0,
  );
  const pendingWithdrawn = pendingWithdraws.reduce(
    (acc, curr) => acc + curr.amount,
    0,
  );
  const currentAvailable = Math.max(
    0,
    totalEarned - totalWithdrawn - pendingWithdrawn,
  );

  if (reqAmount > currentAvailable) {
    throw new AppError(
      `Insufficient balance. Available to withdraw: ${currentAvailable}`,
      400,
    );
  }

  const withdrawDoc = await withdrawDao.create({
    teacher: teacherId,
    amount: reqAmount,
    accountDetails,
    status: "pending",
  });

  emitToAdmin("walletUpdated", {
    withdraw: withdrawDoc,
    action: "withdraw_requested",
    message: `New Withdrawal Request from teacher for PKR ${reqAmount}`,
  });
  emitToUser(teacherId, "walletUpdated", {
    withdraw: withdrawDoc,
    action: "withdraw_requested",
    message: "Withdrawal request submitted.",
  });

  return withdrawDoc;
};

// Get teacher reviews
const getReviews = async (teacherId) => {
  const reviews = await reviewDao.findAll(
    { teacher: teacherId },
    {
      populate: [
        { path: "student", select: "fullName picture" },
        { path: "booking", select: "subject grade" },
      ],
      sort: { createdAt: -1 },
    },
  );

  const avgRating =
    reviews.length > 0
      ? (
          reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length
        ).toFixed(1)
      : "5.0";

  return {
    reviews,
    avgRating: Number(avgRating),
    totalReviews: reviews.length,
  };
};

module.exports = {
  getSchedule,
  updateSchedule,
  addOrUpdateSubjectCard,
  deleteSubjectCard,
  updateDays,
  addSlot,
  deleteSlot,
  getDashboard,
  getBookings,
  getWallet,
  requestWithdraw,
  getReviews,
};
