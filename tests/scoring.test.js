// Uji otomatis tanpa dependensi. Jalankan: node tests/scoring.test.js
"use strict";

const fs = require("fs");
const path = require("path");
const assert = require("assert");

require("../js/config.js");
require("../js/timer.js");
require("../js/questions.js");
require("../js/scoring.js");
const SKD = globalThis.SKD;

const cfg = SKD.config;
const t = SKD.timer;
const q = SKD.questions;
const sc = SKD.scoring;

let lulus = 0;
let gagal = 0;
function uji(nama, fn) {
  try {
    fn();
    lulus++;
  } catch (e) {
    gagal++;
    console.log("GAGAL: " + nama + "\n  " + e.message);
  }
}

const soalTWK = (jawaban) => ({
  kategori: "TWK", soal: "contoh", opsi: ["A", "B", "C", "D", "E"], jawaban, bahas: "x"
});
const soalTKP = (poin) => ({
  kategori: "TKP", soal: "contoh", opsi: ["A", "B", "C", "D", "E"], poin, bahas: "x"
});

// --- config ---
uji("config punya versi, status latihan, 3 kategori ambang", () => {
  assert.ok(cfg.versi);
  assert.strictEqual(cfg.status, "latihan");
  assert.deepStrictEqual(Object.keys(cfg.ambang), ["TWK", "TIU", "TKP"]);
});

// --- scoring: persen ---
uji("persen membulatkan 1 desimal dengan koma", () => {
  assert.strictEqual(sc.persen(66.666), "66,7%");
  assert.strictEqual(sc.persen(43.333), "43,3%");
  assert.strictEqual(sc.persen(100), "100%");
  assert.strictEqual(sc.persen(0), "0%");
});

// --- scoring: nilaiMaks ---
uji("nilaiMaks TWK/TIU = 5", () => {
  assert.strictEqual(sc.nilaiMaks(soalTWK(0)), 5);
});
uji("nilaiMaks TKP mengikuti poin tertinggi", () => {
  assert.strictEqual(sc.nilaiMaks(soalTKP([3, 5, 4, 2, 1])), 5);
  assert.strictEqual(sc.nilaiMaks(soalTKP([3, 4, 2, 1, 3])), 4);
});

// --- scoring: nilaiJawaban ---
uji("nilaiJawaban TWK benar/salah/kosong", () => {
  assert.strictEqual(sc.nilaiJawaban(soalTWK(2), 2), 5);
  assert.strictEqual(sc.nilaiJawaban(soalTWK(2), 0), 0);
  assert.strictEqual(sc.nilaiJawaban(soalTWK(2), null), 0);
  assert.strictEqual(sc.nilaiJawaban(soalTWK(2), undefined), 0);
});
uji("nilaiJawaban TKP mengambil poin opsi", () => {
  const s = soalTKP([3, 5, 4, 2, 1]);
  assert.strictEqual(sc.nilaiJawaban(s, 0), 3);
  assert.strictEqual(sc.nilaiJawaban(s, 1), 5);
  assert.strictEqual(sc.nilaiJawaban(s, 4), 1);
  assert.strictEqual(sc.nilaiJawaban(s, 9), 0);
});

// --- scoring: opsiTerbaik ---
uji("opsiTerbaik TWK mengembalikan opsi jawaban", () => {
  assert.deepStrictEqual(sc.opsiTerbaik(soalTWK(2)), ["C"]);
});
uji("opsiTerbaik TKP memakai poin tertinggi yang ada (bukan selalu 5)", () => {
  assert.deepStrictEqual(sc.opsiTerbaik(soalTKP([3, 4, 2, 1, 3])), ["B"]);
});
uji("opsiTerbaik TKP bisa lebih dari satu", () => {
  assert.deepStrictEqual(sc.opsiTerbaik(soalTKP([5, 3, 5, 2, 1])), ["A", "C"]);
});
uji("opsiTerbaik aman bila jawaban tidak ada", () => {
  assert.deepStrictEqual(sc.opsiTerbaik({ kategori: "TWK", opsi: ["A", "B"] }), ["(tidak ada)"]);
});

