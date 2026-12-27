// Bank soal: gabungan soal bawaan (soal.js) + soal tambahan (localStorage),
// serta impor/ekspor JSON berversi. Tidak menyentuh DOM.
(function (global) {
  "use strict";
  const SKD = (global.SKD = global.SKD || {});

  const KUNCI = "skd-soal-tambahan";
  const VERSI = 1;
  const FORMAT_EKSPOR = "skd-bank";

  function ambilStorage(storage) {
    if (storage) return storage;
    try {
      return global.localStorage;
    } catch (e) {
      return null;
    }
  }

  // Muat soal tambahan: { daftar, galat }. galat berisi pesan bila data rusak.
  function muatTambahan(storage) {
    try {
      const st = ambilStorage(storage);
      if (!st) return { daftar: [], galat: null };
      const teks = st.getItem(KUNCI);
      if (!teks) return { daftar: [], galat: null };
      const data = JSON.parse(teks);
      if (!data || data.versi !== VERSI || !Array.isArray(data.soal)) {
        return { daftar: [], galat: "Data soal tambahan tidak dikenali dan diabaikan." };
      }
      return { daftar: data.soal, galat: null };
    } catch (e) {
      return { daftar: [], galat: "Data soal tambahan rusak dan diabaikan." };
    }
  }

  function simpanTambahan(daftar, storage) {
    try {
      const st = ambilStorage(storage);
      if (!st) return false;
      if (!daftar.length) {
        st.removeItem(KUNCI);
      } else {
        st.setItem(KUNCI, JSON.stringify({ versi: VERSI, soal: daftar }));
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  // Gabungkan soal bawaan + tambahan. Tambahan dengan id sama menimpa bawaan.
  function gabung(seed, tambahan) {
    const petaTambahan = new Map(tambahan.map(s => [s.id, s]));
    const idSeed = new Set(seed.map(s => s.id));
    const hasil = seed.map(s => (petaTambahan.has(s.id) ? petaTambahan.get(s.id) : s));
    tambahan.forEach(s => {
      if (!idSeed.has(s.id)) hasil.push(s);
    });
    return hasil;
  }

  function buatIdBaru(kategori, idAda) {
    const terpakai = idAda instanceof Set ? idAda : new Set(idAda);
    let n = 1;
    while (terpakai.has(`${kategori}-${String(n).padStart(3, "0")}`)) n++;
    return `${kategori}-${String(n).padStart(3, "0")}`;
  }

  // Validasi daftar soal untuk disimpan/diimpor. Wajib punya id dan id unik.
  // Hasil: { ok: true, soal } atau { ok: false, galat: [...] }.
  function validasiSoalImpor(daftar, kategoriSah) {
    if (!Array.isArray(daftar)) return { ok: false, galat: ["Daftar soal harus berupa array."] };
    const galat = [];
    const idDipakai = new Set();
    const keluar = [];

    daftar.forEach((s, i) => {
      const awalan = `Soal ke-${i + 1}: `;
      const alasan = SKD.questions.periksaSoal(s, kategoriSah);
      if (alasan) {
        galat.push(awalan + alasan);
        return;
      }
      if (typeof s.id !== "string" || !s.id.trim()) {
        galat.push(awalan + "id wajib diisi");
        return;
      }
      const id = s.id.trim();
      if (idDipakai.has(id)) {
        galat.push(awalan + `id ganda (${id})`);
        return;
      }
      idDipakai.add(id);
      keluar.push(SKD.questions.salinSoal(s, id));
    });

    return galat.length ? { ok: false, galat } : { ok: true, soal: keluar };
  }

  function buatEkspor(bankAktif, waktu = new Date()) {
    return {
      format: FORMAT_EKSPOR,
      versi: VERSI,
      dieksporPada: waktu.toISOString(),
      soal: bankAktif
    };
  }

  // Baca teks file impor. Hasil: { ok: true, soal } atau { ok: false, galat: [...] }.
  function bacaImporTeks(teks, kategoriSah) {
    let data;
    try {
      data = JSON.parse(teks);
    } catch (e) {
      return { ok: false, galat: ["Bukan JSON yang valid: " + e.message] };
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return { ok: false, galat: ["Isi file harus berupa objek JSON."] };
    }
    if (data.format !== FORMAT_EKSPOR) {
      return { ok: false, galat: [`Format tidak dikenal (harus "format": "${FORMAT_EKSPOR}").`] };
    }
    if (data.versi !== VERSI) {
      return { ok: false, galat: [`Versi file tidak didukung (diterima: ${VERSI}).`] };
    }
    if (!Array.isArray(data.soal)) {
      return { ok: false, galat: ['Field "soal" harus berupa array.'] };
    }
    return validasiSoalImpor(data.soal, kategoriSah);
  }

  // Mode gabung: laporkan soal yang id-nya sudah ada di bank aktif.
  function cekBentrok(soalImpor, bankAktif) {
    const idAda = new Set(bankAktif.map(s => s.id));
    const galat = [];
    soalImpor.forEach((s, i) => {
      if (idAda.has(s.id)) galat.push(`Soal ke-${i + 1}: id sudah dipakai (${s.id})`);
    });
    return galat;
  }

  function samaSoal(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }

  // Mode ganti: hanya simpan sebagai tambahan yang berbeda dari bawaan,
  // supaya menimpa bawaan dengan isi yang sama tidak perlu disimpan.
  function tambahanUntukGanti(soalImpor, seed) {
    const petaSeed = new Map(seed.map(s => [s.id, s]));
    return soalImpor
      .filter(s => !petaSeed.has(s.id) || !samaSoal(s, petaSeed.get(s.id)))
      .map(s => JSON.parse(JSON.stringify(s)));
  }

  SKD.bank = {
    KUNCI,
    VERSI,
    FORMAT_EKSPOR,
    muatTambahan,
    simpanTambahan,
    gabung,
    buatIdBaru,
    validasiSoalImpor,
    buatEkspor,
    bacaImporTeks,
    cekBentrok,
    samaSoal,
    tambahanUntukGanti
  };

  if (typeof module !== "undefined" && module.exports) module.exports = SKD;
})(typeof window !== "undefined" ? window : globalThis);
