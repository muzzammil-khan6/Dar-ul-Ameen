const inviteService = require("../services/invite.service");
const asyncHandler = require("../utils/asyncHandler");

// GET /api/invites - Get current user's invite summary and list
const getInviteSummary = asyncHandler(async (req, res) => {
  const data = await inviteService.getInviteSummary(req.user);
  return res.status(200).json(data);
});

// POST /api/invites/email - Send invite via Email
const sendEmailInvite = asyncHandler(async (req, res) => {
  const data = await inviteService.sendEmailInvite(req.user, req.body);
  return res.status(200).json(data);
});

// POST /api/invites/phone - Generate phone / manual invite
const createPhoneInvite = asyncHandler(async (req, res) => {
  const data = await inviteService.createPhoneInvite(req.user, req.body);
  return res.status(200).json(data);
});

// GET /api/invites/ref/:refCode - Validate referral code (Public)
const validateReferral = asyncHandler(async (req, res) => {
  const data = await inviteService.validateReferral(req.params.refCode);
  return res.status(200).json(data);
});

module.exports = {
  getInviteSummary,
  sendEmailInvite,
  createPhoneInvite,
  validateReferral,
};
