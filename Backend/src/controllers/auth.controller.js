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
  const { accessToken, refreshToken } = generateAuthTokens(user, req, res);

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
    refreshToken,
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

  const { activeRole, accessToken, refreshToken } = await generateAuthTokens(
    user,
    req,
    res,
  );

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
      role: activeRole,
      roles: user.role,
      teachingStatus: user.teachingStatus,
      isBlocked: user.isBlocked,
      studentWallet: user.studentWallet || 0,
      referralCode: user.referralCode,
    },
    accessToken,
    refreshToken,
  });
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

module.exports = {
  googleLogin,
  googleCallback,
  registerController,
  loginController,
  refreshTokenController,
};
