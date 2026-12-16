const Schedule = require("../models/schedule.model");
const Booking = require("../models/booking.model");
const Trial = require("../models/trial.model");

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

// Helper to fetch schedule with bookedSlots and gap calculations
async function getScheduleData(teacherId) {
  let schedule = await Schedule.findOne({ teacher: teacherId });
  if (!schedule) return null;

  const activeBookings = await Booking.find({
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
  }).populate("student", "name email");

  const activeTrials = await Trial.find({
    teacher: teacherId,
    status: { $in: ["pending", "accepted"] },
  }).populate("student", "name email");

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
  const schedObj = schedule.toObject();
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

module.exports = {
  getScheduleData,
};
