const crypto = require("node:crypto");

const SESSION_COOKIE = "akreva_session";
const SESSION_MAX_AGE = 8 * 60 * 60;

function config() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, AKREVA_SESSION_SECRET } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !AKREVA_SESSION_SECRET) {
    throw new Error("Konfigurasi Supabase atau sesi belum lengkap di environment Vercel.");
  }
  if (AKREVA_SESSION_SECRET.length < 32) {
    throw new Error("AKREVA_SESSION_SECRET harus memiliki minimal 32 karakter.");
  }
  return { url: SUPABASE_URL.replace(/\/+$/, ""), key: SUPABASE_SERVICE_ROLE_KEY, secret: AKREVA_SESSION_SECRET };
}

function send(res, status, body, headers) {
  res.writeHead(status, Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, headers || {}));
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 10 * 1024 * 1024) reject(new Error("Ukuran data melebihi batas."));
    });
    req.on("end", () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error("Format permintaan tidak valid.")); }
    });
    req.on("error", reject);
  });
}

async function databaseRequest(path, options) {
  const c = config();
  const request = Object.assign({
    headers: {
      apikey: c.key,
      Authorization: "Bearer " + c.key,
      "Content-Type": "application/json",
    },
  }, options || {});
  request.headers = Object.assign({
    apikey: c.key,
    Authorization: "Bearer " + c.key,
    "Content-Type": "application/json",
  }, options && options.headers || {});
  const response = await fetch(c.url + "/rest/v1/" + path, request);
  if (!response.ok) {
    const detail = await response.text();
    console.error("Supabase request failed:", response.status, detail);
    throw new Error("Database bersama tidak dapat diakses.");
  }
  return response.status === 204 ? null : response.json();
}

async function storageRequest(path, options) {
  const c = config();
  const request = Object.assign({
    headers: {
      apikey: c.key,
      Authorization: "Bearer " + c.key,
      "Content-Type": "application/json",
    },
  }, options || {});
  request.headers = Object.assign({
    apikey: c.key,
    Authorization: "Bearer " + c.key,
    "Content-Type": "application/json",
  }, options && options.headers || {});
  const response = await fetch(c.url + "/storage/v1/" + path, request);
  if (!response.ok) {
    const detail = await response.text();
    console.error("Supabase Storage request failed:", response.status, detail);
    const error = new Error("Penyimpanan berkas bersama tidak dapat diakses.");
    error.status = response.status;
    throw error;
  }
  return response.json();
}

async function getState() {
  const rows = await databaseRequest("akreva_state?id=eq.1&select=id,revision,payload");
  return rows && rows[0] || null;
}

function hashPassword(password, salt) {
  let hash = crypto.createHash("sha256").update(salt + ":" + password, "utf8").digest("hex");
  for (let i = 1; i < 1000; i++) {
    hash = crypto.createHash("sha256").update(hash + ":" + salt + ":" + password, "utf8").digest("hex");
  }
  return hash;
}

function equalText(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function sign(payload) {
  const c = config();
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto.createHmac("sha256", c.secret).update(encoded).digest("base64url");
  return encoded + "." + signature;
}

function setSessionCookie(res, token) {
  res.setHeader("Set-Cookie", SESSION_COOKIE + "=" + token + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + SESSION_MAX_AGE +
    (process.env.NODE_ENV === "production" ? "; Secure" : ""));
}

function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", SESSION_COOKIE + "=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0" +
    (process.env.NODE_ENV === "production" ? "; Secure" : ""));
}

function readSession(req) {
  const cookie = (req.headers.cookie || "").split(";").map((part) => part.trim()).find((part) => part.startsWith(SESSION_COOKIE + "="));
  if (!cookie) return null;
  const token = cookie.slice(SESSION_COOKIE.length + 1);
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const expected = crypto.createHmac("sha256", config().secret).update(parts[0]).digest("base64url");
  if (!equalText(parts[1], expected)) return null;
  try {
    const session = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    if (!session.exp || session.exp <= Date.now() || !session.username) return null;
    return session;
  } catch {
    return null;
  }
}

async function requireSession(req) {
  const session = readSession(req);
  if (!session) return null;
  if (session.system) {
    if (session.username !== process.env.AKREVA_ADMIN_USERNAME) return null;
    return { ...session, role: "Admin", name: process.env.AKREVA_ADMIN_NAME || "Administrator" };
  }
  const state = await getState();
  const user = state && (state.payload.users || []).find((item) => item.username === session.username && item.status === "Aktif");
  if (!user) return null;
  return { username: user.username, name: user.nama, role: user.peran, system: false, exp: session.exp };
}

function publicUser(session) {
  return { username: session.username, nama: session.name, peran: session.role, sistem: !!session.system };
}

module.exports = {
  SESSION_MAX_AGE, clearSessionCookie, databaseRequest, equalText, getState, storageRequest,
  hashPassword, publicUser, readBody, readSession, requireSession, send,
  setSessionCookie, sign,
};
