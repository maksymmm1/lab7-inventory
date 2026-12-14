const { Router } = require("express");
const path = require("path");
const multer = require("multer");
const fs = require("fs/promises");
const { db } = require("../db");
const {
  isAllowedImage,
  newId,
  photoPath,
  getBaseUrl,
  toItemDto,
  sendHtml,
} = require("../helpers");

function createFormsRouter(photosDir, publicDir) {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
  });

  router.get("/register", (_req, res) => {
    res.sendFile(path.join(publicDir, "register.html"));
  });

  router.post("/register", upload.single("photo"), async (req, res, next) => {
    try {
      const name = (req.body.inventory_name || "").trim();
      const description = (req.body.description || "").trim();

      if (!name) {
        return sendHtml(res, 400, "Registration failed", "Name is required.", [
          { href: "/register", text: "Back to form" },
        ]);
      }

      if (req.file && !isAllowedImage(req.file.mimetype)) {
        return sendHtml(
          res,
          400,
          "Registration failed",
          "Photo must be JPEG, PNG, GIF or WebP.",
          [{ href: "/register", text: "Back to form" }]
        );
      }

      const id = newId();
      let hasPhoto = false;
      let photoMime = null;

      if (req.file) {
        const dest = photoPath(photosDir, id, req.file.mimetype);
        await fs.writeFile(dest, req.file.buffer);
        hasPhoto = true;
        photoMime = req.file.mimetype;
      }

      await db.none(
        `INSERT INTO items (id, name, description, has_photo, photo_mime)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, name, description, hasPhoto, photoMime]
      );

      const base = getBaseUrl(req);
      const photoLine = hasPhoto
        ? `<p>Photo: <a href="${base}/api/items/${id}/photo">view</a></p>`
        : `<p>No photo uploaded.</p>`;

      sendHtml(
        res,
        201,
        "Item registered",
        `ID: <code>${id}</code><br>Name: ${name}<br>${photoLine}`,
        [
          { href: `/api/items/${id}`, text: "View JSON" },
          { href: "/register", text: "Register another" },
          { href: "/search", text: "Search" },
        ]
      );
    } catch (err) {
      next(err);
    }
  });

  router.get("/search", async (req, res, next) => {
    try {
      const { id, includePhoto } = req.query;

      if (!id) {
        return res.sendFile(path.join(publicDir, "search.html"));
      }

      const row = await db.oneOrNone(
        `SELECT id, name, description, has_photo, photo_mime, created_at, updated_at
         FROM items WHERE id = $1`,
        [id]
      );

      if (!row) {
        return sendHtml(res, 404, "Not found", `No item with ID <code>${id}</code>.`, [
          { href: "/search", text: "Back to search" },
        ]);
      }

      const wantPhoto =
        includePhoto === "true" ||
        includePhoto === "on" ||
        includePhoto === "1";

      const base = getBaseUrl(req);
      const dto = toItemDto(row, base, { includePhotoUrl: wantPhoto });

      let extra = "";
      if (wantPhoto && row.has_photo) {
        extra = `<p><img src="${dto.photoUrl}" alt="photo" style="max-width:320px"></p>`;
      } else if (wantPhoto && !row.has_photo) {
        extra = `<p><em>Item has no photo.</em></p>`;
      }

      sendHtml(
        res,
        200,
        "Search result",
        `<pre>${JSON.stringify(dto, null, 2)}</pre>${extra}`,
        [
          { href: "/search", text: "Search again" },
          { href: "/register", text: "Register" },
        ]
      );
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createFormsRouter };