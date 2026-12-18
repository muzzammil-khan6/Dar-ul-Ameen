const express = require("express");
const router = express.Router();

const publicControllers = require("../controllers/public.controller");

router.get("/admin/subjects", publicControllers.getSubjectsController);
router.get("/admin/rates", publicControllers.getRatesController);

module.exports = router;
