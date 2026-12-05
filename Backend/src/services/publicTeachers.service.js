const authDao = require("../dao/authDao");
const scheduleDao = require("../dao/scheduleDao");
const reviewDao = require("../dao/reviewDao");
const classDao = require("../dao/classDao");
const bookingDao = require("../dao/bookingDao");
const trialDao = require("../dao/trialDao");
const sessionsDao = require("../dao/sessionsDao");
const {
  splitSlotIntoSeats,
  checkTimeOverlap,
} = require("../utils/seatHelper");
const { calculateRateForSubject } = require("./pricing.service");
const AppError = require("../utils/AppError");

// Fast in-memory cache for teacher listing (TTL: 60 seconds)
const teachersCache = new Map();
const TEACHERS_CACHE_TTL = 60 * 1000;

function invalidatePublicTeachersCache() {
  teachersCache.clear();
}

const isUserStudent = (user) =>
  Boolean(
    user &&
    (Array.isArray(user.role)
      ? user.role.includes("student")
      : user.role === "student"),
  );

// Get filterable list of approved teachers
const getTeachers = async (query, user) => {
  const cacheKey = JSON.stringify({ query, userId: user?._id });
  const cached = teachersCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < TEACHERS_CACHE_TTL) {
    return cached.data;
  }

  const {
    subject,
    grade,
    city,
    daysPerWeek,
    duration,
    minPrice,
    maxPrice,
    rating,
    search,
    day,
  } = query;

  // 1. Base query for approved teachers
  const userQuery = {
    role: "teacher",
    teachingStatus: "approved",
    isBlocked: { $ne: true },
  };

  if (city && city !== "All") {
    userQuery.city = { $regex: new RegExp(`^${city}$`, "i") };
  }

  if (search && search.trim()) {
    userQuery.fullName = { $regex: new RegExp(search.trim(), "i") };
  }

  const teachers = await authDao.findAll(userQuery, {
    select:
      "fullName email city country picture bio preferredLanguage teachingStatus",
    lean: true,
  });

  const teacherIds = teachers.map((t) => t._id);

  // 2. Fetch schedules for these teachers
  const scheduleQuery = { teacher: { $in: teacherIds } };

  if (daysPerWeek && daysPerWeek !== "All") {
    scheduleQuery.daysPerWeek = Number(daysPerWeek);
  }
  if (duration && duration !== "All") {
    scheduleQuery.duration = Number(duration);
  }

  const schedules = await scheduleDao.findAll(scheduleQuery, { lean: true });
  const scheduleMap = new Map();
  for (const s of schedules) {
    scheduleMap.set(s.teacher.toString(), s);
  }

  // 3. Fetch reviews for rating calculation
  const reviews = await reviewDao.findAll(
    { teacher: { $in: teacherIds } },
    { select: "teacher rating", lean: true },
  );
  const ratingsMap = new Map();
  for (const r of reviews) {
    const tId = r.teacher.toString();
    if (!ratingsMap.has(tId)) {
      ratingsMap.set(tId, []);
    }
    ratingsMap.get(tId).push(r.rating);
  }

  // 4. Fetch latest session for each teacher to determine lastActive
  const sessions = await sessionsDao.aggregate([
    { $match: { userID: { $in: teacherIds } } },
    { $sort: { updatedAt: -1 } },
    {
      $group: {
        _id: "$userID",
        lastActive: { $first: "$updatedAt" },
      },
    },
  ]);
  const sessionMap = new Map();
  for (const s of sessions) {
    sessionMap.set(s._id.toString(), s.lastActive);
  }

  // 5. If user is authenticated student, check active applications (bookings and trials)
  const userActiveBookingsMap = new Map();
  const isStudentUser = isUserStudent(user);
  if (isStudentUser) {
    const activeBookings = await bookingDao.findAll(
      {
        student: user._id,
        teacher: { $in: teacherIds },
        status: {
          $in: [
            "pending",
            "accepted_by_teacher",
            "payment_done, waiting_for_admin",
            "active",
            "confirmed",
          ],
        },
      },
      { select: "teacher status timeSlot subject grade" },
    );
    for (const b of activeBookings) {
      const tIdStr = b.teacher.toString();
      if (!userActiveBookingsMap.has(tIdStr)) {
        userActiveBookingsMap.set(tIdStr, []);
      }
      userActiveBookingsMap.get(tIdStr).push({
        bookingId: b._id,
        isTrial: false,
        status: b.status,
        timeSlot: b.timeSlot,
        subject: b.subject,
        grade: b.grade,
      });
    }

    const activeStudentTrials = await trialDao.findAll(
      {
        student: user._id,
        teacher: { $in: teacherIds },
        status: { $in: ["pending", "accepted"] },
      },
      { select: "teacher status startTime endTime day subject grade" },
    );
    for (const t of activeStudentTrials) {
      const tIdStr = t.teacher.toString();
      if (!userActiveBookingsMap.has(tIdStr)) {
        userActiveBookingsMap.set(tIdStr, []);
      }
      userActiveBookingsMap.get(tIdStr).push({
        trialId: t._id,
        isTrial: true,
        status: t.status,
        timeSlot: { startTime: t.startTime, endTime: t.endTime, day: t.day },
        subject: t.subject,
        grade: t.grade,
      });
    }
  }

  // 6. Combine and filter
  const result = [];

  for (const teacher of teachers) {
    const tId = teacher._id.toString();
    const schedule = scheduleMap.get(tId);

    // Must have schedule to appear in public list
    if (!schedule) continue;

    // Filter by day (e.g., Monday, Tuesday, etc.)
    if (day && day !== "All") {
      const hasDay = schedule.selectedDays?.some(
        (d) => d.toLowerCase() === day.toLowerCase(),
      );
      if (!hasDay) continue;
    }

    // Filter by subject
    if (subject && subject !== "All") {
      const hasSub = schedule.subjects.some(
        (s) => s.name.toLowerCase() === subject.toLowerCase(),
      );
      if (!hasSub) continue;
    }

    // Filter by grade
    if (grade && grade !== "All") {
      const hasGrade = schedule.subjects.some((s) =>
        s.grades.some((g) => g.toLowerCase() === grade.toLowerCase()),
      );
      if (!hasGrade) continue;
    }

    // Filter by Price range
    if (minPrice || maxPrice) {
      const rates = schedule.rates.map((r) => r.calculatedRate);
      const minRate = Math.min(...rates);
      const maxRate = Math.max(...rates);

      if (minPrice && minPrice !== "All" && maxRate < Number(minPrice)) {
        continue;
      }
      if (maxPrice && maxPrice !== "All" && minRate > Number(maxPrice)) {
        continue;
      }
    }

    // Rating calculation
    const tRatings = ratingsMap.get(tId) || [];
    const avgRating =
      tRatings.length > 0
        ? Number(
            (tRatings.reduce((a, b) => a + b, 0) / tRatings.length).toFixed(1),
          )
        : 5.0;

    // Filter by rating
    if (rating && rating !== "All") {
      const requiredRating = Number(rating.replace("+", ""));
      if (avgRating < requiredRating) continue;
    }

    // Determine last active time
    const lastActive =
      sessionMap.get(tId) ||
      schedule.updatedAt ||
      teacher.createdAt ||
      new Date();

    const userBookingsForTeacher = userActiveBookingsMap.get(tId) || [];
    const hasActive = userBookingsForTeacher.length > 0;

    // Compute monthly calculated rate for each subject (4 weeks)
    const computedRates = [];
    for (const sub of schedule.subjects || []) {
      const calc = await calculateRateForSubject(
        sub.name,
        schedule.daysPerWeek,
        schedule.duration,
      );
      computedRates.push({ subjectName: sub.name, calculatedRate: calc });
    }

    result.push({
      _id: teacher._id,
      fullName: teacher.fullName,
      email: teacher.email,
      city: teacher.city,
      country: teacher.country,
      picture: teacher.picture,
      bio: teacher.bio,
      preferredLanguage: teacher.preferredLanguage,
      schedule: {
        daysPerWeek: schedule.daysPerWeek,
        selectedDays: schedule.selectedDays,
        duration: schedule.duration,
        subjects: schedule.subjects,
        rates: computedRates,
      },
      avgRating,
      totalReviews: tRatings.length,
      lastActive,
      hasActiveApplication: hasActive,
      activeBookingsCount: userBookingsForTeacher.length,
      activeApplicationStatus: userBookingsForTeacher[0]?.status || null,
      activeBookingId: userBookingsForTeacher[0]?.bookingId || null,
      activeBookings: userBookingsForTeacher,
    });
  }

  const payload = {
    count: result.length,
    teachers: result,
  };
  teachersCache.set(cacheKey, { timestamp: Date.now(), data: payload });
  return payload;
};

