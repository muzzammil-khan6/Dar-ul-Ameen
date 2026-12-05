const inviteDao = require("../dao/inviteDao");
const authDao = require("../dao/authDao");
const { sendInvitationEmail } = require("./email.service");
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
  await authDao.save(user);
  return code;
}

async function getInviteSummary(user) {
  const referralCode = await ensureReferralCode(user);
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
  const inviteLink = `${frontendUrl}/register?ref=${referralCode}`;

  const invites = await inviteDao.findAll(
    { inviter: user._id },
    {
      populate: { path: "joinedUser", select: "fullName picture email" },
      sort: { createdAt: -1 },
    },
  );

  const totalInvited = invites.length;
  const totalJoined = invites.filter(
    (i) => i.status === "joined" || i.status === "rewarded",
  ).length;
  const totalRewarded = invites.filter((i) => i.status === "rewarded").length;
  const totalEarned = totalRewarded * 100;

  const whatsappShareText = `Hey! Join me on Dar-ul-Ameen for 1v1 Classes. Sign up here: ${inviteLink}`;
  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappShareText)}`;

  return {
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
  };
}

async function sendEmailInvite(user, { email, name }) {
  if (!email || !email.trim()) {
    throw new AppError("Email is required", 400);
  }

  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail === user.email.toLowerCase()) {
    throw new AppError("You cannot invite yourself", 400);
  }

  // Check if this person is already registered
  const existingUser = await authDao.findOne({ email: cleanEmail });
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
  let invite = await inviteDao.findOne({
    inviter: user._id,
    invitedEmail: cleanEmail,
  });

  if (!invite) {
    invite = await inviteDao.create({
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

  return {
    message: `Invitation email sent to ${cleanEmail}`,
    invite,
  };
}

async function createPhoneInvite(user, { phone, name }) {
  if (!phone || !phone.trim()) {
    throw new AppError("Phone number is required", 400);
  }

  const cleanPhone = phone.trim();
  const referralCode = await ensureReferralCode(user);
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
  const inviteLink = `${frontendUrl}/register?ref=${referralCode}`;

  let invite = await inviteDao.findOne({
    inviter: user._id,
    invitedPhone: cleanPhone,
  });

  if (!invite) {
    invite = await inviteDao.create({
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

  return {
    message: "Phone invite generated successfully",
    inviteLink,
    shareText,
    whatsappUrl,
    invite,
  };
}

async function validateReferral(refCode) {
  if (!refCode) {
    throw new AppError("Referral code is required", 400);
  }

  const inviter = await authDao.findOne(
    {
      $or: [
        { referralCode: refCode.toUpperCase() },
        { _id: refCode.match(/^[0-9a-fA-F]{24}$/) ? refCode : null },
      ],
      isBlocked: { $ne: true },
    },
    { select: "fullName picture role city country" },
  );

  if (!inviter) {
    throw new AppError("Invalid invite code", 404);
  }

  return {
    valid: true,
    inviter: {
      _id: inviter._id,
      fullName: inviter.fullName,
      picture: inviter.picture,
    },
  };
}

module.exports = {
  getInviteSummary,
  sendEmailInvite,
  createPhoneInvite,
  validateReferral,
};
