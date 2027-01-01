// Uji bank soal: validasi, impor/ekspor, penggabungan, duplikat.
// Jalankan: node tests/bank.test.js
"use strict";

const fs = require("fs");
const path = require("path");
const assert = require("assert");

require("../js/config.js");
require("../js/questions.js");
require("../js/bank.js");
const SKD = globalThis.SKD;

const cfg = SKD.config;
const q = SKD.questions;
const bankMod = SKD.bank;

const teksSoal = fs.readFileSync(path.join(__dirname, "..", "soal.js"), "utf8");
const BANK_SOAL = new Function(teksSoal + "\nreturn BANK_SOAL;")();
const seed = q.normalisasiBank(BANK_SOAL, cfg.kategori).daftar;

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

function soalBaru(extra) {
  return {
    id: "TWK-900",
    kategori: "TWK",
    soal: "Soal uji contoh?",
    opsi: ["A", "B", "C", "D", "E"],
    jawaban: 2,
    bahas: "Pembahasan uji.",
    ...extra
  };
}

// --- validasi metadata ---
uji("metadata opsional valid diterima dan dipertahankan", () => {
  const s = soalBaru({ topik: "Pancasila", subtopik: "Sejarah", tingkat: "sedang", sumber: "Catatan pribadi" });
  const { daftar, masalah } = q.normalisasiBank([s], cfg.kategori);
  assert.strictEqual(masalah.length, 0);
  assert.deepStrictEqual(daftar[0].topik, "Pancasila");
  assert.deepStrictEqual(daftar[0].subtopik, "Sejarah");
  assert.deepStrictEqual(daftar[0].tingkat, "sedang");
  assert.deepStrictEqual(daftar[0].sumber, "Catatan pribadi");
});
uji("metadata tidak valid ditolak", () => {
  assert.ok(/tingkat harus/.test(q.periksaSoal(soalBaru({ tingkat: "gampang" }), cfg.kategori)));
  assert.ok(/topik harus/.test(q.periksaSoal(soalBaru({ topik: "  " }), cfg.kategori)));
  assert.ok(/sumber harus/.test(q.periksaSoal(soalBaru({ sumber: 123 }), cfg.kategori)));
  assert.ok(/dibuat tidak valid/.test(q.periksaSoal(soalBaru({ dibuat: "" }), cfg.kategori)));
});
uji("salinSoal membuang field asing dan menyalin array", () => {
  const s = soalBaru({ topik: "X", asing: "buang" });
  const salinan = q.salinSoal(s, "ID-1");
  assert.strictEqual(salinan.id, "ID-1");
  assert.strictEqual(salinan.asing, undefined);
  assert.notStrictEqual(salinan.opsi, s.opsi);
  assert.deepStrictEqual(salinan.opsi, s.opsi);
});

// --- validasi impor ---
uji("validasiSoalImpor: daftar valid -> ok dan dinormalisasi", () => {
  const hasil = bankMod.validasiSoalImpor([soalBaru({ id: "  TWK-900  ", asing: 1 })], cfg.kategori);
  assert.strictEqual(hasil.ok, true);
  assert.strictEqual(hasil.soal.length, 1);
  assert.strictEqual(hasil.soal[0].id, "TWK-900");
  assert.strictEqual(hasil.soal[0].asing, undefined);
});
uji("validasiSoalImpor menolak bukan array", () => {
  const hasil = bankMod.validasiSoalImpor("bukan array", cfg.kategori);
  assert.strictEqual(hasil.ok, false);
  assert.ok(/harus berupa array/.test(hasil.galat[0]));
});
uji("validasiSoalImpor menolak id kosong dan id ganda", () => {
  const kosong = bankMod.validasiSoalImpor([soalBaru({ id: " " })], cfg.kategori);
  assert.strictEqual(kosong.ok, false);
  assert.ok(/id wajib diisi/.test(kosong.galat[0]));
  const ganda = bankMod.validasiSoalImpor([soalBaru(), soalBaru()], cfg.kategori);
  assert.strictEqual(ganda.ok, false);
  assert.ok(/id ganda \(TWK-900\)/.test(ganda.galat[0]));
});
uji("validasiSoalImpor melaporkan indeks dan alasan tiap soal rusak", () => {
  const hasil = bankMod.validasiSoalImpor([
    soalBaru({ id: "A-1" }),
    soalBaru({ id: "A-2", kategori: "TKP", poin: [1, 2, 3] }),
    null
  ], cfg.kategori);
  assert.strictEqual(hasil.ok, false);
  assert.strictEqual(hasil.galat.length, 2);
  assert.ok(/^Soal ke-2: jumlah poin/.test(hasil.galat[0]));
  assert.ok(/^Soal ke-3: bukan objek/.test(hasil.galat[1]));
});

