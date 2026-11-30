/* =====================================================
   AKREVA - Audit Rekam Medis
   ===================================================== */

/* ---------- Konstanta ---------- */
const KEY = "akreva_v2";
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const LAYANAN = ["Rawat Inap", "Rawat Jalan", "IGD"];
const SPES = ["Obstetri & Ginekologi (Sp. OG)", "Anak (Sp. A)", "Penyakit Dalam (Sp. PD)", "Telinga Hidung Tenggorok Bedah Kepala Leher (Sp. THT-KL)", "Kedokteran Jiwa (Sp. KJ)", "Bedah (Sp. B)", "Neurologi (Sp. N)", "Mata (Sp. M)", "Kulit & Kelamin (Sp. KK)" ];
// dokter yang sudah dipakai di data pasien bawaan (dipakai juga saat memigrasi data lama)
const DOKTER_AWAL = {
  "dr. Tiurma Puanwulandari Butar Butar, Sp. OG": { email: "tiurmapuanwulandari@gmail.com", spes: SPES[0] },
  "dr. Alya Rizky Fauziah, Sp. OG.": { email: "alyarizkyfauziah02@gmail.com", spes: SPES[0] },
};
// ID berikutnya, mis. nextId(db.users, "USR-") -> "USR-011"
const nextId = (list, pre) => pre + String(list.reduce((m, x) => Math.max(m, parseInt(String(x.id).replace(/\D/g, ""), 10) || 0), 0) + 1).padStart(3, "0");

const DOCS = {
  "Rawat Inap": [
    "General Consent", "Surat Rujukan", "Hasil Pemeriksaan Laboratorium",
    "Hasil Pemeriksaan Radiologi", "Informed Consent", "Edukasi Pasien", "Persetujuan Rawat Inap", 
    "Formulir Penetapan DPJP", "Lembar Transfer Internal", "Asesmen Medis Pasien Rawat Inap", "Catatan Anestesi",
    "Asesmen Awal Pasien Rawat Inap Khusus Obstetri-Ginekologi", "Asesmen Pra Operasi", "Evaluasi Pra Sedasi", "Asesmen Pra Induksi",
    "Asuhan Keperawatan Pra Operasi", "Asuhan Keperawatan Intra Operasi", "Asuhan Keperawatan Post Operasi", "Catatan Jalannya Operasi",
    "Persetujuan Tindakan Anestesi", "Status Post Anestesi", "Catatan Pemberian Obat", "Laporan Operasi", "Resume Medis", "Ringkasan Masuk dan Keluar Rawat Inap",
    "Ringkasan Pasien Pulang"
  ],
  "Rawat Jalan": [
    "General Consent","Surat Rujukan", "Hasil Pemeriksaan Laboratorium", "Hasil Pemeriksaan Radiologi", "Resume Medis"],
  "IGD": ["General Consent", "Surat Rujukan", "Hasil Pemeriksaan Laboratorium",
    "Hasil Pemeriksaan Radiologi", "Informed Consent", "Edukasi Pasien", "Persetujuan Rawat Inap", 
    "Formulir Penetapan DPJP", "Lembar Transfer Internal", "Asesmen Medis Pasien Rawat Inap", "Catatan Anestesi",
    "Asesmen Awal Pasien Rawat Inap Khusus Obstetri-Ginekologi", "Asesmen Pra Operasi", "Evaluasi Pra Sedasi", "Asesmen Pra Induksi",
    "Asuhan Keperawatan Pra Operasi", "Asuhan Keperawatan Intra Operasi", "Asuhan Keperawatan Post Operasi", "Catatan Jalannya Operasi",
    "Persetujuan Tindakan Anestesi", "Status Post Anestesi", "Catatan Pemberian Obat", "Laporan Operasi", "Resume Medis", "Ringkasan Masuk dan Keluar Rawat Inap",
    "Ringkasan Pasien Pulang"],
};

/* ---------- Helper ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const F = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, "0");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function fmtDT(d = new Date()) {
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}`;
}
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function calcAge(iso) {
  if (!iso) return "";
  const b = new Date(iso), n = new Date();
  if (isNaN(b)) return "";
  let y = n.getFullYear() - b.getFullYear();
  let m = n.getMonth() - b.getMonth();
  if (n.getDate() < b.getDate()) m--;
  if (m < 0) { y--; m += 12; }
  return y < 0 ? "" : `${y} tahun ${m} bulan`;
}
function toast(msg) {
  const t = F("toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.hidden = true), 2600);
}

/* ---------- Kelengkapan ---------- */
// Y = ada & lengkap, T = tidak ada, TDD = tidak dapat dinilai (dikeluarkan dari perhitungan)
function calcPct(docs, layanan) {
  let num = 0, den = 0;
  (DOCS[layanan] || []).forEach((n) => {
    const v = (docs[n] || {}).val || "T";
    if (v === "TDD") return;
    den++;
    if (v === "Y") num++;
  });
  return den ? Math.round((num / den) * 100) : 0;
}
const pctOf = (p) => calcPct(p.docs || {}, p.layanan);
const isComplete = (p) => pctOf(p) === 100;
const barClass = (n) => (n >= 100 ? "" : n >= 50 ? "mid" : "low");

/* =====================================================
   DATA AWAL (SEED)
   ===================================================== */
const NAMA1 = ["Siti", "Dewi", "Fatimah", "Nur", "Sri", "Ani", "Rina", "Yuni", "Lilis", "Wati", "Ratna", "Endang", "Tutik", "Mira", "Putri", "Ayu", "Indah", "Lestari", "Wulan", "Sari"];
const NAMA2 = ["Rahayu", "Lestari", "Zahra", "Aminah", "Kartika", "Wulandari", "Safitri", "Handayani", "Puspita", "Anggraini", "Permata", "Utami", "Maharani", "Susanti", "Fitriani", "Novitasari", "Rahmawati", "Cahyani"];
const DIAG = [["Partus Normal", "O80.0"], ["Eklampsia", "O15.0"], ["Preeklampsia Berat", "O14.1"], ["Abortus Incompletus", "O06.4"], ["Hyperemesis Gravidarum", "O21.0"], ["Plasenta Previa", "O44.1"], ["Perdarahan Postpartum", "O72.1"], ["Persalinan Prematur", "O60.1"], ["Ketuban Pecah Dini", "O42.0"], ["Letak Sungsang", "O32.1"], ["Diabetes Gestasional", "O24.4"], ["Kehamilan Ektopik", "O00.1"], ["Mioma Uteri", "D25.9"], ["Kista Ovarium", "N83.2"], ["Sepsis Neonatal", "P36.4"], ["Hiperbilirubinemia Neonatal", "P59.9"], ["BBLR", "P07.1"], ["Asfiksia Neonatorum", "P21.9"]];
const ALAMAT = ["Sentolo", "Wates", "Pengasih", "Lendah", "Galur", "Temon", "Nanggulan", "Panjatan", "Kokap", "Girimulyo"];

function genBase(i) {
  const d = 1 + (i % 27);
  return {
    nik: "3401074" + String(1000000000 + i * 7654321).slice(-9),
    tglLahir: `${1980 + ((i * 3) % 25)}-${pad(1 + (i % 9))}-${pad(10 + (i % 9))}`,
    alamat: ALAMAT[i % ALAMAT.length],
    masuk: `2026-10-${pad(d)}`,
    keluar: `2026-10-${pad(d + 2)}`,
  };
}

