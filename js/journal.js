// Jurnal kesalahan: logika murni (tanpa DOM) untuk mencatat soal yang
// belum dijawab benar, status tinjauan, dan catatan pribadi.
(function (global) {
  "use strict";
  const SKD = (global.SKD = global.SKD || {});

  const STORE = "mistakes";
  const STATUS = ["belum", "sudah"];
  const MAKS_RIWAYAT = 20;

  const salin = x => JSON.parse(JSON.stringify(x));

  function idSoal(s) {
    if (s && typeof s.id === "string" && s.id.trim()) return s.id.trim();
    const teks = (s && typeof s.soal === "string" ? s.soal : "") + "|" +
      (s && Array.isArray(s.opsi) ? s.opsi.join("|") : "");
    let h = 0;
    for (let i = 0; i < teks.length; i++) h = ((h << 5) - h + teks.charCodeAt(i)) | 0;
    return "manual-" + Math.abs(h).toString(36);
  }

  // Snapshot soal yang cukup untuk ditampilkan ulang tanpa bank aktif.
  function potretSoal(s) {
    const out = { id: idSoal(s), kategori: s.kategori, soal: s.soal, opsi: s.opsi.slice(), bahas: s.bahas };
    if (s.kategori === "TKP") out.poin = s.poin.slice();
    else out.jawaban = s.jawaban;
    for (const k of ["topik", "subtopik", "tingkat", "sumber"]) {
      if (s[k] !== undefined) out[k] = s[k];
    }
    return out;
  }

  // status: "benar" (skor maksimal), "sebagian" (0 < skor < maks),
  // "salah" (skor 0 dengan pilihan), "kosong" (tidak dijawab).
  function statusJawaban(soal, pilih) {
    const skor = SKD.scoring.nilaiJawaban(soal, pilih);
    const maks = SKD.scoring.nilaiMaks(soal);
    if (pilih === null || pilih === undefined) return { skor, maks, status: "kosong" };
    if (skor >= maks) return { skor, maks, status: "benar" };
    if (skor > 0) return { skor, maks, status: "sebagian" };
    return { skor, maks, status: "salah" };
  }

  // Semua soal ujian dengan skor < maks (salah, kosong, atau TKP di bawah
  // bobot tertinggi). Bentuk tiap item mentah; digabung oleh gabung().
  function entriDariUjian(ujian) {
    const hasil = [];
    if (!ujian || !Array.isArray(ujian.soal) || !Array.isArray(ujian.pilihan)) return hasil;
    const waktu = typeof ujian.waktuSelesai === "number" ? ujian.waktuSelesai : Date.now();
    ujian.soal.forEach((s, i) => {
      if (!s || !Array.isArray(s.opsi) || !s.opsi.length) return;
      const pilih = ujian.pilihan[i] === undefined ? null : ujian.pilihan[i];
      const { skor, maks, status } = statusJawaban(s, pilih);
      if (skor >= maks) return;
      const percobaan = { waktu, pilihan: pilih, skor, maks, status, ujianId: ujian.id || null };
      hasil.push({
        id: idSoal(s),
        soal: potretSoal(s),
        pilihanTerakhir: pilih,
        skorTerakhir: skor,
        maksTerakhir: maks,
        statusTerakhir: status,
        waktuTerakhir: waktu,
        ujianId: ujian.id || null,
        percobaan
      });
    });
    return hasil;
  }

  function gabungSatu(lama, baru) {
    const percobaan = baru.percobaan;
    if (lama) {
      const e = salin(lama);
      e.soal = salin(baru.soal);
      e.pilihanTerakhir = baru.pilihanTerakhir;
      e.skorTerakhir = baru.skorTerakhir;
      e.maksTerakhir = baru.maksTerakhir;
      e.statusTerakhir = baru.statusTerakhir;
      e.ujianId = baru.ujianId;
      e.waktuTerakhir = Math.max(e.waktuTerakhir || 0, baru.waktuTerakhir);
      e.waktuPertama = e.waktuPertama || baru.waktuTerakhir;
      e.jumlahSalah = (e.jumlahSalah || 0) + 1;
      const riwayat = Array.isArray(e.riwayat) ? e.riwayat.slice() : [];
      riwayat.push(salin(percobaan));
      e.riwayat = riwayat.slice(-MAKS_RIWAYAT);
      return e;
    }
    return {
      id: baru.id,
      soal: salin(baru.soal),
      pilihanTerakhir: baru.pilihanTerakhir,
      skorTerakhir: baru.skorTerakhir,
      maksTerakhir: baru.maksTerakhir,
      statusTerakhir: baru.statusTerakhir,
      waktuTerakhir: baru.waktuTerakhir,
      waktuPertama: baru.waktuTerakhir,
      jumlahSalah: 1,
      riwayat: [salin(percobaan)],
      ujianId: baru.ujianId,
      tinjauan: "belum",
      catatan: ""
    };
  }

  // Gabungkan semua kesalahan dari satu ujian ke daftar jurnal lama.
  // Hasil: { daftar: seluruh entri, tersentuh: entri yang perlu ditulis ulang }.
  function gabung(lama, ujian) {
    const peta = new Map(normalisasi(lama).map(e => [e.id, e]));
    const tersentuh = [];
    entriDariUjian(ujian).forEach(b => {
      const e = gabungSatu(peta.get(b.id), b);
      peta.set(e.id, e);
      tersentuh.push(e);
    });
    return { daftar: [...peta.values()], tersentuh };
  }

  // Entri untuk soal yang sengaja disimpan pengguna dari Kelola bank.
  function entriManual(soal, waktu = Date.now()) {
    const s = potretSoal(soal);
    return {
      id: s.id,
      soal: s,
      pilihanTerakhir: null,
      skorTerakhir: null,
      maksTerakhir: SKD.scoring.nilaiMaks(s),
      statusTerakhir: null,
      waktuTerakhir: waktu,
      waktuPertama: waktu,
      jumlahSalah: 0,
      riwayat: [],
      ujianId: null,
      manual: true,
      tinjauan: "belum",
      catatan: ""
    };
  }

  // Buang entri rusak dan lengkapi field yang hilang tanpa mengubah input.
  function normalisasi(data) {
    if (!Array.isArray(data)) return [];
    const keluar = [];
    data.forEach(x => {
      if (!x || typeof x !== "object") return;
      const s = x.soal;
      if (typeof x.id !== "string" || !x.id || !s || typeof s !== "object") return;
      if (typeof s.soal !== "string" || !Array.isArray(s.opsi)) return;
      const e = salin(x);
      if (!STATUS.includes(e.tinjauan)) e.tinjauan = "belum";
      if (typeof e.catatan !== "string") e.catatan = "";
      if (typeof e.jumlahSalah !== "number" || !(e.jumlahSalah >= 0)) e.jumlahSalah = 0;
      if (!Array.isArray(e.riwayat)) e.riwayat = [];
      if (typeof e.waktuTerakhir !== "number" || !isFinite(e.waktuTerakhir)) e.waktuTerakhir = 0;
      if (typeof e.waktuPertama !== "number" || !isFinite(e.waktuPertama)) e.waktuPertama = e.waktuTerakhir;
      keluar.push(e);
    });
    return keluar;
  }

  // Paling sering salah lebih dulu, lalu yang terbaru.
  function urutkan(data) {
    return normalisasi(data).sort((a, b) =>
      (b.jumlahSalah - a.jumlahSalah) || ((b.waktuTerakhir || 0) - (a.waktuTerakhir || 0)));
  }

  function tandaiTinjauan(entri, sudah) {
    const e = salin(entri);
    e.tinjauan = sudah ? "sudah" : "belum";
    return e;
  }

  function simpanCatatan(entri, teks) {
    const e = salin(entri);
    e.catatan = typeof teks === "string" ? teks.trim() : "";
    return e;
  }

  SKD.journal = {
    STORE,
    STATUS,
    MAKS_RIWAYAT,
    idSoal,
    potretSoal,
    statusJawaban,
    entriDariUjian,
    gabung,
    entriManual,
    normalisasi,
    urutkan,
    tandaiTinjauan,
    simpanCatatan
  };

  if (typeof module !== "undefined" && module.exports) module.exports = SKD;
})(typeof window !== "undefined" ? window : globalThis);
