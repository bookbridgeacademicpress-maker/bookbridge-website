const MAX_ATTACHMENT_BYTES = 2.5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png"
]);

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Email service is not configured yet. Please try again later." });
  }

  const body = req.body || {};
  if (body.website) {
    return res.status(200).json({ ok: true });
  }

  const fields = body.fields || {};
  const required = ["author-name", "email", "author-phone", "author-location", "book-title", "book-category", "book-summary"];
  for (const name of required) {
    if (!String(fields[name] || "").trim()) {
      return res.status(400).json({ error: "Please complete all required fields." });
    }
  }

  const email = String(fields.email).trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }
  if (fields.consent !== "I agree to be contacted by BookBridge Academic Press regarding this proposal.") {
    return res.status(400).json({ error: "Please confirm the contact consent before submitting." });
  }

  const attachments = Array.isArray(body.attachments) ? body.attachments : [];
  let totalBytes = 0;
  const safeAttachments = [];

  for (const file of attachments) {
    if (!file || typeof file.content !== "string" || typeof file.filename !== "string") continue;
    const contentType = String(file.contentType || "application/octet-stream");
    if (!ALLOWED_TYPES.has(contentType)) {
      return res.status(400).json({ error: "One of the uploaded files has an unsupported file type." });
    }
    const base64 = file.content.replace(/^data:[^,]+,/, "");
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) {
      return res.status(400).json({ error: "An uploaded file could not be read. Please try again." });
    }
    const bytes = Buffer.from(base64, "base64");
    totalBytes += bytes.length;
    if (totalBytes > MAX_ATTACHMENT_BYTES) {
      return res.status(413).json({ error: "Please keep all attachments together under 2.5 MB." });
    }
    const filename = file.filename.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 100);
    safeAttachments.push({ filename, content: bytes.toString("base64") });
  }

  const esc = (value) => String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/\n/g, "<br>");

  const labels = {
    "author-name": "Full name",
    email: "Email address",
    "author-phone": "Mobile / WhatsApp",
    "author-location": "City and country",
    "author-institution": "Institution / organisation",
    "author-designation": "Designation / profession",
    "book-title": "Proposed book title",
    "book-category": "Book category",
    "manuscript-status": "Manuscript status",
    "book-summary": "Book description",
    "target-readers": "Intended readers",
    "page-count": "Approximate page count",
    services: "Requested support",
    "additional-details": "Additional information"
  };

  const rows = Object.entries(labels).map(([key, label]) => {
    const value = key === "services"
      ? (Array.isArray(fields.services) ? fields.services.join(", ") : fields.services || "")
      : fields[key];
    return value ? `<tr><th align="left" style="padding:9px;border-bottom:1px solid #eee;vertical-align:top">${esc(label)}</th><td style="padding:9px;border-bottom:1px solid #eee">${esc(value)}</td></tr>` : "";
  }).join("");

  const title = String(fields["book-title"]).trim().slice(0, 150);
  const payload = {
    from: "BookBridge Academic Press <proposals@bookbridgeap.com>",
    to: ["bookbridgeacademicpress@gmail.com"],
    reply_to: email,
    subject: `New Book Proposal: ${title}`,
    html: `<div style="font-family:Arial,sans-serif;color:#222"><h2>New Book Publishing Proposal</h2><p>A proposal was submitted through the BookBridge Academic Press website.</p><table style="border-collapse:collapse;width:100%">${rows}</table><p style="color:#666;font-size:12px">Submitted through bookbridgeap.com</p></div>`,
    attachments: safeAttachments
  };

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      return res.status(502).json({ error: "The email service could not send your proposal. Please try again later." });
    }
    return res.status(200).json({ ok: true, id: result.id });
  } catch (error) {
    return res.status(502).json({ error: "We could not send your proposal right now. Please try again later." });
  }
};

module.exports.config = {
  api: {
    bodyParser: {
      sizeLimit: "4mb"
    }
  }
};
