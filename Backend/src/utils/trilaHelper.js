const Auth = require("../models/auth.model");
const createGoogleMeetLink = require("../services/meet.service");
const { timeToMinutes } = require("./seatHelper");
const dateObjConvertor = require("./dateObjConvertor");
const calculateCountdown = require("./calculateCountDown");

// Fast Helper to compute dynamic timing attributes per Trial without blocking external API calls
async function computeTrialStatusAndMeet(trial, userRole = "student") {
  if (trial.status !== "accepted") {
    return {
      countdown: null,
      meetLink: null,
      canJoin: false,
      canComplete: false,
      canCancel: trial.status === "pending",
      timingState: trial.status,
    };
  }

  const now = new Date();
  const startDateTime = dateObjConvertor(trial.date, trial.startTime);
  let endDateTime = dateObjConvertor(trial.date, trial.endTime);
  if (endDateTime <= startDateTime) {
    endDateTime = new Date(endDateTime.getTime() + 24 * 60 * 60 * 1000);
  }

  // 1. BEFORE Class Time (Now < Start Time)
  if (now < startDateTime) {
    return {
      countdown: calculateCountdown(startDateTime, now),
      meetLink: null,
      canJoin: false,
      canComplete: false,
      canCancel: userRole === "student",
      timingState: "before",
    };
  }

  // 2. AT Class Time (Start Time <= Now <= End Time)
  if (now >= startDateTime && now <= endDateTime) {
    let meetLink = classRecord.meetLink;
    if (!meetLink) {
      const teacherUser = await Auth.findById(
        classRecord.teacher?._id || classRecord.teacher,
      );
      const startMin = timeToMinutes(classRecord.startTime);
      const endMin = timeToMinutes(classRecord.endTime);
      meetLink = await createGoogleMeetLink(
        `Class Session: ${classRecord.booking?.subject || "Subject"}`,
        startMin,
        endMin,
        teacherUser?.googleRefreshToken,
      );
      classRecord.meetLink = meetLink;
      await classRecord.save();

      emitToUser(
        classRecord.student?._id || classRecord.student,
        "classUpdated",
        {
          classRecord,
          action: "meet_link_created",
          meetLink,
        },
      );
      emitToUser(
        classRecord.teacher?._id || classRecord.teacher,
        "classUpdated",
        {
          classRecord,
          action: "meet_link_created",
          meetLink,
        },
      );
    }
    return {
      countdown: "Live Now",
      meetLink: trial.meetLink,
      canJoin: Boolean(trial.meetLink),
      canComplete: false,
      canCancel: false,
      timingState: "live",
    };
  }

  // 3. AFTER Class End Time (Now > End Time)
  return {
    countdown: "Class Ended",
    meetLink: null, // Hide Meet Link completely
    canJoin: false,
    canComplete: userRole === "teacher",
    canCancel: false,
    timingState: "after",
  };
}

module.exports = {
  computeTrialStatusAndMeet,
};
