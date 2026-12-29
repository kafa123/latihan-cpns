// Uji jurnal kesalahan (logika murni). Jalankan: node tests/journal.test.js
"use strict";

const assert = require("assert");

require("../js/scoring.js");
require("../js/journal.js");
const SKD = globalThis.SKD;
const j = SKD.journal;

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

function soalContoh() {
  return [
    { id: "TWK-001", kategori: "TWK", soal: "Soal TWK 1", opsi: ["A", "B", "C", "D", "E"],
      jawaban: 1, bahas: "Bahas 1", topik: "Pancasila" },
    { id: "TWK-002", kategori: "TWK", soal: "Soal TWK 2", opsi: ["A", "B", "C", "D", "E"],
      jawaban: 2, bahas: "Bahas 2" },
    { id: "TKP-001", kategori: "TKP", soal: "Soal TKP 1", opsi: ["A", "B", "C", "D", "E"],
      poin: [1, 2, 5, 4, 3], bahas: "Bahas 3", subtopik: "Pelayanan" },
    { id: "TKP-002", kategori: "TKP", soal: "Soal TKP 2", opsi: ["A", "B", "C", "D", "E"],
      poin: [5, 4, 3, 2, 1], bahas: "Bahas 4" }
  ];
}

function ujian(id, waktu, pilihan) {
  return { id, waktuSelesai: waktu, soal: soalContoh(), pilihan };
}

// --- status jawaban ---

uji("statusJawaban: TWK/TIU benar, salah, kosong", () => {
  const s = soalContoh()[0];
  assert.deepStrictEqual(j.statusJawaban(s, 1), { skor: 5, maks: 5, status: "benar" });
  assert.deepStrictEqual(j.statusJawaban(s, 0), { skor: 0, maks: 5, status: "salah" });
  assert.deepStrictEqual(j.statusJawaban(s, null), { skor: 0, maks: 5, status: "kosong" });
  assert.deepStrictEqual(j.statusJawaban(s, undefined), { skor: 0, maks: 5, status: "kosong" });
});

uji("statusJawaban: TKP maksimal, sebagian, kosong", () => {
  const s = soalContoh()[2]; // poin [1,2,5,4,3]
  assert.deepStrictEqual(j.statusJawaban(s, 2), { skor: 5, maks: 5, status: "benar" });
  assert.deepStrictEqual(j.statusJawaban(s, 0), { skor: 1, maks: 5, status: "sebagian" });
  assert.deepStrictEqual(j.statusJawaban(s, 3), { skor: 4, maks: 5, status: "sebagian" });
  assert.deepStrictEqual(j.statusJawaban(s, null), { skor: 0, maks: 5, status: "kosong" });
});

// --- ekstraksi dari ujian ---

uji("entriDariUjian: hanya soal dengan skor < maks, termasuk kosong dan TKP sebagian", () => {
  const u = ujian("u1", 1000, [1, 0, null, 1]); // TWK-001 benar, TWK-002 salah, TKP-001 kosong, TKP-002 4/5
  const hasil = j.entriDariUjian(u);
  assert.deepStrictEqual(hasil.map(e => e.id), ["TWK-002", "TKP-001", "TKP-002"]);
  assert.strictEqual(hasil[0].statusTerakhir, "salah");
  assert.strictEqual(hasil[0].skorTerakhir, 0);
  assert.strictEqual(hasil[1].statusTerakhir, "kosong");
  assert.strictEqual(hasil[1].pilihanTerakhir, null);
  assert.strictEqual(hasil[2].statusTerakhir, "sebagian");
  assert.strictEqual(hasil[2].skorTerakhir, 4);
  assert.strictEqual(hasil[2].maksTerakhir, 5);
  assert.strictEqual(hasil[0].waktuTerakhir, 1000);
  assert.strictEqual(hasil[0].ujianId, "u1");
  assert.strictEqual(hasil[0].percobaan.status, "salah");
});

uji("entriDariUjian: snapshot soal disalin dan bebas dari objek asli", () => {
  const u = ujian("u1", 1000, [0, 1, 0, 0]);
  const hasil = j.entriDariUjian(u);
  const e = hasil.find(x => x.id === "TWK-001");
  assert.strictEqual(e.soal.topik, "Pancasila");
  assert.strictEqual(e.soal.jawaban, 1);
  assert.notStrictEqual(e.soal.opsi, u.soal[0].opsi);
  assert.strictEqual(e.soal.asing, undefined);
  u.soal[0].opsi[0] = "DIUBAH";
  assert.strictEqual(e.soal.opsi[0], "A");
  const tkp = hasil.find(x => x.id === "TKP-001");
  assert.deepStrictEqual(tkp.soal.poin, [1, 2, 5, 4, 3]);
  assert.strictEqual(tkp.soal.subtopik, "Pelayanan");
  assert.strictEqual(tkp.soal.jawaban, undefined);
});

