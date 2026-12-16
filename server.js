// Zero-dependency Node server: serves the static site and handles the contact form.
// Run:  node server.js   →  http://localhost:3000
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const MESSAGES_FILE = path.join(DATA_DIR, "messages.json");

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

// naive in-memory rate limit: 5 submissions / 10 min per IP
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 5;
}

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "X-Content-Type-Options": "nosniff" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req, limit = 20 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) { reject(new Error("Payload too large")); req.destroy(); }
      else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function handleContact(req, res) {
  const ip = req.socket.remoteAddress || "unknown";
  if (rateLimited(ip)) return send(res, 429, { error: "Too many messages, please try again later" });

  let data;
  try { data = JSON.parse(await readBody(req)); }
  catch { return send(res, 400, { error: "Invalid request" }); }

  // honeypot: bots fill hidden fields — pretend success
  if (data.company_site) return send(res, 200, { ok: true });

  const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const entry = {
    name: str(data.name, 120),
    email: str(data.email, 200),
    message: str(data.message, 5000),
    interest: Array.isArray(data.interest) ? data.interest.map((v) => str(v, 40)).slice(0, 10) : [],
    budget: str(data.budget, 40),
    receivedAt: new Date().toISOString(),
  };

  if (!entry.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.email) || entry.message.length < 10) {
    return send(res, 422, { error: "Please provide a name, a valid email and a message" });
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  let all = [];
  try { all = JSON.parse(fs.readFileSync(MESSAGES_FILE, "utf8")); } catch {}
  all.push(entry);
  fs.writeFileSync(MESSAGES_FILE, JSON.stringify(all, null, 2));
  console.log(`✉  New message from ${entry.name} <${entry.email}>`);

  // Hook point: forward to email/Slack here (e.g. Resend, Nodemailer, webhook).
  send(res, 200, { ok: true });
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
      if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
      return handleContact(req, res).catch(() => send(res, 500, { error: "Server error" }));
    }
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Method not allowed", "text/plain");
    serveStatic(req, res);
  })
  .listen(PORT, () => console.log(`Portfolio running at http://localhost:${PORT}`));
