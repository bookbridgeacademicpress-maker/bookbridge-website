(() => {
  const form = document.getElementById("book-proposal-form");
  if (!form) return;

  const status = form.querySelector(".proposal-status");
  const submitButton = form.querySelector(".proposal-submit");
  const WHATSAPP_NUMBER = "917013807906";

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const get = (name) => String(data.get(name) || "").trim();
    const services = data.getAll("services").map((item) => String(item));
    const files = Array.from(form.querySelectorAll('input[type="file"]'))
      .flatMap((input) => Array.from(input.files || []));

    const lines = [
      "BOOKBRIDGE ACADEMIC PRESS",
      "NEW BOOK PROPOSAL",
      "",
      "AUTHOR DETAILS",
      "Full name: " + get("author-name"),
      "Email: " + get("email"),
      "Mobile / WhatsApp: " + get("author-phone"),
      "City and country: " + get("author-location"),
      "Institution / organisation: " + (get("author-institution") || "Not provided"),
      "Designation / profession: " + (get("author-designation") || "Not provided"),
      "",
      "BOOK DETAILS",
      "Proposed title: " + get("book-title"),
      "Category: " + get("book-category"),
      "Manuscript status: " + (get("manuscript-status") || "Not provided"),
      "Description: " + get("book-summary"),
      "Intended readers: " + (get("target-readers") || "Not provided"),
      "Approximate page count: " + (get("page-count") || "Not provided"),
      "",
      "SUPPORT REQUIRED",
      services.length ? services.map((item) => "• " + item).join("\n") : "Not specified",
      "",
      "ADDITIONAL INFORMATION",
      get("additional-details") || "None",
      "",
      "SELECTED FILES (PLEASE ATTACH MANUALLY IN WHATSAPP)",
      files.length ? files.map((file) => "• " + file.name).join("\n") : "No files selected",
      "",
      "I agree to be contacted about this publishing proposal."
    ];

    const message = lines.join("\n");
    const whatsappUrl = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message);

    status.classList.remove("is-error");
    status.textContent = "Opening WhatsApp with your proposal details. Please attach any selected files in the WhatsApp chat, then press Send.";
    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  });
})();