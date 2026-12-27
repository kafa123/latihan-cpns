// Normalisasi, validasi bank soal, dan pengacakan.
// Format lama di soal.js tetap didukung; field baru (id, metadata) bersifat opsional.
(function (global) {
  "use strict";
  const SKD = (global.SKD = global.SKD || {});

  const FIELD_OPSIONAL = ["topik", "subtopik", "tingkat", "sumber", "dibuat", "diubah"];
  const TINGKAT = ["mudah", "sedang", "sulit"];

  const teksTerisi = v => typeof v === "string" && v.trim() !== "";

  // Fisher-Yates: setiap urutan punya peluang sama (berbeda dari sort + Math.random).
  function acak(arr, rng = Math.random) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function periksaMetadata(s) {
    for (const k of ["topik", "subtopik", "sumber"]) {
      if (s[k] !== undefined && !teksTerisi(s[k])) return `${k} harus berupa teks berisi`;
    }
    if (s.tingkat !== undefined && !TINGKAT.includes(s.tingkat)) return "tingkat harus mudah, sedang, atau sulit";
    for (const k of ["dibuat", "diubah"]) {
      if (s[k] !== undefined && !teksTerisi(s[k])) return `${k} tidak valid`;
    }
    return null;
  }

  // Mengembalikan null bila soal valid, atau teks alasan penolakan.
  function periksaSoal(s, kategoriSah) {
    if (!s || typeof s !== "object") return "bukan objek";
    if (!kategoriSah.includes(s.kategori)) return `kategori tidak dikenal (${s.kategori})`;
    if (!teksTerisi(s.soal)) return "teks soal kosong";
    if (!Array.isArray(s.opsi) || s.opsi.length < 2) return "opsi harus minimal 2";
    if (!s.opsi.every(teksTerisi)) return "ada opsi kosong atau bukan teks";
    if (!teksTerisi(s.bahas)) return "pembahasan kosong";

    if (s.kategori === "TKP") {
      if (!Array.isArray(s.poin)) return "TKP harus punya array poin";
      if (s.poin.length !== s.opsi.length) return "jumlah poin tidak sama dengan jumlah opsi";
      if (!s.poin.every(p => typeof p === "number" && isFinite(p) && p >= 1 && p <= 5)) {
        return "poin TKP harus angka 1-5";
      }
    } else {
      if (typeof s.jawaban !== "number" || !Number.isInteger(s.jawaban) ||
          s.jawaban < 0 || s.jawaban >= s.opsi.length) {
        return "indeks jawaban tidak valid";
      }
    }
    return periksaMetadata(s);
  }

  // Salinan bersih dari soal yang sudah valid, dengan id tertentu.
  function salinSoal(s, id) {
    const soal = { id, kategori: s.kategori, soal: s.soal, opsi: s.opsi.slice(), bahas: s.bahas };
    if (s.kategori === "TKP") soal.poin = s.poin.slice();
    else soal.jawaban = s.jawaban;
    for (const k of FIELD_OPSIONAL) {
      if (s[k] !== undefined) soal[k] = s[k];
    }
    return soal;
  }

  // { daftar: soal valid (dengan id), masalah: [{ indeks, alasan }] }
  function normalisasiBank(bank, kategoriSah) {
    const daftar = [];
    const masalah = [];
    const idDipakai = new Set();
    const nomor = {};

    (Array.isArray(bank) ? bank : []).forEach((s, i) => {
      const alasan = periksaSoal(s, kategoriSah);
      if (alasan) {
        masalah.push({ indeks: i, alasan });
        return;
      }

      let id = teksTerisi(s.id) ? s.id.trim() : "";
      if (id && idDipakai.has(id)) {
        masalah.push({ indeks: i, alasan: `id ganda (${id})` });
        return;
      }
      if (!id) {
        let n = (nomor[s.kategori] || 0) + 1;
        do {
          id = `${s.kategori}-${String(n).padStart(3, "0")}`;
          n++;
        } while (idDipakai.has(id));
        nomor[s.kategori] = n - 1;
      }
      idDipakai.add(id);
      daftar.push(salinSoal(s, id));
    });

    return { daftar, masalah };
  }

  SKD.questions = { acak, periksaSoal, salinSoal, normalisasiBank, FIELD_OPSIONAL };

  if (typeof module !== "undefined" && module.exports) module.exports = SKD;
})(typeof window !== "undefined" ? window : globalThis);
