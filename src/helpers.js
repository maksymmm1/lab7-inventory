const path = require("path");
const fs = require("fs/promises");
const { v4: uuidv4 } = require("uuid");

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

function isAllowedImage(mime) {
  return typeof mime === "string" && ALLOWED_MIME.has(mime);
}

function extensionForMime(mime) {
  switch (mime) {
    case "image/png":
      return ".png";
    case "image/gif":
      return ".gif";
    case "image/webp":
      return ".webp";
    default:
      return ".jpg";
  }
}

function newId() {
  return uuidv4();
}

function photoPath(photosDir, id, mime) {
  return path.join(photosDir, `${id}${extensionForMime(mime || "image/jpeg")}`);
}

async function findPhotoFile(photosDir, id) {
  const exts = [".jpg", ".jpeg", ".png", ".gif", ".webp"];
  for (const ext of exts) {
    const p = path.join(photosDir, `${id}${ext}`);
    try {
      await fs.access(p);
      return p;
    } catch {
      /* next */
    }
  }
  return null;
}

async function removePhotoFiles(photosDir, id) {
  const exts = [".jpg", ".jpeg", ".png", ".gif", ".webp"];
  for (const ext of exts) {
    try {
      await fs.unlink(path.join(photosDir, `${id}${ext}`));
    } catch {
      /* ignore */
    }
  }
}

function getBaseUrl(req) {
  const host = req.get("host") || "localhost:8080";
  const proto = req.get("x-forwarded-proto") || req.protocol || "http";
  return `${proto}://${host}`;
}

function toItemDto(row, baseUrl, { includePhotoUrl = true } = {}) {
  const dto = {
    id: row.id,
    name: row.name,
    description: row.description || "",
    hasPhoto: Boolean(row.has_photo),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
  if (includePhotoUrl && row.has_photo) {
    dto.photoUrl = `${baseUrl}/api/items/${row.id}/photo`;
  }
  return dto;
}

function sendError(res, status, error, details) {
  const body = { error };
  if (details) body.details = details;
  return res.status(status).json(body);
}

function sendHtml(res, status, title, message, links = []) {
  const linkHtml = links
    .map((l) => `<p><a href="${l.href}">${l.text}</a></p>`)
    .join("\n");
  const html = `<!DOCTYPE html>
<html><body>
  <h1>${title}</h1>
  <p>${message}</p>
  ${linkHtml}
</body></html>`;
  res.status(status).type("html").send(html);
}

module.exports = {
  isAllowedImage,
  extensionForMime,
  newId,
  photoPath,
  findPhotoFile,
  removePhotoFiles,
  getBaseUrl,
  toItemDto,
  sendError,
  sendHtml,
};