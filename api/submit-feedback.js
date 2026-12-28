const MAX_NAME = 80;
const MAX_MESSAGE = 1500;
const ALLOWED_TYPES = new Set(["Review", "Feedback", "Suggestion"]);

function respond(res, status, body) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.status(status).json(body);
}

function supabaseConfig() {
  const url = (process.env.SUPABASE_URL || "").replace(/\\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return url && key ? { url, key } : null;
}

async function supabaseRequest(path, options = {}) {
  const cfg = supabaseConfig();
  if (!cfg) {
    const error = new Error("Feedback storage is not configured. Please contact BookBridge.");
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
  const body = await response.text();
  let data = null;
  try { data = body ? JSON.parse(body) : null; } catch (_) { data = null; }
  if (!response.ok) {
    const error = new Error("Feedback storage could not complete the request.");
    error.status = response.status;
    throw error;
  }
  return data;
}

module.exports = async function handler(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method === "GET") {
    try {
      const rows = await supabaseRequest(
        "bookbridge_feedback?select=id,name,feedback_type,message,created_at&status=eq.published&order=created_at.desc&limit=30"
      );
      return respond(res, 200, { reviews: rows || [] });
    } catch (error) {
      return respond(res, error.status || 500, { error: error.message || "Could not load feedback." });
    }
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return respond(res, 405, { error: "Method not allowed." });
  }

  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return respond(res, 403, { error: "Request origin could not be verified." });
      }
    } catch (_) {
      return respond(res, 403, { error: "Request origin could not be verified." });
    }
  }

  const body = req.body || {};
  if (String(body.website || "").trim()) {
    return respond(res, 200, { ok: true });
  }

  const name = String(body.name || "").trim();
  const type = String(body.type || "").trim();
  const message = String(body.message || "").trim();
  if (!ALLOWED_TYPES.has(type)) {
    return respond(res, 400, { error: "Please select Review, Feedback or Suggestion." });
  }
  if (!message || message.length < 5 || message.length > MAX_MESSAGE) {
    return respond(res, 400, { error: "Please enter a message between 5 and 1,500 characters." });
  }
  if (name.length > MAX_NAME) {
    return respond(res, 400, { error: "Please keep your name under 80 characters." });
  }

  try {
    const rows = await supabaseRequest("bookbridge_feedback?select=id", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        name: name || "Visitor",
        feedback_type: type,
        message,
        status: "published"
      })
    });
    return respond(res, 201, { ok: true, id: Array.isArray(rows) ? rows[0]?.id : rows?.id });
  } catch (error) {
    return respond(res, error.status || 500, { error: error.message || "Your feedback could not be saved." });
  }
};

module.exports.config = {
  api: {
    bodyParser: {
      sizeLimit: "16kb"
    }
  }
};
