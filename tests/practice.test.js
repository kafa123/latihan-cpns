// Uji mode latihan (logika murni). Jalankan: node tests/practice.test.js
"use strict";

const assert = require("assert");

require("../js/config.js");
require("../js/questions.js");
require("../js/scoring.js");
require("../js/practice.js");
const SKD = globalThis.SKD;
const p = SKD.practice;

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

function bankContoh() {
  return [
    { id: "TWK-001", kategori: "TWK", topik: "Pancasila", soal: "TWK 1", opsi: ["A", "B", "C", "D", "E"], jawaban: 1, bahas: "B1" },
    { id: "TWK-002", kategori: "TWK", topik: "Sejarah", soal: "TWK 2", opsi: ["A", "B", "C", "D", "E"], jawaban: 2, bahas: "B2" },
    { id: "TWK-003", kategori: "TWK", soal: "TWK 3", opsi: ["A", "B", "C", "D", "E"], jawaban: 0, bahas: "B3" },
    { id: "TIU-001", kategori: "TIU", topik: "Deret", soal: "TIU 1", opsi: ["A", "B", "C", "D", "E"], jawaban: 3, bahas: "B4" },
    { id: "TIU-002", kategori: "TIU", topik: "Deret", soal: "TIU 2", opsi: ["A", "B", "C", "D", "E"], jawaban: 4, bahas: "B5" },
    { id: "TKP-001", kategori: "TKP", topik: "Pelayanan", soal: "TKP 1", opsi: ["A", "B", "C", "D", "E"], poin: [1, 2, 5, 4, 3], bahas: "B6" },
    { id: "TKP-002", kategori: "TKP", topik: "Belajar", soal: "TKP 2", opsi: ["A", "B", "C", "D", "E"], poin: [3, 5, 2, 1, 4], bahas: "B7" }
  ];
}

function rngUrut(arr) {
  let i = 0;
  return () => (i < arr.length ? arr[i++] : 0);
}

// --- pengaturan & penyaringan ---

uji("normalisasiPengaturan: default aman dan nilai tidak sah diperbaiki", () => {
  assert.deepStrictEqual(p.normalisasiPengaturan(null), {
    kategori: "", topik: "", jumlah: null, umpanBalik: "langsung", acakSoal: true, acakOpsi: true
  });
  assert.deepStrictEqual(p.normalisasiPengaturan({
    kategori: "TWK", topik: "Pancasila", jumlah: 3, umpanBalik: "akhir", acakSoal: false, acakOpsi: false
  }), {
    kategori: "TWK", topik: "Pancasila", jumlah: 3, umpanBalik: "akhir", acakSoal: false, acakOpsi: false
  });
  const aneh = p.normalisasiPengaturan({
    kategori: 123, topik: null, jumlah: 0, umpanBalik: "entah", acakSoal: 0, acakOpsi: null
  });
  assert.strictEqual(aneh.kategori, "");
  assert.strictEqual(aneh.topik, "");
  assert.strictEqual(aneh.jumlah, null);
  assert.strictEqual(aneh.umpanBalik, "langsung");
  assert.strictEqual(aneh.acakSoal, true); // hanya false eksplisit yang mematikan
  assert.strictEqual(aneh.acakOpsi, true);
  assert.strictEqual(p.normalisasiPengaturan({ jumlah: -2 }).jumlah, null);
  assert.strictEqual(p.normalisasiPengaturan({ jumlah: 1.5 }).jumlah, null);
  assert.strictEqual(p.normalisasiPengaturan({ jumlah: "3" }).jumlah, null);
});

uji("saringSoal: semua, per kategori, per topik, dan kombinasi", () => {
  const bank = bankContoh();
  assert.strictEqual(p.saringSoal(bank, {}).length, 7);
  assert.deepStrictEqual(p.saringSoal(bank, { kategori: "TWK" }).map(s => s.id), ["TWK-001", "TWK-002", "TWK-003"]);
  assert.deepStrictEqual(p.saringSoal(bank, { topik: "Deret" }).map(s => s.id), ["TIU-001", "TIU-002"]);
  assert.deepStrictEqual(p.saringSoal(bank, { kategori: "TWK", topik: "Sejarah" }).map(s => s.id), ["TWK-002"]);
  assert.deepStrictEqual(p.saringSoal(bank, { kategori: "TIU", topik: "Pancasila" }), []);
  assert.deepStrictEqual(p.saringSoal(null, {}), []);
});

