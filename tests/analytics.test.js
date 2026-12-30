// Uji modul analitik (logika murni). Jalankan: node tests/analytics.test.js
"use strict";

const assert = require("assert");

require("../js/config.js");
require("../js/questions.js");
require("../js/scoring.js");
require("../js/analytics.js");
const SKD = globalThis.SKD;
const a = SKD.analytics;

let lulus = 0;
let gagal = 0;
function uji(nama, fn) {
  try {
    fn();
    lulus++;
  } catch (e) {
    gagal++;
    console.log("GAGAL: " + nama + "\n  " + (e && e.stack ? e.stack : e));
  }
}

function dekat(aktual, harapan) {
  assert.ok(Math.abs(aktual - harapan) < 1e-9, `harapan ${harapan}, dapat ${aktual}`);
}

function bankContoh() {
  return [
    { id: "TWK-001", kategori: "TWK", topik: "Pancasila", subtopik: "Sila", soal: "TWK 1", opsi: ["A", "B", "C", "D", "E"], jawaban: 1, bahas: "B1" },
    { id: "TWK-002", kategori: "TWK", topik: "Pancasila", soal: "TWK 2", opsi: ["A", "B", "C", "D", "E"], jawaban: 2, bahas: "B2" },
    { id: "TWK-003", kategori: "TWK", topik: "Sejarah", soal: "TWK 3", opsi: ["A", "B", "C", "D", "E"], jawaban: 0, bahas: "B3" },
    { id: "TIU-001", kategori: "TIU", topik: "Deret", subtopik: "Aritmetika", soal: "TIU 1", opsi: ["A", "B", "C", "D", "E"], jawaban: 3, bahas: "B4" },
    { id: "TIU-002", kategori: "TIU", topik: "Deret", subtopik: "Geometri", soal: "TIU 2", opsi: ["A", "B", "C", "D", "E"], jawaban: 4, bahas: "B5" },
    { id: "TKP-001", kategori: "TKP", topik: "Pelayanan", soal: "TKP 1", opsi: ["A", "B", "C", "D", "E"], poin: [1, 2, 5, 4, 3], bahas: "B6" },
    { id: "TKP-002", kategori: "TKP", topik: "Belajar", soal: "TKP 2", opsi: ["A", "B", "C", "D", "E"], poin: [3, 5, 2, 1, 4], bahas: "B7" }
  ];
}

function sesiUjian(id, waktuSelesai, soal, pilihan) {
  return { id, tipe: "ujian", waktuSelesai, soal, pilihan };
}

const OPSI_DASAR = ["TWK", "TIU", "TKP"];
const OPSI_ANALITIK = { kategoriUrut: OPSI_DASAR, minBagian: 5, minTopik: 3 };

// --- konstanta & statusSoal ---

uji("konstanta analitik tersedia", () => {
  assert.strictEqual(a.MIN_BAGIAN, 5);
  assert.strictEqual(a.MIN_TOPIK, 3);
  assert.deepStrictEqual(a.JENIS, ["ujian", "latihan"]);
  assert.strictEqual(a.TANPA_TOPIK, "(tanpa topik)");
  assert.strictEqual(a.TANPA_SUBTOPIK, "(tanpa subtopik)");
});

uji("statusSoal: benar, salah, sebagian, kosong", () => {
  const bank = bankContoh();
  const twk = bank[0];
  const tkp = bank[5]; // poin [1,2,5,4,3]
  assert.deepStrictEqual(a.statusSoal(twk, 1), { skor: 5, maks: 5, status: "benar" });
  assert.deepStrictEqual(a.statusSoal(twk, 0), { skor: 0, maks: 5, status: "salah" });
  assert.deepStrictEqual(a.statusSoal(twk, null), { skor: 0, maks: 5, status: "kosong" });
  assert.deepStrictEqual(a.statusSoal(twk, undefined), { skor: 0, maks: 5, status: "kosong" });
  assert.deepStrictEqual(a.statusSoal(tkp, 2), { skor: 5, maks: 5, status: "benar" });
  assert.deepStrictEqual(a.statusSoal(tkp, 3), { skor: 4, maks: 5, status: "sebagian" });
  assert.deepStrictEqual(a.statusSoal(tkp, 0), { skor: 1, maks: 5, status: "sebagian" });
  assert.deepStrictEqual(a.statusSoal(tkp, null), { skor: 0, maks: 5, status: "kosong" });
});

