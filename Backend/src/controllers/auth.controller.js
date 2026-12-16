const {
  verifyGoogleTempToken,
  generateAuthTokens,
} = require("../services/jwt.service");
const {
  generateReferralCode,
  normalizeReferralCode,
} = require("../utils/referral.util");

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

//Local Models
const authModel = require("../models/auth.model");
const sessionModel = require("../models/sessions.model");
const sendWelcomeEmail = require("../services/email.service");
const { handleUserReferral } = require("../services/referral.service");
const {
  getGoogleAuthUrl,
  handleGoogleCallback,
} = require("../services/google.service");
const asyncHandler = require("../utils/asyncHandler");

// 1. google - Start Google login
const googleLogin = asyncHandler(async (req, res) => {
  const url = getGoogleAuthUrl(req.query.role);
  res.redirect(url);
});

// 2. googleCallback - Handle user after Google login
const googleCallback = asyncHandler(async (req, res) => {
  const result = await handleGoogleCallback(req.query);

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
  const {
    tempToken,
    fullName,
    password,
    phone,
    city,
    country,
    preferredLanguage,
    role,
    ref,
  } = req.body;

  const {
    email: normalizedEmail,
    picture: userPicture,
    googleRefreshToken,
  } = verifyGoogleTempToken(tempToken);

  const isUserExist = await authModel.findOne({ email: normalizedEmail });
  if (isUserExist) {
    return res.status(400).json({ message: "User already exists" });
  }

  const hashPassword = await bcrypt.hash(password, 10);
  const generatedReferralCode = generateReferralCode(fullName);
  const incomingRef = normalizeReferralCode(ref, req.query.ref);
  const inviterUser = incomingRef
    ? await findOne({ referralCode: incomingRef })
    : null;

  const user = await authModel.create({
    fullName,
    email: normalizedEmail,
    password: hashPassword,
    phone: phone || "",
    city: city || "",
    country: country || "",
    preferredLanguage: preferredLanguage || "English",
    picture: userPicture,
    role: role || "student",
    teachingStatus: role === "teacher" ? "pending" : "approved",
    googleRefreshToken,
    isGoogleVerified: Boolean(tempToken),
    referralCode: generatedReferralCode,
    referredBy: inviterUser ? inviterUser._id : null,
  });

  // If registered via referral, update invite record and auto-establish 1v1 friendship
  await handleUserReferral(inviterUser, user, incomingRef);

  const userResponse = {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    city: user.city,
    country: user.country,
    preferredLanguage: user.preferredLanguage,
    picture: user.picture,
    role: user.role,
  };

  if (role === "teacher") {
    return {
      isPendingTeacher: true,
      payload: {
        message: "Teaching request succesfully send.",
        user: { ...userResponse, teachingStatus: user.teachingStatus },
      },
    };
  }

  // create session and generate tokens for student
  const { accessToken, newRefreshToken } = generateAuthTokens(user);

  res.cookie("refreshToken", newRefreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  try {
    sendWelcomeEmail(user.email, user.fullName);
  } catch (e) {
    console.error("Email sending failed:", e.message);
  }

  res.status(201).json({
    message: "User created successfully",
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      city: user.city,
      country: user.country,
      preferredLanguage: user.preferredLanguage,
      picture: user.picture,
      role: user.role,
    },
    session,
    accessToken,
    newRefreshToken,
  });
});

// 4. login - Login with Email / Password
const loginController = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await authModel
    .findOne({ email: email.toLowerCase().trim() })
    .select("+password");

  if (!user) {
    return res.status(400).json({ message: "Invalid email or password" });
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(400).json({ message: "Invalid email or password" });
  }

  if (user.isBlocked) {
    return res
      .status(403)
      .json({ message: "Your account has been blocked by Admin." });
  }

  let rejectionNotice = null;
  if (user.role.includes("teacher") && user.teachingStatus === "rejected") {
    rejectionNotice =
      "Your application for the teaching role has been rejected by the admin. You can only use student features.";
    if (activeRole === "teacher" && user.role.includes("student")) {
      activeRole = "student";
    }
  }

  const { accessToken, newRefreshToken } = generateAuthTokens(user);
  res.cookie("refreshToken", newRefreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  if (!user.referralCode) {
    user.referralCode = generateReferralCode(user.fullName);
    await user.save();
  }

  res.status(200).json({
    message: "User successfully Login",
    rejectionNotice,
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone || "",
      city: user.city || "",
      country: user.country || "",
      preferredLanguage: user.preferredLanguage || "English",
      bio: user.bio || "",
      picture: user.picture,
      role: session.activeRole,
      roles: user.role,
      teachingStatus: user.teachingStatus,
      isBlocked: user.isBlocked,
      studentWallet: user.studentWallet || 0,
      referralCode: user.referralCode,
    },
    accessToken,
    newRefreshToken,
  });
});

