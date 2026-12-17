const { getCookie, verifySession, isSameOrigin } = require("../lib/admin-auth");

function respond(res, status, body) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.status(status).json(body);
}

function config() {
  const url = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return url && key ? { url, key } : null;
}

async function supabaseRequest(path, options = {}) {
  const cfg = config();
  if (!cfg) {
    const error = new Error("Supabase is not connected yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel Environment Variables, then redeploy.");
    error.status = 503;
    throw error;
  }
  const response = await fetch(cfg.url + "/rest/v1/" + path, {
    ...options,
    headers: {
      apikey: cfg.key,
      Authorization: "Bearer " + cfg.key,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (_) { data = { message: text }; }
  if (!response.ok) {
    const error = new Error(data?.message || data?.hint || "Supabase request failed.");
    error.status = response.status;
    throw error;
  }
  return data;
}

function validPayload(type, payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
  const required = type === "invoice"
    ? ["customerName", "description", "invoiceDate"]
    : ["authorName", "bookTitle", "publicationDate"];
  return required.every(key => typeof payload[key] === "string" && payload[key].trim().length > 0) &&
    JSON.stringify(payload).length < 30000;
}

module.exports = async function handler(req, res) {
  if (!verifySession(getCookie(req))) {
    return respond(res, 401, { error: "Your admin session has expired. Please sign in again." });
  }

  if (req.method === "GET") {
    try {
      const rows = await supabaseRequest("bookbridge_documents?select=id,document_type,document_number,payload,created_at&order=created_at.desc&limit=100");
      return respond(res, 200, { documents: rows || [] });
    } catch (error) {
      return respond(res, error.status || 500, { error: error.message || "Could not load document history." });
    }
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return respond(res, 405, { error: "Method not allowed." });
  }

  if (!isSameOrigin(req)) return respond(res, 403, { error: "Request origin could not be verified." });

  const { documentType, payload } = req.body || {};
  if (!["invoice", "certificate"].includes(documentType) || !validPayload(documentType, payload)) {
    return respond(res, 400, { error: "Please complete the required document details and try again." });
  }

  try {
    const rows = await supabaseRequest("bookbridge_documents?select=id,document_type,document_number,payload,created_at", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ document_type: documentType, payload })
    });
    return respond(res, 201, { document: Array.isArray(rows) ? rows[0] : rows });
  } catch (error) {
    return respond(res, error.status || 500, { error: error.message || "Could not save this document." });
  }
};