// --- percobaanSesi ---

uji("percobaanSesi: sesi rusak atau tidak lengkap menghasilkan daftar kosong", () => {
  const bank = bankContoh();
  assert.deepStrictEqual(a.percobaanSesi(null, "ujian"), []);
  assert.deepStrictEqual(a.percobaanSesi(undefined, "ujian"), []);
  assert.deepStrictEqual(a.percobaanSesi({}, "ujian"), []);
  assert.deepStrictEqual(a.percobaanSesi({ soal: [], pilihan: [] }, "ujian"), []);
  assert.deepStrictEqual(a.percobaanSesi({ soal: [bank[0]], pilihan: "bukan array" }, "ujian"), []);
  assert.deepStrictEqual(a.percobaanSesi({ soal: "bukan array", pilihan: [] }, "ujian"), []);
});

uji("percobaanSesi: melewati soal rusak dan menormalkan label serta pilihan", () => {
  const bank = bankContoh();
  const sesi = {
    id: "s1",
    waktuSelesai: 500,
    soal: [
      null,
      5,
      { kategori: "TWK", opsi: [] },
      { kategori: "TWK", opsi: "bukan array" },
      bank[2], // topik Sejarah, tanpa subtopik
      { ...bank[0], topik: "  Pancasila  ", subtopik: "   " }
    ],
    pilihan: [0, 0, 1, 0, 0, 1]
  };
  const hasil = a.percobaanSesi(sesi, "ujian");
  assert.strictEqual(hasil.length, 2);
  assert.deepStrictEqual(hasil[0], {
    jenis: "ujian",
    sesiId: "s1",
    waktu: 500,
    kategori: "TWK",
    topik: "Sejarah",
    subtopik: "(tanpa subtopik)",
    skor: 5,
    maks: 5,
    status: "benar"
  });
  assert.deepStrictEqual(hasil[1], {
    jenis: "ujian",
    sesiId: "s1",
    waktu: 500,
    kategori: "TWK",
    topik: "Pancasila",
    subtopik: "(tanpa subtopik)",
    skor: 5,
    maks: 5,
    status: "benar"
  });
});

uji("percobaanSesi: pilihan kosong/hilang/undefined, TKP sebagian, waktu & id rusak", () => {
  const bank = bankContoh();
  // bank[1] = TWK-002, topik Pancasila, tanpa subtopik
  const sesi = {
    id: "",
    waktuSelesai: NaN,
    soal: [bank[1], bank[1], bank[1]],
    pilihan: [null, undefined, 2]
  };
  const hasil = a.percobaanSesi(sesi, "latihan");
  assert.strictEqual(hasil.length, 3);
  [0, 1].forEach(i => {
    assert.deepStrictEqual(hasil[i], {
      jenis: "latihan",
      sesiId: null,
      waktu: 0,
      kategori: "TWK",
      topik: "Pancasila",
      subtopik: "(tanpa subtopik)",
      skor: 0,
      maks: 5,
      status: "kosong"
    });
  });
  assert.deepStrictEqual(hasil[2], {
    jenis: "latihan",
    sesiId: null,
    waktu: 0,
    kategori: "TWK",
    topik: "Pancasila",
    subtopik: "(tanpa subtopik)",
    skor: 5,
    maks: 5,
    status: "benar"
  });

  // Pilihan hilang (array lebih pendek dari soal)
  const pendek = a.percobaanSesi({
    id: "p", waktuSelesai: 10, soal: [bank[1], bank[1]], pilihan: [2]
  }, "ujian");
  assert.strictEqual(pendek[0].status, "benar");
  assert.strictEqual(pendek[1].status, "kosong");
  assert.strictEqual(pendek[0].jenis, "ujian");
  assert.strictEqual(pendek[0].sesiId, "p");

  // TKP: pilihan sebagian dan waktu valid, id ada
  const tkp = a.percobaanSesi({
    id: "x",
    waktuSelesai: 123,
    soal: [bank[5]],
    pilihan: [3]
  }, "ujian");
  assert.deepStrictEqual(tkp[0], {
    jenis: "ujian",
    sesiId: "x",
    waktu: 123,
    kategori: "TKP",
    topik: "Pelayanan",
    subtopik: "(tanpa subtopik)",
    skor: 4,
    maks: 5,
    status: "sebagian"
  });
});