// Get single teacher public profile by ID
const getTeacherById = async (teacherId, query, user) => {
  const teacher = await authDao.findApprovedTeacherById(teacherId, {
    select:
      "fullName email city country picture bio preferredLanguage teachingStatus",
  });

  if (!teacher) {
    throw new AppError("Teacher not found or not approved", 404);
  }

  const schedule = await scheduleDao.findOne({ teacher: teacherId });
  const reviews = await reviewDao.findAll(
    { teacher: teacherId },
    {
      populate: { path: "student", select: "fullName picture" },
      sort: { createdAt: -1 },
    },
  );

  const avgRating =
    reviews.length > 0
      ? Number(
          (
            reviews.reduce((a, b) => a + b.rating, 0) / reviews.length
          ).toFixed(1),
        )
      : 5.0;

  const totalClassesCompleted = await classDao.countDocuments({
    teacher: teacherId,
    status: "completed",
  });

  const latestSession = await sessionsDao.findOne(
    { userID: teacherId },
    { sort: { updatedAt: -1 } },
  );
  const lastActive =
    latestSession?.updatedAt ||
    schedule?.updatedAt ||
    teacher.createdAt ||
    new Date();

  let existingBooking = null;
  let studentActiveBookings = [];
  let existingTrial = null;
  let studentTrials = [];
  const isStudentUser = isUserStudent(user);
  if (isStudentUser) {
    studentActiveBookings = await bookingDao.findAll(
      {
        student: user._id,
        teacher: teacherId,
        status: {
          $in: [
            "pending",
            "accepted_by_teacher",
            "payment_done, waiting_for_admin",
            "active",
            "confirmed",
          ],
        },
      },
      { select: "_id status subject grade startDate timeSlot createdAt" },
    );

    studentTrials = await trialDao.findAll(
      {
        student: user._id,
        teacher: teacherId,
        status: { $in: ["pending", "accepted", "completed"] },
      },
      {
        select:
          "_id status subject grade day date startTime endTime duration createdAt",
      },
    );

    const querySubject = query.subject?.trim()?.toLowerCase();
    if (querySubject) {
      existingBooking =
        studentActiveBookings.find(
          (b) => b.subject?.toLowerCase() === querySubject,
        ) ||
        studentActiveBookings[0] ||
        null;
      existingTrial =
        studentTrials.find((t) => t.subject?.toLowerCase() === querySubject) ||
        null;
    } else {
      existingBooking = studentActiveBookings[0] || null;
      existingTrial = studentTrials[0] || null;
    }
  }

  // Fetch active trials and bookings for this teacher to determine booked seats
  const activeTrials = await trialDao.findAll({
    teacher: teacherId,
    status: { $in: ["pending", "accepted"] },
  });
  const activePaidBookings = await bookingDao.findAll({
    teacher: teacherId,
    status: {
      $in: [
        "pending",
        "accepted_by_teacher",
        "payment_done, waiting_for_admin",
        "active",
        "confirmed",
      ],
    },
  });

  const duration = schedule?.duration || 30;
  const selectedDays = schedule?.selectedDays || [];
  const availableSeatsByDay = {};
  selectedDays.forEach((d) => {
    availableSeatsByDay[d] = [];
  });

  // Map candidate seats per day from teacher's configured timeSlots
  const daySeatMap = new Map();
  selectedDays.forEach((d) => daySeatMap.set(d, []));

  if (schedule?.timeSlots && schedule.timeSlots.length > 0) {
    for (const slot of schedule.timeSlots) {
      if (!selectedDays.includes(slot.day)) continue;

      const seats = splitSlotIntoSeats(slot, duration);

      for (const seat of seats) {
        const currentDayList = daySeatMap.get(seat.day) || [];
        if (
          !currentDayList.some(
            (s) => s.startTime === seat.startTime && s.endTime === seat.endTime,
          )
        ) {
          currentDayList.push(seat);
          daySeatMap.set(seat.day, currentDayList);
        }

        const trialBlocked = activeTrials.some(
          (t) =>
            t.day === seat.day &&
            checkTimeOverlap(
              seat.startTime,
              seat.endTime,
              t.startTime,
              t.endTime,
            ),
        );

        const paidBlocked = activePaidBookings.some(
          (b) =>
            b.timeSlot &&
            checkTimeOverlap(
              seat.startTime,
              seat.endTime,
              b.timeSlot.startTime,
              b.timeSlot.endTime,
            ),
        );

        if (!trialBlocked && !paidBlocked) {
          if (!availableSeatsByDay[seat.day]) {
            availableSeatsByDay[seat.day] = [];
          }
          const exists = availableSeatsByDay[seat.day].some(
            (s) => s.startTime === seat.startTime && s.endTime === seat.endTime,
          );
          if (!exists) {
            availableSeatsByDay[seat.day].push(seat);
          }
        }
      }
    }
  }

  Object.keys(availableSeatsByDay).forEach((d) => {
    availableSeatsByDay[d].sort((a, b) =>
      a.startTime.localeCompare(b.startTime),
    );
  });

  // Compute distinct Paid Seats (must be configured on ALL selectedDays of the teacher and not blocked)
  const candidatePaidSeats = new Map();
  selectedDays.forEach((d) => {
    (daySeatMap.get(d) || []).forEach((s) => {
      const key = `${s.startTime}-${s.endTime}`;
      candidatePaidSeats.set(key, s);
    });
  });

  const availablePaidSeats = [];
  candidatePaidSeats.forEach((seat) => {
    const availableOnAllDays = selectedDays.every((d) => {
      const configuredOnDay = (daySeatMap.get(d) || []).some(
        (s) => s.startTime === seat.startTime && s.endTime === seat.endTime,
      );
      if (!configuredOnDay) return false;

      const isPaidBookingConflict = activePaidBookings.some(
        (b) =>
          b.timeSlot &&
          checkTimeOverlap(
            seat.startTime,
            seat.endTime,
            b.timeSlot.startTime,
            b.timeSlot.endTime,
          ),
      );
      if (isPaidBookingConflict) return false;

      const isTrialConflict = activeTrials.some((t) => {
        if (t.day !== d) return false;
        const overlaps = checkTimeOverlap(
          seat.startTime,
          seat.endTime,
          t.startTime,
          t.endTime,
        );
        if (!overlaps) return false;
        if (isStudentUser && t.student.toString() === user._id.toString()) {
          return false;
        }
        return true;
      });

      return !isTrialConflict;
    });

    if (availableOnAllDays) {
      availablePaidSeats.push(seat);
    }
  });

  availablePaidSeats.sort((a, b) => a.startTime.localeCompare(b.startTime));

  let scheduleData = null;
  if (schedule) {
    scheduleData = schedule.toObject ? schedule.toObject() : { ...schedule };
    const computedRates = [];
    for (const sub of scheduleData.subjects || []) {
      const calc = await calculateRateForSubject(
        sub.name,
        scheduleData.daysPerWeek,
        scheduleData.duration,
      );
      computedRates.push({ subjectName: sub.name, calculatedRate: calc });
    }
    scheduleData.rates = computedRates;
  }

  return {
    teacher: {
      _id: teacher._id,
      fullName: teacher.fullName,
      email: teacher.email,
      city: teacher.city,
      country: teacher.country,
      picture: teacher.picture,
      bio: teacher.bio,
      preferredLanguage: teacher.preferredLanguage,
      avgRating,
      totalReviews: reviews.length,
      totalClassesCompleted,
      lastActive,
    },
    schedule: scheduleData,
    reviews,
    existingBooking,
    activeBookings: studentActiveBookings,
    existingTrial,
    studentTrials,
    availableSeatsByDay,
    availablePaidSeats,
  };
};

module.exports = {
  getTeachers,
  getTeacherById,
  invalidatePublicTeachersCache,
};
