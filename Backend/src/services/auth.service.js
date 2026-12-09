const { google } = require("googleapis");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const authDao = require("../dao/authDao");
const sessionsDao = require("../dao/sessionsDao");
const inviteDao = require("../dao/inviteDao");
const friendshipDao = require("../dao/friendshipDao");
const sendWelcomeEmail = require("./email.service");
const { getIO } = require("./socket.service");
const AppError = require("../utils/AppError");

const getOAuth2Client = () => {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI,
  );
};

const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const formatUserPayload = (user, activeRole) => ({
  id: user._id,
  fullName: user.fullName,
  email: user.email,
  phone: user.phone || user.phoneNumber || "",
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
});

// 1. Generate Google OAuth consent URL
const getGoogleAuthUrl = (role = "student") => {
  const scopes = [
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/userinfo.profile",
    "https://www.googleapis.com/auth/calendar.events",
  ];

  const client = getOAuth2Client();
  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: scopes,
    state: role,
  });
};

// 2. Handle Google OAuth callback
const handleGoogleCallback = async ({ code, state }) => {
  const role = state || "student";

  if (!code) {
    throw new AppError("Authorization code missing from Google", 400);
  }

  const client = getOAuth2Client();
  const { tokens } = await client.getToken(code);

  client.setCredentials(tokens);

  const oauth2 = google.oauth2({ version: "v2", auth: client });
  const { data } = await oauth2.userinfo.get();

  const tempToken = jwt.sign(
    {
      email: data.email,
      name: data.name,
      picture: data.picture,
      role,
      googleRefreshToken: tokens.refresh_token || "",
      google_access_token: tokens.access_token,
    },
    process.env.JWT_SECRET,
    { expiresIn: "10m" },
  );

  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
  const redirectUrl = `${frontendUrl}/google-callback?tempToken=${encodeURIComponent(
    tempToken,
  )}&email=${encodeURIComponent(data.email || "")}&name=${encodeURIComponent(
    data.name || "",
  )}&picture=${encodeURIComponent(data.picture || "")}`;

  return { role, data, tokens, tempToken, redirectUrl };
};

// 3. Register new user
const register = async (body, queryRef, meta, validationErrors = []) => {
  if (validationErrors.length > 0) {
    throw new AppError(
      validationErrors[0]?.msg || "Validation error",
      400,
      undefined,
      { errors: validationErrors },
    );
  }

  const {
    tempToken,
    fullName,
    email,
    password,
    phone,
    phoneNumber,
    city,
    country,
    preferredLanguage,
    role,
    ref,
    referralCode,
  } = body;

  let userEmail = email;
  let userPicture =
    "https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_960_720.png";
  let googleRefreshToken = null;

  if (tempToken) {
    try {
      const googleData = jwt.verify(tempToken, process.env.JWT_SECRET);
      userEmail = googleData.email;
      if (googleData.picture) userPicture = googleData.picture;
      if (googleData.googleRefreshToken) {
        googleRefreshToken = googleData.googleRefreshToken;
      }
    } catch (err) {
      throw new AppError("Invalid or expired Google token", 400);
    }
  }

  if (!userEmail) {
    throw new AppError("Email address is required", 400);
  }

  const normalizedEmail = userEmail.toLowerCase().trim();
  const isUserExist = await authDao.findByEmail(normalizedEmail);
  if (isUserExist) {
    throw new AppError("User already exists", 400);
  }

  const hashPassword = await bcrypt.hash(password, 10);
  const assignedRole =
    role && ["teacher", "student"].includes(role.toLowerCase())
      ? role.toLowerCase()
      : "student";
  const userPhone = phone || phoneNumber || "";

  const cleanName = (fullName || "USER")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 4)
    .toUpperCase();
  const generatedReferralCode = `REF_${cleanName}_${Math.floor(
    1000 + Math.random() * 9000,
  )}`;

  let inviterUser = null;
  const incomingRef = (ref || referralCode || queryRef || "")
    .toString()
    .trim()
    .toUpperCase();
  if (incomingRef) {
    inviterUser = await authDao.findOne({ referralCode: incomingRef });
  }

  const user = await authDao.create({
    fullName,
    email: normalizedEmail,
    password: hashPassword,
    phone: userPhone,
    phoneNumber: userPhone,
    city: city || "",
    country: country || "",
    preferredLanguage: preferredLanguage || "English",
    picture: userPicture,
    role: [assignedRole],
    teachingStatus: assignedRole === "teacher" ? "pending" : "approved",
    googleRefreshToken,
    isGoogleVerified: Boolean(tempToken),
    referralCode: generatedReferralCode,
    referredBy: inviterUser ? inviterUser._id : null,
  });

  if (inviterUser) {
    try {
      const inviteDoc = await inviteDao.findOne({
        inviter: inviterUser._id,
        $or: [{ invitedEmail: normalizedEmail }, { inviteCode: incomingRef }],
      });

      if (inviteDoc) {
        inviteDoc.status = "joined";
        inviteDoc.joinedUser = user._id;
        inviteDoc.joinedAt = new Date();
        await inviteDao.save(inviteDoc);
      } else {
        await inviteDao.create({
          inviter: inviterUser._id,
          invitedEmail: normalizedEmail,
          invitedName: fullName,
          inviteCode: incomingRef,
          status: "joined",
          joinedUser: user._id,
          joinedAt: new Date(),
        });
      }

      await friendshipDao.findOneAndUpdate(
        {
          $or: [
            { requester: inviterUser._id, recipient: user._id },
            { requester: user._id, recipient: inviterUser._id },
          ],
        },
        {
          requester: inviterUser._id,
          recipient: user._id,
          status: "accepted",
        },
        { upsert: true, returnDocument: "after" },
      );

      const io = getIO();
      if (io) {
        io.to(`user_${inviterUser._id}`).emit("notification", {
          type: "friend_joined",
          title: "Your Friend Joined!",
          message: `Your friend ${user.fullName} joined using your invite link!`,
          joinedUser: {
            id: user._id,
            fullName: user.fullName,
            picture: user.picture,
          },
        });
      }
    } catch (refErr) {
      console.error("Error processing referral on register:", refErr.message);
    }
  }

  if (assignedRole === "teacher") {
    return {
      isPendingTeacher: true,
      payload: {
        message: "Teaching request succesfully send.",
        user: {
          id: user._id,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          city: user.city,
          country: user.country,
          preferredLanguage: user.preferredLanguage,
          picture: user.picture,
          role: assignedRole,
          teachingStatus: user.teachingStatus,
        },
      },
    };
  }

  const refreshToken = jwt.sign({ Id: user._id }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
  const refreshTokenHash = await bcrypt.hash(refreshToken, 10);
  const session = await sessionsDao.create({
    userID: user._id,
    refreshTokenHash,
    ip: meta.ip || "127.0.0.1",
    userAgent: meta.userAgent || "unknown",
    activeRole: assignedRole,
  });

  const accessToken = jwt.sign(
    {
      Id: user._id,
      sessionId: session._id,
    },
    process.env.JWT_SECRET,
    { expiresIn: "15m" },
  );

  try {
    sendWelcomeEmail(user.email, user.fullName);
  } catch (e) {
    console.error("Email sending failed:", e.message);
  }

  return {
    isPendingTeacher: false,
    refreshToken,
    cookieOptions: getCookieOptions(),
    payload: {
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
        role: session.activeRole,
      },
      session,
      accessToken,
      refreshToken,
    },
  };
};

