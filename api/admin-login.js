const {
  createSession,
  isConfigured,
  isSameOrigin,
  safeEqual,
  setSessionCookie
} = require("../lib/admin-auth");

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  if (!isSameOrigin(req)) {
    return res.status(403).json({ error: "Request origin could not be verified." });
  }

  if (!isConfigured()) {
    return res.status(503).json({ error: "Admin login is not configured yet. Complete the Vercel environment settings first." });
  }

  const username = typeof req.body?.username === "string" ? req.body.username : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  const usernameOK = safeEqual(username, process.env.ADMIN_USERNAME);
  const passwordOK = safeEqual(password, process.env.ADMIN_PASSWORD);

  if (!usernameOK || !passwordOK) {
    return res.status(401).json({ error: "Incorrect username or password." });
  }

  setSessionCookie(res, createSession());
  return res.status(200).json({ ok: true });
};
