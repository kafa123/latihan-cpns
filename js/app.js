// Lapisan UI dan alur ujian. Logika penilaian dan data ada di modul SKD.*.
(function () {
  "use strict";
  const SKD = window.SKD;
  const cfg = SKD.config;
  const { acak, normalisasiBank } = SKD.questions;
  const { persen, nilaiMaks, nilaiJawaban, opsiTerbaik, hitungHasil, ringkasKeTeks } = SKD.scoring;
  const { durasiTotalDetik, hitungSisa, format } = SKD.timer;

  const app = document.getElementById("app");
  const hasilBank = normalisasiBank(typeof BANK_SOAL !== "undefined" ? BANK_SOAL : [], cfg.kategori);
  const bank = hasilBank.daftar;
  const infoKonfigurasi = `Konfigurasi: ${cfg.status} (versi ${cfg.versi}) — ${cfg.catatan}`;

  let soal, pilihan, urutan, no, sisa, timer, selesaiPada;

  function el(tag, teks, induk = app) {
    const e = document.createElement(tag);
    if (teks !== undefined) e.textContent = teks;
    induk.appendChild(e);
    return e;
  }

  function beranda() {
    app.textContent = "";
    el("p", bank.length + " soal tersedia.");
    if (hasilBank.masalah.length) {
      const rinci = hasilBank.masalah.map(m => `soal ke-${m.indeks + 1} (${m.alasan})`).join("; ");
      el("p", `${hasilBank.masalah.length} soal dilewati karena format tidak valid: ${rinci}`);
    }
    el("p", infoKonfigurasi).className = "catatan";
    el("button", "Mulai").onclick = mulai;
    try {
      const r = localStorage.getItem("skor-terakhir");
      if (r) el("p", "Skor terakhir: " + r);
    } catch (e) {}
  }

  function mulai() {
    soal = cfg.kategori.flatMap(k => acak(bank.filter(s => s.kategori === k)));
    if (soal.length === 0) {
      app.textContent = "";
      el("p", "Belum ada soal di soal.js. Tambahkan dulu sebelum mulai.");
      el("button", "Kembali").onclick = beranda;
      return;
    }
    urutan = soal.map(s => acak(s.opsi.map((_, i) => i)));
    pilihan = soal.map(() => null);
    no = 0;
    clearInterval(timer);
    selesaiPada = Date.now() + durasiTotalDetik(cfg, soal.length) * 1000;
    sisa = hitungSisa(selesaiPada);
    timer = setInterval(hitung, 1000);
    tampil();
  }

  function hitung() {
    sisa = hitungSisa(selesaiPada);
    const j = document.getElementById("jam");
    if (j) j.textContent = format(sisa);
    if (sisa === 0) selesai();
  }

  function tampil() {
    app.textContent = "";
    sisa = hitungSisa(selesaiPada);
    const s = soal[no];
    const bar = el("div");
    bar.className = "bar";
    el("strong", `${s.kategori} · Soal ${no + 1}/${soal.length}`, bar);
    el("span", format(sisa), bar).id = "jam";
    el("p", s.soal);
    urutan[no].forEach(i => {
      const l = el("label");
      const r = el("input", undefined, l);
      r.type = "radio";
      r.name = "o";
      r.checked = pilihan[no] === i;
      r.onchange = () => pilihan[no] = i;
      l.append(" " + s.opsi[i]);
    });
    if (no > 0) el("button", "Sebelumnya").onclick = () => { no--; tampil(); };
    if (no < soal.length - 1) el("button", "Berikutnya").onclick = () => { no++; tampil(); };
    el("button", "Selesai").onclick = () => {
      const kosong = pilihan.filter(p => p === null).length;
      const pesan = kosong
        ? `Masih ada ${kosong} soal yang belum dijawab. Tetap akhiri latihan?`
        : "Akhiri latihan?";
      if (confirm(pesan)) selesai();
    };
  }

  function selesai() {
    clearInterval(timer);
    app.textContent = "";
    el("h2", "Hasil");
    el("p", infoKonfigurasi).className = "catatan";
    const hasil = hitungHasil(cfg, soal, pilihan);
    hasil.forEach(h => {
      el("p", `${h.kategori}: ${h.skor}/${h.maks} (${persen(h.capai)}) — ambang ${h.teksAmbang} ${h.lulus ? "✅" : "❌"}`);
    });
    try { localStorage.setItem("skor-terakhir", ringkasKeTeks(hasil)); } catch (e) {}

    el("h2", "Pembahasan");
    soal.forEach((s, i) => {
      const pilih = pilihan[i];
      const dapat = nilaiJawaban(s, pilih);
      const maks = nilaiMaks(s);
      const kosong = pilih === null || pilih === undefined;
      const ikon = kosong ? "⏭" : dapat === maks ? "✅" : dapat > 0 ? "◐" : "❌";
      const status = kosong ? "tidak dijawab" : dapat === maks ? "benar" : dapat > 0 ? "sebagian" : "salah";
      el("p", `${i + 1}. ${ikon} ${s.kategori} · skor ${dapat}/${maks} (${status})`);
      el("p", s.soal);
      el("p", "Jawabanmu: " + (kosong ? "(kosong)" : s.opsi[pilih] || "(tidak valid)"));
      el("p", `Terbaik: ${opsiTerbaik(s).join(" / ")}. ${s.bahas}`);
    });
    el("button", "Ulangi").onclick = beranda;
  }

  beranda();
})();
