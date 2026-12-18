const express = require("express");
const router = express.Router();

const publicTeachersControllers = require("../controllers/publicTeachers.controller");

router.get("/", publicTeachersControllers.getTeachers);
router.get("/:id", publicTeachersControllers.getTeacherById);

module.exports = router;
