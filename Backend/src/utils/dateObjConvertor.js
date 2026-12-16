const { timeToMinutes } = require("./seatHelper");

// Helper to convert date + time string to Date object
function dateObjConvertor(dateVal, timeStr) {
  const d = new Date(dateVal);
  const totalMins = timeToMinutes(timeStr);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  d.setHours(hours, mins, 0, 0);
  return d;
}

module.exports = dateObjConvertor;
