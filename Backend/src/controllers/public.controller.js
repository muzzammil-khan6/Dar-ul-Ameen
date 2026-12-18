const asyncHandler = require("../utils/asyncHandler");
const Rate = require("../models/rate.model");
const Subject = require("../models/subject.model");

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

module.exports = {
  getRatesController,
  getSubjectsController,
};