// 4. Login with Email / Password
const login = async (body, meta, validationErrors = []) => {
  if (validationErrors.length > 0) {
    throw new AppError(
      validationErrors[0]?.msg || "Validation error",
      400,
      undefined,
      { errors: validationErrors },
    );
  }

  const { email, password } = body;
  const user = await authDao.findByEmailWithPassword(email);

  if (!user) {
    throw new AppError("Invalid email or password", 400);
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new AppError("Invalid email or password", 400);
  }

  if (user.isBlocked) {
    throw new AppError("Your account has been blocked by Admin.", 403);
  }

  let activeRole = user.role.includes("admin")
    ? "admin"
    : user.role.includes("teacher")
      ? "teacher"
      : "student";

  let rejectionNotice = null;
  if (user.role.includes("teacher") && user.teachingStatus === "rejected") {
    rejectionNotice =
      "Your application for the teaching role has been rejected by the admin. You can only use student features.";
    if (activeRole === "teacher" && user.role.includes("student")) {
      activeRole = "student";
    }
  }

  const session = await sessionsDao.create({
    userID: user._id,
    refreshTokenHash: "pending",
    ip: meta.ip || "127.0.0.1",
    userAgent: meta.userAgent || "unknown",
    activeRole,
  });

  const refreshToken = jwt.sign(
    { Id: user._id, sessionId: session._id },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
  session.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
  await sessionsDao.save(session);

  const accessToken = jwt.sign(
    {
      Id: user._id,
      sessionId: session._id,
    },
    process.env.JWT_SECRET,
    { expiresIn: "15m" },
  );

  if (!user.referralCode) {
    const cleanName = (user.fullName || "USER")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 4)
      .toUpperCase();
    user.referralCode = `REF_${cleanName}_${Math.floor(
      1000 + Math.random() * 9000,
    )}`;
    await authDao.save(user);
  }

  return {
    refreshToken,
    cookieOptions: getCookieOptions(),
    payload: {
      message: "User successfully Login",
      rejectionNotice,
      user: formatUserPayload(user, session.activeRole),
      session,
      accessToken,
      refreshToken,
    },
  };
};

// 5. Logout from single session
const logout = async (user, currentSession, meta) => {
  const logoutQuery = {
    userID: user._id,
    revoked: false,
  };
  if (currentSession?._id) {
    logoutQuery._id = currentSession._id;
  } else {
    logoutQuery.ip = meta.ip;
    logoutQuery.userAgent = meta.userAgent;
  }

  await sessionsDao.findOneAndUpdate(logoutQuery, { revoked: true });
};