uji("entriDariUjian: input kosong/rusak -> array kosong", () => {
  assert.deepStrictEqual(j.entriDariUjian(null), []);
  assert.deepStrictEqual(j.entriDariUjian({}), []);
  assert.deepStrictEqual(j.entriDariUjian({ soal: [], pilihan: [] }), []);
});

uji("entriDariUjian: semua benar -> tidak ada entri", () => {
  const hasil = j.entriDariUjian(ujian("u1", 1000, [1, 2, 2, 0]));
  assert.deepStrictEqual(hasil, []);
});

// --- penggabungan dan kekambuhan ---

uji("gabung: entri baru berisi jumlahSalah 1, tinjauan belum, riwayat satu", () => {
  const { daftar, tersentuh } = j.gabung([], ujian("u1", 1000, [1, 0, 2, 1]));
  assert.strictEqual(tersentuh.length, 2);
  assert.strictEqual(daftar.length, 2);
  const e = daftar.find(x => x.id === "TWK-002");
  assert.strictEqual(e.jumlahSalah, 1);
  assert.strictEqual(e.tinjauan, "belum");
  assert.strictEqual(e.catatan, "");
  assert.strictEqual(e.waktuPertama, 1000);
  assert.strictEqual(e.waktuTerakhir, 1000);
  assert.strictEqual(e.riwayat.length, 1);
  assert.strictEqual(e.riwayat[0].pilihan, 0);
});

uji("gabung: kesalahan berulang menambah jumlahSalah dan riwayat, memperbarui data terakhir", () => {
  const r1 = j.gabung([], ujian("u1", 1000, [1, 0, 2, 1]));
  const r2 = j.gabung(r1.daftar, ujian("u2", 2000, [0, 1, 0, 0]));
  // u2 salah: TWK-001, TWK-002, TKP-001 (1/5); TKP-002 benar (5/5)
  assert.deepStrictEqual(r2.tersentuh.map(e => e.id), ["TWK-001", "TWK-002", "TKP-001"]);
  assert.strictEqual(r2.daftar.length, 4);

  const twk2 = r2.daftar.find(e => e.id === "TWK-002");
  assert.strictEqual(twk2.jumlahSalah, 2);
  assert.strictEqual(twk2.waktuPertama, 1000);
  assert.strictEqual(twk2.waktuTerakhir, 2000);
  assert.strictEqual(twk2.pilihanTerakhir, 1);
  assert.deepStrictEqual(twk2.riwayat.map(x => x.ujianId), ["u1", "u2"]);
  assert.deepStrictEqual(twk2.riwayat.map(x => x.pilihan), [0, 1]);

  const tkp2 = r2.daftar.find(e => e.id === "TKP-002");
  assert.strictEqual(tkp2.jumlahSalah, 1);
  assert.strictEqual(tkp2.waktuTerakhir, 1000);
  assert.strictEqual(tkp2.pilihanTerakhir, 1);
});

uji("gabung: mempertahankan status tinjauan dan catatan yang sudah ada", () => {
  const r1 = j.gabung([], ujian("u1", 1000, [1, 0, 2, 1]));
  const diedit = r1.daftar.map(e => {
    if (e.id !== "TWK-002") return e;
    return j.simpanCatatan(j.tandaiTinjauan(e, true), "  ulangi materi UUD  ");
  });
  const r2 = j.gabung(diedit, ujian("u2", 2000, [0, 1, 0, 0]));
  const twk2 = r2.daftar.find(e => e.id === "TWK-002");
  assert.strictEqual(twk2.tinjauan, "sudah");
  assert.strictEqual(twk2.catatan, "ulangi materi UUD");
  assert.strictEqual(twk2.jumlahSalah, 2);
});

uji("gabung: riwayat dibatasi MAKS_RIWAYAT, jumlahSalah tetap terakumulasi", () => {
  let daftar = [];
  for (let i = 1; i <= 25; i++) {
    daftar = j.gabung(daftar, ujian("u" + i, i * 1000, [0, 0, 0, 0])).daftar;
  }
  const e = daftar.find(x => x.id === "TWK-002");
  assert.strictEqual(e.jumlahSalah, 25);
  assert.strictEqual(e.riwayat.length, j.MAKS_RIWAYAT);
  assert.strictEqual(e.riwayat[0].ujianId, "u6");
  assert.strictEqual(e.riwayat[e.riwayat.length - 1].ujianId, "u25");
});

uji("gabung: tidak mengubah array/objek masukan", () => {
  const r1 = j.gabung([], ujian("u1", 1000, [0, 0, 0, 0]));
  const salinan = JSON.parse(JSON.stringify(r1.daftar));
  j.gabung(r1.daftar, ujian("u2", 2000, [0, 0, 0, 0]));
  assert.deepStrictEqual(r1.daftar, salinan);
  assert.strictEqual(r1.daftar[0].jumlahSalah, 1);
});