// --- ringkasSesi ---

uji("ringkasSesi: menjumlahkan skor, maks, capai, per kategori, pengaturan", () => {
  const bank = bankContoh();
  const sesi = {
    id: "x",
    waktuSelesai: 3000,
    soal: [bank[0], bank[5], bank[6]],
    pilihan: [1, 3, null],
    pengaturan: { kategori: "TKP", topik: "Pelayanan", abaikan: true }
  };
  const r = a.ringkasSesi(sesi, "ujian");
  assert.deepStrictEqual(r, {
    id: "x",
    jenis: "ujian",
    waktu: 3000,
    skor: 9,
    maks: 15,
    capai: 60,
    jumlahSoal: 3,
    perKategori: [
      { kategori: "TWK", skor: 5, maks: 5, capai: 100 },
      { kategori: "TKP", skor: 4, maks: 10, capai: 40 }
    ],
    pengaturan: { kategori: "TKP", topik: "Pelayanan" }
  });
});

uji("ringkasSesi: pengaturan/time/id tidak valid dan pemakaian daftar percobaan eksternal", () => {
  const bank = bankContoh();
  const kosong = a.ringkasSesi({ soal: [bank[0]], pilihan: [1] }, "latihan");
  assert.strictEqual(kosong.id, null);
  assert.strictEqual(kosong.waktu, 0);
  assert.strictEqual(kosong.pengaturan, null);
  assert.strictEqual(kosong.jenis, "latihan");
  assert.strictEqual(kosong.skor, 5);
  assert.strictEqual(kosong.maks, 5);
  assert.strictEqual(kosong.capai, 100);

  const aneh = a.ringkasSesi({
    id: "q", waktuSelesai: "100", soal: [bank[0]], pilihan: [1],
    pengaturan: { kategori: 5, topik: null }
  }, "ujian");
  assert.strictEqual(aneh.waktu, 0);
  assert.deepStrictEqual(aneh.pengaturan, { kategori: "", topik: "" });

  const percobaan = a.percobaanSesi(sesiUjian("z", 50, [bank[0], bank[1]], [1, 0]), "ujian");
  const pakaiLuar = a.ringkasSesi({ id: "diabaikan", waktuSelesai: 50 }, "latihan", percobaan);
  assert.strictEqual(pakaiLuar.jenis, "latihan");
  assert.strictEqual(pakaiLuar.skor, 5);
  assert.strictEqual(pakaiLuar.maks, 10);
  assert.strictEqual(pakaiLuar.jumlahSoal, 2);
  assert.strictEqual(pakaiLuar.pengaturan, null);
  dekat(pakaiLuar.capai, 50);
});

// --- ringkasJenis ---

function fixtureUtama() {
  const bank = bankContoh();
  // b selesai lebih dulu (1000) dari a (2000)
  const aSesi = sesiUjian("a", 2000, [bank[0], bank[1], bank[3], bank[5]], [1, 0, null, 3]);
  // a: TWK-001 benar (5/5), TWK-002 salah (0/5), TIU-001 kosong (0/5), TKP-001 sebagian (4/5)
  const bSesi = sesiUjian("b", 1000, [bank[2], bank[4], bank[6]], [0, 4, 1]);
  // b: TWK-003 benar (5/5), TIU-002 benar (5/5), TKP-002 maksimal (5/5)
  return { bank, aSesi, bSesi };
}

