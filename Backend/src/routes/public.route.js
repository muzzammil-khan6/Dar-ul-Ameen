const express = require("express");
const router = express.Router();

const publicControllers = require("../controllers/public.controller");

router.get("/teachers", publicControllers.getTeachers);
router.get("/teachers/:id", publicControllers.getTeacherById);

module.exports = router;