function makeSeed() {
  const T = "dr. Tiurma Puanwulandari Butar Butar, Sp. OG", A = "dr. Alya Rizky Fauziah, Sp. OG.";
  const list = [
    { nama: "Siti Rahayu", rm: "123456", nik: "3401074505960001", tglLahir: "1996-05-05", alamat: "Sentolo", dpjp: T, diagnosis: "Partus Normal", icd: "O80.0", jaminan: "BPJS", masuk: "2026-09-02", keluar: "2026-09-04",
      history: [{ lama: { icd: "O80", diag: "Partus Normal", t: "12 Nov 2026, 12.23.24" }, baru: { icd: "O80.0", diag: "Partus Normal", t: "12 Nov 2026, 12.23.24" } }] },
    { nama: "Dewi Lestari", rm: "445671", dpjp: T, diagnosis: "Eklampsia", icd: "O15.0", jaminan: "BPJS" },
    { nama: "Fatimah Zahra", rm: "202688", dpjp: T, diagnosis: "Abortus Incompletus", icd: "O06.4", jaminan: "Umum" },
    { nama: "Nur Indah", rm: "212699", dpjp: A, diagnosis: "Sepsis Neonatal", icd: "P36.4", jaminan: "BPJS" },
    { nama: "Siti Aminah", rm: "943992", dpjp: T, diagnosis: "Hyperemesis Gravidarum", icd: "O21.0", jaminan: "BPJS" },
    { nama: "Dewi Kartika", rm: "331208", dpjp: T, diagnosis: "CPD", icd: "O33.9", jaminan: "BPJS" },
  ];
  for (let i = 6; i < 52; i++) {
    const [dg, ic] = DIAG[i % DIAG.length];
    list.push({
      nama: `${NAMA1[i % 20]} ${NAMA2[(i * 7) % 18]}`,
      rm: String(100000 + ((i * 7919) % 900000)),
      dpjp: i % 3 === 0 ? A : T, diagnosis: dg, icd: ic,
      jaminan: i % 11 === 5 ? "Asuransi" : i % 4 === 3 ? "Umum" : "BPJS",
    });
  }
  // contoh Rawat Jalan & IGD
  ["Rawat Jalan", "IGD"].forEach((lay, k) => {
    for (let j = 0; j < 3; j++) {
      const i = 60 + k * 10 + j;
      const [dg, ic] = DIAG[(i + 3) % DIAG.length];
      list.push({
        nama: `${NAMA1[(i + 4) % 20]} ${NAMA2[(i * 5) % 18]}`, rm: String(500000 + i * 37),
        dpjp: j % 2 ? A : T, diagnosis: dg, icd: ic, jaminan: "BPJS", layanan: lay,
      });
    }
  });

  const used = new Set();
  const patients = list.map((o, i) => {
    let rm = o.rm;
    while (used.has(rm)) rm = String(+rm + 1);
    used.add(rm);
    return Object.assign(
      { id: Date.now() * 100 + i, jk: "Perempuan", layanan: "Rawat Inap", docs: {}, history: [] },
      genBase(i), o, { rm }
    );
  });

  const users = [
    ["USR-001", "dr. Sari Dewi", "sari.admin", "Manajemen", "Admin", "Aktif", "12 Sep 2026, 08:12", "sari.dewi@akreva.id"],
    ["USR-002", "dr. Anisa Putri, SpOG", "anisa.spog", "Kebidanan", "Dokter", "Aktif", "12 Sep 2026, 07:45", "anisa.spog@gmail.com"],
    ["USR-003", "dr. Rina Susanti, SpOG", "rina.spog", "Kebidanan", "Dokter", "Aktif", "11 Sep 2026, 18:20", "rina.spog@gmail.com"],
    ["USR-004", "dr. Budi Santoso, SpA", "budi.spa", "Perinatologi", "Dokter", "Aktif", "10 Sep 2026, 12:00", "budi.spa@gmail.com"],
    ["USR-005", "Ria Pratiwi, AMd.RMIK", "ria.coder", "Rekam Medis", "Coder", "Aktif", "12 Sep 2026, 09:30", "ria.coder@akreva.id"],
    ["USR-006", "Budi Setiawan, AMd.RMIK", "budi.coder", "Rekam Medis", "Coder", "Aktif", "12 Sep 2026, 08:55", "budi.coder@akreva.id"],
    ["USR-007", "Siti Nurhaliza, S.Kep, Ns", "siti.perawat", "Rawat Inap", "Perawat", "Aktif", "11 Sep 2026, 14:05", "siti.perawat@akreva.id"],
    ["USR-008", "Agus Prasetyo, S.KM", "agus.verif", "Verifikasi", "Verifikator", "Nonaktif", "01 Sep 2026, 10:15", "agus.verif@akreva.id"],
  ].map((u) => ({ id: u[0], nama: u[1], username: u[2], dept: u[3], peran: u[4], status: u[5], login: u[6], email: u[7], pw: null })); // pw null = belum bisa login, isi lewat Edit
  const doctors = [
    [T, DOKTER_AWAL[T].email, DOKTER_AWAL[T].spes], [A, DOKTER_AWAL[A].email, DOKTER_AWAL[A].spes],
    ["dr. Anisa Putri, SpOG", "anisa.spog@gmail.com", SPES[0]], ["dr. Rina Susanti, SpOG", "rina.spog@gmail.com", SPES[0]], ["dr. Budi Santoso, SpA", "budi.spa@gmail.com", SPES[1]],
  ].map((x, i) => ({ id: "DOK-" + String(i + 1).padStart(3, "0"), nama: x[0], email: x[1], spes: x[2], status: "Aktif" }));

  const logs = [
    ["12 Nov 2026, 20.58.11", "dr. Admin", "Login", "Masuk ke sistem Akreva"],
    ["12 Nov 2026, 12.23.24", "dr. Admin", "Edit Pasien", "Kode diagnosis Siti Rahayu (123456): O80 → O80.0"],
    ["12 Nov 2026, 09.10.02", "Ria Pratiwi, AMd.RMIK", "Import CSV", "Import data pasien Rawat Inap"],
    ["11 Nov 2026, 16.42.37", "dr. Sari Dewi", "Tambah Pengguna", "Menambahkan Siti Nurhaliza, S.Kep, Ns"],
    ["11 Nov 2026, 08.01.55", "dr. Admin", "Login", "Masuk ke sistem Akreva"],
  ].map((l) => ({ t: l[0], user: l[1], aksi: l[2], detail: l[3] }));

  return { patients, users, doctors, logs };
}

/* ---------- Penyimpanan ---------- */
// Data lama (sebelum ada Daftar Dokter & kata sandi) dirapikan otomatis, tanpa menghapus apa pun
function migrate(d) {
  d.patients = d.patients || []; d.users = d.users || []; d.logs = d.logs || [];
  d.settings = d.settings || {};
  d.users.forEach((u) => { if (!("pw" in u)) u.pw = null; });
  if (!Array.isArray(d.doctors)) {
    // 1) dokter diambil dari pengguna berperan Dokter (cara lama), pengguna aslinya tetap ada
    d.doctors = d.users.filter((u) => u.peran === "Dokter").map((u) => ({ nama: u.nama, email: u.email || "", spes: u.dept || "-", status: u.status === "Aktif" ? "Aktif" : "Nonaktif" }));
    // 2) DPJP yang dipakai pasien tetapi belum ada di daftar ikut ditambahkan
    d.patients.forEach((p) => {
      if (p.dpjp && !d.doctors.some((x) => x.nama === p.dpjp)) {
        const k = DOKTER_AWAL[p.dpjp] || {};
        d.doctors.push({ nama: p.dpjp, email: k.email || "", spes: k.spes || "-", status: "Aktif" });
      }
    });
    d.doctors.forEach((x) => { x.id = nextId(d.doctors.filter((y) => y.id), "DOK-"); });
  }
  return d;
}
function loadDB() {
  let d = null;
  try { const r = localStorage.getItem(KEY); if (r) d = JSON.parse(r); } catch (e) {}
  d = migrate(d || makeSeed());
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
  return d;
}
let saveQueue = Promise.resolve();
function saveDB() {
  const snapshot = JSON.parse(JSON.stringify(db));
  try { localStorage.setItem(KEY, JSON.stringify(snapshot)); } catch (e) {
    console.error("Cache database lokal gagal disimpan:", e);
  }
  saveQueue = saveQueue.then(() => Auth.saveDatabase(snapshot, Auth.databaseRevision)).catch((error) => {
    console.error("Database bersama gagal disimpan:", error);
    toast(error.message || "Gagal menyimpan ke database bersama.");
  });
}
let db = loadDB();