uji("ringkasJenis: mengelompokkan bagian, topik, subtopik, tren, dan sering salah", () => {
  const { bank, aSesi, bSesi } = fixtureUtama();
  // Masukkan sesi rusak dan urutan tidak kronologis untuk memastikan dilewati/diurutkan.
  const masukan = [
    null,
    {},
    { id: "kosong", soal: [], pilihan: [] },
    { id: "tanpa-pilihan", soal: [bank[0]], pilihan: null },
    aSesi,
    bSesi
  ];
  const sebelum = JSON.stringify(masukan);
  const r = a.ringkasJenis(masukan, "ujian", OPSI_ANALITIK);

  assert.strictEqual(JSON.stringify(masukan), sebelum, "masukan tidak boleh diubah");
  assert.strictEqual(r.jenis, "ujian");
  assert.strictEqual(r.jumlahSesi, 2);
  assert.strictEqual(r.jumlahSoal, 7);

  // Bagian
  assert.deepStrictEqual(r.bagian.map(g => g.kategori), ["TWK", "TIU", "TKP"]);
  const twk = r.bagian[0];
  assert.deepStrictEqual(
    [twk.total, twk.maksimal, twk.sebagian, twk.salah, twk.kosong, twk.skor, twk.maks, twk.cukup, twk.tidakMaksimal, twk.poinHilang],
    [3, 2, 0, 1, 0, 10, 15, false, 1, 5]
  );
  dekat(twk.capai, 1000 / 15);
  const tiu = r.bagian[1];
  assert.deepStrictEqual(
    [tiu.total, tiu.maksimal, tiu.sebagian, tiu.salah, tiu.kosong, tiu.skor, tiu.maks, tiu.cukup, tiu.tidakMaksimal, tiu.poinHilang],
    [2, 1, 0, 0, 1, 5, 10, false, 1, 5]
  );
  dekat(tiu.capai, 50);
  const tkp = r.bagian[2];
  assert.deepStrictEqual(
    [tkp.total, tkp.maksimal, tkp.sebagian, tkp.salah, tkp.kosong, tkp.skor, tkp.maks, tkp.cukup, tkp.tidakMaksimal, tkp.poinHilang],
    [2, 1, 1, 0, 0, 9, 10, false, 1, 1]
  );
  dekat(tkp.capai, 90);

  // Topik: total desc, lalu kunci asc
  assert.deepStrictEqual(r.topik.map(g => g.kunci), [
    "TIU · Deret", "TWK · Pancasila", "TKP · Belajar", "TKP · Pelayanan", "TWK · Sejarah"
  ]);
  const deret = r.topik[0];
  assert.deepStrictEqual(
    [deret.kategori, deret.topik, deret.total, deret.maksimal, deret.sebagian, deret.salah, deret.kosong, deret.skor, deret.maks, deret.cukup, deret.tidakMaksimal, deret.poinHilang],
    ["TIU", "Deret", 2, 1, 0, 0, 1, 5, 10, false, 1, 5]
  );
  dekat(deret.capai, 50);
  const pancasila = r.topik[1];
  assert.deepStrictEqual(
    [pancasila.kategori, pancasila.topik, pancasila.total, pancasila.maksimal, pancasila.salah, pancasila.skor, pancasila.maks, pancasila.cukup, pancasila.tidakMaksimal, pancasila.poinHilang],
    ["TWK", "Pancasila", 2, 1, 1, 5, 10, false, 1, 5]
  );
  const belajar = r.topik[2];
  assert.deepStrictEqual(
    [belajar.total, belajar.maksimal, belajar.skor, belajar.maks, belajar.cukup, belajar.tidakMaksimal, belajar.poinHilang],
    [1, 1, 5, 5, false, 0, 0]
  );

  // Subtopik: total desc, lalu kunci asc
  assert.deepStrictEqual(r.subtopik.map(g => g.kunci), [
    "TKP · (tanpa subtopik)", "TWK · (tanpa subtopik)", "TIU · Aritmetika", "TIU · Geometri", "TWK · Sila"
  ]);
  const tanpaSub = r.subtopik[0];
  assert.deepStrictEqual(
    [tanpaSub.kategori, tanpaSub.subtopik, tanpaSub.total, tanpaSub.maksimal, tanpaSub.sebagian, tanpaSub.skor, tanpaSub.maks, tanpaSub.cukup, tanpaSub.tidakMaksimal, tanpaSub.poinHilang],
    ["TKP", "(tanpa subtopik)", 2, 1, 1, 9, 10, false, 1, 1]
  );
  dekat(tanpaSub.capai, 90);

  // Sering salah: poinHilang desc, tidakMaksimal desc, total desc, kunci asc
  // TWK · Sejarah dan TKP · Belajar hanya punya percobaan maksimal -> tidak masuk.
  assert.deepStrictEqual(r.seringSalah.map(g => g.kunci), [
    "TIU · Deret", "TWK · Pancasila", "TKP · Pelayanan"
  ]);
  assert.deepStrictEqual(r.seringSalah.map(g => g.poinHilang), [5, 5, 1]);
  assert.ok(!r.seringSalah.some(g => g.kunci === "TKP · Belajar"));
  assert.ok(!r.seringSalah.some(g => g.kunci === "TWK · Sejarah"));

  // Tren: terlama -> terbaru
  assert.deepStrictEqual(r.tren.map(t => t.id), ["b", "a"]);
  assert.deepStrictEqual(r.tren[0], {
    id: "b",
    jenis: "ujian",
    waktu: 1000,
    skor: 15,
    maks: 15,
    capai: 100,
    jumlahSoal: 3,
    perKategori: [
      { kategori: "TWK", skor: 5, maks: 5, capai: 100 },
      { kategori: "TIU", skor: 5, maks: 5, capai: 100 },
      { kategori: "TKP", skor: 5, maks: 5, capai: 100 }
    ],
    pengaturan: null
  });
  assert.deepStrictEqual(r.tren[1], {
    id: "a",
    jenis: "ujian",
    waktu: 2000,
    skor: 9,
    maks: 20,
    capai: 45,
    jumlahSoal: 4,
    perKategori: [
      { kategori: "TWK", skor: 5, maks: 10, capai: 50 },
      { kategori: "TIU", skor: 0, maks: 5, capai: 0 },
      { kategori: "TKP", skor: 4, maks: 5, capai: 80 }
    ],
    pengaturan: null
  });
});

