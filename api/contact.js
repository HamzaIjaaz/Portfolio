// Contact form handler.
// On Vercel this file is deployed as a serverless function at /api/contact.
// Locally, server.js forwards /api/contact here.
//
// Environment variables (set in Vercel → Project → Settings → Environment Variables):
//   RESEND_API_KEY  – API key from https://resend.com (required on Vercel)
//   CONTACT_TO      – inbox that receives the messages (required on Vercel)
//   CONTACT_FROM    – sender, e.g. "Portfolio <hello@yourdomain.com>"
//                     (defaults to Resend's test sender, which only delivers to your own Resend account email)
//
// Without RESEND_API_KEY, local runs save messages to data/messages.json instead.
const fs = require("fs");
const path = require("path");

// Best-effort rate limit: 5 submissions / 10 min per IP.
// On Vercel this only lasts as long as one warm function instance.
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 5;
}

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "X-Content-Type-Options": "nosniff" });
  res.end(JSON.stringify(body));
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

async function parseJson(req) {
  // Vercel parses JSON bodies into req.body; plain Node does not.
  if (req.body !== undefined) return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  return JSON.parse(await readBody(req));
}

const escapeHtml = (s) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function sendEmail(entry) {
  const lines = [
    `Name: ${entry.name}`,
    `Email: ${entry.email}`,
    `Interest: ${entry.interest.join(", ") || "—"}`,
    `Budget: ${entry.budget || "—"}`,
    "",
    entry.message,
  ];
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM || "Portfolio <onboarding@resend.dev>",
      to: [process.env.CONTACT_TO],
      reply_to: entry.email,
      subject: `Project inquiry from ${entry.name}`,
      text: lines.join("\n"),
      html: `<pre style="font:14px/1.5 system-ui,sans-serif;white-space:pre-wrap">${escapeHtml(lines.join("\n"))}</pre>`,
    }),
  });
  if (!r.ok) throw new Error(`Resend responded ${r.status}: ${await r.text()}`);
}

function saveLocally(entry) {
  const dir = path.join(__dirname, "..", "data");
  const file = path.join(dir, "messages.json");
  fs.mkdirSync(dir, { recursive: true });
  let all = [];
  try { all = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  all.push(entry);
  fs.writeFileSync(file, JSON.stringify(all, null, 2));
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });

  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket.remoteAddress || "unknown";
  if (rateLimited(ip)) return send(res, 429, { error: "Too many messages, please try again later" });

  let data;
  try { data = await parseJson(req); }
  catch { return send(res, 400, { error: "Invalid request" }); }
  if (!data || typeof data !== "object") return send(res, 400, { error: "Invalid request" });

  // honeypot: bots fill hidden fields, so pretend success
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

  try {
    if (process.env.RESEND_API_KEY && process.env.CONTACT_TO) {
      await sendEmail(entry);
    } else if (!process.env.VERCEL) {
      saveLocally(entry);
    } else {
      console.error("Contact form is not configured: set RESEND_API_KEY and CONTACT_TO");
      return send(res, 500, { error: "The contact form isn't set up yet" });
    }
  } catch (err) {
    console.error("Contact form failed:", err);
    return send(res, 500, { error: "Could not send your message" });
  }

  console.log(`New message from ${entry.name} <${entry.email}>`);
  send(res, 200, { ok: true });
};