function addLog(aksi, detail) {
  db.logs.unshift({ t: fmtDT(), user: (window.Auth && Auth.user() || {}).nama || "sistem", aksi, detail });
  db.logs = db.logs.slice(0, 200);
}
function doctors() {
  // DPJP hanya berasal dari tab Daftar Dokter (status Aktif)
  return db.doctors
    .filter((d) => d.status === "Aktif")
    .map((d) => ({ nama: d.nama, dept: d.spes, email: d.email }));
}
const emailOf = (nama) => (doctors().find((d) => d.nama === nama) || {}).email || "";

/* =====================================================
   NAVIGASI
   ===================================================== */
function showPage(n) {
  if (n === "pengguna" && !Auth.isAdmin()) { toast("Hanya Administrator yang dapat membuka Manajemen Pengguna"); n = "audit"; }
  ["beranda", "audit", "laporan", "pengguna"].forEach((p) => (F("page-" + p).hidden = p !== n));
  $$(".nav-link").forEach((a) => a.classList.toggle("active", a.dataset.page === n));
  F("userBtn").classList.toggle("active", n === "pengguna");
  if (n === "beranda" || n === "laporan") renderStats();
  if (n === "pengguna") { renderUsers(); renderDokter(); renderLogs(); }
}
$$(".nav-link").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); showPage(a.dataset.page); }));
F("userBtn").addEventListener("click", () => showPage("pengguna"));
F("settingBtn").addEventListener("click", () => toast("Pengaturan belum tersedia"));

/* =====================================================
   HALAMAN AUDIT
   ===================================================== */
const ui = { filter: "semua", tab: "Rawat Inap", q: "" };

function renderAudit() {
  const inTab = db.patients.filter((p) => p.layanan === ui.tab);
  F("cntAll").textContent = inTab.length;
  F("cntOk").textContent = inTab.filter(isComplete).length;
  F("cntBad").textContent = inTab.filter((p) => !isComplete(p)).length;

  const q = ui.q.toLowerCase();
  const rows = inTab.filter((p) => {
    if (ui.filter === "lengkap" && !isComplete(p)) return false;
    if (ui.filter === "tidak" && isComplete(p)) return false;
    return !q || p.nama.toLowerCase().includes(q) || p.rm.includes(q);
  });

  const jmlKunj = {}; db.patients.forEach((p) => { jmlKunj[p.rm] = (jmlKunj[p.rm] || 0) + 1; });
  F("tbody").innerHTML = rows.map((p) => {
    const pc = pctOf(p), tot = jmlKunj[p.rm];
    const tag = tot > 1 ? ` <em class="visit-tag" title="Pasien ini punya ${tot} kunjungan">Kunjungan ${kunjunganKe(p)}/${tot}</em>` : "";
    return `<tr>
      <td>${esc(p.nama)}<span class="sub-code">${esc(p.rm)}${tag}</span></td>
      <td>${esc(p.dpjp)}</td>
      <td>${esc(p.diagnosis)}<span class="sub-code">${esc(p.icd)}</span></td>
      <td><span class="pill ${esc(p.jaminan)}">${esc(p.jaminan)}</span></td>
      <td><div class="progress-wrap"><div class="progress"><i class="${barClass(pc)}" style="width:${pc}%"></i></div><span class="pct">${pc}%</span></div></td>
      <td><button class="kebab" data-id="${p.id}" title="Aksi">⋮</button></td>
    </tr>`;
  }).join("");
  F("emptyMsg").hidden = rows.length > 0;
  renderStats();
}

$$(".chip").forEach((b) => b.addEventListener("click", () => {
  $$(".chip").forEach((c) => c.classList.remove("active"));
  b.classList.add("active"); ui.filter = b.dataset.filter; renderAudit();
}));
function setTab(t) {
  ui.tab = t;
  $$(".tab").forEach((x) => x.classList.toggle("active", x.dataset.tab === t));
  renderAudit();
}
$$(".tab").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
F("searchInput").addEventListener("input", (e) => { ui.q = e.target.value.trim(); renderAudit(); });

/* ---------- Menu titik tiga ---------- */
const rowMenu = F("rowMenu");
document.addEventListener("click", (e) => {
  const k = e.target.closest(".kebab");
  if (k) {
    e.stopPropagation();
    rowMenu.dataset.id = k.dataset.id;
    rowMenu.hidden = false;
    const r = k.getBoundingClientRect(), w = rowMenu.offsetWidth, h = rowMenu.offsetHeight;
    let top = r.bottom + 6;
    if (top + h > innerHeight - 10) top = r.top - h - 6;
    rowMenu.style.top = top + "px";
    rowMenu.style.left = Math.max(8, r.right - w) + "px";
    return;
  }
  rowMenu.hidden = true;
  if (!e.target.closest(".notif-wrap")) F("notifMenu").hidden = true;
});
window.addEventListener("scroll", () => (rowMenu.hidden = true), true);
{ const b = document.createElement("button"); b.dataset.act = "kunjungan"; b.textContent = "+ Tambah Kunjungan"; rowMenu.querySelector('[data-act="edit"]').after(b); }
rowMenu.addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]");
  if (!act) return;
  const id = Number(rowMenu.dataset.id);
  if (act.dataset.act === "edit") openEdit(id);
  if (act.dataset.act === "kunjungan") openVisit(id);
  if (act.dataset.act === "hapus") askDeletePatient(id);
});

function askDeletePatient(id) {
  const p = db.patients.find((x) => x.id === id);
  if (!p) return;
  confirmBox("Hapus Data Pasien",
    `Anda akan menghapus data pasien <b>${esc(p.nama)}</b> (${esc(p.rm)}). Tindakan ini akan dicatat di log aktivitas dan tidak dapat dibatalkan.`,
    "Ya, Hapus",
    () => {
      db.patients = db.patients.filter((x) => x.id !== id);
      addLog("Hapus Pasien", `${p.nama} (${p.rm})`);
      saveDB(); renderAudit(); toast("Data pasien dihapus");
    });
}

/* =====================================================
   MODAL KONFIRMASI
   ===================================================== */
let confirmFn = null;
function confirmBox(title, html, okText, fn) {
  F("cTitle").textContent = title;
  F("cMsg").innerHTML = html;
  F("cOk").textContent = okText;
  confirmFn = fn;
  F("modalConfirm").hidden = false;
}
F("cOk").addEventListener("click", () => { F("modalConfirm").hidden = true; if (confirmFn) confirmFn(); confirmFn = null; });
F("cCancel").addEventListener("click", () => { F("modalConfirm").hidden = true; confirmFn = null; });

