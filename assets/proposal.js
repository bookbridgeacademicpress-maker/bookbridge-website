(() => {
  const form = document.getElementById("book-proposal-form");
  if (!form) return;

  const status = form.querySelector(".proposal-status");
  const submitButton = form.querySelector(".proposal-submit");
  const MAX_TOTAL_FILE_BYTES = 2.5 * 1024 * 1024;

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        resolve(result.includes(",") ? result.split(",")[1] : result);
      };
      reader.onerror = () => reject(new Error("A selected file could not be read."));
      reader.readAsDataURL(file);
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const fileInputs = Array.from(form.querySelectorAll('input[type="file"]'));
    const files = fileInputs.flatMap((input) => Array.from(input.files || []));
    const totalBytes = files.reduce((sum, file) => sum + file.size, 0);

    if (totalBytes > MAX_TOTAL_FILE_BYTES) {
      status.textContent = "Please keep all attachments together under 2.5 MB.";
      status.classList.add("is-error");
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Submitting…";
    status.classList.remove("is-error");
    status.textContent = "Sending your proposal securely. Please keep this page open.";

    try {
      const formData = new FormData(form);
      const fields = {};
      for (const [key, value] of formData.entries()) {
        if (value instanceof File) continue;
        if (key === "services") {
          fields.services = fields.services || [];
          fields.services.push(value);
        } else {
          fields[key] = value;
        }
      }

      const attachments = await Promise.all(files.map(async (file) => ({
        filename: file.name,
        contentType: file.type,
        content: await fileToBase64(file)
      })));

      const response = await fetch("/api/submit-proposal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields, attachments })
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.ok) {
        throw new Error(result.error || "Your proposal could not be sent. Please try again.");
      }

      form.reset();
      status.textContent = "Thank you. Your proposal has been submitted successfully to BookBridge Academic Press. We will review your enquiry and contact you.";
      status.classList.remove("is-error");
    } catch (error) {
      status.textContent = error.message || "Something went wrong. Please try again.";
      status.classList.add("is-error");
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Submit Book Proposal";
    }
  });
})();
