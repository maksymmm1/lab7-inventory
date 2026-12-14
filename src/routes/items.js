const { Router } = require("express");
const multer = require("multer");
const fs = require("fs/promises");
const { db } = require("../db");
const {
  isAllowedImage,
  photoPath,
  findPhotoFile,
  removePhotoFiles,
  getBaseUrl,
  toItemDto,
  sendError,
} = require("../helpers");

function createItemsRouter(photosDir) {
  const router = Router();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
  });

  router.get("/", async (req, res, next) => {
    try {
      const rows = await db.any(
        `SELECT id, name, description, has_photo, photo_mime, created_at, updated_at
         FROM items ORDER BY created_at DESC`
      );
      res.json(rows.map((r) => toItemDto(r, getBaseUrl(req))));
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id", async (req, res, next) => {
    try {
      const row = await db.oneOrNone(
        `SELECT id, name, description, has_photo, photo_mime, created_at, updated_at
         FROM items WHERE id = $1`,
        [req.params.id]
      );
      if (!row) return sendError(res, 404, "Item not found");
      res.json(toItemDto(row, getBaseUrl(req)));
    } catch (err) {
      next(err);
    }
  });

  router.patch("/:id", async (req, res, next) => {
    try {
      const { name, description } = req.body || {};
      if (name === undefined && description === undefined) {
        return sendError(
          res,
          400,
          "Invalid request",
          "Provide at least one of: name, description"
        );
      }
      if (name !== undefined && (typeof name !== "string" || !name.trim())) {
        return sendError(res, 400, "Invalid request", "name must be non-empty");
      }

      const row = await db.oneOrNone(
        `UPDATE items SET
           name = COALESCE($1, name),
           description = COALESCE($2, description),
           updated_at = NOW()
         WHERE id = $3
         RETURNING id, name, description, has_photo, photo_mime, created_at, updated_at`,
        [
          name !== undefined ? name.trim() : null,
          description !== undefined ? String(description) : null,
          req.params.id,
        ]
      );
      if (!row) return sendError(res, 404, "Item not found");
      res.json(toItemDto(row, getBaseUrl(req)));
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id/photo", async (req, res, next) => {
    try {
      const row = await db.oneOrNone(
        `SELECT id, has_photo, photo_mime FROM items WHERE id = $1`,
        [req.params.id]
      );
      if (!row) return sendError(res, 404, "Item not found");
      if (!row.has_photo) {
        return sendError(res, 404, "Photo not found", "Item has no photo");
      }

      const file = await findPhotoFile(photosDir, row.id);
      if (!file) {
        return sendError(res, 404, "Photo not found", "File missing on disk");
      }

      res.setHeader("Content-Type", row.photo_mime || "image/jpeg");
      res.setHeader("Content-Disposition", "inline");
      res.sendFile(file);
    } catch (err) {
      next(err);
    }
  });

  router.put("/:id/photo", upload.single("photo"), async (req, res, next) => {
    try {
      const row = await db.oneOrNone(`SELECT id FROM items WHERE id = $1`, [
        req.params.id,
      ]);
      if (!row) return sendError(res, 404, "Item not found");

      if (!req.file) {
        return sendError(res, 400, "Invalid request", "Field 'photo' is required");
      }
      if (!isAllowedImage(req.file.mimetype)) {
        return sendError(res, 400, "Invalid request", "Photo must be jpeg/png/gif/webp");
      }

      await removePhotoFiles(photosDir, row.id);
      const dest = photoPath(photosDir, row.id, req.file.mimetype);
      await fs.writeFile(dest, req.file.buffer);

      const updated = await db.one(
        `UPDATE items SET has_photo = TRUE, photo_mime = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING id, name, description, has_photo, photo_mime, created_at, updated_at`,
        [req.file.mimetype, row.id]
      );
      res.json(toItemDto(updated, getBaseUrl(req)));
    } catch (err) {
      next(err);
    }
  });

  router.delete("/:id", async (req, res, next) => {
    try {
      const row = await db.oneOrNone(`SELECT id FROM items WHERE id = $1`, [
        req.params.id,
      ]);
      if (!row) return sendError(res, 404, "Item not found");

      await db.none(`DELETE FROM items WHERE id = $1`, [row.id]);
      await removePhotoFiles(photosDir, row.id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createItemsRouter };