/* AKREVA - login dan sesi.
   Muat PALING ATAS di <head> pada login.html dan index.html.

   Dua jenis akun yang boleh masuk:
   1) Akun SISTEM bawaan (SISTEM di bawah) - selalu ada, tidak tampil di Manajemen Pengguna.
   2) Akun yang dibuat di Manajemen Pengguna > Tambah Pengguna (berstatus Aktif dan sudah punya kata sandi).
   Kata sandi tidak pernah disimpan polos: yang disimpan hanya hash SHA-256 + salt. */
(function () {
  var KEY = "akunLogin";            // sesi login (localStorage)
  var DBKEY = "akreva_v2";          // database aplikasi (localStorage)
  var MAKS = 8 * 60 * 60 * 1000;    // sesi berlaku 8 jam
  var RONDE = 1000;                 // pengulangan hash agar tebakan kata sandi lebih lambat
  var BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

  // ===== AKUN SISTEM =====  username: admin   kata sandi: admin123
  // Untuk mengganti kata sandi sistem, hitung hash baru: lihat bagian "Mengganti kata sandi sistem" di penjelasan.
  var SISTEM = {
    username: "admin", nama: "Administrator", peran: "Admin",
    salt: "akreva-sistem-v1",
    hash: "db02e9b50d88b9cc104f74ba3bf8156597d8002d44af99e65d2fac6f48d30245",
  };

  var halamanLogin = /login(\.html)?$/i.test(location.pathname);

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

  /* ---------- database (hanya dibaca/ditulis seperlunya) ---------- */
  function bacaDB() { try { return JSON.parse(localStorage.getItem(DBKEY) || "null"); } catch (e) { return null; } }
  function tulisDB(d) { try { localStorage.setItem(DBKEY, JSON.stringify(d)); } catch (e) {} }
  function cariUser(username) {
    var d = bacaDB();
    return d && (d.users || []).filter(function (u) { return u.username === username; })[0];
  }
  function waktu() {
    var d = new Date(), p = function (n) { return ("0" + n).slice(-2); };
    return d.getDate() + " " + BULAN[d.getMonth()] + " " + d.getFullYear() + ", " + p(d.getHours()) + "." + p(d.getMinutes()) + "." + p(d.getSeconds());
  }
  function catat(sesi, aksi, detail) {
    var d = bacaDB(); if (!d) return;
    if (aksi === "Login" && !sesi.sistem) {
      (d.users || []).forEach(function (u) {
        if (u.username === sesi.username) { u.loginSebelumnya = u.login || "-"; u.login = waktu(); } // simpan login sebelumnya untuk kartu akun
      });
    }
    d.logs = d.logs || [];
    d.logs.unshift({ t: waktu(), user: sesi.nama, aksi: aksi, detail: detail });
    d.logs = d.logs.slice(0, 200);
    tulisDB(d);
  }

  /* ---------- sesi ---------- */
  // Kembalikan sesi yang masih sah, atau null (belum login / kedaluwarsa / rusak / akun sudah dinonaktifkan atau dihapus)
  function baca() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || "null");
      if (s && s.username && s.masuk && Date.now() - s.masuk < MAKS) {
        if (s.sistem) { if (s.username === SISTEM.username) return s; }
        else {
          var u = cariUser(s.username);
          if (u && u.status === "Aktif") { s.nama = u.nama; s.peran = u.peran; return s; } // peran/nama selalu mengikuti data terbaru
        }
      }
      localStorage.removeItem(KEY);
    } catch (e) {}
    return null;
  }

  var SALAH = "Username atau kata sandi salah!";
  // Periksa username + kata sandi. Tidak mengubah apa pun.
  function coba(username, pw) {
    username = String(username || "").trim().toLowerCase(); pw = String(pw || "");
    if (!username || !pw) return { ok: false, error: "Isi username dan kata sandi." };
    if (username === SISTEM.username) {
      if (hashPw(pw, SISTEM.salt) !== SISTEM.hash) return { ok: false, error: SALAH };
      return { ok: true, sesi: { username: SISTEM.username, nama: SISTEM.nama, peran: SISTEM.peran, sistem: true } };
    }
    var u = cariUser(username);
    if (!u || !u.pw || hashPw(pw, u.pw.salt) !== u.pw.hash) return { ok: false, error: SALAH };
    // status baru diperiksa SETELAH kata sandi benar, supaya orang lain tidak bisa menebak username yang ada
    if (u.status !== "Aktif") return { ok: false, error: "Akun Anda dinonaktifkan. Hubungi administrator." };
    return { ok: true, sesi: { username: u.username, nama: u.nama, peran: u.peran, sistem: false } };
  }
  function masuk(sesi) {
    sesi.masuk = Date.now();
    localStorage.setItem(KEY, JSON.stringify(sesi));
    catat(sesi, "Login", "Masuk ke sistem Akreva");
  }
  function keluar() {
    var s = baca();
    if (s) {
      if (typeof addLog === "function" && typeof saveDB === "function") { addLog("Logout", "Keluar dari sistem Akreva"); saveDB(); }
      else catat(s, "Logout", "Keluar dari sistem Akreva");
    }
    try { localStorage.removeItem(KEY); } catch (e) {}
    location.replace("login.html");
  }

  window.Auth = {
    user: baca,
    isAdmin: function () { var s = baca(); return !!s && s.peran === "Admin"; },
    attempt: coba,
    login: masuk,
    logout: keluar,
    hash: function (pw) { var salt = acak(); return { salt: salt, hash: hashPw(pw, salt) }; },
    SISTEM_USER: SISTEM.username,
    MAKS: MAKS,
    _sha256: sha256, _hashPw: hashPw, // dipakai untuk pengujian
  };

  /* ---------- penjaga halaman ---------- */
  var u = baca();
  if (!halamanLogin && !u) { location.replace("login.html"); return; }   // belum login -> ke halaman login
  if (halamanLogin && u) { location.replace("index.html"); return; }     // sudah login -> langsung ke aplikasi
  if (halamanLogin) return;

  var h = document.getElementById("authHide"); if (h) h.remove();        // tampilkan halaman

  // Tombol Back setelah logout (halaman dari cache) -> periksa ulang
  window.addEventListener("pageshow", function (e) { if (e.persisted && !baca()) location.replace("login.html"); });
  // Logout / akun dinonaktifkan di tab lain -> tab ini ikut keluar
  window.addEventListener("storage", function (e) { if ((e.key === KEY || e.key === DBKEY) && !baca()) location.replace("login.html"); });
  window.addEventListener("focus", function () { if (!baca()) location.replace("login.html"); });
  setInterval(function () { if (!baca()) location.replace("login.html"); }, 60000);

  document.addEventListener("DOMContentLoaded", function () {
    var s = baca(); if (!s) return;
    var n = document.getElementById("userName"); if (n) n.textContent = s.nama;
    var p = document.getElementById("userPill"); if (p) p.title = s.nama + " (" + s.peran + ")";
    // Manajemen Pengguna & Daftar Dokter hanya untuk Admin
    var ub = document.getElementById("userBtn"); if (ub && s.peran !== "Admin") ub.hidden = true;
    var out = document.getElementById("logoutBtn");
    if (out) out.addEventListener("click", function () {
      var nama = typeof esc === "function" ? esc(s.nama) : s.nama;
      if (typeof confirmBox === "function")
        confirmBox("Keluar dari Akreva", "Anda akan keluar dari akun <b>" + nama + "</b>. Anda perlu masuk lagi untuk membuka aplikasi.", "Ya, Keluar", keluar);
      else if (confirm("Keluar dari akun?")) keluar();
    });
  });
})();