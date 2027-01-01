// Logika murni pemilihan soal tryout: komposisi tetap per bagian (30 TWK,
// 35 TIU, 45 TKP) dan durasi tetap 100 menit dari konfigurasi.
(function (global) {
  "use strict";
  const SKD = (global.SKD = global.SKD || {});

  function komposisi(config) {
    const k = (config && config.komposisi) || {};
    const kategori = (config && config.kategori) || Object.keys(k);
    const hasil = {};
    kategori.forEach(kat => {
      const n = k[kat];
      hasil[kat] = Number.isInteger(n) && n > 0 ? n : 0;
    });
    return hasil;
  }

  function totalSoal(config) {
    const k = komposisi(config);
    return Object.keys(k).reduce((jumlah, kat) => jumlah + k[kat], 0);
  }

  function durasiDetik(config) {
    return (config && config.durasi && config.durasi.totalDetik) || 0;
  }

  // Memilih soal acak per kategori sesuai komposisi.
  // Hasil: { ok, soal, kurang }. Bila ada bagian yang kurang, soal = [].
  function susun(bank, config, rng = Math.random) {
    const { acak } = SKD.questions;
    const daftar = Array.isArray(bank) ? bank : [];
    const komp = komposisi(config);
    const kurang = {};
    const soal = [];

    (config.kategori || Object.keys(komp)).forEach(kat => {
      const butuh = komp[kat] || 0;
      const tersedia = daftar.filter(s => s && s.kategori === kat);
      if (tersedia.length < butuh) kurang[kat] = butuh - tersedia.length;
      if (butuh > 0) soal.push(...acak(tersedia, rng).slice(0, butuh));
    });

    if (Object.keys(kurang).length) return { ok: false, soal: [], kurang };
    return { ok: true, soal, kurang };
  }

  SKD.tryout = { komposisi, totalSoal, durasiDetik, susun };

  if (typeof module !== "undefined" && module.exports) module.exports = SKD;
})(typeof window !== "undefined" ? window : globalThis);
