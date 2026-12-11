const { getCookie, isConfigured, verifySession } = require("../lib/admin-auth");

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ authenticated: false });
  }

  if (!isConfigured()) {
    return res.status(503).json({ authenticated: false, configured: false });
  }

  return res.status(200).json({
    authenticated: verifySession(getCookie(req)),
    configured: true
  });
};
