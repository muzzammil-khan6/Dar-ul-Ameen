const generateReferralCode = (fullName = "USER") => {
  const cleanName = fullName
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 4)
    .toUpperCase();
  return `REF_${cleanName}_${Math.floor(1000 + Math.random() * 9000)}`;
};

const normalizeReferralCode = (ref, referralCode, queryRef) => {
  return (ref || referralCode || queryRef || "")
    .toString()
    .trim()
    .toUpperCase();
};

module.exports = {
  generateReferralCode,
  normalizeReferralCode,
};
