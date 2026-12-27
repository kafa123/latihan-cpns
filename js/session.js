// Penyimpanan sesi ujian aktif (localStorage, berversi skema).
// Semua fungsi menerima storage opsional supaya bisa diuji di Node.
(function (global) {
  "use strict";
  const SKD = (global.SKD = global.SKD || {});
  const KUNCI = "skd-sesi-aktif";
  const VERSI = 1;

  function ambilStorage(storage) {
    if (storage) return storage;
    try {
      return global.localStorage;
    } catch (e) {
      return null;
    }
  }

  // Mengembalikan null bila valid, atau alasan penolakan.
  function validasi(data) {
    if (!data || typeof data !== "object") return "data bukan objek";
    if (data.versi !== VERSI) return "versi sesi tidak dikenal";
    if (!data.konfigurasi || typeof data.konfigurasi !== "object" ||
        !data.konfigurasi.ambang || typeof data.konfigurasi.ambang !== "object") {
      return "konfigurasi sesi tidak valid";
    }
    if (!Array.isArray(data.soalIds) || data.soalIds.length === 0) return "daftar soal kosong";
    if (!data.soalIds.every(id => typeof id === "string" && id !== "")) return "id soal tidak valid";
    if (new Set(data.soalIds).size !== data.soalIds.length) return "id soal ganda";

    const n = data.soalIds.length;
    if (!Array.isArray(data.urutan) || data.urutan.length !== n) return "urutan opsi tidak sesuai";
    if (!data.urutan.every(u => Array.isArray(u) && u.every(Number.isInteger))) return "urutan opsi tidak valid";
    if (!Array.isArray(data.pilihan) || data.pilihan.length !== n) return "daftar pilihan tidak sesuai";
    if (!data.pilihan.every(p => p === null || Number.isInteger(p))) return "pilihan tidak valid";
    if (!Array.isArray(data.ragu) || data.ragu.length !== n) return "daftar ragu tidak sesuai";
    if (!data.ragu.every(r => typeof r === "boolean")) return "tanda ragu tidak valid";
    if (!Number.isInteger(data.no) || data.no < 0 || data.no >= n) return "nomor soal tidak valid";
    if (typeof data.selesaiPada !== "number" || !isFinite(data.selesaiPada)) return "batas waktu tidak valid";
    return null;
  }

  SKD.session = {
    KUNCI,
    VERSI,
    validasi,

    simpan(data, storage) {
      try {
        const st = ambilStorage(storage);
        if (!st) return false;
        st.setItem(KUNCI, JSON.stringify({ versi: VERSI, ...data }));
        return true;
      } catch (e) {
        return false;
      }
    },

    muat(storage) {
      try {
        const st = ambilStorage(storage);
        if (!st) return null;
        const teks = st.getItem(KUNCI);
        if (!teks) return null;
        const data = JSON.parse(teks);
        if (validasi(data)) return null;
        return data;
      } catch (e) {
        return null;
      }
    },

    hapus(storage) {
      try {
        const st = ambilStorage(storage);
        if (st) st.removeItem(KUNCI);
      } catch (e) {}
    }
  };

  if (typeof module !== "undefined" && module.exports) module.exports = SKD;
})(typeof window !== "undefined" ? window : globalThis);
