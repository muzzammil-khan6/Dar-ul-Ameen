const { validationResult } = require("express-validator");
const asyncHandler = require("../utils/asyncHandler");
const authService = require("../services/auth.service");

// 1. google - Start Google login
const googleLogin = asyncHandler(async (req, res) => {
  const url = authService.getGoogleAuthUrl(req.query.role || "student");
  res.redirect(url);
});

// 2. googleCallback - Handle user after Google login
const googleCallback = asyncHandler(async (req, res) => {
  const result = await authService.handleGoogleCallback(req.query);

  if (req.headers.accept && req.headers.accept.includes("text/html")) {
    return res.redirect(result.redirectUrl);
  }

  return res.status(200).json({
    role: result.role,
    data: result.data,
    tokens: result.tokens,
    tempToken: result.tempToken,
  });
});

// 3. register - Register new user
const registerController = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  const result = await authService.register(
    req.body,
    req.query.ref,
    { ip: req.ip, userAgent: req.headers["user-agent"] },
    errors.isEmpty() ? [] : errors.array(),
  );

  if (!result.isPendingTeacher) {
    res.cookie("refreshToken", result.refreshToken, result.cookieOptions);
  }

  return res.status(201).json(result.payload);
});

// 4. login - Login with Email / Password
const loginController = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  const result = await authService.login(
    req.body,
    { ip: req.ip, userAgent: req.headers["user-agent"] },
    errors.isEmpty() ? [] : errors.array(),
  );

  res.cookie("refreshToken", result.refreshToken, result.cookieOptions);
  return res.status(200).json(result.payload);
});

// 5. logout - Logout from one device
const logoutController = asyncHandler(async (req, res) => {
  await authService.logout(req.user, req.session, {
    ip: req.ip,
    userAgent: req.headers["user-agent"],
  });

  res.clearCookie("refreshToken");
  return res.status(200).json({ message: "User logged out successfully" });
});

// 6. logoutAll - Logout from all devices
const logoutAllController = asyncHandler(async (req, res) => {
  await authService.logoutAll(req.user._id);
  res.clearCookie("refreshToken");
  return res
    .status(200)
    .json({ message: "User logged out from all sessions successfully" });
});

// 7. refreshToken - Generate new token when token expires
const refreshTokenController = asyncHandler(async (req, res) => {
  const incomingToken =
    req.cookies?.refreshToken ||
    req.body?.refreshToken ||
    req.headers.authorization?.split(" ")[1];

  const result = await authService.refreshToken(incomingToken);
  res.cookie("refreshToken", result.refreshToken, result.cookieOptions);

  return res.status(200).json({
    message: "Access token refreshed successfully",
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
  });
});

// 8. myProfile - Get my profile
const myProfileController = asyncHandler(async (req, res) => {
  const user = authService.getMyProfile(req.user, req.session);
  return res.status(200).json({
    message: "Profile Successfully fetched",
    user,
  });
});

// 9. updateProfile - Update profile (bio, photo, etc.)
const updateProfileController = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(
    req.user._id,
    req.session,
    req.body,
  );
  return res.status(200).json({
    message: "Profile Successfully updated",
    user,
  });
});

// 10. addRole - Add role for the first time
const addRoleController = asyncHandler(async (req, res) => {
  const role = req.query.role || req.body.role;
  const result = await authService.addRole(req.user, role, {
    ip: req.ip,
    userAgent: req.headers["user-agent"],
  });
  return res.status(201).json(result);
});

// 11. changeRole - Change role later (Student <-> Teacher)
const changeActiveRoleController = asyncHandler(async (req, res) => {
  const targetRole = req.query.role || req.body.role;
  const result = await authService.changeActiveRole(
    req.user,
    req.session,
    targetRole,
    { ip: req.ip, userAgent: req.headers["user-agent"] },
  );

  res.cookie("refreshToken", result.refreshToken, result.cookieOptions);
  return res.status(200).json(result.payload);
});

module.exports = {
  googleLogin,
  googleCallback,
  registerController,
  loginController,
  logoutController,
  logoutAllController,
  refreshTokenController,
  myProfileController,
  updateProfileController,
  addRoleController,
  changeActiveRoleController,

  // Aliases
  google: googleLogin,
  register: registerController,
  login: loginController,
  logout: logoutController,
  logoutAll: logoutAllController,
  refreshToken: refreshTokenController,
  myProfile: myProfileController,
  updateProfile: updateProfileController,
  changeRole: changeActiveRoleController,
};