// --- scoring: hitungHasil ---
uji("hitungHasil bank parsial: 2 dari 3 TWK benar -> 10/15, lulus, ambang 43,3%", () => {
  const hasil = sc.hitungHasil(cfg, [soalTWK(0), soalTWK(1), soalTWK(2)], [0, 1, null]);
  assert.strictEqual(hasil.length, 1);
  const h = hasil[0];
  assert.strictEqual(h.kategori, "TWK");
  assert.strictEqual(h.skor, 10);
  assert.strictEqual(h.maks, 15);
  assert.strictEqual(h.lulus, true);
  assert.strictEqual(h.teksAmbang, "43,3%");
});
uji("hitungHasil bank parsial: 1 dari 3 TWK benar -> tidak lulus", () => {
  const h = sc.hitungHasil(cfg, [soalTWK(0), soalTWK(1), soalTWK(2)], [0, 0, null])[0];
  assert.strictEqual(h.skor, 5);
  assert.strictEqual(h.lulus, false);
});
uji("hitungHasil bank penuh menampilkan ambang resmi 65/150", () => {
  const bank = Array.from({ length: 30 }, () => soalTWK(0));
  const h = sc.hitungHasil(cfg, bank, bank.map(() => 0))[0];
  assert.strictEqual(h.skor, 150);
  assert.strictEqual(h.maks, 150);
  assert.strictEqual(h.teksAmbang, "65/150");
  assert.strictEqual(h.lulus, true);
});
uji("hitungHasil membandingkan tanpa pembulatan (tepat di ambang = lulus)", () => {
  const configUji = { ambang: { TWK: { batas: 1, penuh: 2 } } };
  const soal = Array.from({ length: 10 }, () => soalTWK(0));
  assert.strictEqual(sc.hitungHasil(configUji, soal, [0, 0, 0, 0, 0, null, null, null, null, null])[0].lulus, true);
  assert.strictEqual(sc.hitungHasil(configUji, soal, [0, 0, 0, 0, null, null, null, null, null, null])[0].lulus, false);
});
uji("hitungHasil TKP menjumlahkan poin", () => {
  const h = sc.hitungHasil(cfg, [soalTKP([3, 5, 4, 2, 1]), soalTKP([3, 5, 4, 2, 1])], [0, 1])[0];
  assert.strictEqual(h.kategori, "TKP");
  assert.strictEqual(h.skor, 8);
  assert.strictEqual(h.maks, 10);
  assert.strictEqual(h.lulus, true); // 80% >= 73,78%
});
uji("ringkasKeTeks membuat ringkasan satu baris", () => {
  const hasil = sc.hitungHasil(cfg, [soalTWK(0), soalTWK(1)], [0, null]);
  assert.strictEqual(sc.ringkasKeTeks(hasil), "TWK 5/10 (50%)");
});

// --- timer ---
uji("durasiTotalDetik proporsional: 8 soal = 436 detik, 110 soal = 6000 detik", () => {
  assert.strictEqual(t.durasiTotalDetik(cfg, 8), 436);
  assert.strictEqual(t.durasiTotalDetik(cfg, 110), 6000);
  assert.strictEqual(t.durasiTotalDetik(cfg, 0), 0);
});
uji("hitungSisa memakai ceil dan tidak pernah negatif", () => {
  assert.strictEqual(t.hitungSisa(100400, 100000), 1);
  assert.strictEqual(t.hitungSisa(100000, 100000), 0);
  assert.strictEqual(t.hitungSisa(99000, 100000), 0);
  assert.strictEqual(t.hitungSisa(101000, 100000), 1);
});
uji("format detik ke m:ss", () => {
  assert.strictEqual(t.format(436), "7:16");
  assert.strictEqual(t.format(0), "0:00");
  assert.strictEqual(t.format(59), "0:59");
  assert.strictEqual(t.format(6000), "100:00");
});

// --- questions: normalisasi bank asli ---
const teksSoal = fs.readFileSync(path.join(__dirname, "..", "soal.js"), "utf8");
const BANK_SOAL = new Function(teksSoal + "\nreturn BANK_SOAL;")();

uji("soal.js asli: 110 soal valid tanpa masalah (30 TWK, 35 TIU, 45 TKP)", () => {
  const { daftar, masalah } = q.normalisasiBank(BANK_SOAL, cfg.kategori);
  assert.strictEqual(daftar.length, 110);
  assert.strictEqual(masalah.length, 0);
  const hitung = { TWK: 0, TIU: 0, TKP: 0 };
  daftar.forEach(s => hitung[s.kategori]++);
  assert.deepStrictEqual(hitung, { TWK: 30, TIU: 35, TKP: 45 });
});
uji("normalisasi memberi id unik dan mempertahankan field asli", () => {
  const { daftar } = q.normalisasiBank(BANK_SOAL, cfg.kategori);
  const ids = new Set(daftar.map(s => s.id));
  assert.strictEqual(ids.size, 110);
  daftar.forEach(s => {
    assert.ok(s.id && s.kategori && s.soal && Array.isArray(s.opsi) && s.bahas);
    if (s.kategori === "TKP") {
      assert.ok(Array.isArray(s.poin));
      assert.strictEqual(s.jawaban, undefined);
    } else {
      assert.ok(Number.isInteger(s.jawaban));
      assert.strictEqual(s.poin, undefined);
    }
  });
});