// --- penyimpanan soal tambahan ---
uji("muatTambahan kosong -> daftar kosong tanpa galat", () => {
  const h = bankMod.muatTambahan(penyimpananPalsu());
  assert.deepStrictEqual(h, { daftar: [], galat: null });
});
uji("simpanTambahan lalu muatTambahan: data kembali utuh", () => {
  const st = penyimpananPalsu();
  const data = [q.salinSoal(soalBaru(), "TWK-900")];
  assert.strictEqual(bankMod.simpanTambahan(data, st), true);
  const h = bankMod.muatTambahan(st);
  assert.strictEqual(h.galat, null);
  assert.deepStrictEqual(h.daftar, data);
});
uji("simpanTambahan daftar kosong menghapus kunci", () => {
  const st = penyimpananPalsu();
  bankMod.simpanTambahan([q.salinSoal(soalBaru(), "TWK-900")], st);
  bankMod.simpanTambahan([], st);
  assert.strictEqual(st.getItem(bankMod.KUNCI), null);
});
uji("muatTambahan: JSON rusak / versi asing -> daftar kosong + galat", () => {
  const rusak = penyimpananPalsu();
  rusak.setItem(bankMod.KUNCI, "{rusak");
  const h1 = bankMod.muatTambahan(rusak);
  assert.strictEqual(h1.daftar.length, 0);
  assert.ok(/rusak/.test(h1.galat));

  const asing = penyimpananPalsu();
  asing.setItem(bankMod.KUNCI, JSON.stringify({ versi: 9, soal: [] }));
  const h2 = bankMod.muatTambahan(asing);
  assert.strictEqual(h2.daftar.length, 0);
  assert.ok(/tidak dikenali/.test(h2.galat));
});
uji("storage melempar error -> tidak crash", () => {
  const rusak = {
    getItem() { throw new Error("x"); },
    setItem() { throw new Error("x"); },
    removeItem() { throw new Error("x"); }
  };
  assert.strictEqual(bankMod.simpanTambahan([{}], rusak), false);
  assert.strictEqual(bankMod.muatTambahan(rusak).daftar.length, 0);
});

// --- penggabungan ---
uji("gabung: tambahan ber-ID sama menimpa bawaan, yang baru ditambahkan di belakang", () => {
  const seedKecil = [
    q.salinSoal(soalBaru({ id: "TWK-001", soal: "bawaan 1" }), "TWK-001"),
    q.salinSoal(soalBaru({ id: "TWK-002", soal: "bawaan 2" }), "TWK-002")
  ];
  const timpa = q.salinSoal(soalBaru({ id: "TWK-002", soal: "ubah 2" }), "TWK-002");
  const baru = q.salinSoal(soalBaru({ id: "TKP-010", kategori: "TKP", poin: [1, 2, 3, 4, 5], jawaban: undefined }), "TKP-010");
  const hasil = bankMod.gabung(seedKecil, [timpa, baru]);
  assert.strictEqual(hasil.length, 3);
  assert.strictEqual(hasil[0].soal, "bawaan 1");
  assert.strictEqual(hasil[1].soal, "ubah 2");
  assert.strictEqual(hasil[2].id, "TKP-010");
});
uji("buatIdBaru mencari nomor kosong", () => {
  assert.strictEqual(bankMod.buatIdBaru("TWK", ["TWK-001", "TWK-003"]), "TWK-002");
  assert.strictEqual(bankMod.buatIdBaru("TIU", new Set(seed.map(s => s.id))), "TIU-036");
  assert.strictEqual(bankMod.buatIdBaru("TKP", []), "TKP-001");
});

