// Analitik: logika murni (tanpa DOM) untuk merangkum percobaan ujian dan
// latihan. Persentase hanya ditandai "cukup" bila sampel memenuhi ambang.
(function (global) {
  "use strict";
  const SKD = (global.SKD = global.SKD || {});

  const MIN_BAGIAN = 5;
  const MIN_TOPIK = 3;
  const JENIS = ["ujian", "latihan"];
  const TANPA_TOPIK = "(tanpa topik)";
  const TANPA_SUBTOPIK = "(tanpa subtopik)";

  function statusSoal(s, pilih) {
    const skor = SKD.scoring.nilaiJawaban(s, pilih);
    const maks = SKD.scoring.nilaiMaks(s);
    if (pilih === null || pilih === undefined) return { skor, maks, status: "kosong" };
    if (skor >= maks) return { skor, maks, status: "benar" };
    if (skor > 0) return { skor, maks, status: "sebagian" };
    return { skor, maks, status: "salah" };
  }

  function teksAtau(s, kunci, bawaan) {
    const v = s && s[kunci];
    return typeof v === "string" && v.trim() ? v.trim() : bawaan;
  }

  // Satu catatan sesi (ujian atau latihan) -> daftar percobaan per soal.
  function percobaanSesi(sesi, jenis) {
    const hasil = [];
    if (!sesi || typeof sesi !== "object") return hasil;
    if (!Array.isArray(sesi.soal) || !Array.isArray(sesi.pilihan)) return hasil;
    const waktu = typeof sesi.waktuSelesai === "number" && isFinite(sesi.waktuSelesai) ? sesi.waktuSelesai : 0;
    sesi.soal.forEach((s, i) => {
      if (!s || typeof s !== "object" || !Array.isArray(s.opsi) || !s.opsi.length) return;
      const pilih = sesi.pilihan[i] === undefined ? null : sesi.pilihan[i];
      const h = statusSoal(s, pilih);
      hasil.push({
        jenis,
        sesiId: sesi.id || null,
        waktu,
        kategori: s.kategori,
        topik: teksAtau(s, "topik", TANPA_TOPIK),
        subtopik: teksAtau(s, "subtopik", TANPA_SUBTOPIK),
        skor: h.skor,
        maks: h.maks,
        status: h.status
      });
    });
    return hasil;
  }

  function ringkasSesi(sesi, jenis, percobaan) {
    const daftar = percobaan || percobaanSesi(sesi, jenis);
    let skor = 0, maks = 0;
    const peta = new Map();
    daftar.forEach(a => {
      skor += a.skor;
      maks += a.maks;
      if (!peta.has(a.kategori)) peta.set(a.kategori, { kategori: a.kategori, skor: 0, maks: 0 });
      const k = peta.get(a.kategori);
      k.skor += a.skor;
      k.maks += a.maks;
    });
    const p = sesi && sesi.pengaturan && typeof sesi.pengaturan === "object" ? sesi.pengaturan : null;
    return {
      id: sesi && sesi.id ? sesi.id : null,
      jenis,
      waktu: typeof sesi.waktuSelesai === "number" && isFinite(sesi.waktuSelesai) ? sesi.waktuSelesai : 0,
      skor,
      maks,
      capai: maks > 0 ? skor / maks * 100 : 0,
      jumlahSoal: daftar.length,
      perKategori: [...peta.values()].map(k => ({
        ...k,
        capai: k.maks > 0 ? k.skor / k.maks * 100 : 0
      })),
      pengaturan: p ? {
        kategori: typeof p.kategori === "string" ? p.kategori : "",
        topik: typeof p.topik === "string" ? p.topik : ""
      } : null
    };
  }

  function kelompokkan(percobaan, kunciDari, infoDari, ambang) {
    const peta = new Map();
    percobaan.forEach(a => {
      const kunci = kunciDari(a);
      if (!peta.has(kunci)) {
        peta.set(kunci, {
          ...infoDari(a),
          total: 0, maksimal: 0, sebagian: 0, salah: 0, kosong: 0,
          skor: 0, maks: 0
        });
      }
      const g = peta.get(kunci);
      g.total++;
      g[a.status === "benar" ? "maksimal" : a.status]++;
      g.skor += a.skor;
      g.maks += a.maks;
    });
    return [...peta.values()].map(g => ({
      ...g,
      capai: g.maks > 0 ? g.skor / g.maks * 100 : 0,
      cukup: g.total >= ambang,
      tidakMaksimal: g.total - g.maksimal,
      poinHilang: g.maks - g.skor
    }));
  }

  function ringkasJenis(daftarSesi, jenis, opsi) {
    const percobaan = [];
    const tren = [];
    (Array.isArray(daftarSesi) ? daftarSesi : []).forEach(sesi => {
      const att = percobaanSesi(sesi, jenis);
      if (!att.length) return;
      percobaan.push(...att);
      tren.push(ringkasSesi(sesi, jenis, att));
    });
    tren.sort((a, b) => (a.waktu - b.waktu) || String(a.id || "").localeCompare(String(b.id || "")));

    const urutan = new Map(opsi.kategoriUrut.map((k, i) => [k, i]));
    const bagian = kelompokkan(percobaan, a => a.kategori, a => ({ kategori: a.kategori }), opsi.minBagian);
    bagian.sort((a, b) => {
      const ia = urutan.has(a.kategori) ? urutan.get(a.kategori) : 999;
      const ib = urutan.has(b.kategori) ? urutan.get(b.kategori) : 999;
      return (ia - ib) || a.kategori.localeCompare(b.kategori, "id");
    });

    const topik = kelompokkan(
      percobaan,
      a => `${a.kategori} · ${a.topik}`,
      a => ({ kunci: `${a.kategori} · ${a.topik}`, kategori: a.kategori, topik: a.topik }),
      opsi.minTopik
    );
    topik.sort((a, b) => (b.total - a.total) || a.kunci.localeCompare(b.kunci, "id"));

    const subtopik = kelompokkan(
      percobaan,
      a => `${a.kategori} · ${a.subtopik}`,
      a => ({ kunci: `${a.kategori} · ${a.subtopik}`, kategori: a.kategori, subtopik: a.subtopik }),
      opsi.minTopik
    );
    subtopik.sort((a, b) => (b.total - a.total) || a.kunci.localeCompare(b.kunci, "id"));

    const seringSalah = topik
      .filter(g => g.tidakMaksimal > 0)
      .sort((a, b) =>
        (b.poinHilang - a.poinHilang) ||
        (b.tidakMaksimal - a.tidakMaksimal) ||
        (b.total - a.total) ||
        a.kunci.localeCompare(b.kunci, "id"));

    return {
      jenis,
      jumlahSesi: tren.length,
      jumlahSoal: percobaan.length,
      bagian,
      topik,
      subtopik,
      tren,
      seringSalah
    };
  }

  function hitung(data, opsi = {}) {
    const o = {
      kategoriUrut: Array.isArray(opsi.kategoriUrut) && opsi.kategoriUrut.length
        ? opsi.kategoriUrut.slice()
        : ["TWK", "TIU", "TKP"],
      minBagian: Number.isInteger(opsi.minBagian) && opsi.minBagian > 0 ? opsi.minBagian : MIN_BAGIAN,
      minTopik: Number.isInteger(opsi.minTopik) && opsi.minTopik > 0 ? opsi.minTopik : MIN_TOPIK
    };
    const ujian = ringkasJenis(data && data.ujian, "ujian", o);
    const latihan = ringkasJenis(data && data.latihan, "latihan", o);
    return {
      ambang: { bagian: o.minBagian, topik: o.minTopik },
      ujian,
      latihan,
      adaData: ujian.jumlahSesi > 0 || latihan.jumlahSesi > 0,
      waktuRespons: {
        tersedia: false,
        alasan: "Durasi per soal belum direkam; waktu hanya tersimpan per sesi."
      }
    };
  }

  SKD.analytics = {
    MIN_BAGIAN,
    MIN_TOPIK,
    JENIS,
    TANPA_TOPIK,
    TANPA_SUBTOPIK,
    statusSoal,
    percobaanSesi,
    ringkasSesi,
    ringkasJenis,
    hitung
  };

  if (typeof module !== "undefined" && module.exports) module.exports = SKD;
})(typeof window !== "undefined" ? window : globalThis);