uji("ringkasJenis: daftar kosong/tidak sah tetap menghasilkan struktur lengkap", () => {
  const kosong = a.ringkasJenis(null, "latihan", OPSI_ANALITIK);
  assert.deepStrictEqual(kosong, {
    jenis: "latihan", jumlahSesi: 0, jumlahSoal: 0,
    bagian: [], topik: [], subtopik: [], tren: [], seringSalah: []
  });
  const rusak = a.ringkasJenis([null, {}, { soal: "x", pilihan: [] }], "ujian", OPSI_ANALITIK);
  assert.strictEqual(rusak.jumlahSesi, 0);
  assert.deepStrictEqual(rusak.bagian, []);
});

uji("ringkasJenis: cukup memakai ambang per bagian/topik dan urutan kategori bisa diatur", () => {
  const { aSesi, bSesi } = fixtureUtama();
  const longgar = a.ringkasJenis([aSesi, bSesi], "ujian", {
    kategoriUrut: ["TKP", "TWK"],
    minBagian: 2,
    minTopik: 2
  });
  // TKP & TWK lebih dulu sesuai kategoriUrut, TIU (tak dikenal) paling akhir
  assert.deepStrictEqual(longgar.bagian.map(g => g.kategori), ["TKP", "TWK", "TIU"]);
  assert.ok(longgar.bagian.every(g => g.cukup === true)); // total 2, 3, 2 semuanya >= 2
  const topik = new Map(longgar.topik.map(g => [g.kunci, g.cukup]));
  assert.strictEqual(topik.get("TIU · Deret"), true); // 2
  assert.strictEqual(topik.get("TWK · Pancasila"), true); // 2
  assert.strictEqual(topik.get("TWK · Sejarah"), false); // 1
  assert.strictEqual(topik.get("TKP · Belajar"), false); // 1
  assert.strictEqual(topik.get("TKP · Pelayanan"), false); // 1
  const sub = new Map(longgar.subtopik.map(g => [g.kunci, g.cukup]));
  assert.strictEqual(sub.get("TKP · (tanpa subtopik)"), true); // 2
  assert.strictEqual(sub.get("TWK · (tanpa subtopik)"), true); // 2
  assert.strictEqual(sub.get("TIU · Aritmetika"), false); // 1
  assert.strictEqual(sub.get("TWK · Sila"), false); // 1

  // Kategori tak dikenal semuanya -> urut abjad
  const asing = a.ringkasJenis([aSesi, bSesi], "ujian", {
    kategoriUrut: ["ZZZ"], minBagian: 5, minTopik: 3
  });
  assert.deepStrictEqual(asing.bagian.map(g => g.kategori), ["TIU", "TKP", "TWK"]);

  // Ambang bagian dan topik terpisah
  const hanyaBagian = a.ringkasJenis([aSesi, bSesi], "ujian", {
    kategoriUrut: OPSI_DASAR, minBagian: 2, minTopik: 3
  });
  assert.ok(hanyaBagian.bagian.every(g => g.cukup === true));
  assert.ok(hanyaBagian.topik.every(g => g.cukup === false)); // max 2 soal per topik
});