// --- ekspor / impor ---
uji("buatEkspor menghasilkan format, versi, waktu ISO, dan daftar soal", () => {
  const waktu = new Date("2026-01-02T03:04:05.000Z");
  const data = bankMod.buatEkspor(seed, waktu);
  assert.strictEqual(data.format, "skd-bank");
  assert.strictEqual(data.versi, 1);
  assert.strictEqual(data.dieksporPada, "2026-01-02T03:04:05.000Z");
  assert.strictEqual(data.soal.length, seed.length);
});
uji("bacaImporTeks menolak JSON rusak dan bentuk salah dengan pesan jelas", () => {
  assert.ok(/Bukan JSON yang valid/.test(bankMod.bacaImporTeks("{rusak", cfg.kategori).galat[0]));
  assert.ok(/harus berupa objek/.test(bankMod.bacaImporTeks("[]", cfg.kategori).galat[0]));
  assert.ok(/Format tidak dikenal/.test(bankMod.bacaImporTeks('{"format":"lain"}', cfg.kategori).galat[0]));
  assert.ok(/Versi file tidak didukung/.test(bankMod.bacaImporTeks('{"format":"skd-bank","versi":2}', cfg.kategori).galat[0]));
  assert.ok(/Field "soal"/.test(bankMod.bacaImporTeks('{"format":"skd-bank","versi":1,"soal":{}}', cfg.kategori).galat[0]));
});
uji("bacaImporTeks menerima hasil ekspor sendiri", () => {
  const teks = JSON.stringify(bankMod.buatEkspor(seed));
  const hasil = bankMod.bacaImporTeks(teks, cfg.kategori);
  assert.strictEqual(hasil.ok, true);
  assert.strictEqual(hasil.soal.length, seed.length);
});
uji("cekBentrok mendeteksi ID yang sudah ada di bank aktif", () => {
  const impor = [q.salinSoal(soalBaru({ id: "TWK-001" }), "TWK-001"),
                 q.salinSoal(soalBaru({ id: "TWK-900" }), "TWK-900")];
  const bentrok = bankMod.cekBentrok(impor, seed);
  assert.strictEqual(bentrok.length, 1);
  assert.ok(/Soal ke-1: id sudah dipakai \(TWK-001\)/.test(bentrok[0]));
  assert.deepStrictEqual(bankMod.cekBentrok([q.salinSoal(soalBaru(), "TWK-900")], seed), []);
});
uji("tambahanUntukGanti: bawaan identik tidak disimpan, bawaan berubah dan soal baru disimpan", () => {
  const ubah = q.salinSoal(soalBaru({ id: seed[0].id, soal: "versi ubah" }), seed[0].id);
  const baru = q.salinSoal(soalBaru({ id: "TWK-900" }), "TWK-900");
  const impor = [seed[1], ubah, baru];
  const tambahan = bankMod.tambahanUntukGanti(impor, seed);
  assert.deepStrictEqual(tambahan.map(s => s.id), [ubah.id, "TWK-900"]);
});
uji("PUTARAN PENUH: ekspor bank aktif -> impor -> pulihkan bank tambahan yang sama", () => {
  const customAwal = [q.salinSoal(soalBaru({ id: "TWK-900", topik: "Uji" }), "TWK-900")];
  const aktif = bankMod.gabung(seed, customAwal);
  const teks = JSON.stringify(bankMod.buatEkspor(aktif));
  const baca = bankMod.bacaImporTeks(teks, cfg.kategori);
  assert.strictEqual(baca.ok, true);
  assert.strictEqual(baca.soal.length, aktif.length);
  const dipulihkan = bankMod.tambahanUntukGanti(baca.soal, seed);
  assert.deepStrictEqual(dipulihkan, customAwal);
  assert.deepStrictEqual(bankMod.gabung(seed, dipulihkan), aktif);
});

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal === 0 ? 0 : 1);
