// Shorty API + redirects, running as a Cloudflare Worker.
// Links are stored in D1 (binding `DB`). Static files are served by Workers
// Static Assets before this code runs (see wrangler.jsonc).

const CODE_LENGTH = 6;
const CODE_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const CODE_PATH = /^\/([0-9A-Za-z]{6})$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_URL_LENGTH = 2048;
const MAX_INSERT_ATTEMPTS = 5;
const HISTORY_LIMIT = 100;

function json(data, status = 200) {
  return Response.json(data, { status });
}

function error(message, status = 400) {
  return json({ error: message }, status);
}

function generateCode() {
  // 248 is the largest multiple of 62 below 256: rejecting bytes >= 248
  // keeps every character equally likely.
  let code = "";
  while (code.length < CODE_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(CODE_LENGTH * 2))) {
      if (byte < 248) code += CODE_ALPHABET[byte % 62];
      if (code.length === CODE_LENGTH) break;
    }
  }
  return code;
}

function normalize(url) {
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  return url;
}

function isValidUrl(url) {
  if (url.length > MAX_URL_LENGTH) return false;
  try {
    const parsed = new URL(url);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.hostname.includes(".");
  } catch {
    return false;
  }
}

function visitorId(request) {
  const id = request.headers.get("X-Visitor-Id") || "";
  return UUID.test(id) ? id.toLowerCase() : null;
}

function linkJson(origin, code, url) {
  return { code, url, short_url: `${origin}/${code}` };
}

async function shorten(request, env, origin) {
  const visitor = visitorId(request);
  if (!visitor) return error("Missing or invalid visitor id.");

  let data;
  try {
    data = await request.json();
  } catch {
    data = {};
  }
  const raw = String(data?.url ?? "").trim();
  if (!raw) return error("Please enter a URL.");
  const url = normalize(raw);
  if (!isValidUrl(url)) return error("Please enter a valid URL.");

  const existing = await env.DB.prepare("SELECT code FROM links WHERE visitor_id = ? AND url = ?")
    .bind(visitor, url)
    .first("code");
  if (existing) return json(linkJson(origin, existing, url), 201);

  for (let attempt = 0; attempt < MAX_INSERT_ATTEMPTS; attempt++) {
    const code = generateCode();
    try {
      await env.DB.prepare("INSERT INTO links (code, url, visitor_id, created_at) VALUES (?, ?, ?, ?)")
        .bind(code, url, visitor, Date.now())
        .run();
      return json(linkJson(origin, code, url), 201);
    } catch (err) {
      if (!String(err?.message).includes("UNIQUE constraint failed")) throw err;
    }
  }
  return error("Could not generate a short code, please retry.", 503);
}

async function listLinks(request, env, origin) {
  const visitor = visitorId(request);
  if (!visitor) return error("Missing or invalid visitor id.");

  const { results } = await env.DB.prepare(
    "SELECT code, url FROM links WHERE visitor_id = ? ORDER BY created_at DESC LIMIT ?"
  )
    .bind(visitor, HISTORY_LIMIT)
    .all();
  return json(results.map((row) => linkJson(origin, row.code, row.url)));
}

async function follow(code, env) {
  const url = await env.DB.prepare("SELECT url FROM links WHERE code = ?").bind(code).first("url");
  if (!url) return new Response("Not found", { status: 404 });
  return Response.redirect(url, 302);
}

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url);
    const method = request.method;

    if (pathname === "/api/shorten") {
      return method === "POST" ? shorten(request, env, origin) : error("Method not allowed.", 405);
    }
    if (pathname === "/api/links") {
      return method === "GET" ? listLinks(request, env, origin) : error("Method not allowed.", 405);
    }

    const match = pathname.match(CODE_PATH);
    if (match && (method === "GET" || method === "HEAD")) return follow(match[1], env);

    return new Response("Not found", { status: 404 });
  },
};
