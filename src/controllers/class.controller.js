const classService = require("../services/class.service");
const asyncHandler = require("../utils/asyncHandler");

// GET /api/classes/:id - Get single class session with dynamic Meet Link & timing
const getClassById = asyncHandler(async (req, res) => {
  const data = await classService.getClassById({
    userId: req.user._id.toString(),
    userRoles: req.user.role,
    classId: req.params.id,
  });

  return res.status(200).json(data);
});

// PUT /api/classes/:id/complete - Teacher marks class as completed
const completeClass = asyncHandler(async (req, res) => {
  const data = await classService.completeClass({
    teacherId: req.user._id.toString(),
    userRoles: req.user.role,
    classId: req.params.id,
  });

  return res.status(200).json(data);
});

module.exports = {
  getClassById,
  completeClass,
  computeClassStatusAndMeet: classService.computeClassStatusAndMeet,
};