/* =====================================================
   MODAL TAMBAH / EDIT PASIEN
   ===================================================== */
let mode = "add", editId = null, draft = {}, pendingDoc = null, visitOf = null;

/* ---------- Kunjungan: satu pasien (No. RM sama) bisa punya beberapa kunjungan, tiap kunjungan punya berkas sendiri ---------- */
const kunjunganList = (rm) => db.patients.filter((p) => p.rm === rm).sort((a, b) => (a.masuk || "").localeCompare(b.masuk || "") || a.id - b.id);
const kunjunganKe = (p) => kunjunganList(p.rm).findIndex((x) => x.id === p.id) + 1;
const IDENTITAS = ["fNama", "fNik", "fRm", "fTgl", "fJk"];
function kunciIdentitas(on) { IDENTITAS.forEach((id) => { F(id).disabled = on; }); }

function fillDpjp(selected) {
  const list = doctors();
  if (selected && !list.some((d) => d.nama === selected)) list.push({ nama: selected, dept: "" });
  F("fDpjp").innerHTML = `<option value="" disabled selected>Pilih nama DPJP</option>` +
    list.map((d) => `<option value="${esc(d.nama)}">${esc(d.nama)}${d.dept ? " - " + esc(d.dept) : ""}</option>`).join("");
  if (selected) F("fDpjp").value = selected;
}
function clearErr() {
  $$("#formPasien .err").forEach((e) => (e.textContent = ""));
  $$("#formPasien .invalid").forEach((i) => i.classList.remove("invalid"));
}
function setErr(id, msg) {
  F(id).classList.add("invalid");
  const e = F("err-" + id); if (e) e.textContent = msg;
}
F("formPasien").addEventListener("input", (e) => {
  e.target.classList.remove("invalid");
  const er = F("err-" + e.target.id); if (er) er.textContent = "";
});

["fNik", "fRm"].forEach((id) =>
  F(id).addEventListener("input", (e) => (e.target.value = e.target.value.replace(/\D/g, "")))
);
F("fTgl").addEventListener("change", (e) => (F("fUmur").value = calcAge(e.target.value)));
F("fDpjp").addEventListener("change", (e) => (F("fEmail").value = emailOf(e.target.value)));
F("fRuang").addEventListener("change", () => { if (mode === "edit") renderDocs(); });

function openAdd() {
  mode = "add"; editId = null; draft = {}; visitOf = null; kunciIdentitas(false);
  F("formPasien").reset(); clearErr();
  fillDpjp("");
  F("fEmail").value = ""; F("fUmur").value = "";
  F("pasienTitle").textContent = "Tambah Pasien";
  F("pasienSub").textContent = "Isi form di bawah untuk menambahkan data pasien";
  F("pasienBox").classList.remove("wide");
  F("grpTanggal").hidden = true; F("grpUpload").hidden = false; F("colDocs").hidden = true;
  F("fRuang").value = ui.tab;
  F("modalPasien").hidden = false;
  F("fNama").focus();
}

function openEdit(id) {
  const p = db.patients.find((x) => x.id === id);
  if (!p) return;
  mode = "edit"; editId = id; visitOf = null; kunciIdentitas(false);
  draft = JSON.parse(JSON.stringify(p.docs || {}));
  F("formPasien").reset(); clearErr();
  fillDpjp(p.dpjp);
  F("fNama").value = p.nama; F("fNik").value = p.nik; F("fRm").value = p.rm;
  F("fTgl").value = p.tglLahir; F("fUmur").value = calcAge(p.tglLahir);
  F("fJk").value = p.jk; F("fAlamat").value = p.alamat;
  F("fEmail").value = emailOf(p.dpjp);
  F("fDiag").value = p.diagnosis; F("fIcd").value = p.icd;
  F("fMasuk").value = p.masuk || ""; F("fKeluar").value = p.keluar || "";
  F("fKondisi").value = p.meninggal ? "Meninggal" : (p.kondisi === "Dirujuk" ? "Dirujuk" : "Pulang");
  F("fRuang").value = p.layanan; F("fJaminan").value = p.jaminan;

  F("pasienTitle").textContent = "Edit Pasien";
  F("pasienSub").textContent = "Isi form di bawah untuk memperbarui data pasien";
  F("pasienBox").classList.add("wide");
  F("grpTanggal").hidden = false; F("grpUpload").hidden = true; F("colDocs").hidden = false;
  renderDocs(); renderHistory(p); renderVisits(p);
  F("modalPasien").hidden = false;
}

// Kunjungan baru untuk pasien yang sudah ada: identitas dikunci, diagnosis/ruang/DPJP/berkas diisi baru
function openVisit(id) {
  const p = db.patients.find((x) => x.id === id); if (!p) return;
  openAdd(); visitOf = p;
  F("fNama").value = p.nama; F("fNik").value = p.nik; F("fRm").value = p.rm;
  F("fTgl").value = p.tglLahir; F("fUmur").value = calcAge(p.tglLahir); F("fJk").value = p.jk;
  F("fAlamat").value = p.alamat; F("fJaminan").value = p.jaminan;
  kunciIdentitas(true);
  const n = kunjunganList(p.rm).length + 1;
  F("pasienTitle").textContent = "Tambah Kunjungan Baru";
  F("pasienSub").textContent = `${p.nama} · No. RM ${p.rm} · kunjungan ke-${n}. Isi form di bawah untuk menambahkan kunjungan baru`;
  F("fDiag").focus();
}
// Daftar kunjungan lain milik pasien yang sama (di panel Edit)
if (!F("visitList")) {
  F("histList").insertAdjacentHTML("afterend", '<hr class="sep" /><h4>Riwayat Kunjungan</h4><div id="visitList"></div>');
}
function renderVisits(p) {
  const all = kunjunganList(p.rm);
  F("visitList").innerHTML = all.map((x, i) => {
    const pc = pctOf(x), aktif = x.id === p.id;
    return `<button type="button" class="visit-item${aktif ? " on" : ""}" data-visit="${x.id}" ${aktif ? 'aria-current="true"' : ""}>
      <b>Kunjungan ${i + 1}${aktif ? " (sedang dibuka)" : ""}</b>
      <span>${esc(x.layanan)} · ${esc(x.diagnosis)} <small class="mono">${esc(x.icd)}</small></span>
      <small>${esc(x.masuk || "-")} · kelengkapan ${pc}%${x.meninggal ? " · meninggal" : x.kondisi === "Dirujuk" ? " · dirujuk" : ""}</small></button>`;
  }).join("") + `<button type="button" class="btn btn-light visit-add" id="visitAdd">+ Tambah Kunjungan Baru</button>`;
}
F("visitList").addEventListener("click", (e) => {
  const it = e.target.closest("[data-visit]");
  if (it) { if (+it.dataset.visit !== editId) openEdit(+it.dataset.visit); return; }
  if (e.target.closest("#visitAdd")) openVisit(editId);
});

F("addBtn").addEventListener("click", openAdd);
F("cancelPasien").addEventListener("click", () => (F("modalPasien").hidden = true));

