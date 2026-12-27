// Mesin penilaian. Murni (tanpa DOM) supaya bisa diuji dan dipakai ulang.
(function (global) {
  "use strict";
  const SKD = (global.SKD = global.SKD || {});

  const persen = n => String(Math.round(n * 10) / 10).replace(".", ",") + "%";

  // Nilai maksimum satu soal: TKP mengikuti poin tertinggi, lainnya 5.
  function nilaiMaks(s) {
    if (s.kategori === "TKP") return Math.max(...s.poin);
    return 5;
  }

  // Nilai satu jawaban. pilih = indeks opsi asli, atau null bila kosong.
  function nilaiJawaban(s, pilih) {
    if (pilih === null || pilih === undefined) return 0;
    if (s.kategori === "TKP") {
      const p = s.poin[pilih];
      return typeof p === "number" && isFinite(p) ? p : 0;
    }
    return pilih === s.jawaban ? 5 : 0;
  }

  // Opsi terbaik: TWK/TIU satu, TKP bisa lebih dari satu bila poin tertinggi sama.
  function opsiTerbaik(s) {
    if (s.kategori === "TKP") {
      const tertinggi = Math.max(...s.poin);
      const hasil = s.opsi.filter((_, i) => s.poin[i] === tertinggi);
      return hasil.length ? hasil : ["(tidak ada)"];
    }
    return [s.opsi[s.jawaban] || "(tidak ada)"];
  }

  // config: { ambang: { TWK: { batas, penuh }, ... } }
  // Hasil: array per kategori berisi skor, maks, capai (%), ambang (%), lulus, teksAmbang.
  function hitungHasil(config, soal, pilihan) {
    const hasil = [];
    for (const k of Object.keys(config.ambang)) {
      let skor = 0;
      let maks = 0;
      soal.forEach((s, i) => {
        if (s.kategori !== k) return;
        maks += nilaiMaks(s);
        skor += nilaiJawaban(s, pilihan[i]);
      });
      if (!maks) continue;

      const { batas, penuh } = config.ambang[k];
      const capai = skor / maks * 100;
      const ambang = batas / penuh * 100;
      hasil.push({
        kategori: k,
        skor,
        maks,
        capai,
        ambang,
        lulus: skor * penuh >= batas * maks, // tanpa pembulatan
        teksAmbang: maks === penuh ? `${batas}/${penuh}` : persen(ambang)
      });
    }
    return hasil;
  }

  function ringkasKeTeks(hasil) {
    return hasil.map(h => `${h.kategori} ${h.skor}/${h.maks} (${persen(h.capai)})`).join(", ");
  }

  SKD.scoring = { persen, nilaiMaks, nilaiJawaban, opsiTerbaik, hitungHasil, ringkasKeTeks };

  if (typeof module !== "undefined" && module.exports) module.exports = SKD;
})(typeof window !== "undefined" ? window : globalThis);
