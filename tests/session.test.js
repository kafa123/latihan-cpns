// Uji penyimpanan sesi ujian. Jalankan: node tests/session.test.js
"use strict";

const assert = require("assert");

require("../js/config.js");
require("../js/session.js");
const SKD = globalThis.SKD;
const sesi = SKD.session;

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

function penyimpananPalsu() {
  const isi = {};
  return {
    isi,
    getItem: k => (k in isi ? isi[k] : null),
    setItem: (k, v) => { isi[k] = String(v); },
    removeItem: k => { delete isi[k]; }
  };
}

function dataContoh() {
  return {
    konfigurasi: JSON.parse(JSON.stringify(SKD.config)),
    soalIds: ["TWK-001", "TWK-002", "TKP-001"],
    urutan: [[0, 1, 2, 3, 4], [4, 3, 2, 1, 0], [1, 0, 2, 4, 3]],
    pilihan: [1, null, 4],
    ragu: [true, false, false],
    no: 1,
    selesaiPada: 1800000000000
  };
}

uji("simpan lalu muat: data tersimpan dan terbaca kembali", () => {
  const st = penyimpananPalsu();
  const data = dataContoh();
  assert.strictEqual(sesi.simpan(data, st), true);
  assert.ok(st.isi[sesi.KUNCI]);
  const hasil = sesi.muat(st);
  assert.ok(hasil);
  assert.strictEqual(hasil.versi, sesi.VERSI);
  assert.deepStrictEqual(hasil.soalIds, data.soalIds);
  assert.deepStrictEqual(hasil.urutan, data.urutan);
  assert.deepStrictEqual(hasil.pilihan, data.pilihan);
  assert.deepStrictEqual(hasil.ragu, data.ragu);
  assert.strictEqual(hasil.no, data.no);
  assert.strictEqual(hasil.selesaiPada, data.selesaiPada);
  assert.deepStrictEqual(hasil.konfigurasi, data.konfigurasi);
});

uji("muat tanpa data -> null", () => {
  assert.strictEqual(sesi.muat(penyimpananPalsu()), null);
});

uji("hapus menghilangkan sesi", () => {
  const st = penyimpananPalsu();
  sesi.simpan(dataContoh(), st);
  sesi.hapus(st);
  assert.strictEqual(sesi.muat(st), null);
});

uji("JSON rusak -> null, bukan crash", () => {
  const st = penyimpananPalsu();
  st.setItem(sesi.KUNCI, "{bukan json");
  assert.strictEqual(sesi.muat(st), null);
});

uji("versi asing ditolak", () => {
  const st = penyimpananPalsu();
  const data = { ...dataContoh(), versi: 99 };
  st.setItem(sesi.KUNCI, JSON.stringify(data));
  assert.strictEqual(sesi.muat(st), null);
  assert.ok(/versi sesi/.test(sesi.validasi(data)));
});

uji("validasi menolak field pokok yang hilang atau salah tipe", () => {
  const dasar = dataContoh();
  const rusak = [
    [{ ...dasar, konfigurasi: null }, /konfigurasi sesi/],
    [{ ...dasar, soalIds: [] }, /daftar soal kosong/],
    [{ ...dasar, soalIds: ["A", ""] }, /id soal tidak valid/],
    [{ ...dasar, soalIds: ["A", "A", "B"] }, /id soal ganda/],
    [{ ...dasar, urutan: [[0]] }, /urutan opsi tidak sesuai/],
    [{ ...dasar, urutan: [["x"], [0], [0]] }, /urutan opsi tidak valid/],
    [{ ...dasar, pilihan: [1, null] }, /daftar pilihan tidak sesuai/],
    [{ ...dasar, pilihan: [1, "a", 4] }, /pilihan tidak valid/],
    [{ ...dasar, ragu: [true] }, /daftar ragu tidak sesuai/],
    [{ ...dasar, ragu: [true, "ya", false] }, /tanda ragu tidak valid/],
    [{ ...dasar, no: 3 }, /nomor soal tidak valid/],
    [{ ...dasar, no: -1 }, /nomor soal tidak valid/],
    [{ ...dasar, selesaiPada: NaN }, /batas waktu tidak valid/]
  ];
  rusak.forEach(([data, pola]) => {
    const alasan = sesi.validasi({ versi: sesi.VERSI, ...data });
    assert.ok(alasan && pola.test(alasan), `alasan tidak cocok: ${alasan}`);
  });
});

uji("semua data contoh lolos validasi", () => {
  assert.strictEqual(sesi.validasi({ versi: sesi.VERSI, ...dataContoh() }), null);
});

uji("storage melempar error -> simpan false / muat null / hapus tidak crash", () => {
  const rusak = {
    getItem() { throw new Error("diblokir"); },
    setItem() { throw new Error("penuh"); },
    removeItem() { throw new Error("diblokir"); }
  };
  assert.strictEqual(sesi.simpan(dataContoh(), rusak), false);
  assert.strictEqual(sesi.muat(rusak), null);
  assert.doesNotThrow(() => sesi.hapus(rusak));
});

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal === 0 ? 0 : 1);
