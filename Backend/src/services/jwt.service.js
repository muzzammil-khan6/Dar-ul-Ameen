const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const AppError = require("../utils/AppError");
const sessionModel = require("../models/sessions.model");

const verifyGoogleTempToken = (tempToken) => {
  const defaultPicture =
    "https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_960_720.png";

  if (!tempToken) {
    throw new AppError("Email address is required", 400);
  }

  try {
    const googleData = jwt.verify(tempToken, process.env.JWT_SECRET);
    if (!googleData.email) throw new AppError("Email address is required", 400);

    return {
      email: googleData.email.toLowerCase().trim(),
      picture: googleData.picture || defaultPicture,
      googleRefreshToken: googleData.googleRefreshToken || null,
    };
  } catch (err) {
    throw new AppError("Invalid or expired Google token", 400);
  }
};

const generateAuthTokens = async (user, req, res) => {
  let activeRole = user.role.includes("admin")
    ? "admin"
    : user.role.includes("teacher")
      ? "teacher"
      : "student";

  const refreshToken = jwt.sign({ Id: user._id }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
  const refreshTokenHash = await bcrypt.hash(refreshToken, 10);
  const session = await sessionModel.create({
    userID: user._id,
    refreshTokenHash: refreshTokenHash,
    ip: req.ip || "127.0.0.1",
    userAgent: req.headers["user-agent"] || "unknown",
    activeRole,
  });

  const accessToken = jwt.sign(
    {
      Id: user._id,
      sessionId: session._id,
    },
    process.env.JWT_SECRET,
    { expiresIn: "15m" },
  );

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return { activeRole, accessToken, refreshToken };
};

module.exports = {
  verifyGoogleTempToken,
  generateAuthTokens,
};
