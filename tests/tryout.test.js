// Uji konfigurasi dan pemilihan soal tryout. Jalankan: node tests/tryout.test.js
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");

require("../js/config.js");
require("../js/questions.js");
require("../js/tryout.js");
const SKD = globalThis.SKD;
const cfg = SKD.config;
const t = SKD.tryout;
const q = SKD.questions;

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

function bankPalsu(n) {
  const daftar = [];
  ["TWK", "TIU", "TKP"].forEach(kat => {
    for (let i = 1; i <= n[kat]; i++) {
      daftar.push({
        id: `${kat}-${String(i).padStart(3, "0")}`,
        kategori: kat,
        soal: `Soal ${kat} ${i}`,
        opsi: ["A", "B", "C", "D", "E"],
        jawaban: 0,
        bahas: "x"
      });
    }
  });
  return daftar;
}

// --- konfigurasi ---
uji("config: komposisi 30 TWK, 35 TIU, 45 TKP dan total 110 soal", () => {
  assert.deepStrictEqual(cfg.komposisi, { TWK: 30, TIU: 35, TKP: 45 });
  assert.strictEqual(t.totalSoal(cfg), 110);
  assert.strictEqual(cfg.status, "latihan");
  assert.strictEqual(cfg.sumber, null);
});
uji("config: durasi tryout tetap 100 menit (6000 detik)", () => {
  assert.strictEqual(t.durasiDetik(cfg), 6000);
});
uji("komposisi: kategori dan nilai tidak valid dinormalisasi", () => {
  const k = t.komposisi({ kategori: ["TWK", "TIU"], komposisi: { TWK: 3, TIU: -2 } });
  assert.deepStrictEqual(k, { TWK: 3, TIU: 0 });
  assert.deepStrictEqual(t.komposisi(null), {});
  assert.strictEqual(t.durasiDetik(null), 0);
});

// --- susun ---
uji("susun: memilih tepat 30 TWK, 35 TIU, 45 TKP dari bank yang cukup", () => {
  const bank = bankPalsu({ TWK: 40, TIU: 50, TKP: 60 });
  const hasil = t.susun(bank, cfg);
  assert.strictEqual(hasil.ok, true);
  assert.deepStrictEqual(hasil.kurang, {});
  assert.strictEqual(hasil.soal.length, 110);
  const hitung = { TWK: 0, TIU: 0, TKP: 0 };
  hasil.soal.forEach(s => hitung[s.kategori]++);
  assert.deepStrictEqual(hitung, { TWK: 30, TIU: 35, TKP: 45 });
});

uji("susun: urutan bagian TWK lalu TIU lalu TKP dan tanpa ID ganda", () => {
  const bank = bankPalsu({ TWK: 35, TIU: 40, TKP: 50 });
  const hasil = t.susun(bank, cfg, () => 0.42);
  const urutanKategori = hasil.soal.map(s => s.kategori)
    .filter((k, i, a) => i === 0 || k !== a[i - 1]);
  assert.deepStrictEqual(urutanKategori, ["TWK", "TIU", "TKP"]);
  assert.strictEqual(new Set(hasil.soal.map(s => s.id)).size, 110);
});

uji("susun: acak memilih subset berbeda dari bank berlebih dan tidak mengubah bank", () => {
  const bank = bankPalsu({ TWK: 40, TIU: 45, TKP: 50 });
  const salinan = JSON.stringify(bank);
  const a = t.susun(bank, cfg, () => 0.1);
  const b = t.susun(bank, cfg, () => 0.9);
  assert.strictEqual(a.ok, true);
  assert.strictEqual(b.ok, true);
  assert.notDeepStrictEqual(a.soal.map(s => s.id), b.soal.map(s => s.id));
  assert.strictEqual(JSON.stringify(bank), salinan);
});

uji("susun: bank kurang -> ok false, soal kosong, dan rincian kekurangan", () => {
  const bank = bankPalsu({ TWK: 28, TIU: 35, TKP: 40 });
  const hasil = t.susun(bank, cfg);
  assert.strictEqual(hasil.ok, false);
  assert.deepStrictEqual(hasil.soal, []);
  assert.deepStrictEqual(hasil.kurang, { TWK: 2, TKP: 5 });
});

uji("susun: bank kosong atau bukan array dilaporkan kurang semua bagian", () => {
  const hasil = t.susun(null, cfg);
  assert.strictEqual(hasil.ok, false);
  assert.deepStrictEqual(hasil.kurang, { TWK: 30, TIU: 35, TKP: 45 });
});

// --- bank soal asli ---
const teksSoal = fs.readFileSync(path.join(__dirname, "..", "soal.js"), "utf8");
const BANK_SOAL = new Function(teksSoal + "\nreturn BANK_SOAL;")();
uji("soal.js menyediakan minimal 30 TWK, 35 TIU, 45 TKP yang valid", () => {
  const { daftar, masalah } = q.normalisasiBank(BANK_SOAL, cfg.kategori);
  assert.strictEqual(masalah.length, 0);
  const hitung = { TWK: 0, TIU: 0, TKP: 0 };
  daftar.forEach(s => hitung[s.kategori]++);
  assert.ok(hitung.TWK >= 30, `TWK hanya ${hitung.TWK}`);
  assert.ok(hitung.TIU >= 35, `TIU hanya ${hitung.TIU}`);
  assert.ok(hitung.TKP >= 45, `TKP hanya ${hitung.TKP}`);
  const hasil = t.susun(daftar, cfg);
  assert.strictEqual(hasil.ok, true);
  assert.strictEqual(hasil.soal.length, 110);
});

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal === 0 ? 0 : 1);
