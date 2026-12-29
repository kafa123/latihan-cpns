// Mode latihan: logika murni (tanpa DOM) untuk memilih soal, menyusun sesi,
// dan meringkas hasil. Skor latihan terpisah dari simulasi ujian.
(function (global) {
  "use strict";
  const SKD = (global.SKD = global.SKD || {});

  const STORE = "practiceSessions";
  const UMPAN_BALIK = ["langsung", "akhir"];

  const salin = x => JSON.parse(JSON.stringify(x));

  function normalisasiPengaturan(p) {
    const x = p && typeof p === "object" ? p : {};
    return {
      kategori: typeof x.kategori === "string" ? x.kategori : "",
      topik: typeof x.topik === "string" ? x.topik : "",
      jumlah: Number.isInteger(x.jumlah) && x.jumlah > 0 ? x.jumlah : null,
      umpanBalik: UMPAN_BALIK.includes(x.umpanBalik) ? x.umpanBalik : "langsung",
      acakSoal: x.acakSoal !== false,
      acakOpsi: x.acakOpsi !== false
    };
  }

  // Soal yang cocok dengan bagian (kategori) dan/atau topik.
  function saringSoal(bank, pengaturan) {
    const p = normalisasiPengaturan(pengaturan);
    return (Array.isArray(bank) ? bank : []).filter(s => {
      if (!s || typeof s !== "object") return false;
      if (p.kategori && s.kategori !== p.kategori) return false;
      if (p.topik && s.topik !== p.topik) return false;
      return true;
    });
  }

  function daftarTopik(bank, kategori) {
    const set = new Set();
    (Array.isArray(bank) ? bank : []).forEach(s => {
      if (!s || typeof s !== "object") return;
      if (kategori && s.kategori !== kategori) return;
      if (typeof s.topik === "string" && s.topik.trim()) set.add(s.topik.trim());
    });
    return [...set].sort((a, b) => a.localeCompare(b, "id"));
  }

  // Susun daftar soal + urutan opsi untuk satu sesi latihan.
  // rng opsional supaya pengacakan bisa diuji deterministik.
  function buatSesi(bank, pengaturan, rng = Math.random) {
    const p = normalisasiPengaturan(pengaturan);
    let terpilih = saringSoal(bank, p);
    if (p.acakSoal) terpilih = SKD.questions.acak(terpilih, rng);
    if (p.jumlah !== null) terpilih = terpilih.slice(0, p.jumlah);
    const soal = terpilih.map(s => salin(s));
    const urutan = soal.map(s => {
      const dasar = s.opsi.map((_, i) => i);
      return p.acakOpsi ? SKD.questions.acak(dasar, rng) : dasar;
    });
    return { soal, urutan, pengaturan: p };
  }

  // status: "benar" (skor maksimal), "sebagian" (0 < skor < maks),
  // "salah" (skor 0 dengan pilihan), "kosong" (tidak dijawab).
  function statusSoal(s, pilih) {
    const skor = SKD.scoring.nilaiJawaban(s, pilih);
    const maks = SKD.scoring.nilaiMaks(s);
    if (pilih === null || pilih === undefined) return { skor, maks, status: "kosong" };
    if (skor >= maks) return { skor, maks, status: "benar" };
    if (skor > 0) return { skor, maks, status: "sebagian" };
    return { skor, maks, status: "salah" };
  }

  // Ringkasan satu sesi latihan: hitungan status, skor total, per kategori.
  function ringkasan(soal, pilihan) {
    const daftar = Array.isArray(soal) ? soal : [];
    const jawaban = Array.isArray(pilihan) ? pilihan : [];
    const peta = new Map();
    let dijawab = 0, benar = 0, sebagian = 0, salah = 0, kosong = 0, skor = 0, maks = 0;

    daftar.forEach((s, i) => {
      const p = i < jawaban.length ? jawaban[i] : null;
      const h = statusSoal(s, p);
      skor += h.skor;
      maks += h.maks;
      if (p !== null && p !== undefined) dijawab++;
      if (h.status === "benar") benar++;
      else if (h.status === "sebagian") sebagian++;
      else if (h.status === "salah") salah++;
      else kosong++;

      if (!peta.has(s.kategori)) {
        peta.set(s.kategori, {
          kategori: s.kategori, total: 0,
          benar: 0, sebagian: 0, salah: 0, kosong: 0,
          skor: 0, maks: 0
        });
      }
      const k = peta.get(s.kategori);
      k.total++;
      k[h.status]++;
      k.skor += h.skor;
      k.maks += h.maks;
    });

    const perKategori = [...peta.values()].map(k => ({
      ...k,
      capai: k.maks > 0 ? k.skor / k.maks * 100 : 0
    }));

    return {
      total: daftar.length,
      dijawab,
      benar, sebagian, salah, kosong,
      skor, maks,
      capai: maks > 0 ? skor / maks * 100 : 0,
      perKategori
    };
  }

  // Bentuk catatan yang disimpan ke toko practiceSessions.
  function buatCatatan(sesi, pilihan, waktuMulai, waktuSelesai, id) {
    const soal = salin(sesi && Array.isArray(sesi.soal) ? sesi.soal : []);
    const urutan = salin(sesi && Array.isArray(sesi.urutan) ? sesi.urutan : []);
    const sumber = Array.isArray(pilihan) ? pilihan : [];
    const pilih = soal.map((_, i) => (sumber[i] === undefined ? null : sumber[i]));
    return {
      id: id || ("latihan-" + waktuSelesai),
      tipe: "latihan",
      waktuMulai,
      waktuSelesai,
      pengaturan: normalisasiPengaturan(sesi && sesi.pengaturan),
      soal,
      urutan,
      pilihan: pilih,
      ringkasan: ringkasan(soal, pilih)
    };
  }

  SKD.practice = {
    STORE,
    UMPAN_BALIK,
    normalisasiPengaturan,
    saringSoal,
    daftarTopik,
    buatSesi,
    statusSoal,
    ringkasan,
    buatCatatan
  };

  if (typeof module !== "undefined" && module.exports) module.exports = SKD;
})(typeof window !== "undefined" ? window : globalThis);
