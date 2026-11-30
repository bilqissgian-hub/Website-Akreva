const { publicUser, requireSession, send } = require("../../lib/server");

module.exports = async function (req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "Metode tidak diizinkan." }, { Allow: "GET" });
  try {
    const session = await requireSession(req);
    if (!session) return send(res, 401, { error: "Sesi tidak berlaku." });
    return send(res, 200, { user: publicUser(session) });
  } catch (error) {
    console.error("Session check failed:", error);
    return send(res, 500, { error: error.message || "Sesi tidak dapat diperiksa." });
  }
};
