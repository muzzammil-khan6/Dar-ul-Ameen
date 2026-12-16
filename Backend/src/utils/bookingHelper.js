const Booking = require("../models/booking.model");

// Helper to get day name
const dayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

// Helper to expire any bookings accepted by teacher over 24 hours ago without student payment
async function expireOverdueBookings() {
  try {
    const overdue = await Booking.find({
      status: "accepted_by_teacher",
      expiresAt: { $lt: new Date() },
    });

    for (const b of overdue) {
      b.status = "expired";
      await b.save();

      emitToUser(b.student, "bookingUpdated", {
        booking: b,
        action: "expired",
        message: "Booking expired after 24 hours without payment.",
      });
      emitToUser(b.teacher, "bookingUpdated", {
        booking: b,
        action: "expired",
        message: "Booking expired after 24 hours without student payment.",
      });
      emitToAdmin("bookingUpdated", {
        booking: b,
        action: "expired",
      });
    }
  } catch (err) {
    console.error("Error auto-expiring overdue bookings:", err.message);
  }
}

// Helper to generate class sessions for monthly package (multiplying weekly schedule by 4 weeks)
function generateClasses(booking, teacherSchedule, startDate) {
  const classes = [];
  const start = new Date(startDate || Date.now());

  // Generate 4 full weeks of classes matching the teacher's selected days (4 recurring weekly cycles)
  for (let week = 0; week < 4; week++) {
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const classDate = new Date(start);
      classDate.setDate(start.getDate() + week * 7 + dayOffset);
      const dayName = dayNames[classDate.getDay()];

      if (teacherSchedule.selectedDays.includes(dayName)) {
        // Find matching slot for that day and selected timing
        let slot =
          teacherSchedule.timeSlots.find(
            (s) =>
              s.day === dayName &&
              s.startTime === booking.timeSlot?.startTime &&
              s.endTime === booking.timeSlot?.endTime,
          ) ||
          teacherSchedule.timeSlots.find((s) => s.day === dayName) ||
          booking.timeSlot;

        classes.push({
          booking: booking._id,
          teacher: booking.teacher,
          student: booking.student,
          date: classDate,
          day: dayName,
          startTime: booking.timeSlot?.startTime || slot?.startTime || "16:00",
          endTime: booking.timeSlot?.endTime || slot?.endTime || "17:00",
          status: "scheduled",
        });
      }
    }
  }

  // Sort classes chronologically
  classes.sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );
  return classes;
}

module.exports = {
  expireOverdueBookings,
  generateClasses,
};
