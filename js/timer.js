// Perhitungan waktu ujian. Murni (tanpa DOM) supaya bisa diuji terpisah.
(function (global) {
  "use strict";
  const SKD = (global.SKD = global.SKD || {});

  SKD.timer = {
    // Total durasi untuk sejumlah soal, proporsional terhadap konfigurasi.
    durasiTotalDetik(config, jumlahSoal) {
      return Math.round(jumlahSoal * config.durasi.totalDetik / config.durasi.acuanSoal);
    },

    // Sisa detik dihitung dari timestamp absolut (bukan pengurangan counter).
    hitungSisa(selesaiPada, sekarang = Date.now()) {
      return Math.max(0, Math.ceil((selesaiPada - sekarang) / 1000));
    },

    format(d) {
      return Math.floor(d / 60) + ":" + String(d % 60).padStart(2, "0");
    }
  };

  if (typeof module !== "undefined" && module.exports) module.exports = SKD;
})(typeof window !== "undefined" ? window : globalThis);
