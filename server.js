// Zero-dependency Node server: serves the static site and handles the contact form.
// Run:  node server.js   →  http://localhost:3000
const http = require("http");
const fs = require("fs");
const path = require("path");

const contactHandler = require("./api/contact");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const API_DIR = path.join(ROOT, "api");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
};
const PUBLIC_EXT = new Set(Object.keys(TYPES).filter((e) => e !== ".json"));

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "X-Content-Type-Options": "nosniff" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function serveStatic(req, res) {
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname); }
  catch { return send(res, 400, "Bad request", "text/plain"); }
  const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const file = path.normalize(path.join(ROOT, rel));
  const ext = path.extname(file).toLowerCase();

  // block traversal, dotfiles, server source and the data folder
  if (
    !file.startsWith(ROOT + path.sep) ||
    rel.split(/[\\/]/).some((p) => p.startsWith(".")) ||
    file.startsWith(DATA_DIR) ||
    file.startsWith(API_DIR) ||
    file === __filename ||
    !PUBLIC_EXT.has(ext)
  ) return send(res, 404, "Not found", "text/plain");

  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, "Not found", "text/plain");
    send(res, 200, buf, TYPES[ext]);
  });
}

http
  .createServer((req, res) => {
    if (req.url === "/api/contact") {
      return contactHandler(req, res).catch(() => send(res, 500, { error: "Server error" }));
    }
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Method not allowed", "text/plain");
    serveStatic(req, res);
  })
  .listen(PORT, () => console.log(`Portfolio running at http://localhost:${PORT}`));