// 6. Logout from all sessions
const logoutAll = async (userId) => {
  await sessionsDao.updateMany(
    {
      userID: userId,
      revoked: false,
    },
    { revoked: true },
  );
};

// 7. Refresh token rotation
const refreshToken = async (incomingToken) => {
  if (!incomingToken) {
    throw new AppError("Refresh token not found", 401);
  }

  const decoded = jwt.verify(incomingToken, process.env.JWT_SECRET);

  const sessionQuery = {
    userID: decoded.Id,
    revoked: false,
  };
  if (decoded.sessionId) {
    sessionQuery._id = decoded.sessionId;
  }

  let session = await sessionsDao.findOne(sessionQuery);
  if (!session && decoded.sessionId) {
    session = await sessionsDao.findOne({
      userID: decoded.Id,
      revoked: false,
    });
  }

  if (!session) {
    throw new AppError("Invalid refresh token", 401);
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
    { expiresIn: "7d" },
  );
  session.refreshTokenHash = await bcrypt.hash(newRefreshToken, 10);
  await sessionsDao.save(session);

  return {
    accessToken,
    refreshToken: newRefreshToken,
    cookieOptions: getCookieOptions(),
  };
};

// 8. Format profile payload
const getMyProfile = (user, session) => {
  const activeRole = session ? session.activeRole : user.role[0];
  return formatUserPayload(user, activeRole);
};

// 9. Update profile
const updateProfile = async (userId, session, body) => {
  const user = await authDao.findByIdWithPassword(userId);
  if (!user) {
    throw new AppError("User account not found", 404);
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
  } = body;

  if (previousPassword || newPassword) {
    if (!previousPassword || !newPassword) {
      throw new AppError(
        "Both previous and new passwords are required to change password",
        400,
      );
    }

    const isMatch = await bcrypt.compare(previousPassword, user.password);
    if (!isMatch) {
      throw new AppError("Invalid previous password", 400);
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

  await authDao.save(user);

  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    city: user.city,
    country: user.country,
    preferredLanguage: user.preferredLanguage,
    bio: user.bio,
    picture: user.picture,
    role: session ? session.activeRole : user.role[0],
    roles: user.role,
    teachingStatus: user.teachingStatus,
    isBlocked: user.isBlocked,
    studentWallet: user.studentWallet || 0,
    referralCode: user.referralCode,
  };
};

// 10. Add role
const addRole = async (user, role, meta) => {
  if (!["student", "teacher"].includes(role)) {
    throw new AppError("Role missing or invalid", 400);
  }

  if (user.role.includes(role)) {
    throw new AppError("This role already exists", 400);
  }

  if (role === "teacher") {
    user.role.push(role);
    user.teachingStatus = "pending";
    await authDao.save(user);

    return {
      message: "Teacher role request succesfully send",
      role,
    };
  }

  user.role.push(role);
  await authDao.save(user);

  await sessionsDao.findOneAndUpdate(
    {
      userID: user._id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    },
    { activeRole: role },
  );

  return {
    message: "New role succesfully added",
    role,
  };
};

// 11. Change active role (Student <-> Teacher)
const changeActiveRole = async (user, currentSession, targetRole, meta) => {
  if (!["student", "teacher"].includes(targetRole)) {
    throw new AppError("Role missing or invalid", 400);
  }

  if (user.role.includes("admin") || targetRole === "admin") {
    throw new AppError("Admin role cannot be changed", 403);
  }

  if (!user.role.includes(targetRole)) {
    user.role.push(targetRole);
    if (targetRole === "teacher") {
      user.teachingStatus = "pending";
    }
    await authDao.save(user);
  }

  const rejectionNotice = null;
  if (targetRole === "teacher" && user.teachingStatus === "rejected") {
    throw new AppError(
      "Your application for the teaching role has been rejected by the admin. You can only use student features.",
      403,
    );
  }

  const sessionQuery = {
    userID: user._id,
    revoked: false,
  };
  if (currentSession?._id) {
    sessionQuery._id = currentSession._id;
  }

  let session = await sessionsDao.findOneAndUpdate(
    sessionQuery,
    { activeRole: targetRole },
    { returnDocument: "after" },
  );

  if (!session) {
    session = await sessionsDao.create({
      userID: user._id,
      refreshTokenHash: "placeholder",
      ip: meta.ip || "127.0.0.1",
      userAgent: meta.userAgent || "unknown",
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

  const refreshTokenValue = jwt.sign(
    {
      Id: user._id,
      sessionId: session._id,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
  session.refreshTokenHash = await bcrypt.hash(refreshTokenValue, 10);
  await sessionsDao.save(session);

  return {
    refreshToken: refreshTokenValue,
    cookieOptions: getCookieOptions(),
    payload: {
      message: "Role successfully changed",
      rejectionNotice,
      accessToken,
      refreshToken: refreshTokenValue,
      session,
      user: formatUserPayload(user, targetRole),
    },
  };
};

module.exports = {
  getGoogleAuthUrl,
  handleGoogleCallback,
  register,
  login,
  logout,
  logoutAll,
  refreshToken,
  getMyProfile,
  updateProfile,
  addRole,
  changeActiveRole,
};