/* ---------- Daftar berkas (Edit) ---------- */
function renderDocs() {
  const names = DOCS[F("fRuang").value || "Rawat Inap"];
  F("docList").innerHTML = names.map((n) => {
    const d = draft[n] || { val: "T" };
    const st = d.val === "Y" ? ["ok", "Lengkap"] : d.val === "TDD" ? ["na", "TDD"] : ["bad", "Belum lengkap"];
    const nm = esc(n);
    return `<div class="doc-card">
      <div class="doc-top">
        <input type="checkbox" class="doc-chk" data-doc="${nm}" ${d.val === "Y" ? "checked" : ""} />
        <span class="doc-name">${nm}</span>
        <button type="button" class="doc-x" data-doc="${nm}" title="Reset berkas">✗</button>
      </div>
      <div class="doc-bot">
        <div class="seg">${["Y", "T", "TDD"].map((v) =>
          `<button type="button" data-doc="${nm}" data-val="${v}" class="${d.val === v ? "on-" + v : ""}" title="${v === "Y" ? "Ya" : v === "T" ? "Tidak" : "Tidak Dapat Dinilai"}">${v}</button>`).join("")}</div>
        <button type="button" class="doc-badge ${st[0]}" data-upload="${nm}" title="Klik untuk unggah PDF">${st[1]}</button>
        ${d.file ? `<small class="fname" title="${esc(d.file.name)}">📎 ${esc(d.file.name)}</small>` : ""}
      </div>
    </div>`;
  }).join("");
  updateDocProgress();
}
function updateDocProgress() {
  const pc = calcPct(draft, F("fRuang").value || "Rawat Inap");
  const bar = F("docBar");
  bar.style.width = pc + "%"; bar.className = barClass(pc);
  F("docPct").textContent = pc + "%";
}

F("docList").addEventListener("click", (e) => {
  const seg = e.target.closest("[data-val]");
  if (seg) {
    const n = seg.dataset.doc, v = seg.dataset.val;
    const cur = draft[n] || {};
    draft[n] = { val: v, file: v === "Y" ? cur.file : undefined };
    renderDocs(); return;
  }
  const x = e.target.closest(".doc-x");
  if (x) { delete draft[x.dataset.doc]; renderDocs(); return; }
  const up = e.target.closest("[data-upload]");
  if (up) { pendingDoc = up.dataset.upload; F("docFile").click(); }
});
F("docList").addEventListener("change", (e) => {
  const c = e.target.closest(".doc-chk");
  if (!c) return;
  const n = c.dataset.doc, cur = draft[n] || {};
  draft[n] = c.checked ? { val: "Y", file: cur.file } : { val: "T" };
  renderDocs();
});
F("docFile").addEventListener("change", (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f || !pendingDoc) return;
  const msg = checkPdf(f);
  if (msg) { toast(msg); return; }
  draft[pendingDoc] = { val: "Y", file: { name: f.name, size: f.size } };
  renderDocs();
});

function checkPdf(f) {
  const isPdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name);
  if (!isPdf) return "Berkas harus berformat PDF";
  if (f.size > 10 * 1024 * 1024) return "Ukuran berkas maksimal 10 MB";
  return "";
}

/* ---------- Riwayat diagnosis ---------- */
function renderHistory(p) {
  const h = p.history || [];
  F("histList").innerHTML = h.length
    ? h.slice().reverse().map((x) => `
      <div class="hist"><span class="tag lama">lama</span><div><b class="mono">${esc(x.lama.icd)}</b> — ${esc(x.lama.diag)}<small>${esc(x.lama.t)}</small></div></div>
      <div class="hist"><span class="tag baru">baru</span><div><b class="mono">${esc(x.baru.icd)}</b> — ${esc(x.baru.diag)}<small>${esc(x.baru.t)}</small></div></div>`).join("")
    : `<p class="muted-p">Belum ada perubahan diagnosis.</p>`;
}

/* ---------- Kirim email ke DPJP ---------- */
F("btnEmail").addEventListener("click", () => {
  const p = db.patients.find((x) => x.id === editId);
  if (!p) return;
  const email = F("fEmail").value;
  if (!email) { toast("Pilih DPJP terlebih dahulu"); return; }
  const names = DOCS[F("fRuang").value] || [];
  const missing = names.filter((n) => ((draft[n] || {}).val || "T") === "T");
  if (!missing.length) { toast("Semua berkas sudah lengkap"); return; }
  const subject = `Kelengkapan Rekam Medis - ${p.nama} (${p.rm})`;
  const body =
`Yth. ${F("fDpjp").value},

Mohon melengkapi berkas rekam medis pasien berikut:
Nama      : ${p.nama}
No. RM    : ${p.rm}
Diagnosis : ${F("fDiag").value} (${F("fIcd").value})

Berkas yang belum lengkap:
${missing.map((m, i) => `${i + 1}. ${m}`).join("\n")}

Terima kasih.
Akreva - Audit Rekam Medis`;
  addLog("Kirim Email", `Email kelengkapan berkas ${p.nama} (${p.rm}) ke ${F("fDpjp").value}`);
  saveDB();
  window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  toast("Membuka aplikasi email...");
});