// 5. logout - Logout from one device
const logoutController = asyncHandler(async (req, res) => {
  const user = req.user;

  const logoutQuery = {
    userID: user._id,
    revoked: false,
  };
  if (req.session?._id) {
    logoutQuery._id = req.session._id;
  } else {
    logoutQuery.ip = req.ip;
    logoutQuery.userAgent = req.headers["user-agent"];
  }

  await sessionModel.findOneAndUpdate(logoutQuery, {
    revoked: true,
  });

  res.clearCookie("refreshToken");
  res.status(200).json({ message: "User logged out successfully" });
});

// 6. logoutAll - Logout from all devices
const logoutAllController = asyncHandler(async (req, res) => {
  const user = req.user;

  await sessionModel.updateMany(
    {
      userID: user._id,
      revoked: false,
    },
    { revoked: true },
  );

  res.clearCookie("refreshToken");

  res
    .status(200)
    .json({ message: "User logged out from all sessions successfully" });
});

// 7. refreshToken - Generate new token when token expires
const refreshTokenController = asyncHandler(async (req, res) => {
  const refreshToken =
    req.cookies?.refreshToken ||
    req.body?.refreshToken ||
    req.headers.authorization?.split(" ")[1];
  if (!refreshToken) {
    return res.status(401).json({ message: "Refresh token not found" });
  }
  const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET);

  const sessionQuery = {
    userID: decoded.Id,
    revoked: false,
  };
  if (decoded.sessionId) {
    sessionQuery._id = decoded.sessionId;
  }

  let session = await sessionModel.findOne(sessionQuery);
  if (!session && decoded.sessionId) {
    session = await sessionModel.findOne({
      userID: decoded.Id,
      revoked: false,
    });
  }

  if (!session) {
    return res.status(401).json({ message: "Invalid refresh token" });
  }

  const accessToken = jwt.sign(
    {
      Id: decoded.Id,
      sessionId: session._id,
    },
    process.env.JWT_SECRET,
    { expiresIn: "15m" },
  );

  const newRefreshToken = jwt.sign(
    { Id: decoded.Id, sessionId: session._id },
    process.env.JWT_SECRET,
    {
      expiresIn: "7d",
    },
  );
  const refreshTokenHash = await bcrypt.hash(newRefreshToken, 10);
  session.refreshTokenHash = refreshTokenHash;
  await session.save();

  res.cookie("refreshToken", newRefreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.status(200).json({
    message: "Access token refreshed successfully",
    accessToken,
    refreshToken: newRefreshToken,
  });
});

// 8. myProfile - Get my profile
const myProfileController = asyncHandler(async (req, res) => {
  const user = req.user;

  res.status(200).json({
    message: "Profile Successfully fetched",
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone || user.phoneNumber || "",
      city: user.city || "",
      country: user.country || "",
      preferredLanguage: user.preferredLanguage || "English",
      bio: user.bio || "",
      picture: user.picture,
      role: req.session ? req.session.activeRole : user.role[0],
      roles: user.role,
      teachingStatus: user.teachingStatus,
      isBlocked: user.isBlocked,
      studentWallet: user.studentWallet || 0,
      referralCode: user.referralCode,
    },
  });
});