uji("daftarTopik: unik, terurut, menyaring kategori, mengabaikan topik kosong", () => {
  const bank = bankContoh();
  assert.deepStrictEqual(p.daftarTopik(bank), ["Belajar", "Deret", "Pancasila", "Pelayanan", "Sejarah"]);
  assert.deepStrictEqual(p.daftarTopik(bank, "TWK"), ["Pancasila", "Sejarah"]);
  assert.deepStrictEqual(p.daftarTopik(bank, "TIU"), ["Deret"]);
  assert.deepStrictEqual(p.daftarTopik(bank, "TKP"), ["Belajar", "Pelayanan"]);
  assert.deepStrictEqual(p.daftarTopik([{ topik: "  " }, { topik: 5 }, null], "TWK"), []);
});

// --- penyusunan sesi ---

uji("buatSesi: tanpa pengacakan mempertahankan urutan soal dan opsi", () => {
  const bank = bankContoh();
  const sesi = p.buatSesi(bank, { kategori: "TWK", acakSoal: false, acakOpsi: false });
  assert.deepStrictEqual(sesi.soal.map(s => s.id), ["TWK-001", "TWK-002", "TWK-003"]);
  assert.deepStrictEqual(sesi.urutan, [[0, 1, 2, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4]]);
  assert.strictEqual(sesi.pengaturan.acakSoal, false);
});

uji("buatSesi: jumlah membatasi soal setelah pengacakan", () => {
  const bank = bankContoh();
  const sesi = p.buatSesi(bank, { kategori: "TIU", jumlah: 1, acakSoal: true, acakOpsi: true }, rngUrut([0.9, 0.2, 0.4]));
  assert.strictEqual(sesi.soal.length, 1);
  assert.ok(["TIU-001", "TIU-002"].includes(sesi.soal[0].id));
  const semua = p.buatSesi(bank, { kategori: "TIU", acakSoal: false, acakOpsi: false });
  assert.strictEqual(semua.soal.length, 2);
  const lebih = p.buatSesi(bank, { kategori: "TIU", jumlah: 10, acakSoal: false, acakOpsi: false });
  assert.strictEqual(lebih.soal.length, 2);
});

uji("buatSesi: pengacakan soal dan opsi memakai rng serta menghasilkan permutasi sah", () => {
  const bank = bankContoh();
  const sesi = p.buatSesi(bank, { kategori: "TWK", acakSoal: true, acakOpsi: true }, () => 0);
  assert.strictEqual(sesi.soal.length, 3);
  assert.deepStrictEqual(sesi.soal.map(s => s.id).sort(), ["TWK-001", "TWK-002", "TWK-003"]);
  sesi.urutan.forEach((u, i) => {
    assert.notStrictEqual(u, sesi.soal[i].opsi.map((_, j) => j)); // rng 0 mengubah urutan
    assert.deepStrictEqual(u.slice().sort((a, b) => a - b), [0, 1, 2, 3, 4]);
  });
});

uji("buatSesi: salinan soal bebas dari bank asli", () => {
  const bank = bankContoh();
  const sesi = p.buatSesi(bank, { kategori: "TWK", acakSoal: false, acakOpsi: false });
  sesi.soal[0].soal = "DIUBAH";
  sesi.soal[0].opsi[0] = "X";
  assert.strictEqual(bank[0].soal, "TWK 1");
  assert.strictEqual(bank[0].opsi[0], "A");
});

uji("buatSesi: bank kosong atau filter tanpa hasil -> sesi kosong", () => {
  assert.deepStrictEqual(p.buatSesi([], {}).soal, []);
  assert.deepStrictEqual(p.buatSesi(bankContoh(), { kategori: "TWK", topik: "Deret" }).soal, []);
  assert.deepStrictEqual(p.buatSesi(bankContoh(), { kategori: "TKP", topik: "Deret" }).urutan, []);
});

// --- status & ringkasan ---

uji("statusSoal: membedakan benar, sebagian, salah, kosong", () => {
  const twk = bankContoh()[0];
  const tkp = bankContoh()[5]; // poin [1,2,5,4,3]
  assert.strictEqual(p.statusSoal(twk, 1).status, "benar");
  assert.strictEqual(p.statusSoal(twk, 0).status, "salah");
  assert.strictEqual(p.statusSoal(twk, null).status, "kosong");
  assert.strictEqual(p.statusSoal(twk, undefined).status, "kosong");
  assert.deepStrictEqual(p.statusSoal(tkp, 2), { skor: 5, maks: 5, status: "benar" });
  assert.deepStrictEqual(p.statusSoal(tkp, 3), { skor: 4, maks: 5, status: "sebagian" });
  assert.deepStrictEqual(p.statusSoal(tkp, 0), { skor: 1, maks: 5, status: "sebagian" });
});