uji("ringkasJenis: akurasi TKP dihitung dari poin, bukan jumlah benar", () => {
  const bank = bankContoh();
  const tkp = bank[5]; // poin [1,2,5,4,3]
  const sesi = sesiUjian("t", 10, [tkp, tkp, tkp], [0, 3, 2]); // skor 1 + 4 + 5 = 10 dari 15
  const r = a.ringkasJenis([sesi], "ujian", { kategoriUrut: OPSI_DASAR, minBagian: 3, minTopik: 3 });
  assert.strictEqual(r.bagian.length, 1);
  const g = r.bagian[0];
  assert.strictEqual(g.kategori, "TKP");
  assert.strictEqual(g.total, 3);
  assert.strictEqual(g.maksimal, 1);
  assert.strictEqual(g.sebagian, 2);
  assert.strictEqual(g.salah, 0);
  assert.strictEqual(g.kosong, 0);
  assert.strictEqual(g.skor, 10);
  assert.strictEqual(g.maks, 15);
  dekat(g.capai, 200 / 3);
  assert.strictEqual(g.cukup, true);
  assert.strictEqual(g.tidakMaksimal, 2);
  assert.strictEqual(g.poinHilang, 5);
  assert.strictEqual(r.topik[0].kunci, "TKP · Pelayanan");
  assert.strictEqual(r.topik[0].cukup, true);
});

uji("ringkasJenis: urutan seringSalah memakai poin hilang, tidak maksimal, total, lalu kunci", () => {
  const opsi = ["A", "B", "C", "D", "E"];
  const poin = [1, 2, 5, 4, 3]; // pilih 3 -> 4/5 (hilang 1), pilih 1 -> 2/5 (hilang 3), pilih 4 -> 3/5 (hilang 2)
  const wA = { id: "TWK-A", kategori: "TWK", topik: "Alpha", opsi, jawaban: 0, bahas: "x" };
  const wB = { id: "TWK-B", kategori: "TWK", topik: "Beta", opsi, jawaban: 0, bahas: "x" };
  const wYes = { id: "TWK-Y", kategori: "TWK", topik: "Aman", opsi, jawaban: 0, bahas: "x" };
  const tD = { id: "TKP-D", kategori: "TKP", topik: "Delta", opsi, poin, bahas: "x" };
  const tG = { id: "TKP-G", kategori: "TKP", topik: "Gamma", opsi, poin, bahas: "x" };
  const tE = { id: "TKP-E", kategori: "TKP", topik: "Epsilon", opsi, poin, bahas: "x" };
  const tZ = { id: "TKP-Z", kategori: "TKP", topik: "Zeta", opsi, poin, bahas: "x" };
  const daftar = [
    sesiUjian("s1", 1, [wA, wB], [1, 1]),
    sesiUjian("s2", 2, [tD, tG, tE, tZ], [3, 3, 1, 4]),
    sesiUjian("s3", 3, [tD, tG], [3, 3]),
    sesiUjian("s4", 4, [wYes], [0])
  ];
  const r = a.ringkasJenis(daftar, "ujian", OPSI_ANALITIK);
  assert.deepStrictEqual(r.seringSalah.map(g => g.kunci), [
    "TWK · Alpha", // hilang 5, tidak maks 1, total 1
    "TWK · Beta",  // sama dengan Alpha -> kunci
    "TKP · Epsilon", // hilang 3
    "TKP · Delta", // hilang 2, tidak maks 2, total 2 -> sebelum Gamma (kunci)
    "TKP · Gamma", // hilang 2, tidak maks 2, total 2
    "TKP · Zeta"   // hilang 2, tidak maks 1, total 1
  ]);
  assert.deepStrictEqual(r.seringSalah.map(g => g.poinHilang), [5, 5, 3, 2, 2, 2]);
  assert.deepStrictEqual(r.seringSalah.map(g => g.tidakMaksimal), [1, 1, 1, 2, 2, 1]);
  assert.ok(!r.seringSalah.some(g => g.kunci === "TWK · Aman"));
  // Topik "Aman" tetap tampil di daftar topik dengan poin hilang 0
  const aman = r.topik.find(g => g.kunci === "TWK · Aman");
  assert.ok(aman);
  assert.strictEqual(aman.poinHilang, 0);
  assert.strictEqual(aman.tidakMaksimal, 0);
});

