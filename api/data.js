const { getState, readBody, requireSession, send, databaseRequest } = require("../lib/server");

module.exports = async function (req, res) {
  try {
    const session = await requireSession(req);
    if (!session) return send(res, 401, { error: "Sesi tidak berlaku. Silakan masuk kembali." });

    if (req.method === "GET") {
      const state = await getState();
      let data = state ? state.payload : null;
      if (data && session.role !== "Admin") {
        data = Object.assign({}, data, {
          users: (data.users || []).map((user) => {
            const safeUser = Object.assign({}, user);
            delete safeUser.pw;
            return safeUser;
          }),
        });
      }
      return send(res, 200, { data, revision: state ? state.revision : null });
    }

    if (req.method !== "PUT" && req.method !== "POST") {
      return send(res, 405, { error: "Metode tidak diizinkan." }, { Allow: "GET, POST, PUT" });
    }
    const body = await readBody(req);
    if (!body.data || !Array.isArray(body.data.patients) || !Array.isArray(body.data.users) ||
        !Array.isArray(body.data.doctors) || !Array.isArray(body.data.logs)) {
      return send(res, 400, { error: "Format database Akreva tidak valid." });
    }

    const current = await getState();
    if (req.method === "POST") {
      if (current) return send(res, 409, { error: "Database sudah diinisialisasi. Muat ulang aplikasi." });
      const inserted = await databaseRequest("akreva_state", {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
        body: JSON.stringify({ id: 1, revision: 1, payload: body.data }),
      });
      if (!inserted || !inserted.length) return send(res, 409, { error: "Database sudah diinisialisasi. Muat ulang aplikasi." });
      return send(res, 200, { revision: inserted[0].revision });
    }

    if (!current || Number(body.revision) !== Number(current.revision)) {
      return send(res, 409, { error: "Data telah berubah dari perangkat lain. Muat ulang halaman sebelum menyimpan lagi." });
    }
    if (session.role !== "Admin") body.data.users = current.payload.users || [];
    const nextRevision = Number(current.revision) + 1;
    const updated = await databaseRequest("akreva_state?id=eq.1&revision=eq." + encodeURIComponent(current.revision), {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ revision: nextRevision, payload: body.data, updated_at: new Date().toISOString() }),
    });
    if (!updated || !updated.length) return send(res, 409, { error: "Data telah berubah dari perangkat lain. Muat ulang halaman sebelum menyimpan lagi." });
    return send(res, 200, { revision: nextRevision });
  } catch (error) {
    console.error("Shared database request failed:", error);
    return send(res, 500, { error: error.message || "Database bersama tidak dapat diakses." });
  }
};
