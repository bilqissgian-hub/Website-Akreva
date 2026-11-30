/* =====================================================
   AKREVA - Dropdown Diagnosis (peta Beranda) yang bisa dicari
   Muat SETELAH kode_icd.js (karena file itu mengganti <select> filter peta).
   <select id="geoDx"> tetap dipakai sebagai sumber data & nilai, hanya disembunyikan,
   sehingga kode peta/laporan/Tanya AI tidak perlu diubah.
   Pencarian cocok dengan nama diagnosis ATAU kode ICD-10 (mis. "eklampsia", "o14").
   ===================================================== */
(function () {
  const sel = document.getElementById("geoDx");
  if (!sel || sel.dataset.cari) return;
  sel.dataset.cari = "1";

  const wrap = document.createElement("div"); wrap.className = "sc";
  wrap.innerHTML = `<input class="sc-in" type="text" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-label="Cari diagnosis">
    <span class="sc-arrow" aria-hidden="true">▾</span><ul class="sc-list" role="listbox" hidden></ul>`;
  sel.after(wrap); sel.classList.add("sc-hidden");
  const inp = wrap.querySelector(".sc-in"), list = wrap.querySelector(".sc-list");
  let sorot = -1, tampil = [];

  const norm = (s) => String(s || "").toLowerCase();
  const kodeDari = {};                                   // nama diagnosis -> kode ICD (dari data pasien)
  const petaKode = () => { Object.keys(kodeDari).forEach((k) => delete kodeDari[k]); 
    // nama di dropdown = nama menurut kode ICD (lihat berdasarkanKode di kode_icd.js), jadi petakan dengan cara yang sama
    const fb = typeof icdFallback === "function" ? icdFallback() : {};
    (db.patients || []).forEach((p) => {
      const c = (typeof kodeIcd === "function" && kodeIcd(p)) || String(p.icd || "").toUpperCase(); if (!c) return;
      const n = (typeof namaIcd === "function" && (namaIcd(c) || fb[c])) || p.diagnosis;
      if (n && !kodeDari[n]) kodeDari[n] = c;
    });
  };
  const opsi = () => [...sel.options].map((o) => ({ v: o.value, t: o.textContent, k: kodeDari[o.value] || "" }));
  const tampilanTerpilih = () => { const o = sel.options[sel.selectedIndex]; return o ? o.textContent : ""; };
  const sorotTeks = (t, q) => { if (!q) return esc(t); const i = norm(t).indexOf(q); return i < 0 ? esc(t) : esc(t.slice(0, i)) + "<mark>" + esc(t.slice(i, i + q.length)) + "</mark>" + esc(t.slice(i + q.length)); };

  function gambar() {
    const q = norm(inp.dataset.q || "").trim();
    tampil = opsi().filter((o) => !q || norm(o.t).includes(q) || norm(o.k).includes(q));
    list.innerHTML = tampil.length
      ? tampil.map((o, i) => `<li role="option" data-i="${i}" class="${o.v === sel.value ? "on" : ""}${i === sorot ? " hi" : ""}">${sorotTeks(o.t, q)}${o.k ? ` <small>${sorotTeks(o.k, q)}</small>` : ""}</li>`).join("")
      : `<li class="sc-none">Diagnosis tidak ditemukan</li>`;
    const h = list.querySelector(".hi, .on"); if (h) h.scrollIntoView({ block: "nearest" });
  }
  function buka() { petaKode(); inp.dataset.q = ""; sorot = Math.max(0, tampil.findIndex((o) => o.v === sel.value)); list.hidden = false; inp.setAttribute("aria-expanded", "true"); gambar(); inp.select(); }
  function tutup() { list.hidden = true; inp.setAttribute("aria-expanded", "false"); inp.dataset.q = ""; inp.value = tampilanTerpilih(); }
  function pilih(i) {
    const o = tampil[i]; if (!o) return;
    const berubah = sel.value !== o.v; sel.value = o.v; tutup(); inp.blur();
    if (berubah) sel.dispatchEvent(new Event("change", { bubbles: true }));   // peta & rekomendasi ikut diperbarui
  }

  inp.addEventListener("focus", buka);
  inp.addEventListener("click", () => { if (list.hidden) buka(); });
  inp.addEventListener("input", () => { inp.dataset.q = inp.value; sorot = 0; if (list.hidden) { list.hidden = false; inp.setAttribute("aria-expanded", "true"); } gambar(); });
  inp.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); if (list.hidden) return buka();
      sorot = (sorot + (e.key === "ArrowDown" ? 1 : -1) + tampil.length) % (tampil.length || 1); gambar();
    } else if (e.key === "Enter") { e.preventDefault(); if (!list.hidden) pilih(Math.max(0, sorot)); }
    else if (e.key === "Escape") { tutup(); inp.blur(); }
    else if (e.key === "Tab") tutup();
  });
  list.addEventListener("mousedown", (e) => { e.preventDefault(); const li = e.target.closest("li[data-i]"); if (li) pilih(+li.dataset.i); });
  wrap.querySelector(".sc-arrow").addEventListener("mousedown", (e) => { e.preventDefault(); list.hidden ? inp.focus() : (tutup(), inp.blur()); });
  document.addEventListener("mousedown", (e) => { if (!wrap.contains(e.target) && !list.hidden) tutup(); });

  // renderMap menulis ulang isi <select> setiap kali digambar: sinkronkan tampilan
  new MutationObserver(() => { if (list.hidden) inp.value = tampilanTerpilih(); else gambar(); }).observe(sel, { childList: true });
  sel.addEventListener("change", () => { if (list.hidden) inp.value = tampilanTerpilih(); });
  inp.value = tampilanTerpilih();
})();