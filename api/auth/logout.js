const { clearSessionCookie, send } = require("../../lib/server");

module.exports = function (req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Metode tidak diizinkan." }, { Allow: "POST" });
  clearSessionCookie(res);
  return send(res, 200, { ok: true });
};
