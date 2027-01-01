// Konfigurasi latihan. Status "latihan" berarti aturan di bawah ini BELUM
// diverifikasi ke sumber resmi. Jangan menampilkannya sebagai aturan resmi.
(function (global) {
  "use strict";
  const SKD = (global.SKD = global.SKD || {});

  SKD.config = {
    versi: "1.1.0",
    status: "latihan",
    sumber: null,
    tanggalBerlaku: null,
    catatan: "Konfigurasi latihan pribadi; komposisi, ambang, dan durasi belum diverifikasi ke sumber resmi.",
    kategori: ["TWK", "TIU", "TKP"],
    komposisi: { TWK: 30, TIU: 35, TKP: 45 },
    ambang: {
      TWK: { batas: 65, penuh: 150 },
      TIU: { batas: 80, penuh: 175 },
      TKP: { batas: 166, penuh: 225 }
    },
    durasi: { totalDetik: 100 * 60, acuanSoal: 110 }
  };

  if (typeof module !== "undefined" && module.exports) module.exports = SKD;
})(typeof window !== "undefined" ? window : globalThis);
