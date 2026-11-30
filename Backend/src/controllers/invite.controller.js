const Invite = require("../models/invite.model");
const Auth = require("../models/auth.model");
const { sendInvitationEmail } = require("../services/email.service");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

// Helper to ensure user has a referralCode
async function ensureReferralCode(user) {
  if (user.referralCode) return user.referralCode;
  const cleanName = (user.fullName || "USER")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 4)
    .toUpperCase();
  const code =
    `REF_${cleanName}_${user._id.toString().slice(-4)}`.toUpperCase();
  user.referralCode = code;
  await user.save();
  return code;
}

// GET /api/invites - Get current user's invite summary and list
const getInviteSummary = asyncHandler(async (req, res) => {
  const user = req.user;
  const referralCode = await ensureReferralCode(user);
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
  const inviteLink = `${frontendUrl}/register?ref=${referralCode}`;

  const invites = await Invite.find({ inviter: user._id })
    .populate("joinedUser", "fullName picture email")
    .sort({ createdAt: -1 });

  const totalInvited = invites.length;
  const totalJoined = invites.filter(
    (i) => i.status === "joined" || i.status === "rewarded",
  ).length;
  const totalRewarded = invites.filter((i) => i.status === "rewarded").length;
  const totalEarned = totalRewarded * 100;

  const whatsappShareText = `Hey! Join me on Dar-ul-Ameen for 1v1 Classes. Sign up here: ${inviteLink}`;
  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappShareText)}`;

  return res.status(200).json({
    inviteCode: referralCode,
    inviteLink,
    whatsappUrl,
    whatsappShareText,
    stats: {
      totalInvited,
      totalJoined,
      totalRewarded,
      totalEarned,
    },
    invites,
  });
});

// POST /api/invites/email - Send invite via Email
const sendEmailInvite = asyncHandler(async (req, res) => {
  const user = req.user;
  const { email, name } = req.body;

  if (!email || !email.trim()) {
    throw new AppError("Email is required", 400);
  }

  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail === user.email.toLowerCase()) {
    throw new AppError("You cannot invite yourself", 400);
  }

  // Check if this person is already registered
  const existingUser = await Auth.findOne({ email: cleanEmail });
  if (existingUser) {
    throw new AppError(
      "This email is already registered on Dar-ul-Ameen.",
      400,
    );
  }

  const referralCode = await ensureReferralCode(user);
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
  const inviteLink = `${frontendUrl}/register?ref=${referralCode}`;

  // Create or update invite record
  let invite = await Invite.findOne({
    inviter: user._id,
    invitedEmail: cleanEmail,
  });

  if (!invite) {
    invite = await Invite.create({
      inviter: user._id,
      invitedEmail: cleanEmail,
      invitedName: name ? name.trim() : null,
      inviteCode: referralCode,
      inviteLink,
      status: "pending",
    });
  }

  // Send email using email service
  await sendInvitationEmail(cleanEmail, user.fullName, inviteLink);

  return res.status(200).json({
    message: `Invitation email sent to ${cleanEmail}`,
    invite,
  });
});

// POST /api/invites/phone - Generate phone / manual invite
const createPhoneInvite = asyncHandler(async (req, res) => {
  const user = req.user;
  const { phone, name } = req.body;

  if (!phone || !phone.trim()) {
    throw new AppError("Phone number is required", 400);
  }

  const cleanPhone = phone.trim();
  const referralCode = await ensureReferralCode(user);
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
  const inviteLink = `${frontendUrl}/register?ref=${referralCode}`;

  let invite = await Invite.findOne({
    inviter: user._id,
    invitedPhone: cleanPhone,
  });

  if (!invite) {
    invite = await Invite.create({
      inviter: user._id,
      invitedPhone: cleanPhone,
      invitedName: name ? name.trim() : null,
      inviteCode: referralCode,
      inviteLink,
      status: "pending",
    });
  }

  const shareText = `Hey ${name ? name.trim() : "there"}! Join me on Dar-ul-Ameen for 1v1 Classes. Sign up here: ${inviteLink}`;
  const whatsappUrl = `https://api.whatsapp.com/send?phone=${encodeURIComponent(cleanPhone)}&text=${encodeURIComponent(shareText)}`;

  return res.status(200).json({
    message: "Phone invite generated successfully",
    inviteLink,
    shareText,
    whatsappUrl,
    invite,
  });
});

// GET /api/invites/ref/:refCode - Validate referral code (Public)
const validateReferral = asyncHandler(async (req, res) => {
  const { refCode } = req.params;
  if (!refCode) {
    throw new AppError("Referral code is required", 400);
  }

  const inviter = await Auth.findOne({
    $or: [
      { referralCode: refCode.toUpperCase() },
      { _id: refCode.match(/^[0-9a-fA-F]{24}$/) ? refCode : null },
    ],
    isBlocked: { $ne: true },
  }).select("fullName picture role city country");

  if (!inviter) {
    throw new AppError("Invalid invite code", 404);
  }

  return res.status(200).json({
    valid: true,
    inviter: {
      _id: inviter._id,
      fullName: inviter.fullName,
      picture: inviter.picture,
    },
  });
});

module.exports = {
  getInviteSummary,
  sendEmailInvite,
  createPhoneInvite,
  validateReferral,
};
