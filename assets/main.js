const WHATSAPP_NUMBER = "917013807906";

const escapeHtml = (s = "") =>
  String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

function coverMarkup(book) {
  return `<div class="book-cover">
    <img src="${escapeHtml(book.cover)}"
      alt="Cover of ${escapeHtml(book.title)}"
      loading="lazy"
      onerror="this.style.display='none';this.parentElement.innerHTML='<div class=&quot;cover-missing&quot;>${escapeHtml(book.title)}</div>'">
  </div>`;
}

function cardMarkup(book) {
  return `<article class="book-card">
    ${coverMarkup(book)}
    <h3>${escapeHtml(book.title)}</h3>
    <p class="book-authors">${escapeHtml(book.authors)}</p>
    <div class="book-meta">
      <span>${escapeHtml(book.pages)} pages</span>
      <span class="book-price">${escapeHtml(book.price)}</span>
    </div>
    <a class="details-link" href="/books/${encodeURIComponent(book.id)}/">
      VIEW BOOK DETAILS ↗
    </a>
  </article>`;
}

async function loadBooks() {
  try {
    const r = await fetch("/books.json");
    if (!r.ok) throw new Error("Catalogue unavailable");
    return await r.json();
  } catch (e) {
    return [];
  }
}

// Creates the enlarged image viewer with navigation controls.
function createLightbox() {
  if (document.getElementById("preview-lightbox")) return;

  const style = document.createElement("style");
  style.textContent = `
    #preview-lightbox {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      max-width: none;
      max-height: none;
      border: 0;
      padding: 30px;
      background: rgba(8, 15, 29, 0.96);
      z-index: 99999;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }

    #preview-lightbox[open] {
      display: flex;
    }

    #preview-lightbox .lightbox-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 14px;
      max-width: 100%;
      max-height: 100%;
    }

    #preview-lightbox img {
      display: block;
      max-width: min(82vw, 1100px);
      max-height: 82vh;
      width: auto;
      height: auto;
      object-fit: contain;
      border-radius: 5px;
      box-shadow: 0 15px 50px rgba(0,0,0,0.4);
      user-select: none;
      -webkit-user-drag: none;
    }

    #preview-lightbox .lightbox-close,
    #preview-lightbox .lightbox-nav {
      position: fixed;
      display: grid;
      place-items: center;
      border: 1px solid rgba(255,255,255,0.65);
      border-radius: 50%;
      background: #f4ead5;
      color: #10213a;
      cursor: pointer;
      z-index: 2;
      transition: background .2s ease, transform .2s ease;
    }

    #preview-lightbox .lightbox-close {
      top: 18px;
      right: 25px;
      width: 44px;
      height: 44px;
      font-size: 30px;
      line-height: 1;
    }

    #preview-lightbox .lightbox-nav {
      top: 50%;
      width: 48px;
      height: 48px;
      font-size: 32px;
      line-height: 1;
      transform: translateY(-50%);
    }

    #preview-lightbox .lightbox-prev { left: 22px; }
    #preview-lightbox .lightbox-next { right: 22px; }

    #preview-lightbox .lightbox-close:hover,
    #preview-lightbox .lightbox-nav:hover {
      background: #c9a45c;
    }

    #preview-lightbox .lightbox-nav:disabled {
      opacity: .28;
      cursor: not-allowed;
    }

    #preview-lightbox .lightbox-counter {
      color: #f4ead5;
      font: 500 14px/1.4 Arial, sans-serif;
      letter-spacing: .08em;
      text-align: center;
    }

    .preview-image {
      cursor: zoom-in;
    }

    .preview-image:focus-visible {
      outline: 3px solid #c9a45c;
      outline-offset: 4px;
    }

    @media (max-width: 600px) {
      #preview-lightbox { padding: 60px 12px 22px; }

      #preview-lightbox img {
        max-width: 94vw;
        max-height: 74vh;
      }

      #preview-lightbox .lightbox-close {
        top: 10px;
        right: 10px;
        width: 40px;
        height: 40px;
      }

      #preview-lightbox .lightbox-nav {
        top: auto;
        bottom: 12px;
        width: 42px;
        height: 42px;
        font-size: 28px;
        transform: none;
      }

      #preview-lightbox .lightbox-prev { left: 18px; }
      #preview-lightbox .lightbox-next { right: 18px; }

      #preview-lightbox .lightbox-counter {
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%);
      }
    }
  `;
  document.head.appendChild(style);

  const dialog = document.createElement("dialog");
  dialog.id = "preview-lightbox";
  dialog.setAttribute("aria-label", "Book preview image viewer");

  dialog.innerHTML = `
    <button class="lightbox-close" type="button" aria-label="Close image viewer">&times;</button>
    <button class="lightbox-nav lightbox-prev" type="button" aria-label="Previous preview">&#8249;</button>
    <div class="lightbox-content">
      <img src="" alt="Enlarged book preview">
      <div class="lightbox-counter" aria-live="polite">1 / 1</div>
    </div>
    <button class="lightbox-nav lightbox-next" type="button" aria-label="Next preview">&#8250;</button>
  `;

  document.body.appendChild(dialog);

  // Close with the X button or by clicking the dark backdrop.
  dialog.querySelector(".lightbox-close").addEventListener("click", () => {
    if (dialog.open) dialog.close();
  });

  dialog.addEventListener("click", event => {
    if (event.target === dialog && dialog.open) dialog.close();
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".nav");

  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && nav.classList.contains("open")) {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "Open navigation");
        toggle.focus();
      }
    });
  }

  document.querySelectorAll("[data-year]").forEach(x => {
    x.textContent = new Date().getFullYear();
  });

  const books = (await loadBooks()).filter(book => book.status !== "draft");


  const featured = document.getElementById("featured-books");

  if (featured) {
    featured.innerHTML = books.slice(0, 4).map(cardMarkup).join("");
  }

  const all = document.getElementById("all-books");
  const search = document.getElementById("book-search");
  const count = document.getElementById("book-count");
  const category = document.getElementById("book-category");

  if (all) {
    const render = () => {
      const q = (search?.value || "").toLowerCase().trim();
      const selectedCategory = category?.value || "all";

      const filtered = books.filter(b => {
        const matchesSearch = [b.title, b.authors, b.isbn]
          .join(" ")
          .toLowerCase()
          .includes(q);
        const matchesCategory = selectedCategory === "all" || b.category === selectedCategory;
        return matchesSearch && matchesCategory;
      });

      all.innerHTML = filtered.length
        ? filtered.map(cardMarkup).join("")
        : '<div class="empty-state">No books match your search. Try another title, author or ISBN.</div>';

      if (count) {
        count.textContent = `${filtered.length} ${filtered.length === 1 ? "title" : "titles"}`;
      }
    };

    render();
    search?.addEventListener("input", render);
    category?.addEventListener("change", render);
  }

  const detail = document.getElementById("book-detail");

  if (detail) {
    const id = detail.dataset.bookId || new URLSearchParams(location.search).get("id");
    const b = books.find(x => x.id === id);

    if (!b) {
      detail.innerHTML = '<div class="empty-state">Book not found. <a href="/books.html">Return to the catalogue.</a></div>';
    } else {
      // Give each catalogue detail URL its own search metadata and Book structured data.
      const pageUrl = `https://www.bookbridgeap.com/books/${encodeURIComponent(b.id)}/`;
      const sourceDescription = String(b.description || "");
      const fullDescription = (sourceDescription.includes("Add or replace this description")
        ? `Explore ${b.title}, a pharmacy learning resource published by ${b.publisher || "BookBridge Academic Press"}.`
        : sourceDescription || `Explore ${b.title} from ${b.publisher || "BookBridge Academic Press"}.`)
        .replace(/\s+/g, " ")
        .trim();
      const cleanDescription = fullDescription.length > 160
        ? `${fullDescription.slice(0, 157).replace(/\s+\S*$/, "").trim()}…`
        : fullDescription;
      const setMeta = (name, content, attribute = "name") => {
        let element = document.head.querySelector(`meta[${attribute}="${name}"]`);
        if (!element) {
          element = document.createElement("meta");
          element.setAttribute(attribute, name);
          document.head.appendChild(element);
        }
        element.setAttribute("content", content);
      };

      document.title = `${b.title} | BookBridge Academic Press`;
      setMeta("description", cleanDescription);
      setMeta("og:type", "book", "property");
      setMeta("og:title", document.title, "property");
      setMeta("og:description", cleanDescription, "property");
      setMeta("og:url", pageUrl, "property");
      setMeta("og:image", new URL(b.cover, location.origin).href, "property");
      setMeta("twitter:card", "summary_large_image");
      setMeta("twitter:title", document.title);
      setMeta("twitter:description", cleanDescription);

      let canonical = document.head.querySelector('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement("link");
        canonical.rel = "canonical";
        document.head.appendChild(canonical);
      }
      canonical.href = pageUrl;

      const bookSchema = {
        "@context": "https://schema.org",
        "@type": "Book",
        "name": b.title,
        "author": b.authors,
        "publisher": { "@type": "Organization", "name": b.publisher || "BookBridge Academic Press" },
        "inLanguage": b.language || "English",
        "numberOfPages": b.pages ? Number.parseInt(b.pages, 10) : undefined,
        "isbn": b.isbn || undefined,
        "image": new URL(b.cover, location.origin).href,
        "description": cleanDescription,
        "url": pageUrl
      };
      Object.keys(bookSchema).forEach(key => bookSchema[key] === undefined && delete bookSchema[key]);
      let schemaScript = document.getElementById("book-structured-data");
      if (!schemaScript) {
        schemaScript = document.createElement("script");
        schemaScript.id = "book-structured-data";
        schemaScript.type = "application/ld+json";
        document.head.appendChild(schemaScript);
      }
      schemaScript.textContent = JSON.stringify(bookSchema);

      const previews = (b.previews || []).map(src =>
        `<img class="preview-image"
          src="${escapeHtml(src)}"
          alt="Preview page from ${escapeHtml(b.title)}"
          loading="lazy"
          tabindex="0"
          role="button"
          aria-label="Enlarge preview page from ${escapeHtml(b.title)}">`
      ).join("");

      const enquiryUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hello BookBridge, I would like to enquire about " + b.title)}`;
      const whatsappIcon = `<svg class="whatsapp-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20.52 3.48A11.86 11.86 0 0 0 12.08 0C5.5 0 .15 5.35.15 11.93c0 2.1.55 4.15 1.6 5.96L0 24l6.27-1.64a11.9 11.9 0 0 0 5.8 1.48h.01c6.58 0 11.93-5.35 11.93-11.93 0-3.19-1.24-6.19-3.49-8.43ZM12.08 21.8a9.9 9.9 0 0 1-5.05-1.38l-.36-.21-3.72.98.99-3.63-.24-.37a9.88 9.88 0 0 1-1.52-5.26c0-5.47 4.45-9.92 9.92-9.92a9.86 9.86 0 0 1 7.02 2.91 9.86 9.86 0 0 1 2.9 7.02c0 5.47-4.45 9.92-9.94 9.92Zm5.45-7.43c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.47-.89-.79-1.49-1.76-1.66-2.06-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.48-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.49s1.07 2.89 1.22 3.09c.15.2 2.1 3.2 5.09 4.49.71.31 1.27.5 1.7.64.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z"/></svg>`;
      const primaryAction = b.amazon
        ? `<a class="btn btn-gold" href="${escapeHtml(b.amazon)}" target="_blank" rel="noopener">Buy on Amazon</a>`
        : `<a class="btn btn-gold whatsapp-action" href="${enquiryUrl}" target="_blank" rel="noopener">${whatsappIcon}<span>Enquire on WhatsApp</span></a>`;
      const whatsappAction = b.amazon
        ? `<a class="btn btn-light detail-whatsapp whatsapp-action" href="${enquiryUrl}" target="_blank" rel="noopener">${whatsappIcon}<span>Ask About This Book</span></a>`
        : "";

      detail.innerHTML = `
        <div class="detail-layout">
          <div>
            ${coverMarkup(b)}
            ${previews ? `<div class="preview-gallery">${previews}</div>` : ""}
          </div>

          <div>
            <p class="eyebrow">BOOK DETAILS</p>
            <h1 class="detail-title">${escapeHtml(b.title)}</h1>
            <p class="detail-authors">${escapeHtml(b.authors)}</p>
            <p class="detail-description">${escapeHtml(b.description).replace(/\\n/g, "<br>")}</p>

            <dl class="spec-list">
              ${[
                ["Price", b.price],
                ["Language", b.language],
                ["Pages", b.pages],
                ["ISBN", b.isbn],
                ["Publisher", b.publisher],
                ["Published", b.published]
              ].map(([k, v]) => `
                <div>
                  <dt>${k}</dt>
                  <dd>${escapeHtml(v || "—")}</dd>
                </div>
              `).join("")}
            </dl>

            <div class="detail-actions">
              ${primaryAction}
              ${whatsappAction}
            </div>
          </div>
        </div>
      `;

      const relatedBooks = books.filter(book => book.id !== b.id).slice(0, 3);
      if (relatedBooks.length) {
        detail.insertAdjacentHTML("beforeend", `
          <section class="related-books" aria-labelledby="related-books-title">
            <div class="section-heading">
              <div>
                <p class="eyebrow">CONTINUE EXPLORING</p>
                <h2 id="related-books-title">Related Books</h2>
              </div>
              <a class="text-link" href="/books.html">View All Books <span>→</span></a>
            </div>
            <div class="book-grid book-grid-wide">
              ${relatedBooks.map(cardMarkup).join("")}
            </div>
          </section>
        `);
      }

      const detailStyle = document.createElement("style");
      detailStyle.textContent = `
        .whatsapp-action { display:inline-flex; align-items:center; justify-content:center; gap:9px; background:#25D366 !important; color:#FFFFFF !important; border:1px solid #25D366 !important; }
        .whatsapp-action:hover { background:#1DA851 !important; border-color:#1DA851 !important; color:#FFFFFF !important; }
        .whatsapp-icon { width:19px; height:19px; flex:0 0 19px; color:#FFFFFF; }
        .detail-actions { display:flex; flex-wrap:wrap; gap:12px; margin-top:8px; }
        .detail-actions .btn { min-width:190px; }
        .detail-actions .detail-whatsapp { border:1px solid var(--gold); }
        .related-books { margin-top:76px; padding-top:48px; border-top:1px solid var(--line); }
        .related-books .section-heading { align-items:end; }
        .related-books .section-heading h2 { font:600 clamp(28px,3vw,38px)/1.2 "Playfair Display",serif; color:var(--navy); margin:0; }
        .related-books .section-heading .eyebrow { margin-bottom:10px; }
        @media(max-width:600px) {
          .detail-actions { flex-direction:column; }
          .detail-actions .btn { width:100%; }
          .related-books { margin-top:52px; padding-top:35px; }
          .related-books .section-heading { align-items:flex-start; flex-direction:column; }
        }
      `;
      document.head.appendChild(detailStyle);

      createLightbox();

      const lightbox = document.getElementById("preview-lightbox");
      const lightboxImage = lightbox.querySelector("img");
      const counter = lightbox.querySelector(".lightbox-counter");
      const previousButton = lightbox.querySelector(".lightbox-prev");
      const nextButton = lightbox.querySelector(".lightbox-next");
      const previewImages = Array.from(detail.querySelectorAll(".preview-image"));
      let activePreviewIndex = 0;
      let touchStartX = 0;

      const showPreview = index => {
        if (!previewImages.length) return;

        activePreviewIndex = Math.max(0, Math.min(index, previewImages.length - 1));
        const preview = previewImages[activePreviewIndex];

        lightboxImage.src = preview.src;
        lightboxImage.alt = preview.alt;
        counter.textContent = `${activePreviewIndex + 1} / ${previewImages.length}`;

        previousButton.disabled = activePreviewIndex === 0;
        nextButton.disabled = activePreviewIndex === previewImages.length - 1;
      };

      const openPreview = index => {
        showPreview(index);
        if (!lightbox.open) lightbox.showModal();
      };

      previousButton.addEventListener("click", () => {
        if (activePreviewIndex > 0) showPreview(activePreviewIndex - 1);
      });

      nextButton.addEventListener("click", () => {
        if (activePreviewIndex < previewImages.length - 1) showPreview(activePreviewIndex + 1);
      });

      // Open a preview image when it is clicked.
      detail.addEventListener("click", event => {
        const preview = event.target.closest(".preview-image");
        if (!preview) return;
        openPreview(previewImages.indexOf(preview));
      });

      // Also supports Enter and Space on preview thumbnails.
      detail.addEventListener("keydown", event => {
        const preview = event.target.closest(".preview-image");

        if (preview && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          openPreview(previewImages.indexOf(preview));
        }
      });

      // Keyboard navigation while the viewer is open.
      lightbox.addEventListener("keydown", event => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          if (activePreviewIndex > 0) showPreview(activePreviewIndex - 1);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          if (activePreviewIndex < previewImages.length - 1) showPreview(activePreviewIndex + 1);
        }
      });

      // Swipe left/right to change preview on touch screens.
      lightbox.addEventListener("touchstart", event => {
        touchStartX = event.changedTouches[0].screenX;
      }, { passive: true });

      lightbox.addEventListener("touchend", event => {
        const touchEndX = event.changedTouches[0].screenX;
        const swipeDistance = touchEndX - touchStartX;

        if (Math.abs(swipeDistance) < 45) return;

        if (swipeDistance < 0 && activePreviewIndex < previewImages.length - 1) {
          showPreview(activePreviewIndex + 1);
        } else if (swipeDistance > 0 && activePreviewIndex > 0) {
          showPreview(activePreviewIndex - 1);
        }
      }, { passive: true });
    }
  }
});