// --- hitung ---

uji("hitung: input kosong/tidak sah menghasilkan struktur default yang aman", () => {
  const harapan = {
    ambang: { bagian: 5, topik: 3 },
    ujian: { jenis: "ujian", jumlahSesi: 0, jumlahSoal: 0, bagian: [], topik: [], subtopik: [], tren: [], seringSalah: [] },
    latihan: { jenis: "latihan", jumlahSesi: 0, jumlahSoal: 0, bagian: [], topik: [], subtopik: [], tren: [], seringSalah: [] },
    adaData: false,
    waktuRespons: {
      tersedia: false,
      alasan: "Durasi per soal belum direkam; waktu hanya tersimpan per sesi."
    }
  };
  assert.deepStrictEqual(a.hitung(), harapan);
  assert.deepStrictEqual(a.hitung(null), harapan);
  assert.deepStrictEqual(a.hitung({}), harapan);
  assert.deepStrictEqual(a.hitung({ ujian: "rusak", latihan: [null, {}] }), harapan);

  // Opsi tidak sah kembali ke default
  const aneh = a.hitung({}, {
    kategoriUrut: "bukan array",
    minBagian: 0,
    minTopik: -3
  });
  assert.deepStrictEqual(aneh.ambang, { bagian: 5, topik: 3 });
  assert.strictEqual(aneh.waktuRespons.tersedia, false);
  const pecahan = a.hitung({}, { minBagian: 2.5, minTopik: "4" });
  assert.deepStrictEqual(pecahan.ambang, { bagian: 5, topik: 3 });
});

