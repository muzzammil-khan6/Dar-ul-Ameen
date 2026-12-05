const asyncHandler = require("../utils/asyncHandler");
const publicTeachersService = require("../services/publicTeachers.service");

// GET /api/teachers - Filterable list of approved teachers
const getTeachers = asyncHandler(async (req, res) => {
  const payload = await publicTeachersService.getTeachers(req.query, req.user);
  return res.status(200).json(payload);
});

// GET /api/teachers/:id - Teacher Public Profile
const getTeacherById = asyncHandler(async (req, res) => {
  const result = await publicTeachersService.getTeacherById(
    req.params.id,
    req.query,
    req.user,
  );
  return res.status(200).json(result);
});

module.exports = {
  getTeachers,
  getTeacherById,
  invalidatePublicTeachersCache:
    publicTeachersService.invalidatePublicTeachersCache,
};