/* ---------- Simpan (Tambah / Edit) ---------- */
F("formPasien").addEventListener("submit", (e) => {
  e.preventDefault();
  clearErr();
  let ok = true;
  const bad = (id, m) => { setErr(id, m); ok = false; };

  const v = {
    nama: F("fNama").value.trim(), nik: F("fNik").value.trim(), rm: F("fRm").value.trim(),
    tgl: F("fTgl").value, jk: F("fJk").value, alamat: F("fAlamat").value.trim(),
    dpjp: F("fDpjp").value, diag: F("fDiag").value.trim(), icd: F("fIcd").value.trim().toUpperCase(),
    masuk: F("fMasuk").value, keluar: F("fKeluar").value, kondisi: F("fKondisi").value, wafat: F("fKondisi").value === "Meninggal",
    ruang: F("fRuang").value, jaminan: F("fJaminan").value,
  };

  if (!v.nama) bad("fNama", "Nama pasien wajib diisi");
  if (!/^\d{16}$/.test(v.nik)) bad("fNik", "NIK harus 16 digit angka");
  if (!/^\d{6}$/.test(v.rm)) bad("fRm", "No. RM harus 6 digit angka");
  else {
    const sama = db.patients.filter((p) => p.rm === v.rm && p.id !== editId);
    if (mode === "add" && !visitOf && sama.length) bad("fRm", "No. RM sudah terdaftar. Untuk kunjungan baru pasien ini, gunakan menu ⋮ → Tambah Kunjungan");
    else if (mode === "edit" && sama.some((p) => p.nik !== v.nik)) bad("fRm", "No. RM sudah dipakai pasien lain");
  }
  if (!v.tgl) bad("fTgl", "Tanggal lahir wajib diisi");
  else if (new Date(v.tgl) > new Date()) bad("fTgl", "Tanggal lahir tidak valid");
  if (!v.jk) bad("fJk", "Pilih jenis kelamin");
  if (!v.alamat) bad("fAlamat", "Alamat wajib diisi");
  if (!v.dpjp) bad("fDpjp", "Pilih nama DPJP");
  if (!v.diag) bad("fDiag", "Diagnosis wajib diisi");
  if (!/^[A-Z]\d{2}(\.\d{1,2})?$/.test(v.icd)) bad("fIcd", "Format ICD-10 tidak valid (contoh: O80 atau O80.0)");
  if (!v.ruang) bad("fRuang", "Pilih ruang");
  if (!v.jaminan) bad("fJaminan", "Pilih jaminan");

  let consent = null;
  if (mode === "add") {
    const f = F("fConsent").files[0];
    if (!f) bad("fConsent", "General Consent wajib diunggah (PDF)");
    else { const m = checkPdf(f); if (m) bad("fConsent", m); else consent = { name: f.name, size: f.size }; }
  } else {
    if (!v.masuk) bad("fMasuk", "Tanggal masuk wajib diisi");
    if (v.masuk && v.keluar && v.keluar < v.masuk) bad("fKeluar", "Tanggal keluar tidak boleh sebelum tanggal masuk");
  }

  if (!ok) {
    const first = $("#formPasien .invalid");
    if (first) first.scrollIntoView({ block: "center", behavior: "smooth" });
    return;
  }

  if (mode === "add") {
    db.patients.unshift({
      id: Date.now(), nama: v.nama, nik: v.nik, rm: v.rm, tglLahir: v.tgl, jk: v.jk, alamat: v.alamat,
      dpjp: v.dpjp, diagnosis: v.diag, icd: v.icd, masuk: todayISO(), keluar: "",
      layanan: v.ruang, jaminan: v.jaminan,
      docs: { "General Consent": { val: "Y", file: consent } }, history: [],
    });
    if (visitOf) {
      addLog("Tambah Kunjungan", `${v.nama} (${v.rm}) - kunjungan ke-${kunjunganList(v.rm).length} - ${v.ruang}`);
      toast(`Kunjungan ke-${kunjunganList(v.rm).length} berhasil ditambahkan`);
    } else {
      addLog("Tambah Pasien", `${v.nama} (${v.rm}) - ${v.ruang}`);
      toast("Pasien berhasil ditambahkan");
    }
  } else {
    const p = db.patients.find((x) => x.id === editId);
    if (p.icd !== v.icd || p.diagnosis !== v.diag) {
      const now = fmtDT();
      p.history = p.history || [];
      p.history.push({ lama: { icd: p.icd, diag: p.diagnosis, t: p.diagTime || now }, baru: { icd: v.icd, diag: v.diag, t: now } });
      p.diagTime = now;
      addLog("Edit Diagnosis", `${v.nama} (${v.rm}): ${p.icd} → ${v.icd}`);
    }
    const kLama = p.meninggal ? "Meninggal" : (p.kondisi || "Pulang");
    if (kLama !== v.kondisi) addLog("Kondisi Pulang", `${v.nama} (${v.rm}): ${kLama} → ${v.kondisi}`);
    p.meninggal = v.wafat; p.kondisi = v.kondisi;
    // identitas pasien sama di semua kunjungan: perubahan nama/NIK/RM/tgl lahir/JK ikut diterapkan ke kunjungan lain
    db.patients.filter((x) => x.rm === p.rm && x.id !== p.id).forEach((x) => Object.assign(x, { nama: v.nama, nik: v.nik, rm: v.rm, tglLahir: v.tgl, jk: v.jk }));
    Object.assign(p, {
      nama: v.nama, nik: v.nik, rm: v.rm, tglLahir: v.tgl, jk: v.jk, alamat: v.alamat,
      dpjp: v.dpjp, diagnosis: v.diag, icd: v.icd, masuk: v.masuk, keluar: v.keluar,
      layanan: v.ruang, jaminan: v.jaminan, docs: draft,
    });
    addLog("Edit Pasien", `${v.nama} (${v.rm}) - kelengkapan ${pctOf(p)}%`);
    toast("Data pasien diperbarui");
  }
  saveDB();
  F("modalPasien").hidden = true;
  setTab(v.ruang);
});

/* =====================================================
   IMPORT CSV
   Header: nama,nik,rm,tgl_lahir,jk,alamat,dpjp,diagnosis,icd,jaminan,layanan
   ===================================================== */
F("importBtn").addEventListener("click", () => F("csvFile").click());
F("csvFile").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const lines = reader.result.split(/\r?\n/).filter((l) => l.trim());
    const head = lines.shift().split(",").map((h) => h.trim().toLowerCase());
    let added = 0, skipped = 0;
    lines.forEach((line, i) => {
      const c = line.split(",").map((x) => x.trim());
      const r = Object.fromEntries(head.map((h, k) => [h, c[k] || ""]));
      if (!r.nama || !/^\d{6}$/.test(r.rm) || db.patients.some((p) => p.rm === r.rm)) { skipped++; return; }
      db.patients.push({
        id: Date.now() + i, nama: r.nama, nik: r.nik, rm: r.rm, tglLahir: r.tgl_lahir, jk: r.jk || "Perempuan",
        alamat: r.alamat, dpjp: r.dpjp, diagnosis: r.diagnosis, icd: (r.icd || "").toUpperCase(),
        jaminan: ["BPJS", "Umum", "Asuransi"].includes(r.jaminan) ? r.jaminan : "BPJS",
        layanan: LAYANAN.includes(r.layanan) ? r.layanan : "Rawat Inap",
        masuk: todayISO(), keluar: "", docs: {}, history: [],
      });
      added++;
    });
    addLog("Import CSV", `${added} pasien ditambahkan, ${skipped} dilewati`);
    saveDB(); renderAudit();
    toast(`Import selesai: ${added} ditambahkan, ${skipped} dilewati`);
    e.target.value = "";
  };
  reader.readAsText(file);
});

/* =====================================================
   BERANDA & LAPORAN
   ===================================================== */
function renderStats() {
  const total = db.patients.length;
  const ok = db.patients.filter(isComplete).length;
  const avg = total ? Math.round(db.patients.reduce((a, p) => a + pctOf(p), 0) / total) : 0;
  F("stTotal").textContent = total; F("stOk").textContent = ok;
  F("stBad").textContent = total - ok; F("stAvg").textContent = avg + "%";
  F("reportBars").innerHTML = LAYANAN.map((l) => {
    const g = db.patients.filter((p) => p.layanan === l);
    const a = g.length ? Math.round(g.reduce((s, p) => s + pctOf(p), 0) / g.length) : 0;
    return `<div class="bar-row"><b>${l}</b> — ${g.length} pasien, rata-rata ${a}%
      <div class="progress"><i class="${barClass(a)}" style="width:${a}%"></i></div></div>`;
  }).join("");
}

/* =====================================================
   MANAJEMEN PENGGUNA = akun yang BOLEH MASUK ke web (username + kata sandi)
   DAFTAR DOKTER      = dokter/DPJP yang muncul di pilihan "Nama DPJP" (tanpa login)
   ===================================================== */
let uRole = "Semua", uEditId = null, dEditId = null, dSearch = "";
const sesi = () => (window.Auth && Auth.user()) || {};
const isSelf = (u) => !!u && u.username === sesi().username;

/* ---------- Tab: Manajemen Pengguna | Daftar Dokter | Log Aktivitas ---------- */
function switchUtab(t) {
  $$(".utab").forEach((x) => x.classList.toggle("active", x.dataset.utab === t));
  ["pengguna", "dokter", "log"].forEach((k) => (F("utab-" + k).hidden = k !== t));
  if (t === "pengguna") renderUsers();
  if (t === "dokter") renderDokter();
  if (t === "log") renderLogs();
}
$$(".utab").forEach((b) => b.addEventListener("click", () => switchUtab(b.dataset.utab)));

