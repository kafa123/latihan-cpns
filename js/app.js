// Lapisan UI dan alur ujian. Logika penilaian dan data ada di modul SKD.*.
(function () {
  "use strict";
  const SKD = window.SKD;
  const cfg = SKD.config;
  const { acak, normalisasiBank } = SKD.questions;
  const { persen, nilaiMaks, nilaiJawaban, opsiTerbaik, hitungHasil, ringkasKeTeks } = SKD.scoring;
  const { durasiTotalDetik, hitungSisa, format } = SKD.timer;
  const sesi = SKD.session;

  const app = document.getElementById("app");
  const hasilBank = normalisasiBank(typeof BANK_SOAL !== "undefined" ? BANK_SOAL : [], cfg.kategori);
  const bank = hasilBank.daftar;

  let soal, pilihan, urutan, ragu, no, sisa, timer, selesaiPada, konfigurasi;
  let pesanBeranda = "";

  function el(tag, teks, induk = app) {
    const e = document.createElement(tag);
    if (teks !== undefined) e.textContent = teks;
    induk.appendChild(e);
    return e;
  }

  function infoKonfigurasi(k) {
    return `Konfigurasi: ${k.status} (versi ${k.versi}) — ${k.catatan}`;
  }

  function beranda() {
    app.textContent = "";
    el("p", bank.length + " soal tersedia.");
    if (pesanBeranda) {
      el("p", pesanBeranda).className = "catatan";
      pesanBeranda = "";
    }
    if (hasilBank.masalah.length) {
      const rinci = hasilBank.masalah.map(m => `soal ke-${m.indeks + 1} (${m.alasan})`).join("; ");
      el("p", `${hasilBank.masalah.length} soal dilewati karena format tidak valid: ${rinci}`);
    }
    el("p", infoKonfigurasi(cfg)).className = "catatan";
    el("button", "Mulai").onclick = mulai;
    try {
      const r = localStorage.getItem("skor-terakhir");
      if (r) el("p", "Skor terakhir: " + r);
    } catch (e) {}
  }

  function mulai() {
    konfigurasi = JSON.parse(JSON.stringify(cfg));
    soal = konfigurasi.kategori.flatMap(k => acak(bank.filter(s => s.kategori === k)));
    if (soal.length === 0) {
      app.textContent = "";
      el("p", "Belum ada soal di soal.js. Tambahkan dulu sebelum mulai.");
      el("button", "Kembali").onclick = beranda;
      return;
    }
    urutan = soal.map(s => acak(s.opsi.map((_, i) => i)));
    pilihan = soal.map(() => null);
    ragu = soal.map(() => false);
    no = 0;
    clearInterval(timer);
    selesaiPada = Date.now() + durasiTotalDetik(konfigurasi, soal.length) * 1000;
    sisa = hitungSisa(selesaiPada);
    timer = setInterval(hitung, 1000);
    tampil();
  }

  function hitung() {
    sisa = hitungSisa(selesaiPada);
    const j = document.getElementById("jam");
    if (j) j.textContent = format(sisa);
    if (sisa === 0) selesai({ kedaluwarsa: true });
  }

  function simpanSesi() {
    sesi.simpan({
      konfigurasi,
      soalIds: soal.map(s => s.id),
      urutan,
      pilihan,
      ragu,
      no,
      selesaiPada
    });
  }

  function labelPalet(i) {
    const bagian = [`Soal ${i + 1}`, pilihan[i] !== null ? "dijawab" : "kosong"];
    if (ragu[i]) bagian.push("ditandai ragu");
    if (i === no) bagian.push("sedang dibuka");
    return bagian.join(", ");
  }

  function perbaruiPalet() {
    const wadah = document.querySelector(".palet");
    if (!wadah) return;
    [...wadah.children].forEach((b, i) => {
      b.className = [
        pilihan[i] !== null ? "dijawab" : "",
        ragu[i] ? "ragu" : "",
        i === no ? "aktif" : ""
      ].filter(Boolean).join(" ");
      b.setAttribute("aria-label", labelPalet(i));
      if (i === no) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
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
      r.onchange = () => {
        pilihan[no] = i;
        perbaruiPalet();
        simpanSesi();
      };
      l.append(" " + s.opsi[i]);
    });

    const tombolRagu = el("button", ragu[no] ? "Batal tandai ragu" : "Tandai ragu");
    tombolRagu.setAttribute("aria-pressed", String(ragu[no]));
    tombolRagu.onclick = () => { ragu[no] = !ragu[no]; tampil(); };

    const palet = el("div");
    palet.className = "palet";
    palet.setAttribute("role", "group");
    palet.setAttribute("aria-label", "Nomor soal");
    soal.forEach((_, i) => {
      const b = el("button", String(i + 1), palet);
      b.type = "button";
      b.onclick = () => { no = i; tampil(); };
    });

    const navigasi = el("div");
    navigasi.className = "aksi";
    if (no > 0) el("button", "Sebelumnya", navigasi).onclick = () => { no--; tampil(); };
    if (no < soal.length - 1) el("button", "Berikutnya", navigasi).onclick = () => { no++; tampil(); };
    el("button", "Selesai", navigasi).onclick = () => {
      const kosong = pilihan.filter(p => p === null).length;
      const jumlahRagu = ragu.filter(Boolean).length;
      const bagian = [];
      if (kosong) bagian.push(`${kosong} soal belum dijawab`);
      if (jumlahRagu) bagian.push(`${jumlahRagu} soal ditandai ragu`);
      const pesan = bagian.length
        ? `Masih ada ${bagian.join(" dan ")}. Tetap akhiri latihan?`
        : "Akhiri latihan?";
      if (confirm(pesan)) selesai();
    };

    el("p", "Palet: hijau = dijawab, kuning = ragu, garis tebal = soal aktif.").className = "catatan";
    perbaruiPalet();
    simpanSesi();
  }

  function selesai(opsi = {}) {
    clearInterval(timer);
    sesi.hapus();
    app.textContent = "";
    el("h2", "Hasil");
    if (opsi.kedaluwarsa) el("p", "Waktu habis — jawaban dikumpulkan otomatis.").className = "catatan";
    el("p", infoKonfigurasi(konfigurasi)).className = "catatan";
    const terjawab = pilihan.filter(p => p !== null).length;
    const jumlahRagu = ragu.filter(Boolean).length;
    el("p", `Dijawab ${terjawab} dari ${soal.length} soal` +
      (jumlahRagu ? ` · ${jumlahRagu} ditandai ragu` : "") + ".");
    const hasil = hitungHasil(konfigurasi, soal, pilihan);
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

  // Melanjutkan sesi tersimpan setelah refresh. true bila tampilan sudah diganti.
  function lanjutkanSesi() {
    const data = sesi.muat();
    if (!data) return false;
    const peta = new Map(bank.map(s => [s.id, s]));
    const daftar = data.soalIds.map(id => peta.get(id));
    const cocok = daftar.every((s, i) => {
      if (!s) return false;
      const u = data.urutan[i];
      if (!Array.isArray(u) || u.length !== s.opsi.length) return false;
      const urut = u.slice().sort((a, b) => a - b);
      if (!urut.every((v, j) => v === j)) return false;
      const p = data.pilihan[i];
      return p === null || (Number.isInteger(p) && p >= 0 && p < s.opsi.length);
    });
    if (!cocok) {
      sesi.hapus();
      pesanBeranda = "Sesi tersimpan tidak cocok dengan bank soal saat ini, jadi diabaikan.";
      return false;
    }

    konfigurasi = data.konfigurasi;
    soal = daftar;
    urutan = data.urutan;
    pilihan = data.pilihan;
    ragu = data.ragu;
    no = data.no;
    selesaiPada = data.selesaiPada;
    clearInterval(timer);
    sisa = hitungSisa(selesaiPada);
    if (sisa > 0) {
      timer = setInterval(hitung, 1000);
      tampil();
    } else {
      timer = null;
      selesai({ kedaluwarsa: true });
    }
    return true;
  }

  if (!lanjutkanSesi()) beranda();
})();