uji("ringkasan: hitungan status, skor, capai, dan per kategori", () => {
  const bank = bankContoh();
  const soal = [bank[0], bank[1], bank[5], bank[6], bank[6]];
  const pilihan = [1, 0, 2, 3, null];
  // benar: TWK-001, TKP-001; sebagian: TKP-002 (1/5); salah: TWK-002; kosong: TKP-002 salinan
  const h = p.ringkasan(soal, pilihan);
  assert.strictEqual(h.total, 5);
  assert.strictEqual(h.dijawab, 4);
  assert.strictEqual(h.benar, 2);
  assert.strictEqual(h.sebagian, 1);
  assert.strictEqual(h.salah, 1);
  assert.strictEqual(h.kosong, 1);
  assert.strictEqual(h.skor, 5 + 0 + 5 + 1 + 0);
  assert.strictEqual(h.maks, 5 + 5 + 5 + 5 + 5);
  assert.ok(Math.abs(h.capai - 44) < 1e-9);

  assert.strictEqual(h.perKategori.length, 2);
  const twk = h.perKategori.find(k => k.kategori === "TWK");
  assert.deepStrictEqual(twk, {
    kategori: "TWK", total: 2, benar: 1, sebagian: 0, salah: 1, kosong: 0,
    skor: 5, maks: 10, capai: 50
  });
  const tkp = h.perKategori.find(k => k.kategori === "TKP");
  assert.deepStrictEqual(tkp, {
    kategori: "TKP", total: 3, benar: 1, sebagian: 1, salah: 0, kosong: 1,
    skor: 6, maks: 15, capai: 40
  });
});

uji("ringkasan: pilihan kosong/undefined/hilang dianggap tidak dijawab", () => {
  const bank = bankContoh();
  const h = p.ringkasan([bank[0], bank[1]], []);
  assert.strictEqual(h.total, 2);
  assert.strictEqual(h.dijawab, 0);
  assert.strictEqual(h.kosong, 2);
  assert.strictEqual(h.skor, 0);
  assert.strictEqual(h.maks, 10);
  assert.strictEqual(h.capai, 0);
  const kosong = p.ringkasan([], []);
  assert.deepStrictEqual(kosong, {
    total: 0, dijawab: 0, benar: 0, sebagian: 0, salah: 0, kosong: 0,
    skor: 0, maks: 0, capai: 0, perKategori: []
  });
});

// --- catatan sesi ---

uji("buatCatatan: menyalin sesi, menormalkan pilihan, menghitung ringkasan", () => {
  const bank = bankContoh();
  const sesi = p.buatSesi(bank, {
    kategori: "TWK", jumlah: 2, umpanBalik: "akhir", acakSoal: false, acakOpsi: false
  });
  const pilihan = [1]; // TWK-002 tidak diisi (undefined)
  const catatan = p.buatCatatan(sesi, pilihan, 1000, 5000, "latihan-1");
  assert.strictEqual(catatan.id, "latihan-1");
  assert.strictEqual(catatan.tipe, "latihan");
  assert.strictEqual(catatan.waktuMulai, 1000);
  assert.strictEqual(catatan.waktuSelesai, 5000);
  assert.strictEqual(catatan.pengaturan.umpanBalik, "akhir");
  assert.deepStrictEqual(catatan.soal.map(s => s.id), ["TWK-001", "TWK-002"]);
  assert.deepStrictEqual(catatan.pilihan, [1, null]);
  assert.deepStrictEqual(pilihan, [1]); // input tidak diubah
  assert.strictEqual(catatan.ringkasan.total, 2);
  assert.strictEqual(catatan.ringkasan.benar, 1);
  assert.strictEqual(catatan.ringkasan.kosong, 1);
  assert.strictEqual(catatan.ringkasan.skor, 5);

  catatan.soal[0].soal = "DIUBAH";
  assert.strictEqual(sesi.soal[0].soal, "TWK 1");
  assert.strictEqual(catatan.id, "latihan-1");
});

uji("buatCatatan: id default dari waktu selesai dan input rusak tetap aman", () => {
  const catatan = p.buatCatatan({}, null, 10, 20);
  assert.strictEqual(catatan.id, "latihan-20");
  assert.deepStrictEqual(catatan.soal, []);
  assert.deepStrictEqual(catatan.urutan, []);
  assert.deepStrictEqual(catatan.pilihan, []);
  assert.strictEqual(catatan.ringkasan.total, 0);
  assert.deepStrictEqual(catatan.pengaturan, {
    kategori: "", topik: "", jumlah: null, umpanBalik: "langsung", acakSoal: true, acakOpsi: true
  });
});

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal === 0 ? 0 : 1);