// 9. updateProfile - Update profile (bio, photo, etc.)
const updateProfileController = asyncHandler(async (req, res) => {
  const user = await authModel.findById(req.user._id).select("+password");
  if (!user) {
    return res.status(404).json({ message: "User account not found" });
  }

  const {
    fullName,
    phone,
    phoneNumber,
    city,
    country,
    preferredLanguage,
    bio,
    picture,
    previousPassword,
    newPassword,
  } = req.body;

  if (previousPassword || newPassword) {
    if (!previousPassword || !newPassword) {
      return res.status(400).json({
        message:
          "Both previous and new passwords are required to change password",
      });
    }

    const isMatch = await bcrypt.compare(previousPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid previous password" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
  }

  if (fullName) user.fullName = fullName;
  if (phone || phoneNumber) {
    user.phone = phone || phoneNumber;
    user.phoneNumber = phone || phoneNumber;
  }
  if (city !== undefined) user.city = city;
  if (country !== undefined) user.country = country;
  if (preferredLanguage) user.preferredLanguage = preferredLanguage;
  if (bio !== undefined) user.bio = bio;
  if (picture) user.picture = picture;

  await user.save();

  res.status(200).json({
    message: "Profile Successfully updated",
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      city: user.city,
      country: user.country,
      preferredLanguage: user.preferredLanguage,
      bio: user.bio,
      picture: user.picture,
      role: req.session ? req.session.activeRole : user.role[0],
      roles: user.role,
      teachingStatus: user.teachingStatus,
      isBlocked: user.isBlocked,
      studentWallet: user.studentWallet || 0,
      referralCode: user.referralCode,
    },
  });
});

// 10. changeRole - Change role later (Student <-> Teacher). Admin role cannot be changed. After changeRole, generate a new token.
const changeActiveRoleController = asyncHandler(async (req, res) => {
  const user = req.user;
  const targetRole = req.query.role || req.body.role;

  if (!["student", "teacher"].includes(targetRole)) {
    return res.status(400).json({ message: "Role missing or invalid" });
  }

  if (user.role.includes("admin") || targetRole === "admin") {
    return res.status(403).json({ message: "Admin role cannot be changed" });
  }

  // If user does not have this role yet, add it
  if (!user.role.includes(targetRole)) {
    user.role.push(targetRole);
    if (targetRole === "teacher") {
      user.teachingStatus = "pending";
    }
    await user.save();
  }

  let rejectionNotice = null;
  if (targetRole === "teacher" && user.teachingStatus === "rejected") {
    return res.status(403).json({
      message:
        "Your application for the teaching role has been rejected by the admin. You can only use student features.",
    });
  }

  const sessionQuery = {
    userID: user._id,
    revoked: false,
  };
  if (req.session?._id) {
    sessionQuery._id = req.session._id;
  }

  let session = await sessionModel.findOneAndUpdate(
    sessionQuery,
    { activeRole: targetRole },
    { returnDocument: "after" },
  );

  if (!session) {
    session = await sessionModel.create({
      userID: user._id,
      refreshTokenHash: "placeholder",
      ip: req.ip || "127.0.0.1",
      userAgent: req.headers["user-agent"] || "unknown",
      activeRole: targetRole,
    });
  }

  const accessToken = jwt.sign(
    {
      Id: user._id,
      sessionId: session._id,
    },
    process.env.JWT_SECRET,
    { expiresIn: "15m" },
  );

  const refreshToken = jwt.sign(
    {
      Id: user._id,
      sessionId: session._id,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
  session.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
  await session.save();

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.status(200).json({
    message: "Role successfully changed",
    rejectionNotice,
    accessToken,
    refreshToken,
    session,
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone || user.phoneNumber || "",
      city: user.city || "",
      country: user.country || "",
      preferredLanguage: user.preferredLanguage || "English",
      bio: user.bio || "",
      picture: user.picture,
      role: targetRole,
      roles: user.role,
      teachingStatus: user.teachingStatus,
      isBlocked: user.isBlocked,
      studentWallet: user.studentWallet || 0,
      referralCode: user.referralCode,
    },
  });
});

module.exports = {
  // Original names
  googleLogin,
  googleCallback,
  registerController,
  loginController,
  logoutController,
  logoutAllController,
  refreshTokenController,
  myProfileController,
  updateProfileController,
  changeActiveRoleController,

  // Aliases for 10 controllers as listed in prompt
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
