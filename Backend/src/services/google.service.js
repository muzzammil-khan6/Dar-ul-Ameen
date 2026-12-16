const { google } = require("googleapis");
const AppError = require("../utils/AppError");
const jwt = require("jsonwebtoken");

const getOAuth2Client = () => {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI,
  );
};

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

  const redirectUrl = `${process.env.FRONTEND_URL}/google-callback?tempToken=${encodeURIComponent(
    tempToken,
  )}&email=${encodeURIComponent(data.email)}&name=${encodeURIComponent(
    data.name || "",
  )}&picture=${encodeURIComponent(data.picture || "")}`;

  return { role, data, tokens, tempToken, redirectUrl };
};

module.exports = {
  getGoogleAuthUrl,
  handleGoogleCallback,
};