/* ---------- Tabel pengguna ---------- */
function renderUsers() {
  const U = db.users;
  F("uTotal").textContent = U.length;
  F("uAktif").textContent = U.filter((u) => u.status === "Aktif").length;
  F("uDokter").textContent = U.filter((u) => u.peran === "Dokter").length;
  F("uCoder").textContent = U.filter((u) => u.peran === "Coder").length;
  F("uNon").textContent = U.filter((u) => u.status === "Nonaktif").length;

  const rows = U.filter((u) => uRole === "Semua" || u.peran === uRole);
  F("utbody").innerHTML = rows.map((u) => {
    const self = isSelf(u), tip = self ? ' title="Tidak bisa untuk akun yang sedang Anda pakai"' : "";
    return `<tr>
    <td class="uid">${esc(u.id)}</td>
    <td>${esc(u.nama)}${self ? ' <span class="rp Aktif">Anda</span>' : ""}</td>
    <td class="umono">${esc(u.username)}</td>
    <td>${esc(u.dept)}</td>
    <td><span class="rp ${esc(u.peran)}">${esc(u.peran)}</span></td>
    <td>${u.pw ? '<span class="pwdots" title="Disimpan terenkripsi (hash), tidak bisa dilihat">••••••••</span>' : '<span class="rp Nonaktif" title="Belum bisa login. Klik Edit lalu isi kata sandi">Belum diatur</span>'}</td>
    <td><span class="rp ${esc(u.status)}">${esc(u.status)}</span></td>
    <td class="umono">${esc(u.login)}</td>
    <td style="white-space:nowrap">
      <button class="abtn" data-uact="edit" data-id="${esc(u.id)}">Edit</button>
      <button class="abtn ${u.status === "Aktif" ? "warn" : "ok"}" data-uact="toggle" data-id="${esc(u.id)}" ${self ? "disabled" : ""}${tip}>${u.status === "Aktif" ? "Nonaktif" : "Aktifkan"}</button>
      <button class="abtn danger" data-uact="hapus" data-id="${esc(u.id)}" ${self ? "disabled" : ""}${tip}>Hapus</button>
    </td></tr>`;
  }).join("");
  F("uEmpty").hidden = rows.length > 0;
}
function renderLogs() {
  F("logBody").innerHTML = db.logs.map((l) => `<tr>
    <td class="umono">${esc(l.t)}</td><td>${esc(l.user)}</td>
    <td><span class="rp Dokter">${esc(l.aksi)}</span></td><td>${esc(l.detail)}</td></tr>`).join("");
}
$$(".rchip").forEach((b) => b.addEventListener("click", () => {
  $$(".rchip").forEach((x) => x.classList.toggle("active", x === b));
  uRole = b.dataset.role; renderUsers();
}));

F("utbody").addEventListener("click", (e) => {
  const b = e.target.closest("[data-uact]");
  if (!b || b.disabled) return;
  const u = db.users.find((x) => x.id === b.dataset.id);
  if (!u) return;
  if (b.dataset.uact === "edit") openUser(u);
  if (b.dataset.uact === "toggle") {
    if (isSelf(u)) return toast("Akun yang sedang dipakai tidak bisa dinonaktifkan");
    u.status = u.status === "Aktif" ? "Nonaktif" : "Aktif";
    addLog(u.status === "Aktif" ? "Aktifkan Pengguna" : "Nonaktifkan Pengguna", `${u.nama} (${u.username})`);
    saveDB(); renderUsers(); toast(`${u.nama} ${u.status === "Aktif" ? "diaktifkan" : "dinonaktifkan"}`);
  }
  if (b.dataset.uact === "hapus") {
    if (isSelf(u)) return toast("Akun yang sedang dipakai tidak bisa dihapus");
    confirmBox("Hapus Pengguna",
      `Anda akan menghapus pengguna <b>${esc(u.nama)}</b> (${esc(u.username)}). Akun ini tidak akan bisa masuk lagi. Tindakan ini akan dicatat di log aktivitas dan tidak dapat dibatalkan.`,
      "Ya, Hapus",
      () => {
        db.users = db.users.filter((x) => x.id !== u.id);
        addLog("Hapus Pengguna", `${u.nama} (${u.username})`);
        saveDB(); renderUsers(); toast("Pengguna dihapus");
      });
  }
});

/* ---------- Form Tambah / Edit Pengguna ---------- */
function openUser(u) {
  uEditId = u ? u.id : null;
  F("formUser").reset();
  $$("#formUser .err").forEach((x) => (x.textContent = ""));
  $$("#formUser .invalid").forEach((x) => x.classList.remove("invalid"));
  F("uTitle").textContent = u ? "Edit Pengguna" : "Tambah Pengguna";
  F("uSub").textContent = u ? "Perbarui data akun. Kosongkan kata sandi jika tidak ingin mengubahnya." : "Akun ini dipakai untuk masuk ke web Akreva.";
  F("uPass").placeholder = u ? "Kosongkan jika tidak diubah" : "Minimal 6 karakter";
  F("uPass2").placeholder = u ? "Kosongkan jika tidak diubah" : "Ketik ulang kata sandi";
  F("uPass").type = F("uPass2").type = "password"; F("uShow").checked = false;
  F("uUsername").readOnly = isSelf(u);
  if (u) {
    F("uNama").value = u.nama; F("uUsername").value = u.username; F("uEmail").value = u.email || "";
    F("uDept").value = u.dept; F("uPeran").value = u.peran; F("uStatus").value = u.status;
  }
  F("modalUser").hidden = false;
  F("uNama").focus();
}
F("addUserBtn").addEventListener("click", () => openUser(null));
F("cancelUser").addEventListener("click", () => (F("modalUser").hidden = true));
F("uShow").addEventListener("change", (e) => { F("uPass").type = F("uPass2").type = e.target.checked ? "text" : "password"; });

F("formUser").addEventListener("input", (e) => {
  e.target.classList.remove("invalid");
  const er = F("err-" + e.target.id); if (er) er.textContent = "";
});
F("formUser").addEventListener("submit", (e) => {
  e.preventDefault();
  let ok = true;
  const bad = (id, m) => { F(id).classList.add("invalid"); F("err-" + id).textContent = m; ok = false; };
  const v = {
    nama: F("uNama").value.trim(), username: F("uUsername").value.trim().toLowerCase(),
    email: F("uEmail").value.trim(), dept: F("uDept").value.trim(),
    peran: F("uPeran").value, status: F("uStatus").value,
  };
  const pass = F("uPass").value, pass2 = F("uPass2").value;
  const lama = uEditId ? db.users.find((x) => x.id === uEditId) : null;

  if (!v.nama) bad("uNama", "Nama wajib diisi");
  if (!/^[a-z0-9._-]{3,}$/.test(v.username)) bad("uUsername", "Username minimal 3 karakter (huruf kecil, angka, titik, - atau _)");
  else if (v.username === Auth.SISTEM_USER || db.users.some((u) => u.username === v.username && u.id !== uEditId)) bad("uUsername", "Username sudah dipakai");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) bad("uEmail", "Format email tidak valid");
  if (!v.dept) bad("uDept", "Departemen wajib diisi");
  if (!lama || pass || pass2) {   // akun baru wajib punya kata sandi; saat edit hanya jika diisi
    if (pass.length < 6) bad("uPass", "Kata sandi minimal 6 karakter");
    else if (pass !== pass2) bad("uPass2", "Konfirmasi kata sandi tidak sama");
  }
  if (lama && isSelf(lama)) {    // jangan sampai mengunci diri sendiri
    if (v.status !== "Aktif") bad("uStatus", "Akun yang sedang dipakai harus tetap Aktif");
    if (v.peran !== lama.peran) bad("uPeran", "Peran akun yang sedang dipakai tidak bisa diubah");
  }
  if (!ok) return;

  if (lama) {
    Object.assign(lama, v);
    if (pass) lama.pw = Auth.hash(pass);
    addLog("Edit Pengguna", `${v.nama} (${v.username})${pass ? " - kata sandi diubah" : ""}`);
    toast("Pengguna diperbarui");
  } else {
    db.users.push({ id: nextId(db.users, "USR-"), ...v, pw: Auth.hash(pass), login: "-" });
    addLog("Tambah Pengguna", `${v.nama} (${v.username}) - ${v.peran}`);
    toast("Pengguna ditambahkan. Akun ini sudah bisa dipakai untuk masuk.");
  }
  saveDB(); renderUsers(); renderLogs();
  F("modalUser").hidden = true;
});

