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
    <a class="details-link" href="/book.html?id=${encodeURIComponent(book.id)}">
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

// Creates the enlarged image viewer.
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
      background: rgba(8, 15, 29, 0.94);
      z-index: 99999;
      align-items: center;
      justify-content: center;
    }

    #preview-lightbox[open] {
      display: flex;
    }

    #preview-lightbox img {
      display: block;
      max-width: 92vw;
      max-height: 88vh;
      width: auto;
      height: auto;
      object-fit: contain;
      border-radius: 5px;
      box-shadow: 0 15px 50px rgba(0,0,0,0.4);
    }

    #preview-lightbox .lightbox-close {
      position: fixed;
      top: 18px;
      right: 25px;
      width: 44px;
      height: 44px;
      border: 1px solid rgba(255,255,255,0.6);
      border-radius: 50%;
      background: #f4ead5;
      color: #10213a;
      font-size: 30px;
      line-height: 1;
      cursor: pointer;
      z-index: 2;
    }

    #preview-lightbox .lightbox-close:hover {
      background: #c9a45c;
    }

    .preview-image {
      cursor: zoom-in;
    }

    .preview-image:focus-visible {
      outline: 3px solid #c9a45c;
      outline-offset: 4px;
    }

    @media (max-width: 600px) {
      #preview-lightbox {
        padding: 15px;
      }

      #preview-lightbox img {
        max-width: 96vw;
        max-height: 82vh;
      }

      #preview-lightbox .lightbox-close {
        top: 12px;
        right: 12px;
      }
    }
  `;
  document.head.appendChild(style);

  const dialog = document.createElement("dialog");
  dialog.id = "preview-lightbox";
  dialog.setAttribute("aria-label", "Enlarged book preview");

  dialog.innerHTML = `
    <button class="lightbox-close" type="button"
      aria-label="Close image viewer">&times;</button>
    <img src="" alt="Enlarged book preview">
  `;

  document.body.appendChild(dialog);

  const closeButton = dialog.querySelector(".lightbox-close");

  closeButton.addEventListener("click", () => dialog.close());

  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && dialog.open) {
      dialog.close();
    }
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".nav");

  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
  }

  document.querySelectorAll("[data-year]").forEach(x => {
    x.textContent = new Date().getFullYear();
  });

  const books = await loadBooks();

  const featured = document.getElementById("featured-books");

  if (featured) {
    featured.innerHTML = books.slice(0, 3).map(cardMarkup).join("");
  }

  const all = document.getElementById("all-books");
  const search = document.getElementById("book-search");
  const count = document.getElementById("book-count");

  if (all) {
    const render = () => {
      const q = (search?.value || "").toLowerCase().trim();

      const filtered = books.filter(b =>
        [b.title, b.authors, b.isbn].join(" ").toLowerCase().includes(q)
      );

      all.innerHTML = filtered.length
        ? filtered.map(cardMarkup).join("")
        : '<div class="empty-state">No books match your search. Try another title, author or ISBN.</div>';

      if (count) {
        count.textContent = `${filtered.length} ${filtered.length === 1 ? "title" : "titles"}`;
      }
    };

    render();
    search?.addEventListener("input", render);
  }

  const detail = document.getElementById("book-detail");

  if (detail) {
    const id = new URLSearchParams(location.search).get("id");
    const b = books.find(x => x.id === id);

    if (!b) {
      detail.innerHTML = '<div class="empty-state">Book not found. <a href="/books.html">Return to the catalogue.</a></div>';
    } else {
      const previews = (b.previews || []).map(src =>
        `<img class="preview-image"
          src="${escapeHtml(src)}"
          alt="Preview page from ${escapeHtml(b.title)}"
          loading="lazy"
          tabindex="0"
          role="button"
          aria-label="Enlarge preview page from ${escapeHtml(b.title)}">`
      ).join("");

      const amazon = b.amazon
        ? `<a class="btn btn-gold" href="${escapeHtml(b.amazon)}" target="_blank" rel="noopener">Buy on Amazon</a>`
        : `<a class="btn btn-gold" href="https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hello BookBridge, I would like to enquire about " + b.title)}" target="_blank" rel="noopener">Enquire on WhatsApp</a>`;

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
            <p class="detail-description">${escapeHtml(b.description).replace(/\n/g, "<br>")}</p>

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

            ${amazon}
          </div>
        </div>
      `;

      createLightbox();

      // Open the enlarged preview when an image is clicked.
      const lightbox = document.getElementById("preview-lightbox");
      const lightboxImage = lightbox.querySelector("img");

      detail.addEventListener("click", event => {
        const preview = event.target.closest(".preview-image");
        if (!preview) return;

        lightboxImage.src = preview.src;
        lightboxImage.alt = preview.alt;
        lightbox.showModal();
      });

      // Also supports Enter and Space on the keyboard.
      detail.addEventListener("keydown", event => {
        const preview = event.target.closest(".preview-image");

        if (preview && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          lightboxImage.src = preview.src;
          lightboxImage.alt = preview.alt;
          lightbox.showModal();
        }
      });
    }
  }
});
