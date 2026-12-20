const express = require("express");
const router = express.Router();

const publicControllers = require("../controllers/public.controller");

router.get("/", publicControllers.getTeachers);
router.get("/:id", publicControllers.getTeacherById);

module.exports = router;
