/* =====================================================
   AKREVA - "Tanya AI" pada Rekomendasi Prioritas Wilayah (Beranda)
   Muat SETELAH beranda.js (dan tabel_peta.js). Tidak mengubah beranda.js:
   tombol disisipkan otomatis setiap kali daftar rekomendasi digambar ulang.

   Dua lapis jawaban:
   1) Panel tanya-jawab di dalam aplikasi: jawaban disusun dari DATA Anda dengan aturan
      (bukan model AI), jadi bekerja offline dan tidak mengirim data ke mana pun.
   2) Tombol "Lanjutkan di ChatGPT / Claude / Gemini": membuka AI sungguhan dengan
      prompt berisi data AGREGAT (tanpa nama/No. RM pasien).
   ===================================================== */
(function () {
  if (typeof WIL === "undefined" || typeof db === "undefined") return;
  const SEMUA = "Seluruh wilayah";

  /* ---------- kebutuhan sumber daya per kelompok ICD ---------- */
  const RES = [
    [/^O1[0-6]/, "Pre-eklampsia/eklampsia", ["Tensimeter & strip protein urin di tiap pos ANC", "Stok MgSO4 dan antihipertensi", "Jadwal dokter SpOG siaga dan jalur rujukan"]],
    [/^O(44|45|46|67|72)/, "Perdarahan obstetri", ["Uterotonika (oksitosin, misoprostol) dan set penanganan perdarahan", "Akses kantong darah (UTD/PMI)", "Ambulans dan komunikasi rujukan 24 jam"]],
    [/^O(42|43|60)/, "Ketuban pecah / persalinan prematur", ["Kortikosteroid antenatal", "Ruang perawatan bayi prematur / NICU", "Edukasi tanda bahaya untuk ibu hamil"]],
    [/^O24/, "Diabetes pada kehamilan", ["Glukometer dan tes toleransi glukosa", "Konseling gizi untuk ibu hamil"]],
    [/^O(0|21)/, "Kehamilan awal", ["USG dan konseling kehamilan awal", "Deteksi dini kehamilan ektopik/abortus"]],
    [/^O3[23]/, "Posisi janin / panggul", ["Pemeriksaan posisi janin pada ANC trimester akhir", "Kesiapan seksio sesarea terencana"]],
    [/^P/, "Neonatal", ["Alat resusitasi bayi baru lahir", "Fototerapi dan inkubator", "Edukasi perawatan bayi di rumah"]],
    [/^[DN]/, "Ginekologi", ["USG dan konsultasi spesialis ginekologi"]],
  ];
  const resOf = (icd) => (RES.find((r) => r[0].test(icd || "")) || [0, "Umum", ["Evaluasi faktor risiko setempat"]]);

  /* ---------- hitung data wilayah langsung dari database ---------- */
  function statWilayah(nama) {
    const dx = (F("geoDx") || {}).value || "", lay = (F("geoLay") || {}).value || "";
    const o = { nama, n: 0, w: 0, risk: 0, dx: {}, icd: {}, tak: 0, lay: {} };
    db.patients.forEach((p) => {
      if (!p.diagnosis || (dx && p.diagnosis !== dx) || (lay && p.layanan !== lay)) return;
      const w = WIL.find((x) => x.re.test(p.alamat || "")); if (!w) return;
      if (nama !== SEMUA && w.name !== nama) return;
      const b = HIGHRISK.test(p.icd || "");
      o.n++; o.w += b ? 2 : 1; if (b) o.risk++;
      o.dx[p.diagnosis] = (o.dx[p.diagnosis] || 0) + 1; o.icd[p.diagnosis] = o.icd[p.diagnosis] || p.icd;
      if (typeof isComplete === "function" && !isComplete(p)) o.tak++;
      o.lay[p.layanan] = (o.lay[p.layanan] || 0) + 1;
    });
    o.top = Object.entries(o.dx).sort((a, b) => b[1] - a[1]);
    return o;
  }
  function semuaWilayah() {
    return WIL.map((w) => statWilayah(w.name)).filter((s) => s.n).sort((a, b) => b.w - a.w);
  }
  const tkt = (n) => (typeof LV === "function" ? LV(n).t : "");
  const dxTxt = (s, k) => s.top.slice(0, k).map(([d, v]) => `${esc(d)} (${v})`).join(", ");

  /* ---------- jawaban (disusun dari data, bukan model AI) ---------- */
  const JAWAB = {
    alasan(s) {
      const all = semuaWilayah(), idx = all.findIndex((x) => x.nama === s.nama);
      if (s.nama === SEMUA) {
        const t = all.slice(0, 3);
        return `Dari <b>${s.n}</b> pasien yang alamatnya terpetakan, wilayah paling mendesak menurut bobot kasus adalah ${t.map((x) => `<b>${esc(x.nama)}</b> (${x.n} pasien, bobot ${x.w})`).join(", ")}.<br>Bobot = jumlah pasien, dengan diagnosis berisiko tinggi (pre-eklampsia, perdarahan, prematur, sepsis neonatal, dll.) dihitung 2.`;
      }
      const rata = all.reduce((a, x) => a + x.n, 0) / (all.length || 1);
      return `<b>${esc(s.nama)}</b> berada di urutan <b>${idx + 1}</b> dari ${all.length} wilayah.<ul>
        <li>${s.n} pasien (tingkat ${tkt(s.n)}); rata-rata wilayah lain ${rata.toFixed(1)} pasien.</li>
        <li>${s.risk} kasus berisiko tinggi, sehingga bobot kasus menjadi <b>${s.w}</b>${s.n ? ` (${Math.round((s.risk / s.n) * 100)}% kasus berisiko tinggi)` : ""}.</li>
        <li>Diagnosis dominan: ${dxTxt(s, 3)}.</li></ul>`;
    },
    rencana(s) {
      const g = [...new Map(s.top.slice(0, 4).map(([d]) => { const r = resOf(s.icd[d]); return [r[1], r]; })).values()];
      const rek = [...new Set(s.top.slice(0, 3).map(([d]) => (typeof recOf === "function" ? recOf(s.icd[d]) : "")).filter(Boolean))];
      return `Usulan rencana 30 hari untuk <b>${esc(s.nama)}</b>:<ol>
        <li><b>Minggu 1 – Verifikasi.</b> Cek ulang ${s.n} kasus (alamat dan diagnosis), pastikan wilayah terpetakan benar${s.tak ? `, dan lengkapi ${s.tak} rekam medis yang belum lengkap` : ""}.</li>
        <li><b>Minggu 2 – Temui pihak terkait.</b> Koordinasi dengan puskesmas/dinas setempat tentang ${g.map((x) => x[1].toLowerCase()).join(", ") || "diagnosis dominan"}.</li>
        <li><b>Minggu 3 – Intervensi.</b> ${rek.length ? rek.map(esc).join(" ") : "Perkuat layanan sesuai diagnosis dominan."}</li>
        <li><b>Minggu 4 – Evaluasi.</b> Bandingkan jumlah kasus dan kasus berisiko tinggi dengan bulan ini, lalu tetapkan target bulan berikutnya.</li></ol>`;
    },
    risiko(s) {
      const b = s.top.filter(([d]) => HIGHRISK.test(s.icd[d] || ""));
      if (!b.length) return `Tidak ada diagnosis berisiko tinggi pada ${esc(s.nama)} dengan filter saat ini. Diagnosis terbanyak: ${dxTxt(s, 3)}.`;
      return `Diagnosis berisiko tinggi di <b>${esc(s.nama)}</b> (${s.risk} kasus):<ul>${b.map(([d, v]) => `<li>${esc(d)} <small>${esc(s.icd[d] || "")}</small> – <b>${v}</b> kasus</li>`).join("")}</ul>Kasus seperti ini sebaiknya didahulukan untuk ditinjau.`;
    },
    sumber(s) {
      const g = [...new Map(s.top.slice(0, 5).map(([d]) => { const r = resOf(s.icd[d]); return [r[1], r]; })).values()];
      return `Kebutuhan layanan yang disarankan untuk <b>${esc(s.nama)}</b>:` + g.map((r) => `<br><b>${esc(r[1])}</b><ul>${r[2].map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`).join("");
    },
    banding(s) {
      const all = semuaWilayah().slice(0, 6), mx = Math.max(1, ...all.map((x) => x.w));
      return `Perbandingan wilayah (bobot kasus):<div class="ai-bars">${all.map((x) => `<div class="ai-bar${x.nama === s.nama ? " me" : ""}"><span>${esc(x.nama)}</span><i style="width:${(x.w / mx) * 100}%"></i><b>${x.w}</b></div>`).join("")}</div>`;
    },
    data(s) {
      return `Kelengkapan data pada <b>${esc(s.nama)}</b>: <b>${s.tak}</b> dari ${s.n} rekam medis belum lengkap berkasnya${s.tak ? ". Rekomendasi wilayah lebih bisa dipercaya jika diagnosis dan berkas pasien di wilayah ini dilengkapi lebih dulu." : ". Data sudah baik."}<br><small>Jumlah penduduk tiap wilayah belum diperhitungkan, sehingga jumlah pasien belum sama dengan tingkat risiko sebenarnya.</small>`;
    },
  };
  const CHIPS = [["alasan", "Mengapa jadi prioritas?"], ["rencana", "Rencana 30 hari"], ["risiko", "Diagnosis paling berisiko"], ["sumber", "Sumber daya yang dibutuhkan"], ["banding", "Bandingkan dengan wilayah lain"], ["data", "Cek kelengkapan data"]];
  const tebak = (q) => {
    q = q.toLowerCase();
    if (/mengapa|kenapa|alasan|prioritas|urut/.test(q)) return "alasan";
    if (/langkah|rencana|tindak|30|harus|program|intervensi/.test(q)) return "rencana";
    if (/risiko|berat|bahaya|gawat|tinggi/.test(q)) return "risiko";
    if (/sumber|tenaga|alat|obat|butuh|anggaran|fasilitas/.test(q)) return "sumber";
    if (/banding|lain|dibanding|ranking|peringkat/.test(q)) return "banding";
    if (/lengkap|berkas|data|valid/.test(q)) return "data";
    return null;
  };

  /* ---------- prompt untuk AI eksternal (hanya data agregat) ---------- */
  function promptAI(s, tanya) {
    const dx = (F("geoDx") || {}).value, lay = (F("geoLay") || {}).value;
    const rek = [...new Set(s.top.slice(0, 3).map(([d]) => (typeof recOf === "function" ? recOf(s.icd[d]) : "")).filter(Boolean))];
    return `Saya analis rekam medis rumah sakit di Kulon Progo/DIY. Data berikut AGREGAT, tanpa identitas pasien.\n` +
      `Cakupan: ${s.nama}${dx ? ", diagnosis: " + dx : ""}${lay ? ", layanan: " + lay : ""}\n` +
      `Jumlah pasien: ${s.n} (tingkat ${tkt(s.n)}); kasus berisiko tinggi (obstetri/neonatal berat): ${s.risk}\n` +
      `Diagnosis dominan: ${s.top.slice(0, 5).map(([d, v]) => d + " " + v).join("; ")}\n` +
      (rek.length ? `Rekomendasi otomatis awal: ${rek.join(" ")}\n` : "") +
      `\nPertanyaan: ${tanya || "Tolong beri rekomendasi lanjutan yang konkret: prioritas intervensi, layanan yang perlu diperkuat, dan alasannya."}\n` +
      `Jawab dalam bahasa Indonesia, ringkas dan berupa langkah konkret, serta sebutkan keterbatasan data (belum memperhitungkan jumlah penduduk).`;
  }

  /* ---------- panel ---------- */
  let panel, kini = null, tanyaTerakhir = "";
  function buatPanel() {
    panel = document.createElement("aside");
    panel.className = "ai-panel"; panel.hidden = true; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Tanya AI");
    panel.innerHTML = `<div class="ai-head"><div><b>✦ Tanya AI</b><small id="aiSub"></small></div><button class="ai-x" id="aiX" aria-label="Tutup">×</button></div>
      <div class="ai-ctx" id="aiCtx"></div>
      <div class="ai-log" id="aiLog"></div>
      <div class="ai-chips" id="aiChips"></div>
      <form class="ai-form" id="aiForm"><input id="aiIn" type="text" placeholder="Tulis pertanyaan, mis. apa langkah pertama?" autocomplete="off"><button class="btn btn-primary" type="submit">Kirim</button></form>
      <div class="ai-ext"><span>Butuh analisis lebih dalam? Lanjutkan di AI:</span>
        <div><button class="btn btn-light" data-ext="chatgpt">ChatGPT</button><button class="btn btn-light" data-ext="claude">Claude</button><button class="btn btn-light" data-ext="gemini">Gemini</button><button class="btn btn-light" data-ext="salin">Salin prompt</button></div></div>
      <p class="ai-note">Jawaban di panel ini disusun otomatis dari data dan aturan analisis. Perlu ditinjau tenaga kesehatan sebelum dipakai untuk keputusan.</p>`;
    document.body.appendChild(panel);
    $("#aiX", panel).onclick = tutup;
    $("#aiForm", panel).onsubmit = (e) => { e.preventDefault(); const i = $("#aiIn", panel), q = i.value.trim(); if (!q) return; i.value = ""; tanyakan(tebak(q), q); };
    $("#aiChips", panel).onclick = (e) => { const b = e.target.closest("[data-k]"); if (b) tanyakan(b.dataset.k, b.textContent); };
    panel.querySelector(".ai-ext").onclick = async (e) => {
      const b = e.target.closest("[data-ext]"); if (!b || !kini) return;
      const t = promptAI(statWilayah(kini), tanyaTerakhir), enc = encodeURIComponent(t);
      let ok = true; try { await navigator.clipboard.writeText(t); } catch (x) { ok = false; }
      const url = { chatgpt: "https://chatgpt.com/?q=" + enc, claude: "https://claude.ai/new?q=" + enc, gemini: "https://gemini.google.com/app" }[b.dataset.ext];
      if (url) window.open(url, "_blank", "noopener");
      toast(b.dataset.ext === "salin" ? (ok ? "Prompt disalin. Tempel ke AI pilihan Anda." : "Gagal menyalin prompt")
        : b.dataset.ext === "gemini" ? "Prompt disalin. Tempel (Ctrl+V) di Gemini." : "Membuka " + b.textContent + " dengan prompt yang sudah terisi");
    };
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) tutup(); });
  }
  function tambah(cls, html) {
    const log = $("#aiLog", panel), d = document.createElement("div");
    d.className = "ai-msg " + cls; d.innerHTML = html; log.appendChild(d); log.scrollTop = log.scrollHeight; return d;
  }
  function tanyakan(kunci, teks) {
    const s = statWilayah(kini); tanyaTerakhir = teks;
    tambah("me", esc(teks));
    const t = tambah("bot typing", "Menganalisis data…");
    setTimeout(() => {
      t.classList.remove("typing");
      t.innerHTML = kunci ? JAWAB[kunci](s)
        : `Saya belum mengerti pertanyaan itu. Coba salah satu tombol saran di bawah, atau lanjutkan ke AI di bagian bawah panel agar pertanyaan Anda dijawab langsung.`;
      $("#aiLog", panel).scrollTop = $("#aiLog", panel).scrollHeight;
    }, 350);
  }
  function buka(nama) {
    if (!panel) buatPanel();
    const s = statWilayah(nama);
    if (kini !== nama || panel.hidden) { kini = nama; tanyaTerakhir = ""; $("#aiLog", panel).innerHTML = ""; }
    $("#aiSub", panel).textContent = nama === SEMUA ? "Ringkasan seluruh wilayah" : "Wilayah " + nama;
    $("#aiCtx", panel).innerHTML = s.n
      ? `<b>${esc(nama)}</b> · ${s.n} pasien · tingkat ${tkt(s.n)}${s.risk ? ` · <span class="bad">${s.risk} kasus berisiko tinggi</span>` : ""}<br><small>Dominan: ${dxTxt(s, 3)}</small>`
      : `Belum ada data untuk ${esc(nama)} dengan filter saat ini.`;
    $("#aiChips", panel).innerHTML = CHIPS.map(([k, t]) => `<button type="button" class="ai-chip" data-k="${k}">${t}</button>`).join("");
    if (!$("#aiLog", panel).children.length) tambah("bot", `Halo! Saya bisa membantu menjelaskan rekomendasi untuk <b>${esc(nama)}</b>. Pilih pertanyaan di bawah atau ketik sendiri.`);
    panel.hidden = false; $("#aiIn", panel).focus();
  }
  function tutup() { if (panel) panel.hidden = true; }

  /* ---------- sisipkan tombol ke daftar rekomendasi ---------- */
  function pasang() {
    const box = F("geoRec"); if (!box) return;
    const head = $(".geo-rec-h", box);
    if (head && !$("#geoAskAll", head)) {
      const b = document.createElement("button");
      b.className = "btn btn-steel"; b.id = "geoAskAll"; b.textContent = "✦ Tanya AI";
      const wrap = document.createElement("div"); wrap.className = "geo-rec-btns";
      const copy = $("#geoCopy", head); head.appendChild(wrap); wrap.appendChild(b); if (copy) wrap.appendChild(copy);
    }
    $$("ol.geo-rec > li", box).forEach((li) => {
      if ($(".ai-row", li)) return;
      const nm = (li.querySelector(":scope > b") || {}).textContent; if (!nm) return;
      const r = document.createElement("div"); r.className = "ai-row";
      r.innerHTML = `<button class="ai-ask" data-w="${esc(nm)}">✦ Tanya AI tentang ${esc(nm)}</button>`;
      li.appendChild(r);
    });
  }
  const box = F("geoRec");
  if (box) {
    new MutationObserver(pasang).observe(box, { childList: true });
    box.addEventListener("click", (e) => {
      const a = e.target.closest(".ai-ask"); if (a) return buka(a.dataset.w);
      if (e.target.closest("#geoAskAll")) buka(SEMUA);
    });
    pasang();
  }
})();