// --- questions: validasi ---
function satu(soal) {
  return q.normalisasiBank([soal], cfg.kategori);
}
uji("validasi menolak: bukan objek / kategori asing / opsi kurang", () => {
  assert.strictEqual(satu(null).masalah[0].alasan, "bukan objek");
  assert.ok(/kategori tidak dikenal/.test(satu({ ...soalTWK(0), kategori: "XYZ" }).masalah[0].alasan));
  assert.ok(/minimal 2/.test(satu({ ...soalTWK(0), opsi: ["A"] }).masalah[0].alasan));
});
uji("validasi menolak: opsi kosong, bahas kosong, soal kosong", () => {
  assert.ok(/opsi kosong/.test(satu({ ...soalTWK(0), opsi: ["A", ""] }).masalah[0].alasan));
  assert.ok(/pembahasan kosong/.test(satu({ ...soalTWK(0), bahas: "  " }).masalah[0].alasan));
  assert.ok(/teks soal kosong/.test(satu({ ...soalTWK(0), soal: "" }).masalah[0].alasan));
});
uji("validasi menolak: jawaban TWK di luar jangkauan atau bukan angka", () => {
  assert.ok(/jawaban tidak valid/.test(satu(soalTWK(5)).masalah[0].alasan));
  assert.ok(/jawaban tidak valid/.test(satu(soalTWK(-1)).masalah[0].alasan));
  assert.ok(/jawaban tidak valid/.test(satu(soalTWK("1")).masalah[0].alasan));
});
uji("validasi menolak: poin TKP cacat (bukan array, panjang beda, di luar 1-5)", () => {
  assert.ok(/harus punya array poin/.test(satu({ ...soalTKP([1, 2, 3, 4, 5]), poin: 5 }).masalah[0].alasan));
  assert.ok(/jumlah poin/.test(satu({ ...soalTKP([]) }).masalah[0].alasan));
  assert.ok(/jumlah poin/.test(satu(soalTKP([1, 2])).masalah[0].alasan));
  assert.ok(/angka 1-5/.test(satu(soalTKP([1, 2, 3, 4, 9])).masalah[0].alasan));
});
uji("validasi menolak id ganda, tetapi mempertahankan id unik dari data", () => {
  const a = { ...soalTWK(0), id: "X-1" };
  const b = { ...soalTWK(1), id: "X-2" };
  const hasil = q.normalisasiBank([a, b], cfg.kategori);
  assert.deepStrictEqual(hasil.daftar.map(s => s.id), ["X-1", "X-2"]);
  const ganda = q.normalisasiBank([{ ...a }, { ...a }], cfg.kategori);
  assert.strictEqual(ganda.daftar.length, 1);
  assert.strictEqual(ganda.masalah.length, 1);
  assert.ok(/id ganda/.test(ganda.masalah[0].alasan));
});
uji("bank campur: yang tidak valid dilaporkan dengan indeks, yang valid tetap dipakai", () => {
  const hasil = q.normalisasiBank([soalTWK(0), null, soalTKP([1, 2, 3, 4, 5])], cfg.kategori);
  assert.strictEqual(hasil.daftar.length, 2);
  assert.strictEqual(hasil.masalah.length, 1);
  assert.strictEqual(hasil.masalah[0].indeks, 1);
});

// --- questions: acak ---
uji("acak tidak mengubah array asli dan mempertahankan elemen", () => {
  const asli = [1, 2, 3, 4, 5];
  const hasil = q.acak(asli, () => 0.999);
  assert.deepStrictEqual(asli, [1, 2, 3, 4, 5]);
  assert.deepStrictEqual(hasil, [1, 2, 3, 4, 5]);
  assert.notStrictEqual(hasil, asli);
  assert.deepStrictEqual(q.acak([1, 2, 3, 4]).slice().sort(), [1, 2, 3, 4]);
});
uji("acak terdistribusi sesuai Fisher-Yates (rng tetap)", () => {
  assert.deepStrictEqual(q.acak([1, 2, 3, 4], () => 0), [2, 3, 4, 1]);
});

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal === 0 ? 0 : 1);
