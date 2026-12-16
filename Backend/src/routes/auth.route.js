const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");

//Local Modules
const authControllers = require("../controllers/auth.controller");
const adminControllers = require("../controllers/admin.controller");
const authMiddleware = require("../middlewares/auth.middleware");
const validationCheck = require("../middlewares/validationCheck");
const {
  registerValidation,
  loginValidation,
} = require("../validations/auth.validation");

// ==========================================
// PUBLIC / OAUTH ROUTES
// ==========================================
router.get("/google", authControllers.googleLogin);
router.get("/google/callback", authControllers.googleCallback);

// Dev / Testing Helper: Simulate Google Login without live OAuth credentials
router.get("/google/mock", (req, res) => {
  const role = req.query.role || "student";
  const email =
    req.query.email ||
    `google.user.${Date.now().toString().slice(-4)}@gmail.com`;
  const name = req.query.name || "Google Verified User";
  const picture =
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&fit=crop&crop=face";
  const tempToken = jwt.sign(
    {
      email,
      name,
      picture,
      role,
      googleRefreshToken: "mock_refresh_token",
      google_access_token: "mock_access_token",
    },
    process.env.JWT_SECRET,
    { expiresIn: "15m" },
  );
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
  return res.redirect(
    `${frontendUrl}/google-callback?tempToken=${encodeURIComponent(tempToken)}&email=${encodeURIComponent(email)}&name=${encodeURIComponent(name)}&picture=${encodeURIComponent(picture)}`,
  );
});

// ==========================================
// AUTHENTICATION ROUTES
// ==========================================
router.post(
  "/register",
  registerValidation,
  validationCheck,
  authControllers.registerController,
);

router.post(
  "/login",
  loginValidation,
  validationCheck,
  authControllers.loginController,
);

router.all("/refresh-token", authControllers.refreshTokenController);
router.post("/refreshToken", authControllers.refreshTokenController);

// ==========================================
// SECURE ROUTES (Requires Authentication)
// ==========================================
router.get(
  "/requests",
  authMiddleware("admin"),
  adminControllers.requestsController,
);

router.post(
  "/logoutAll",
  authMiddleware("teacher", "student", "admin"),
  authControllers.logoutAllController,
);

router.get(
  "/my-profile",
  authMiddleware("teacher", "student", "admin"),
  authControllers.myProfileController,
);
router.get(
  "/myProfile",
  authMiddleware("teacher", "student", "admin"),
  authControllers.myProfileController,
);

router.post(
  "/update-profile",
  authMiddleware("teacher", "student", "admin"),
  authControllers.updateProfileController,
);
router.put(
  "/profile",
  authMiddleware("teacher", "student", "admin"),
  authControllers.updateProfileController,
);

router.put(
  "/change-role",
  authMiddleware("teacher", "student", "admin"),
  authControllers.changeActiveRoleController,
);

module.exports = router;