uji("hitung: memisahkan simulasi ujian dan mode latihan", () => {
  const { bank, aSesi, bSesi } = fixtureUtama();
  const l1 = {
    id: "l1", tipe: "latihan", waktuSelesai: 3000,
    soal: [bank[3], bank[4]], pilihan: [3, 0],
    pengaturan: { kategori: "TIU", topik: "Deret", jumlah: null, umpanBalik: "langsung", acakSoal: false, acakOpsi: false }
  };
  // l1: TIU-001 benar 5/5, TIU-002 salah 0/5 -> 5/10
  const l2 = {
    id: "l2", tipe: "latihan", waktuSelesai: 4000,
    soal: [bank[5]], pilihan: [2],
    pengaturan: { kategori: "TKP", topik: "Pelayanan" }
  };
  // l2: TKP-001 pilih 2 -> 5/5
  const masukan = { ujian: [aSesi, bSesi], latihan: [l1, l2] };
  const sebelum = JSON.stringify(masukan);
  const opsi = { kategoriUrut: OPSI_DASAR.slice(), minBagian: 5, minTopik: 3 };
  const opsiSebelum = JSON.stringify(opsi);
  const hasil = a.hitung(masukan, opsi);

  assert.strictEqual(JSON.stringify(masukan), sebelum);
  assert.strictEqual(JSON.stringify(opsi), opsiSebelum);

  assert.strictEqual(hasil.adaData, true);
  assert.deepStrictEqual(hasil.ambang, { bagian: 5, topik: 3 });
  assert.strictEqual(hasil.waktuRespons.tersedia, false);
  assert.ok(/Durasi per soal/.test(hasil.waktuRespons.alasan));

  // Ujian hanya berisi percobaan ujian
  assert.strictEqual(hasil.ujian.jumlahSesi, 2);
  assert.strictEqual(hasil.ujian.jumlahSoal, 7);
  assert.deepStrictEqual(hasil.ujian.bagian.map(g => g.kategori), ["TWK", "TIU", "TKP"]);
  assert.deepStrictEqual(hasil.ujian.bagian.map(g => g.total), [3, 2, 2]);
  assert.deepStrictEqual(hasil.ujian.tren.map(t => t.id), ["b", "a"]);

  // Latihan hanya berisi percobaan latihan
  assert.strictEqual(hasil.latihan.jumlahSesi, 2);
  assert.strictEqual(hasil.latihan.jumlahSoal, 3);
  assert.strictEqual(hasil.latihan.jenis, "latihan");
  assert.deepStrictEqual(hasil.latihan.bagian.map(g => [g.kategori, g.total, g.skor, g.maks, g.cukup]), [
    ["TIU", 2, 5, 10, false],
    ["TKP", 1, 5, 5, false]
  ]);
  assert.deepStrictEqual(hasil.latihan.topik.map(g => [g.kunci, g.total, g.cukup]), [
    ["TIU · Deret", 2, false],
    ["TKP · Pelayanan", 1, false]
  ]);
  assert.deepStrictEqual(hasil.latihan.seringSalah.map(g => [g.kunci, g.tidakMaksimal, g.poinHilang]), [
    ["TIU · Deret", 1, 5]
  ]);
  assert.deepStrictEqual(hasil.latihan.tren.map(t => ({
    id: t.id, jenis: t.jenis, waktu: t.waktu, skor: t.skor, maks: t.maks, pengaturan: t.pengaturan
  })), [
    { id: "l1", jenis: "latihan", waktu: 3000, skor: 5, maks: 10, pengaturan: { kategori: "TIU", topik: "Deret" } },
    { id: "l2", jenis: "latihan", waktu: 4000, skor: 5, maks: 5, pengaturan: { kategori: "TKP", topik: "Pelayanan" } }
  ]);
});

uji("hitung: adaData benar bila hanya salah satu jenis berisi; opsi override diterapkan", () => {
  const { aSesi, bSesi } = fixtureUtama();
  const hanyaUjian = a.hitung({ ujian: [aSesi], latihan: [] });
  assert.strictEqual(hanyaUjian.adaData, true);
  assert.strictEqual(hanyaUjian.ujian.jumlahSesi, 1);
  assert.strictEqual(hanyaUjian.latihan.jumlahSesi, 0);

  const hanyaLatihan = a.hitung({ ujian: [], latihan: [aSesi] }, { kategoriUrut: ["TWK", "TIU", "TKP"] });
  assert.strictEqual(hanyaLatihan.adaData, true);
  assert.strictEqual(hanyaLatihan.ujian.jumlahSesi, 0);
  assert.strictEqual(hanyaLatihan.latihan.jumlahSesi, 1);
  assert.strictEqual(hanyaLatihan.latihan.tren[0].jenis, "latihan");

  const hanyaRusak = a.hitung({ ujian: [null, {}], latihan: [{ soal: [], pilihan: [] }] });
  assert.strictEqual(hanyaRusak.adaData, false);

  const longgar = a.hitung(
    { ujian: [aSesi, bSesi], latihan: [] },
    { kategoriUrut: ["TKP", "TIU", "TWK"], minBagian: 2, minTopik: 2 }
  );
  assert.deepStrictEqual(longgar.ambang, { bagian: 2, topik: 2 });
  assert.deepStrictEqual(longgar.ujian.bagian.map(g => g.kategori), ["TKP", "TIU", "TWK"]);
  assert.ok(longgar.ujian.bagian.every(g => g.cukup === true));
  const cukupTopik = new Map(longgar.ujian.topik.map(g => [g.kunci, g.cukup]));
  assert.strictEqual(cukupTopik.get("TIU · Deret"), true);
  assert.strictEqual(cukupTopik.get("TWK · Pancasila"), true);
  assert.strictEqual(cukupTopik.get("TWK · Sejarah"), false);
});

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal === 0 ? 0 : 1);
