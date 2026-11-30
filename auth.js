/* AKREVA - login dan sesi.
   Muat PALING ATAS di <head> pada login.html dan index.html.

   Autentikasi dilakukan server-side; cookie sesi HttpOnly tidak dapat dibaca JavaScript. */
(function () {
  var DBKEY = "akreva_v2";
  var MAKS = 8 * 60 * 60 * 1000;
  var RONDE = 1000;                 // pengulangan hash agar tebakan kata sandi lebih lambat
  var userAktif = null;
  var revisionDB = null;
  var databasePerluDiinisialisasi = false;

  /* ---------- SHA-256 (sinkron, jalan juga di file:// tanpa crypto.subtle) ---------- */
  function ror(x, n) { return (x >>> n) | (x << (32 - n)); }
  function sha256(teks) {
    var s = unescape(encodeURIComponent(teks)), b = [], i;
    for (i = 0; i < s.length; i++) b.push(s.charCodeAt(i));
    var bit = b.length * 8;
    b.push(0x80);
    while (b.length % 64 !== 56) b.push(0);
    var hi = Math.floor(bit / 4294967296), lo = bit >>> 0;
    b.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    var K = [], H = [], c = 2, n = 0;
    while (n < 64) {
      var prima = true;
      for (var d = 2; d * d <= c; d++) if (c % d === 0) { prima = false; break; }
      if (prima) { if (n < 8) H[n] = ((Math.pow(c, 0.5) % 1) * 4294967296) >>> 0; K[n++] = ((Math.pow(c, 1 / 3) % 1) * 4294967296) >>> 0; }
      c++;
    }
    var w = new Array(64);
    for (var o = 0; o < b.length; o += 64) {
      for (i = 0; i < 16; i++) w[i] = ((b[o + 4 * i] << 24) | (b[o + 4 * i + 1] << 16) | (b[o + 4 * i + 2] << 8) | b[o + 4 * i + 3]) >>> 0;
      for (i = 16; i < 64; i++) {
        var s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      var a = H[0], bb = H[1], cc = H[2], dd = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25), ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        var S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22), mj = (a & bb) ^ (a & cc) ^ (bb & cc);
        var t2 = (S0 + mj) >>> 0;
        h = g; g = f; f = e; e = (dd + t1) >>> 0; dd = cc; cc = bb; bb = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + bb) >>> 0; H[2] = (H[2] + cc) >>> 0; H[3] = (H[3] + dd) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map(function (x) { return ("00000000" + x.toString(16)).slice(-8); }).join("");
  }
  function hashPw(pw, salt) {
    var h = sha256(salt + ":" + pw);
    for (var i = 1; i < RONDE; i++) h = sha256(h + ":" + salt + ":" + pw);
    return h;
  }
  function acak() {
    var a = new Uint8Array(8);
    try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < 8; i++) a[i] = Math.floor(Math.random() * 256); }
    return Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
  }

  function baca() { return userAktif; }
  async function permintaan(url, options) {
    var response = await fetch(url, Object.assign({ credentials: "same-origin", cache: "no-store" }, options || {}));
    var body = await response.json().catch(function () { return {}; });
    if (!response.ok) throw new Error(body.error || "Permintaan ke server gagal.");
    return body;
  }
  async function coba(username, pw) {
    if (!String(username || "").trim() || !String(pw || "")) return { ok: false, error: "Isi username dan kata sandi." };
    try {
      var hasil = await permintaan("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username, password: pw }),
      });
      userAktif = hasil.user;
      return { ok: true, sesi: hasil.user };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }
  async function keluar() {
    try { await permintaan("/api/auth/logout", { method: "POST" }); }
    catch (error) { console.error("Logout gagal:", error); }
    userAktif = null;
    try { localStorage.removeItem(DBKEY); } catch (error) { console.error("Cache database lokal gagal dibersihkan:", error); }
    location.replace("login.html");
  }
  async function muatDatabase() {
    var result = await permintaan("/api/data");
    revisionDB = result.revision;
    var data = result.data;
    if (!data) {
      try { data = JSON.parse(localStorage.getItem(DBKEY) || "null"); } catch (error) { data = null; }
      databasePerluDiinisialisasi = true;
    }
    if (data) localStorage.setItem(DBKEY, JSON.stringify(data));
    return data;
  }
  async function simpanDatabase(data, revision) {
    var initializing = revision === null;
    var result = await permintaan("/api/data", {
      method: initializing ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: data, revision: revision }),
    });
    revisionDB = result.revision;
    databasePerluDiinisialisasi = false;
    return result.revision;
  }
  var halamanLogin = /login(\.html)?$/i.test(location.pathname);
  var siap = halamanLogin ? Promise.resolve(null) : permintaan("/api/auth/me").then(function (result) {
    userAktif = result.user;
    return userAktif;
  }).catch(function (error) {
    if (error.message === "Sesi tidak berlaku.") {
      try { localStorage.removeItem(DBKEY); } catch (storageError) { console.error("Cache database lokal gagal dibersihkan:", storageError); }
      return null;
    }
    throw error;
  });

  window.Auth = {
    user: baca,
    isAdmin: function () { var s = baca(); return !!s && s.peran === "Admin"; },
    attempt: coba,
    logout: keluar,
    hash: function (pw) { var salt = acak(); return { salt: salt, hash: hashPw(pw, salt) }; },
    SISTEM_USER: "admin",
    MAKS: MAKS,
    ready: siap,
    updateUI: updateUserUI,
    loadDatabase: muatDatabase,
    saveDatabase: simpanDatabase,
    get databaseRevision() { return revisionDB; },
    get databaseNeedsInitialization() { return databasePerluDiinisialisasi; },
    _sha256: sha256, _hashPw: hashPw, // dipakai untuk pengujian
  };

  function updateUserUI() {
    var s = baca(); if (!s) return;
    var n = document.getElementById("userName"); if (n) n.textContent = s.nama;
    var p = document.getElementById("userPill"); if (p) p.title = s.nama + " (" + s.peran + ")";
    // Manajemen Pengguna & Daftar Dokter hanya untuk Admin
    var ub = document.getElementById("userBtn"); if (ub && s.peran !== "Admin") ub.hidden = true;
    var out = document.getElementById("logoutBtn");
    if (out && !out.dataset.authBound) {
      out.dataset.authBound = "1";
      out.addEventListener("click", function () {
        var nama = typeof esc === "function" ? esc(s.nama) : s.nama;
        if (typeof confirmBox === "function")
          confirmBox("Keluar dari Akreva", "Anda akan keluar dari akun <b>" + nama + "</b>. Anda perlu masuk lagi untuk membuka aplikasi.", "Ya, Keluar", keluar);
        else if (confirm("Keluar dari akun?")) keluar();
      });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", updateUserUI);
  else updateUserUI();
  if (!halamanLogin) {
    var periksaSesi = function () {
      permintaan("/api/auth/me").then(function (result) {
        userAktif = result.user;
      }).catch(function (error) {
        if (error.message === "Sesi tidak berlaku.") {
          userAktif = null;
          try { localStorage.removeItem(DBKEY); } catch (storageError) { console.error("Cache database lokal gagal dibersihkan:", storageError); }
          location.replace("login.html");
        } else console.error("Pemeriksaan sesi gagal:", error);
      });
    };
    window.addEventListener("focus", periksaSesi);
    setInterval(periksaSesi, 60000);
  }
})();