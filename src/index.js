require("dotenv").config();

const fs = require("fs");
const fsp = require("fs/promises");
const path = require("path");
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const { Command } = require("commander");
const swaggerUi = require("swagger-ui-express");
const YAML = require("yaml");
const { db } = require("./db");
const { createItemsRouter } = require("./routes/items");
const { createFormsRouter } = require("./routes/forms");
const { sendError } = require("./helpers");

const program = new Command();
program
  .name("inventory-server")
  .description("Lab 7 — Inventory service")
  .helpOption("--help", "show help")
  .requiredOption("-h, --host <address>", "server host")
  .requiredOption("-p, --port <number>", "server port")
  .requiredOption("-d, --photos-dir <path>", "directory for photo files");

program.parse(process.argv);
const opts = program.opts();

const HOST = opts.host;
const PORT = Number(opts.port);
const PHOTOS_DIR = path.resolve(opts.photosDir);
const PUBLIC_DIR = path.join(__dirname, "..", "public");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const openapiPath = path.join(__dirname, "..", "openapi.yaml");
let openapiDoc = {};
try {
  openapiDoc = YAML.parse(fs.readFileSync(openapiPath, "utf8"));
} catch (e) {
  console.warn("openapi.yaml not loaded:", e.message);
}

app.get("/openapi.yaml", (_req, res) => {
  res.type("application/yaml").send(fs.readFileSync(openapiPath, "utf8"));
});

app.use(
  "/docs",
  swaggerUi.serve,
  swaggerUi.setup(openapiDoc, { customSiteTitle: "Inventory API" })
);

app.get("/health", async (_req, res) => {
  try {
    await db.one("SELECT 1 AS ok");
    res.json({ status: "ok", database: "up", photosDir: PHOTOS_DIR });
  } catch {
    res.status(503).json({ status: "degraded", database: "down" });
  }
});

app.get("/", (_req, res) => {
  res.type("html").send(`<!DOCTYPE html><html><body>
    <h1>Inventory service</h1>
    <ul>
      <li><a href="/register">Register form</a></li>
      <li><a href="/search">Search form</a></li>
      <li><a href="/api/items">All items (JSON)</a></li>
      <li><a href="/docs">Swagger UI</a></li>
      <li><a href="/health">Health</a></li>
    </ul>
  </body></html>`);
});

app.use(createFormsRouter(PHOTOS_DIR, PUBLIC_DIR));
app.use("/api/items", createItemsRouter(PHOTOS_DIR));

app.use((req, res) => {
  sendError(res, 404, "Not found", `${req.method} ${req.path}`);
});

app.use((err, _req, res, _next) => {
  console.error(err);
  if (res.headersSent) return;
  if (err instanceof multer.MulterError) {
    return sendError(res, 400, "Upload error", err.message);
  }
  sendError(res, 500, "Internal server error", err.message);
});

async function main() {
  await fsp.mkdir(PHOTOS_DIR, { recursive: true });
  app.listen(PORT, HOST, () => {
    console.log(`Inventory listening on http://${HOST}:${PORT}`);
    console.log(`Photos directory: ${PHOTOS_DIR}`);
    console.log(`Swagger UI: http://localhost:${PORT}/docs`);
  });
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});