// --- entri manual ---

uji("entriManual: tersimpan dengan jumlahSalah 0 dan bisa digabung dengan ujian", () => {
  const soal = soalContoh()[0];
  const e = j.entriManual(soal, 500);
  assert.strictEqual(e.id, "TWK-001");
  assert.strictEqual(e.jumlahSalah, 0);
  assert.strictEqual(e.manual, true);
  assert.strictEqual(e.tinjauan, "belum");
  assert.strictEqual(e.maksTerakhir, 5);
  assert.deepStrictEqual(e.riwayat, []);
  const denganCatatan = j.simpanCatatan(e, "ingat rumusan");
  const r = j.gabung([denganCatatan], ujian("u1", 1000, [0, 0, 0, 0]));
  const hasil = r.daftar.find(x => x.id === "TWK-001");
  assert.strictEqual(hasil.jumlahSalah, 1);
  assert.strictEqual(hasil.catatan, "ingat rumusan");
  assert.strictEqual(hasil.manual, true);
  assert.strictEqual(hasil.riwayat.length, 1);
  assert.strictEqual(hasil.riwayat[0].ujianId, "u1");
});

uji("entriManual: TKP menyimpan bobot poin", () => {
  const e = j.entriManual(soalContoh()[2], 500);
  assert.deepStrictEqual(e.soal.poin, [1, 2, 5, 4, 3]);
  assert.strictEqual(e.maksTerakhir, 5);
});

// --- normalisasi & pengurutan ---

uji("normalisasi: membuang entri rusak dan mengisi default tanpa mengubah input", () => {
  const masukan = [
    null,
    {},
    { id: "x", soal: "bukan objek" },
    { id: "y", soal: { soal: "tanpa opsi" } },
    { id: "z", soal: { soal: "Q", opsi: ["A", "B"] }, tinjauan: "aneh", catatan: 123,
      jumlahSalah: -5, riwayat: "bukan array", waktuTerakhir: "x" }
  ];
  const salinan = JSON.parse(JSON.stringify(masukan));
  const hasil = j.normalisasi(masukan);
  assert.deepStrictEqual(masukan, salinan);
  assert.strictEqual(hasil.length, 1);
  assert.strictEqual(hasil[0].tinjauan, "belum");
  assert.strictEqual(hasil[0].catatan, "");
  assert.strictEqual(hasil[0].jumlahSalah, 0);
  assert.deepStrictEqual(hasil[0].riwayat, []);
  assert.strictEqual(hasil[0].waktuTerakhir, 0);
  assert.strictEqual(hasil[0].waktuPertama, 0);
  assert.deepStrictEqual(j.normalisasi("bukan array"), []);
});

uji("urutkan: jumlahSalah terbanyak dulu, lalu waktu terbaru", () => {
  const buat = (id, jumlahSalah, waktuTerakhir) => ({
    id, jumlahSalah, waktuTerakhir, waktuPertama: waktuTerakhir,
    soal: { id, kategori: "TWK", soal: "Q", opsi: ["A", "B"], jawaban: 0, bahas: "x" }
  });
  const data = [
    buat("a", 1, 3000),
    buat("b", 3, 1000),
    buat("c", 1, 5000),
    buat("d", 3, 2000)
  ];
  const salinan = JSON.parse(JSON.stringify(data));
  assert.deepStrictEqual(j.urutkan(data).map(e => e.id), ["d", "b", "c", "a"]);
  assert.deepStrictEqual(data, salinan);
});

// --- status tinjauan, catatan, id ---

uji("tandaiTinjauan dan simpanCatatan tidak mengubah entri asli", () => {
  const e = j.entriManual(soalContoh()[0], 100);
  const sudah = j.tandaiTinjauan(e, true);
  assert.strictEqual(sudah.tinjauan, "sudah");
  assert.strictEqual(e.tinjauan, "belum");
  assert.strictEqual(j.tandaiTinjauan(sudah, false).tinjauan, "belum");
  const dicatat = j.simpanCatatan(e, "  catatan  ");
  assert.strictEqual(dicatat.catatan, "catatan");
  assert.strictEqual(e.catatan, "");
  assert.strictEqual(j.simpanCatatan(e, null).catatan, "");
});

uji("idSoal: memangkas spasi id, fallback stabil untuk soal tanpa id", () => {
  assert.strictEqual(j.idSoal({ id: "  TWK-009  " }), "TWK-009");
  const tanpaId = { kategori: "TWK", soal: "Soal tanpa id", opsi: ["A", "B"] };
  const id1 = j.idSoal(tanpaId);
  const id2 = j.idSoal({ ...tanpaId });
  assert.ok(/^manual-/.test(id1));
  assert.strictEqual(id1, id2);
  assert.notStrictEqual(id1, j.idSoal({ ...tanpaId, soal: "Soal lain" }));
});

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal === 0 ? 0 : 1);
