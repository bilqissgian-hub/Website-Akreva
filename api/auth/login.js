const { equalText, getState, hashPassword, readBody, send, setSessionCookie, sign } = require("../../lib/server");

module.exports = async function (req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Metode tidak diizinkan." }, { Allow: "POST" });
  try {
    const body = await readBody(req);
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!username || !password) return send(res, 400, { error: "Isi username dan kata sandi." });

    let user;
    if (username === String(process.env.AKREVA_ADMIN_USERNAME || "").trim().toLowerCase() &&
        process.env.AKREVA_ADMIN_PASSWORD && equalText(password, process.env.AKREVA_ADMIN_PASSWORD)) {
      user = { username, name: process.env.AKREVA_ADMIN_NAME || "Administrator", role: "Admin", system: true };
    } else {
      const state = await getState();
      const record = state && (state.payload.users || []).find((item) => item.username === username);
      if (!record || !record.pw || !record.pw.salt || !record.pw.hash ||
          !equalText(hashPassword(password, record.pw.salt), record.pw.hash)) {
        return send(res, 401, { error: "Username atau kata sandi salah!" });
      }
      if (record.status !== "Aktif") return send(res, 403, { error: "Akun Anda dinonaktifkan. Hubungi administrator." });
      user = { username: record.username, name: record.nama, role: record.peran, system: false };
    }

    const now = Date.now();
    const token = sign({ ...user, iat: now, exp: now + 8 * 60 * 60 * 1000 });
    setSessionCookie(res, token);
    return send(res, 200, { user: { username: user.username, nama: user.name, peran: user.role, sistem: user.system } });
  } catch (error) {
    console.error("Login failed:", error);
    return send(res, 500, { error: error.message || "Login gagal karena kesalahan server." });
  }
};
