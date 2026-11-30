const { readBody, requireSession, send, storageRequest } = require("../lib/server");

const BUCKET = "akreva-files";
const STORAGE_KEY = /^[A-Za-z0-9 _|.-]{1,180}$/;

function validKey(key) {
  return typeof key === "string" && STORAGE_KEY.test(key) && !key.includes("..");
}

function fullSignedUrl(path) {
  return path.startsWith("http") ? path : process.env.SUPABASE_URL.replace(/\/+$/, "") +
    "/storage/v1/" + path.replace(/^\/+/, "");
}

module.exports = async function (req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Metode tidak diizinkan." }, { Allow: "POST" });
  try {
    const session = await requireSession(req);
    if (!session) return send(res, 401, { error: "Sesi tidak berlaku. Silakan masuk kembali." });
    const body = await readBody(req);
    if (!validKey(body.key)) return send(res, 400, { error: "Identitas berkas tidak valid." });
    const path = BUCKET + "/" + encodeURIComponent(body.key);

    if (body.action === "upload-url") {
      const signed = await storageRequest("object/upload/sign/" + path, {
        method: "POST",
        headers: { "x-upsert": "true" },
        body: "{}",
      });
      return send(res, 200, { url: fullSignedUrl(signed.url) });
    }

    if (body.action === "download-url") {
      const signed = await storageRequest("object/sign/" + path, {
        method: "POST",
        body: JSON.stringify({ expiresIn: 120 }),
      });
      return send(res, 200, { url: fullSignedUrl(signed.signedURL) });
    }

    return send(res, 400, { error: "Operasi berkas tidak dikenal." });
  } catch (error) {
    if (error.status === 400 || error.status === 404) return send(res, 404, { error: "Berkas PDF tidak ditemukan." });
    console.error("Shared file request failed:", error);
    return send(res, 500, { error: error.message || "Penyimpanan berkas bersama gagal." });
  }
};
