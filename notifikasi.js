/* =====================================================
   AKREVA - Notifikasi peringatan + kartu data akun
   Muat PALING AKHIR (setelah script.js, extras.js, dan file lain).
   ===================================================== */
(function () {
  const BATAS_HARI = 7;                       // rekam medis belum lengkap lebih dari N hari dianggap mendesak
  const MAKS = (window.Auth && Auth.MAKS) || 8 * 60 * 60 * 1000;

  /* ---------- tombol: ganti node agar listener lama (teks default) hilang ---------- */
  const bel = F("notifBtn"), bel2 = bel.cloneNode(true); bel.replaceWith(bel2);
  const menuN = F("notifMenu"), menuP = F("profMenu"), pill = F("userPill");
  menuN.classList.add("nt-menu"); menuP.classList.add("prof-menu");

  /* ====================== NOTIFIKASI ====================== */
  const umurHari = (p) => {
    const ref = p.keluar || p.masuk;
    if (!ref) return null;
    const t = new Date(ref); if (isNaN(t)) return null;
    return Math.floor((Date.now() - t) / 864e5);
  };

  // Semua peringatan dihitung langsung dari data, sehingga selalu sesuai kondisi terbaru
  function daftarNotif() {
    const P = db.patients, L = [], admin = Auth.isAdmin();
    const tak = P.filter((p) => !isComplete(p));
    if (tak.length) {
      const per = LAYANAN.map((l) => [l, tak.filter((p) => p.layanan === l).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
      const lama = tak.map((p) => ({ p, h: umurHari(p) })).filter((x) => x.h !== null && x.h > BATAS_HARI).sort((a, b) => b.h - a.h);
      if (lama.length) L.push({ id: "lama", lvl: "bad", n: lama.length, judul: `${lama.length} rekam medis belum lengkap lebih dari ${BATAS_HARI} hari`,
        detail: `Terlama: ${lama[0].p.nama} (${lama[0].h} hari) · segera lengkapi`, aksi: { t: "audit", layanan: lama[0].p.layanan } });
      L.push({ id: "tak", lvl: "warn", n: tak.length, judul: `${tak.length} rekam medis belum lengkap`,
        detail: per.map((x) => `${x[0]} ${x[1]}`).join(" · "), aksi: { t: "audit", layanan: per[0][0] } });
    }
    const aktif = new Set(doctors().map((d) => d.nama));
    const tanpa = P.filter((p) => !aktif.has(p.dpjp));
    if (tanpa.length) {
      const nm = [...new Set(tanpa.map((p) => p.dpjp).filter(Boolean))];
      L.push({ id: "dpjp", lvl: "warn", n: tanpa.length, judul: `${tanpa.length} pasien memakai DPJP yang tidak aktif atau belum terdaftar`,
        detail: (nm.slice(0, 2).join(", ") + (nm.length > 2 ? ` +${nm.length - 2} lainnya` : "")) || "DPJP belum dipilih",
        aksi: admin ? { t: "dokter" } : { t: "audit", layanan: tanpa[0].layanan } });
    }
    if (admin) {
      const tm = db.doctors.filter((d) => d.status === "Aktif" && !d.email);
      if (tm.length) L.push({ id: "email", lvl: "warn", n: tm.length, judul: `${tm.length} dokter aktif belum punya email`,
        detail: "Fitur Kirim Email ke DPJP tidak bisa dipakai untuk dokter ini", aksi: { t: "dokter" } });
      const ts = db.users.filter((u) => u.status === "Aktif" && !u.pw);
      if (ts.length) L.push({ id: "sandi", lvl: "warn", n: ts.length, judul: `${ts.length} pengguna aktif belum punya kata sandi`,
        detail: "Mereka belum bisa masuk. Buka Edit lalu isi kata sandi", aksi: { t: "pengguna" } });
    }
    return L;
  }

  // Status "sudah dibaca" disimpan per pengguna. Jika jumlah masalah berubah, peringatan itu menjadi belum dibaca lagi.
  const kunci = () => "akreva_notif_" + (Auth.user() || {}).username;
  const bacaTerbaca = () => { try { return JSON.parse(localStorage.getItem(kunci()) || "{}"); } catch (e) { return {}; } };
  const simpanTerbaca = (o) => { try { localStorage.setItem(kunci(), JSON.stringify(o)); } catch (e) {} };
  let terakhir = [];

  function renderNotif() {
    if (!Auth.user()) return;
    terakhir = daftarNotif();
    const sudah = bacaTerbaca(), baru = terakhir.filter((x) => sudah[x.id] !== String(x.n));
    const bd = F("notifBadge");
    bd.textContent = baru.length > 9 ? "9+" : baru.length; bd.hidden = baru.length === 0;
    bel2.title = baru.length ? `${baru.length} notifikasi belum dibaca` : "Notifikasi";
    const ikon = { bad: "!", warn: "!", info: "i" };
    menuN.innerHTML = `<div class="nt-head"><b>Notifikasi</b>${baru.length ? '<button class="nt-all" data-nt="semua">Tandai semua dibaca</button>' : ""}</div>` +
      (terakhir.length
        ? `<div class="nt-list">${terakhir.map((x) => `<button class="nt-item ${x.lvl} ${sudah[x.id] !== String(x.n) ? "unread" : ""}" data-nt="${x.id}">
            <span class="nt-dot">${ikon[x.lvl]}</span><span class="nt-txt"><b>${esc(x.judul)}</b><small>${esc(x.detail)}</small></span><span class="nt-go">›</span></button>`).join("")}</div>`
        : `<p class="nt-empty">✔ Tidak ada peringatan.<br>Semua rekam medis sudah lengkap dan data dalam kondisi baik.</p>`);
  }

  function buka(a) {
    if (a.t === "audit") {
      showPage("audit");
      ui.filter = "tidak"; ui.q = ""; F("searchInput").value = "";
      $$(".chip").forEach((c) => c.classList.toggle("active", c.dataset.filter === "tidak"));
      setTab(a.layanan);
    } else if (Auth.isAdmin()) {
      showPage("pengguna"); switchUtab(a.t);
    }
  }

  bel2.addEventListener("click", (e) => {
    e.stopPropagation();
    menuP.hidden = true;
    renderNotif();
    menuN.hidden = !menuN.hidden;
  });
  menuN.addEventListener("click", (e) => {
    e.stopPropagation();                       // supaya menu tidak tertutup saat isinya digambar ulang
    const b = e.target.closest("[data-nt]"); if (!b) return;
    const sudah = bacaTerbaca();
    if (b.dataset.nt === "semua") { terakhir.forEach((x) => (sudah[x.id] = String(x.n))); simpanTerbaca(sudah); renderNotif(); return; }
    const x = terakhir.find((n) => n.id === b.dataset.nt); if (!x) return;
    sudah[x.id] = String(x.n); simpanTerbaca(sudah);
    menuN.hidden = true; renderNotif(); buka(x.aksi);
  });

  // Perbarui otomatis setiap data disimpan, dari tab lain, dan berkala
  const _simpan = saveDB;
  saveDB = function () { const r = _simpan.apply(this, arguments); try { renderNotif(); } catch (e) {} return r; };
  window.addEventListener("storage", (e) => { if (e.key === KEY) { try { renderNotif(); } catch (x) {} } });
  setInterval(renderNotif, 60000);

  /* ====================== KARTU DATA AKUN ====================== */
  const fmt = (ms) => fmtDT(new Date(ms));
  function renderProfil() {
    const s = Auth.user(); if (!s) return;
    const u = s.sistem ? null : db.users.find((x) => x.username === s.username);
    const ini = (s.nama.replace(/^dr\.?\s*/i, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("") || "?").toUpperCase();
    const st = (t) => `<span class="rp ${t === "Aktif" ? "Aktif" : "Nonaktif"}">${esc(t)}</span>`;
    const baris = s.sistem
      ? [["ID Pengguna", "SISTEM"], ["Username", s.username], ["Email", "-"], ["Departemen", "Sistem"], ["Status", st("Aktif")], ["Masuk Sesi Ini", fmt(s.masuk)], ["Sesi Berakhir", fmt(s.masuk + MAKS)], ["Kata Sandi", "••••••••"]]
      : [["ID Pengguna", u.id], ["Username", u.username], ["Email", u.email || "-"], ["Departemen", u.dept || "-"], ["Status", st(u.status)], ["Masuk Sesi Ini", fmt(s.masuk)], ["Login Sebelumnya", u.loginSebelumnya && u.loginSebelumnya !== "-" ? u.loginSebelumnya : "Pertama kali masuk"], ["Sesi Berakhir", fmt(s.masuk + MAKS)], ["Kata Sandi", u.pw ? "••••••••" : "Belum diatur"]];
    const U = db.users, ringkas = Auth.isAdmin()
      ? `<div class="prof-sum">${[["Total", U.length], ["Aktif", U.filter((x) => x.status === "Aktif").length], ["Nonaktif", U.filter((x) => x.status !== "Aktif").length], ["Tanpa sandi", U.filter((x) => !x.pw).length]]
          .map((x) => `<div><strong>${x[1]}</strong><small>${x[0]}</small></div>`).join("")}</div>` : "";
    menuP.innerHTML = `<div class="prof-top"><span class="prof-av">${esc(ini)}</span><div><b>${esc(s.nama)}</b>
        <small>${esc(s.peran)}${s.sistem ? " · Akun sistem" : ""}</small></div></div>
      <div class="prof-rows">${baris.map((r) => `<div class="prof-row"><span>${r[0]}</span><b>${r[0] === "Status" ? r[1] : esc(r[1])}</b></div>`).join("")}</div>
      ${ringkas ? '<p class="prof-cap">Ringkasan akun pengguna</p>' + ringkas : ""}
      <div class="prof-act">${Auth.isAdmin() ? '<button data-pf="kelola">Kelola Pengguna</button>' : ""}<button class="out" data-pf="keluar">Keluar</button></div>`;
  }
  pill.setAttribute("aria-haspopup", "true");
  pill.addEventListener("click", (e) => {
    e.stopPropagation();
    menuN.hidden = true;
    renderProfil();
    menuP.hidden = !menuP.hidden;
  });
  menuP.addEventListener("click", (e) => {
    e.stopPropagation();
    const b = e.target.closest("[data-pf]"); if (!b) return;
    menuP.hidden = true;
    if (b.dataset.pf === "kelola") { showPage("pengguna"); switchUtab("pengguna"); }
    if (b.dataset.pf === "keluar") F("logoutBtn").click();
  });

  document.addEventListener("click", () => { menuP.hidden = true; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { menuP.hidden = true; menuN.hidden = true; } });

  /* ====================== AWAL ====================== */
  renderNotif();
  // Sekali per sesi login: munculkan peringatan paling penting sebagai toast
  try {
    const s = Auth.user(), tanda = "akreva_notif_toast", pernah = sessionStorage.getItem(tanda);
    if (s && pernah !== String(s.masuk)) {
      sessionStorage.setItem(tanda, String(s.masuk));
      const penting = terakhir.find((x) => x.lvl === "bad");
      if (penting) setTimeout(() => toast("⚠ " + penting.judul), 900);
    }
  } catch (e) {}
})();