/* =====================================================
   DAFTAR DOKTER
   ===================================================== */
function renderDokter() {
  const D = db.doctors;
  F("dTotal").textContent = D.length;
  F("dAktif").textContent = D.filter((d) => d.status === "Aktif").length;
  F("dNon").textContent = D.filter((d) => d.status !== "Aktif").length;

  const q = dSearch.toLowerCase();
  const rows = D.filter((d) => !q || [d.nama, d.email, d.spes].some((x) => String(x || "").toLowerCase().includes(q)));
  F("dtbody").innerHTML = rows.map((d) => {
    const n = db.patients.filter((p) => p.dpjp === d.nama).length;
    return `<tr>
    <td class="uid">${esc(d.id)}</td>
    <td>${esc(d.nama)}</td>
    <td class="umono">${esc(d.email) || "-"}</td>
    <td>${esc(d.spes)}</td>
    <td style="text-align:center">${n}</td>
    <td><span class="rp ${d.status === "Aktif" ? "Aktif" : "Nonaktif"}">${esc(d.status)}</span></td>
    <td style="white-space:nowrap">
      <button class="abtn" data-dact="edit" data-id="${esc(d.id)}">Edit</button>
      <button class="abtn ${d.status === "Aktif" ? "warn" : "ok"}" data-dact="toggle" data-id="${esc(d.id)}">${d.status === "Aktif" ? "Nonaktif" : "Aktifkan"}</button>
      <button class="abtn danger" data-dact="hapus" data-id="${esc(d.id)}">Hapus</button>
    </td></tr>`;
  }).join("");
  F("dEmpty").hidden = rows.length > 0;
}
F("dSearch").addEventListener("input", (e) => { dSearch = e.target.value.trim(); renderDokter(); });

F("dtbody").addEventListener("click", (e) => {
  const b = e.target.closest("[data-dact]");
  if (!b) return;
  const d = db.doctors.find((x) => x.id === b.dataset.id);
  if (!d) return;
  if (b.dataset.dact === "edit") openDokter(d);
  if (b.dataset.dact === "toggle") {
    d.status = d.status === "Aktif" ? "Nonaktif" : "Aktif";
    addLog(d.status === "Aktif" ? "Aktifkan Dokter" : "Nonaktifkan Dokter", d.nama);
    saveDB(); renderDokter();
    toast(d.status === "Aktif" ? `${d.nama} bisa dipilih lagi sebagai DPJP` : `${d.nama} tidak muncul lagi di pilihan DPJP`);
  }
  if (b.dataset.dact === "hapus") {
    const n = db.patients.filter((p) => p.dpjp === d.nama).length;
    confirmBox("Hapus Dokter",
      `Anda akan menghapus <b>${esc(d.nama)}</b> dari Daftar Dokter.` +
      (n ? ` Ada <b>${n} pasien</b> yang masih tercatat dengan DPJP ini. Data pasien tidak dihapus, tetapi DPJP-nya perlu dipilih ulang saat pasien diedit.` : "") +
      ` Tindakan ini akan dicatat di log aktivitas dan tidak dapat dibatalkan.`,
      "Ya, Hapus",
      () => {
        db.doctors = db.doctors.filter((x) => x.id !== d.id);
        addLog("Hapus Dokter", d.nama);
        saveDB(); renderDokter(); toast("Dokter dihapus");
      });
  }
});

function openDokter(d) {
  dEditId = d ? d.id : null;
  F("formDokter").reset();
  $$("#formDokter .err").forEach((x) => (x.textContent = ""));
  $$("#formDokter .invalid").forEach((x) => x.classList.remove("invalid"));
  F("dTitle").textContent = d ? "Edit Dokter" : "Tambah Dokter";
  const opsi = SPES.slice(); if (d && d.spes && !opsi.includes(d.spes)) opsi.push(d.spes); // spesialis lama tetap bisa dipilih
  F("dSpes").innerHTML = `<option value="" disabled selected>Pilih spesialis</option>` + opsi.map((s) => `<option>${esc(s)}</option>`).join("");
  if (d) { F("dNama").value = d.nama; F("dEmail").value = d.email || ""; F("dSpes").value = d.spes; }
  F("modalDokter").hidden = false;
  F("dNama").focus();
}
F("addDokterBtn").addEventListener("click", () => openDokter(null));
F("dBatal").addEventListener("click", () => (F("modalDokter").hidden = true));
F("formDokter").addEventListener("input", (e) => {
  e.target.classList.remove("invalid");
  const er = F("err-" + e.target.id); if (er) er.textContent = "";
});
F("formDokter").addEventListener("submit", (e) => {
  e.preventDefault();
  let ok = true;
  const bad = (id, m) => { F(id).classList.add("invalid"); F("err-" + id).textContent = m; ok = false; };
  const nama = F("dNama").value.trim(), email = F("dEmail").value.trim(), spes = F("dSpes").value;
  if (!nama) bad("dNama", "Nama dokter wajib diisi");
  else if (db.doctors.some((x) => x.id !== dEditId && x.nama.toLowerCase() === nama.toLowerCase())) bad("dNama", "Dokter dengan nama ini sudah ada");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) bad("dEmail", "Format email tidak valid");
  if (!spes) bad("dSpes", "Pilih spesialis");
  if (!ok) return;

  if (dEditId) {
    const d = db.doctors.find((x) => x.id === dEditId), namaLama = d.nama;
    Object.assign(d, { nama, email, spes });
    if (namaLama !== nama) db.patients.forEach((p) => { if (p.dpjp === namaLama) p.dpjp = nama; }); // pasien ikut nama baru
    addLog("Edit Dokter", nama === namaLama ? `${nama} (${spes})` : `${namaLama} → ${nama}`);
    toast("Data dokter diperbarui");
  } else {
    db.doctors.push({ id: nextId(db.doctors, "DOK-"), nama, email, spes, status: "Aktif" });
    addLog("Tambah Dokter", `${nama} (${spes})`);
    toast("Dokter ditambahkan dan bisa dipilih sebagai DPJP");
  }
  saveDB(); renderDokter(); renderLogs(); renderAudit();
  F("modalDokter").hidden = true;
});

/* =====================================================
   JAM, TEMA, NOTIFIKASI, UMUM
   ===================================================== */
function tick() {
  const d = new Date();
  F("clockDate").textContent = `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
  F("clockTime").textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
tick(); setInterval(tick, 1000);

if (localStorage.getItem("akreva_dark") === "1") { document.body.classList.add("dark"); F("themeBtn").textContent = "☀️"; }
F("themeBtn").addEventListener("click", () => {
  const dark = document.body.classList.toggle("dark");
  F("themeBtn").textContent = dark ? "☀️" : "🌙";
  try { localStorage.setItem("akreva_dark", dark ? "1" : "0"); } catch (e) {}
});
// Lonceng notifikasi & kartu akun: lihat notifikasi.js

// tutup modal dengan Esc; klik latar menutup modal kecil (kecuali form pasien)
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $$(".overlay").forEach((o) => (o.hidden = true));
});
$$(".overlay").forEach((o) => o.addEventListener("mousedown", (e) => {
  if (e.target === o && o.id !== "modalPasien") o.hidden = true;
}));

renderAudit();
if (Auth.databaseNeedsInitialization) saveDB();