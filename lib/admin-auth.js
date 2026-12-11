const crypto = require("node:crypto");

const COOKIE_NAME = "bb_admin_session";
const SESSION_TTL_SECONDS = 8 * 60 * 60;

function safeEqual(a, b) {
  const left = Buffer.from(String(a || ""), "utf8");
  const right = Buffer.from(String(b || ""), "utf8");
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function getSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("ADMIN_SESSION_SECRET must contain at least 32 characters.");
  }
  return secret;
}

function sign(value) {
  return crypto.createHmac("sha256", getSecret()).update(value).digest("base64url");
}

function createSession() {
  const payload = Buffer.from(
    JSON.stringify({ issuedAt: Date.now(), nonce: crypto.randomBytes(16).toString("hex") })
  ).toString("base64url");
  return payload + "." + sign(payload);
}

function verifySession(token) {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [payload, signature] = parts;
  if (!safeEqual(sign(payload), signature)) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const age = Date.now() - Number(data.issuedAt);
    return Number.isFinite(age) && age >= 0 && age <= SESSION_TTL_SECONDS * 1000;
  } catch {
    return false;
  }
}

function getCookie(req) {
  const header = req.headers.cookie || "";
  const entry = header.split(";").map(part => part.trim())
    .find(part => part.startsWith(COOKIE_NAME + "="));
  if (!entry) return "";
  try {
    return decodeURIComponent(entry.slice(COOKIE_NAME.length + 1));
  } catch {
    return "";
  }
}

function setSessionCookie(res, token) {
  res.setHeader("Set-Cookie",
    COOKIE_NAME + "=" + encodeURIComponent(token) +
    "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + SESSION_TTL_SECONDS);
}

function clearSessionCookie(res) {
  res.setHeader("Set-Cookie",
    COOKIE_NAME + "=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host) return false;
  try {
    return new URL(origin).host.toLowerCase() === String(host).toLowerCase();
  } catch {
    return false;
  }
}

function isConfigured() {
  return Boolean(
    process.env.ADMIN_USERNAME &&
    process.env.ADMIN_PASSWORD &&
    process.env.ADMIN_SESSION_SECRET &&
    process.env.ADMIN_SESSION_SECRET.length >= 32
  );
}

module.exports = {
  COOKIE_NAME,
  clearSessionCookie,
  createSession,
  getCookie,
  isConfigured,
  isSameOrigin,
  safeEqual,
  setSessionCookie,
  verifySession
};
