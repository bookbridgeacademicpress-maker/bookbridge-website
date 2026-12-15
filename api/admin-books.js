const { getCookie, verifySession, isSameOrigin } = require("../lib/admin-auth");
const { readBooks, writeFile } = require("../lib/admin-github");

module.exports.config = {
  api: { bodyParser: { sizeLimit: "10mb" } }
};

function sendError(res, error) {
  const status = error.status === 404 ? 404 : error.status === 409 ? 409 : 400;
  const message = error.status === 401 || error.status === 403
    ? "GitHub rejected the repository access. Check the token permissions."
    : error.message || "The catalogue could not be updated.";
  return res.status(status).json({ error: message });
}

function validBook(book) {
  return book && typeof book === "object" &&
    typeof book.id === "string" && /^[a-z0-9-]{2,80}$/.test(book.id) &&
    typeof book.title === "string" && book.title.trim().length > 0 &&
    typeof book.authors === "string" && book.authors.trim().length > 0 &&
    ["published", "draft"].includes(book.status);
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (!verifySession(getCookie(req))) {
    return res.status(401).json({ error: "Your session has expired. Please sign in again." });
  }

  if (req.method === "GET") {
    try {
      const { books } = await readBooks();
      return res.status(200).json({ books });
    } catch (error) {
      return sendError(res, error);
    }
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  if (!isSameOrigin(req)) {
    return res.status(403).json({ error: "Request origin could not be verified." });
  }

  try {
    const body = req.body || {};
    const { books: currentBooks, sha } = await readBooks();

    if (body.action === "delete") {
      const id = String(body.id || "");
      const nextBooks = currentBooks.filter(book => book.id !== id);
      if (nextBooks.length === currentBooks.length) {
        return res.status(404).json({ error: "That book was not found." });
      }
      await writeFile("books.json", JSON.stringify(nextBooks, null, 2) + "\n",
        "Remove book " + id + " from catalogue", sha);
      return res.status(200).json({ ok: true, books: nextBooks });
    }

    if (body.action !== "save" || !validBook(body.book)) {
      return res.status(400).json({ error: "Please provide a valid book title, author and publication status." });
    }

    const book = { ...body.book };
    const originalId = typeof body.originalId === "string" ? body.originalId : "";
    let existingIndex = -1;

    if (originalId) {
      existingIndex = currentBooks.findIndex(item => item.id === originalId);
      if (existingIndex < 0) {
        return res.status(404).json({ error: "The original book could not be found. Reload the catalogue and try again." });
      }
      if (book.id !== originalId) {
        return res.status(400).json({ error: "A book ID cannot be changed while editing." });
      }
    } else if (currentBooks.some(item => item.id === book.id)) {
      return res.status(409).json({ error: "That Book ID is already in use. Please choose a different ID." });
    }

    if (body.image) {
      const image = body.image;
      const allowedTypes = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp"
      };
      if (!allowedTypes[image.type] || typeof image.data !== "string") {
        return res.status(400).json({ error: "Cover must be a JPG, PNG or WebP image." });
      }
      const base64 = image.data.replace(/^data:image\/(jpeg|png|webp);base64,/, "");
      if (!/^[A-Za-z0-9+/]+=*$/.test(base64) || base64.length > 2800000) {
        return res.status(400).json({ error: "Cover image is too large. Please use an image under 2 MB." });
      }
      const bytes = Buffer.from(base64, "base64");
      if (!bytes.length || bytes.length > 2 * 1024 * 1024) {
        return res.status(400).json({ error: "Cover image must be smaller than 2 MB." });
      }
      const extension = allowedTypes[image.type];
      const imagePath = "books/covers/" + book.id + "-" + Date.now() + "." + extension;
      await writeFile(imagePath, bytes, "Upload cover for " + book.id);
      book.cover = "/" + imagePath;
    }

    if (body.previewImages !== undefined) {
      if (!Array.isArray(body.previewImages) || body.previewImages.length > 5) {
        return res.status(400).json({ error: "Choose no more than 5 preview images at a time." });
      }
      const allowedPreviewTypes = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp"
      };
      const uploadedPaths = [];
      for (let index = 0; index < body.previewImages.length; index++) {
        const preview = body.previewImages[index];
        if (!preview || !allowedPreviewTypes[preview.type] || typeof preview.data !== "string") {
          return res.status(400).json({ error: "Preview images must be JPG, PNG or WebP files." });
        }
        const match = preview.data.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/);
        if (!match || match[2].length > 1400000) {
          return res.status(400).json({ error: "Each preview image must be smaller than 1 MB." });
        }
        const bytes = Buffer.from(match[2], "base64");
        if (!bytes.length || bytes.length > 1024 * 1024) {
          return res.status(400).json({ error: "Each preview image must be smaller than 1 MB." });
        }
        const extension = allowedPreviewTypes[preview.type];
        const imagePath = "books/previews/" + book.id + "-" + Date.now() + "-" + (index + 1) + "." + extension;
        await writeFile(imagePath, bytes, "Upload preview image for " + book.id);
        uploadedPaths.push("/" + imagePath);
      }
      const existingPaths = Array.isArray(book.previews) ? book.previews : [];
      book.previews = [...existingPaths, ...uploadedPaths];
    }

    if (!book.cover || typeof book.cover !== "string") {
      return res.status(400).json({ error: "Please select a cover image or keep the existing cover." });
    }

    if (existingIndex >= 0) currentBooks[existingIndex] = book;
    else currentBooks.push(book);

    await writeFile("books.json", JSON.stringify(currentBooks, null, 2) + "\n",
      (existingIndex >= 0 ? "Update " : "Add ") + "book " + book.id, sha);

    return res.status(200).json({ ok: true, books: currentBooks });
  } catch (error) {
    return sendError(res, error);
  }
};
