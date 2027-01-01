// Lapisan UI: beranda, ujian, hasil, dan pengelolaan bank soal.
// Logika data, penilaian, timer, sesi, dan bank ada di modul SKD.*.
(function () {
  "use strict";
  const SKD = window.SKD;
  const cfg = SKD.config;
  const { acak, normalisasiBank } = SKD.questions;
  const { persen, nilaiMaks, nilaiJawaban, opsiTerbaik, hitungHasil, ringkasKeTeks } = SKD.scoring;
  const { durasiTotalDetik, hitungSisa, format } = SKD.timer;
  const sesi = SKD.session;
  const bankMod = SKD.bank;
  const db = SKD.db;
  const journalMod = SKD.journal;
  const practiceMod = SKD.practice;
  const analyticsMod = SKD.analytics;
  const tryoutMod = SKD.tryout;

  const app = document.getElementById("app");
  const hasilSeed = normalisasiBank(typeof BANK_SOAL !== "undefined" ? BANK_SOAL : [], cfg.kategori);
  const seed = hasilSeed.daftar;
  let custom = [];
  let bank = seed.slice();
  let galatBank = "";

  let soal, pilihan, urutan, ragu, no, sisa, timer, selesaiPada, konfigurasi;
  let pesanBeranda = "";
  let simpanTerakhir = null;
  let latihanAktif = null;

  function el(tag, teks, induk = app) {
    const e = document.createElement(tag);
    if (teks !== undefined) e.textContent = teks;
    induk.appendChild(e);
    return e;
  }

  function infoKonfigurasi(k) {
    return `Konfigurasi: ${k.status} (versi ${k.versi}) — ${k.catatan}`;
  }

  function formatWaktu(ms) {
    const d = new Date(ms);
    if (isNaN(d.getTime())) return String(ms || "-");
    try {
      return d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
    } catch (e) {
      return d.toISOString();
    }
  }

  function samaHasil(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((x, i) => {
      const y = b[i];
      return x && y && x.kategori === y.kategori && x.skor === y.skor &&
        x.maks === y.maks && x.capai === y.capai && x.lulus === y.lulus &&
        x.teksAmbang === y.teksAmbang;
    });
  }

  function muatUlangBank() {
    galatBank = "";
    const h = bankMod.muatTambahan();
    if (h.galat) galatBank = h.galat;
    if (h.daftar.length) {
      const v = bankMod.validasiSoalImpor(h.daftar, cfg.kategori);
      if (v.ok) custom = v.soal;
      else {
        custom = [];
        galatBank = "Data soal tambahan tidak valid dan diabaikan: " + v.galat[0];
      }
    } else {
      custom = [];
    }
    bank = bankMod.gabung(seed, custom);
  }

  // ---------- Beranda ----------

  function beranda() {
    app.textContent = "";
    const hitung = {};
    cfg.kategori.forEach(k => hitung[k] = 0);
    bank.forEach(s => hitung[s.kategori] = (hitung[s.kategori] || 0) + 1);
    el("p", `${bank.length} soal tersedia (${cfg.kategori.map(k => `${k} ${hitung[k]}`).join(", ")}).`);
    if (pesanBeranda) {
      el("p", pesanBeranda).className = "catatan";
      pesanBeranda = "";
    }
    if (galatBank) {
      el("p", galatBank).className = "galat";
      galatBank = "";
    }
    if (hasilSeed.masalah.length) {
      const rinci = hasilSeed.masalah.map(m => `soal ke-${m.indeks + 1} (${m.alasan})`).join("; ");
      el("p", `${hasilSeed.masalah.length} soal bawaan dilewati karena format tidak valid: ${rinci}`);
    }
    el("p", infoKonfigurasi(cfg)).className = "catatan";
    const komp = tryoutMod.komposisi(cfg);
    const menitTryout = Math.round(tryoutMod.durasiDetik(cfg) / 60);
    el("p", `Komposisi tryout: ${cfg.kategori.map(k => `${k} ${komp[k]}`).join(" · ")} · ` +
      `waktu ${menitTryout} menit. Bukan aturan resmi.`).className = "catatan";
    el("button", `Mulai tryout (${tryoutMod.totalSoal(cfg)} soal, ${menitTryout} menit)`).onclick = mulai;
    el("button", "Mode latihan").onclick = () => layarLatihan();
    el("button", "Riwayat").onclick = riwayat;
    el("button", "Jurnal kesalahan").onclick = () => jurnal();
    el("button", "Analitik").onclick = () => analitik();
    el("button", "Kelola soal").onclick = () => kelolaSoal();
    try {
      const r = localStorage.getItem("skor-terakhir");
      if (r) el("p", "Skor terakhir: " + r);
    } catch (e) {}
  }

  // ---------- Ujian ----------

  function mulai() {
    konfigurasi = JSON.parse(JSON.stringify(cfg));
    const hasilSusun = tryoutMod.susun(bank, konfigurasi);
    if (!hasilSusun.ok) {
      app.textContent = "";
      el("h2", "Tryout belum bisa dimulai");
      const butuh = tryoutMod.komposisi(konfigurasi);
      const rinci = Object.keys(butuh).map(k => {
        const ada = bank.filter(s => s.kategori === k).length;
        return `${k} ${ada}/${butuh[k]}`;
      }).join(", ");
      el("p", "Bank soal belum memenuhi komposisi tryout (" +
        Object.keys(butuh).map(k => `${k} ${butuh[k]}`).join(", ") +
        "). Ketersediaan saat ini: " + rinci +
        ". Tambahkan atau perbaiki soal lewat menu Kelola soal.");
      el("button", "Kembali").onclick = beranda;
      return;
    }
    konfigurasi.tryout = true;
    soal = hasilSusun.soal;
    urutan = soal.map(s => acak(s.opsi.map((_, i) => i)));
    pilihan = soal.map(() => null);
    ragu = soal.map(() => false);
    no = 0;
    clearInterval(timer);
    selesaiPada = Date.now() + tryoutMod.durasiDetik(konfigurasi) * 1000;
    sisa = hitungSisa(selesaiPada);
    timer = setInterval(hitung, 1000);
    tampil();
  }

  function durasiSesiDetik() {
    if (konfigurasi && konfigurasi.tryout) return tryoutMod.durasiDetik(konfigurasi);
    return durasiTotalDetik(konfigurasi, soal.length);
  }

  function hitung() {
    sisa = hitungSisa(selesaiPada);
    const j = document.getElementById("jam");
    if (j) j.textContent = format(sisa);
    if (sisa === 0) selesai({ kedaluwarsa: true });
  }

  function simpanSesi() {
    sesi.simpan({
      konfigurasi,
      soalIds: soal.map(s => s.id),
      urutan,
      pilihan,
      ragu,
      no,
      selesaiPada
    });
  }

  function labelPalet(i) {
    const bagian = [`Soal ${i + 1}`, pilihan[i] !== null ? "dijawab" : "kosong"];
    if (ragu[i]) bagian.push("ditandai ragu");
    if (i === no) bagian.push("sedang dibuka");
    return bagian.join(", ");
  }

  function perbaruiPalet() {
    const wadah = document.querySelector(".palet");
    if (!wadah) return;
    [...wadah.children].forEach((b, i) => {
      b.className = [
        pilihan[i] !== null ? "dijawab" : "",
        ragu[i] ? "ragu" : "",
        i === no ? "aktif" : ""
      ].filter(Boolean).join(" ");
      b.setAttribute("aria-label", labelPalet(i));
      if (i === no) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
  }

  function tampil() {
    app.textContent = "";
    sisa = hitungSisa(selesaiPada);
    const s = soal[no];
    const bar = el("div");
    bar.className = "bar";
    const nomorKategori = soal.slice(0, no + 1).filter(x => x.kategori === s.kategori).length;
    const totalKategori = soal.filter(x => x.kategori === s.kategori).length;
    el("strong", `${s.kategori} ${nomorKategori}/${totalKategori} · Total ${no + 1}/${soal.length}`, bar);
    el("span", format(sisa), bar).id = "jam";
    el("p", s.soal);
    const grup = document.createElement("fieldset");
    grup.className = "grup-opsi";
    const legenda = document.createElement("legend");
    legenda.className = "sr-only";
    legenda.textContent = "Pilihan jawaban";
    grup.appendChild(legenda);
    app.appendChild(grup);
    urutan[no].forEach(i => {
      const l = el("label", undefined, grup);
      l.className = "opsi" + (pilihan[no] === i ? " terpilih" : "");
      const r = el("input", undefined, l);
      r.type = "radio";
      r.name = "o";
      r.value = String(i);
      r.checked = pilihan[no] === i;
      r.onchange = () => {
        pilihan[no] = i;
        [...grup.querySelectorAll("label.opsi")].forEach(x => {
          const inp = x.querySelector("input");
          x.classList.toggle("terpilih", !!(inp && inp.checked));
        });
        perbaruiPalet();
        simpanSesi();
      };
      const teks = document.createElement("span");
      teks.textContent = s.opsi[i];
      l.appendChild(teks);
    });

    const tombolRagu = el("button", ragu[no] ? "Batal tandai ragu" : "Tandai ragu");
    tombolRagu.setAttribute("aria-pressed", String(ragu[no]));
    tombolRagu.onclick = () => { ragu[no] = !ragu[no]; tampil(); };

    const palet = el("div");
    palet.className = "palet";
    palet.setAttribute("role", "group");
    palet.setAttribute("aria-label", "Nomor soal");
    soal.forEach((_, i) => {
      const b = el("button", String(i + 1), palet);
      b.type = "button";
      b.onclick = () => { no = i; tampil(); };
    });

    const navigasi = el("div");
    navigasi.className = "aksi";
    if (no > 0) el("button", "Sebelumnya", navigasi).onclick = () => { no--; tampil(); };
    if (no < soal.length - 1) el("button", "Berikutnya", navigasi).onclick = () => { no++; tampil(); };
    el("button", "Selesai", navigasi).onclick = () => {
      const kosong = pilihan.filter(p => p === null).length;
      const jumlahRagu = ragu.filter(Boolean).length;
      const bagian = [];
      if (kosong) bagian.push(`${kosong} soal belum dijawab`);
      if (jumlahRagu) bagian.push(`${jumlahRagu} soal ditandai ragu`);
      const pesan = bagian.length
        ? `Masih ada ${bagian.join(" dan ")}. Tetap akhiri tryout?`
        : "Akhiri tryout?";
      if (confirm(pesan)) selesai();
    };

    el("p", "Palet: hijau = dijawab, kuning = ragu, garis tebal = soal aktif.").className = "catatan";
    perbaruiPalet();
    simpanSesi();
  }

  function selesai(opsi = {}) {
    clearInterval(timer);
    sesi.hapus();
    app.textContent = "";
    el("h2", "Hasil");
    if (opsi.kedaluwarsa) el("p", "Waktu habis — jawaban dikumpulkan otomatis.").className = "catatan";
    el("p", infoKonfigurasi(konfigurasi)).className = "catatan";
    if (konfigurasi.tryout) {
      const k = tryoutMod.komposisi(konfigurasi);
      el("p", `Tryout: ${konfigurasi.kategori.map(x => `${x} ${k[x]}`).join(" · ")} · ` +
        `waktu ${Math.round(tryoutMod.durasiDetik(konfigurasi) / 60)} menit.`).className = "catatan";
    }
    const terjawab = pilihan.filter(p => p !== null).length;
    const jumlahRagu = ragu.filter(Boolean).length;
    el("p", `Dijawab ${terjawab} dari ${soal.length} soal` +
      (jumlahRagu ? ` · ${jumlahRagu} ditandai ragu` : "") + ".");
    const hasil = hitungHasil(konfigurasi, soal, pilihan);
    hasil.forEach(h => {
      el("p", `${h.kategori}: ${h.skor}/${h.maks} (${persen(h.capai)}) — ambang ${h.teksAmbang} ${h.lulus ? "✅" : "❌"}`);
    });
    const totalSkor = hasil.reduce((j, h) => j + h.skor, 0);
    const totalMaks = hasil.reduce((j, h) => j + h.maks, 0);
    if (totalMaks) {
      el("p", `Total skor: ${totalSkor}/${totalMaks} (${persen(totalSkor / totalMaks * 100)})`);
    }
    try { localStorage.setItem("skor-terakhir", ringkasKeTeks(hasil)); } catch (e) {}

    const waktuSelesai = Date.now();
    const durasiDetik = durasiSesiDetik();
    const catatan = JSON.parse(JSON.stringify({
      id: "uji-" + waktuSelesai + "-" + Math.random().toString(36).slice(2, 8),
      tipe: "ujian",
      waktuMulai: selesaiPada - durasiDetik * 1000,
      waktuSelesai,
      konfigurasi,
      soal,
      urutan,
      pilihan,
      ragu,
      kedaluwarsa: !!opsi.kedaluwarsa,
      hasil
    }));
    simpanTerakhir = db.tambah("examinations", catatan)
      .then(() => perbaruiJurnal(catatan))
      .catch(() => {});

    el("h3", "Cara penilaian");
    el("p", "TWK dan TIU: jawaban benar 5 poin, salah atau kosong 0 poin.").className = "catatan";
    el("p", "TKP: setiap opsi bernilai 1–5 poin sesuai bobot soal; tidak dijawab 0 poin.").className = "catatan";
    const sumber = konfigurasi.sumber || "belum ada sumber resmi terverifikasi";
    el("p", `Ambang dan durasi memakai konfigurasi ${konfigurasi.status} versi ${konfigurasi.versi}; sumber: ${sumber}.`).className = "catatan";

    el("h2", "Pembahasan");
    soal.forEach((s, i) => {
      const pilih = pilihan[i];
      const dapat = nilaiJawaban(s, pilih);
      const maks = nilaiMaks(s);
      const kosong = pilih === null || pilih === undefined;
      const ikon = kosong ? "⏭" : dapat === maks ? "✅" : dapat > 0 ? "◐" : "❌";
      const status = kosong ? "tidak dijawab" : dapat === maks ? "benar" : dapat > 0 ? "sebagian" : "salah";
      el("p", `${i + 1}. ${ikon} ${s.kategori} · skor ${dapat}/${maks} (${status})`);
      el("p", s.soal);
      el("p", "Jawabanmu: " + (kosong ? "(kosong)" : s.opsi[pilih] || "(tidak valid)"));
      el("p", `Terbaik: ${opsiTerbaik(s).join(" / ")}. ${s.bahas}`);
    });

    const wadahUlang = el("div");
    const aksi = el("div");
    aksi.className = "aksi";
    el("button", "Ulangi", aksi).onclick = beranda;
    el("button", "Riwayat", aksi).onclick = riwayat;
    el("button", "Hitung ulang hasil", aksi).onclick = () => {
      wadahUlang.textContent = "";
      const ulang = hitungHasil(konfigurasi, soal, pilihan);
      const cocok = samaHasil(ulang, hasil);
      el("p", (cocok ? "Hasil hitung ulang cocok: " : "Hasil hitung ulang berbeda dari hasil tersimpan: ") +
        ringkasKeTeks(ulang), wadahUlang).className = cocok ? "info" : "galat";
    };
  }

  // ---------- Mode latihan ----------

  function layarLatihan() {
    app.textContent = "";
    el("h2", "Mode latihan");
    el("p", "Latihan bebas tanpa timer. Skor latihan tidak dicatat sebagai simulasi ujian " +
      "dan tidak dibandingkan dengan ambang batas.").className = "catatan";

    const wadah = el("div");
    wadah.className = "form";

    const selBagian = buatSelect(
      [["", "Semua kategori"], ...cfg.kategori.map(k => [k, k])],
      ""
    );
    bungkusLabel(wadah, "Bagian", selBagian);

    const selTopik = document.createElement("select");
    bungkusLabel(wadah, "Topik", selTopik);

    const info = el("p", undefined, wadah);
    info.className = "catatan";

    const inJumlah = buatInput("number", "", "Kosongkan = semua");
    inJumlah.min = "1";
    inJumlah.step = "1";
    bungkusLabel(wadah, "Jumlah soal", inJumlah);

    const selUmpan = buatSelect([
      ["langsung", "Langsung setelah menjawab"],
      ["akhir", "Di akhir latihan"]
    ], "langsung");
    bungkusLabel(wadah, "Umpan balik & pembahasan", selUmpan);

    function buatCentang(induk, teks) {
      const l = document.createElement("label");
      l.className = "pilihan";
      const c = document.createElement("input");
      c.type = "checkbox";
      c.checked = true;
      l.appendChild(c);
      l.append(" " + teks);
      induk.appendChild(l);
      return c;
    }
    const wadahCentang = el("div");
    const centangSoal = buatCentang(wadahCentang, "Acak urutan soal");
    const centangOpsi = buatCentang(wadahCentang, "Acak urutan opsi");

    function perbaruiInfo() {
      const n = practiceMod.saringSoal(bank, {
        kategori: selBagian.value,
        topik: selTopik.value
      }).length;
      info.textContent = `${n} soal tersedia sesuai pilihan.`;
    }

    function isiTopik() {
      selTopik.textContent = "";
      const semua = document.createElement("option");
      semua.value = "";
      semua.textContent = "Semua topik";
      selTopik.appendChild(semua);
      practiceMod.daftarTopik(bank, selBagian.value).forEach(t => {
        const o = document.createElement("option");
        o.value = t;
        o.textContent = t;
        selTopik.appendChild(o);
      });
      perbaruiInfo();
    }
    selBagian.onchange = isiTopik;
    selTopik.onchange = perbaruiInfo;
    isiTopik();

    function pengaturanSaatIni() {
      const teks = inJumlah.value.trim();
      let jumlah = null;
      if (teks !== "") {
        const n = Number(teks);
        if (!Number.isInteger(n) || n < 1) {
          return { galat: "Jumlah soal harus bilangan bulat minimal 1, atau kosongkan untuk semua." };
        }
        jumlah = n;
      }
      return {
        nilai: {
          kategori: selBagian.value,
          topik: selTopik.value,
          jumlah,
          umpanBalik: selUmpan.value,
          acakSoal: centangSoal.checked,
          acakOpsi: centangOpsi.checked
        }
      };
    }

    const kotakGalat = el("div");
    const aksi = el("div");
    aksi.className = "aksi";
    el("button", "Mulai latihan", aksi).onclick = () => {
      kotakGalat.textContent = "";
      const p = pengaturanSaatIni();
      if (p.galat) {
        el("p", p.galat, kotakGalat).className = "galat";
        return;
      }
      const tersedia = practiceMod.saringSoal(bank, p.nilai).length;
      if (!tersedia) {
        el("p", "Tidak ada soal yang cocok dengan pilihan. Ubah bagian/topik atau " +
          "tambahkan soal lewat Kelola soal.", kotakGalat).className = "galat";
        return;
      }
      if (p.nilai.jumlah !== null && p.nilai.jumlah > tersedia) {
        el("p", `Jumlah soal diminta ${p.nilai.jumlah}, tetapi hanya ${tersedia} soal yang cocok.`,
          kotakGalat).className = "galat";
        return;
      }
      const sesi = practiceMod.buatSesi(bank, p.nilai);
      latihanAktif = {
        soal: sesi.soal,
        urutan: sesi.urutan,
        pilihan: sesi.soal.map(() => null),
        no: 0,
        pengaturan: sesi.pengaturan,
        waktuMulai: Date.now()
      };
      tampilLatihan();
    };
    el("button", "Kembali", aksi).onclick = beranda;
  }

  function tampilLatihan() {
    if (!latihanAktif) return layarLatihan();
    const L = latihanAktif;
    app.textContent = "";
    const s = L.soal[L.no];
    const langsung = L.pengaturan.umpanBalik === "langsung";
    const terkunci = langsung && L.pilihan[L.no] !== null;

    const bar = el("div");
    bar.className = "bar";
    el("strong", `Latihan · ${s.kategori} · Soal ${L.no + 1}/${L.soal.length}`, bar);
    if (s.topik) el("span", s.topik, bar);
    el("p", s.soal);

    const grup = document.createElement("fieldset");
    grup.className = "grup-opsi";
    const legenda = document.createElement("legend");
    legenda.className = "sr-only";
    legenda.textContent = "Pilihan jawaban";
    grup.appendChild(legenda);
    app.appendChild(grup);
    L.urutan[L.no].forEach(i => {
      const l = el("label", undefined, grup);
      l.className = "opsi" + (L.pilihan[L.no] === i ? " terpilih" : "");
      const r = el("input", undefined, l);
      r.type = "radio";
      r.name = "latihan-o";
      r.value = String(i);
      r.checked = L.pilihan[L.no] === i;
      r.disabled = terkunci;
      r.onchange = () => {
        L.pilihan[L.no] = i;
        tampilLatihan();
      };
      const teks = document.createElement("span");
      teks.textContent = s.opsi[i];
      l.appendChild(teks);
    });

    if (terkunci) {
      const h = practiceMod.statusSoal(s, L.pilihan[L.no]);
      const statusTeks = { benar: "benar / skor maksimal", sebagian: "sebagian", salah: "salah", kosong: "kosong" }[h.status];
      const umpan = el("p", `Jawabanmu: ${s.opsi[L.pilihan[L.no]]} — skor ${h.skor}/${h.maks} (${statusTeks}).`);
      umpan.className = h.status === "benar" ? "info" : "galat";
      if (s.kategori === "TKP") {
        const bobot = s.opsi.map((_, j) => `${labelOpsi(j)} ${s.poin[j]}`).join(" · ");
        el("p", `Bobot opsi: ${bobot}. Opsi terbaik: ${opsiTerbaik(s).join(" / ")}.`).className = "catatan";
      } else {
        el("p", `Jawaban benar: ${labelOpsi(s.jawaban)}. ${s.opsi[s.jawaban]}`).className = "catatan";
      }
      el("p", "Pembahasan: " + s.bahas).className = "catatan";
    } else if (langsung) {
      el("p", "Pilih satu jawaban untuk melihat pembahasan.").className = "catatan";
    } else {
      el("p", "Umpan balik dan pembahasan ditampilkan di akhir latihan.").className = "catatan";
    }

    const terjawab = L.pilihan.filter(p => p !== null).length;
    el("p", `Terjawab ${terjawab} dari ${L.soal.length}.`).className = "catatan";

    const navigasi = el("div");
    navigasi.className = "aksi";
    if (L.no > 0) el("button", "Sebelumnya", navigasi).onclick = () => { L.no--; tampilLatihan(); };
    if (L.no < L.soal.length - 1) el("button", "Berikutnya", navigasi).onclick = () => { L.no++; tampilLatihan(); };
    el("button", "Selesai", navigasi).onclick = () => {
      const kosong = L.pilihan.filter(p => p === null).length;
      const pesan = kosong
        ? `Masih ada ${kosong} soal belum dijawab. Akhiri latihan dan lihat ringkasan?`
        : "Akhiri latihan dan lihat ringkasan?";
      if (confirm(pesan)) selesaiLatihan();
    };
    el("button", "Batalkan", navigasi).onclick = () => {
      if (!confirm("Batalkan latihan tanpa menyimpan ringkasan?")) return;
      latihanAktif = null;
      beranda();
    };
  }

  function selesaiLatihan() {
    const L = latihanAktif;
    if (!L) return beranda();
    const waktuSelesai = Date.now();
    const catatan = practiceMod.buatCatatan(
      L, L.pilihan, L.waktuMulai, waktuSelesai,
      "latihan-" + waktuSelesai + "-" + Math.random().toString(36).slice(2, 8)
    );
    latihanAktif = null;
    simpanTerakhir = db.tambah(practiceMod.STORE, catatan)
      .then(() => perbaruiJurnal(catatan))
      .catch(() => {});
    tampilRingkasanLatihan(catatan);
  }

  function tampilRingkasanLatihan(r) {
    app.textContent = "";
    el("h2", "Ringkasan latihan");
    el("p", "Mode latihan (bukan simulasi ujian) — skor tidak dibandingkan dengan ambang " +
      "dan tidak dicatat di Riwayat ujian.").className = "catatan";
    const p = r.pengaturan;
    const bagian = p.kategori || "Semua kategori";
    const topik = p.topik ? `topik ${p.topik}` : "semua topik";
    const umpan = p.umpanBalik === "langsung" ? "umpan balik langsung" : "umpan balik di akhir";
    el("p", `${bagian} · ${topik} · ${r.soal.length} soal · ${umpan} · urutan soal ${p.acakSoal ? "acak" : "tetap"} · ` +
      `urutan opsi ${p.acakOpsi ? "acak" : "tetap"}.`).className = "catatan";

    const h = r.ringkasan;
    el("p", `Dijawab ${h.dijawab} dari ${h.total} soal.`);
    el("p", `Benar (skor maksimal): ${h.benar} · Sebagian: ${h.sebagian} · Salah: ${h.salah} · Kosong: ${h.kosong}.`);
    el("p", `Skor latihan: ${h.skor}/${h.maks} (${persen(h.capai)}).`);
    h.perKategori.forEach(k => {
      el("p", `${k.kategori}: ${k.skor}/${k.maks} (${persen(k.capai)}) · ${k.total} soal: ` +
        `${k.benar} maksimal, ${k.sebagian} sebagian, ${k.salah} salah, ${k.kosong} kosong.`);
    });
    el("p", "Skor latihan bukan prediksi kelulusan. Kesalahan dari latihan ini ikut " +
      "tercatat di Jurnal kesalahan.").className = "catatan";

    el("h3", "Pembahasan");
    r.soal.forEach((s, i) => {
      const pilih = r.pilihan[i];
      const st = practiceMod.statusSoal(s, pilih);
      const ikon = st.status === "kosong" ? "⏭" : st.status === "benar" ? "✅" : st.status === "sebagian" ? "◐" : "❌";
      const label = { benar: "benar", sebagian: "sebagian", salah: "salah", kosong: "tidak dijawab" }[st.status];
      el("p", `${i + 1}. ${ikon} ${s.kategori} · skor ${st.skor}/${st.maks} (${label})`);
      el("p", s.soal);
      el("p", "Jawabanmu: " + (pilih === null || pilih === undefined ? "(kosong)" : (s.opsi[pilih] || "(tidak valid)")));
      if (s.kategori === "TKP") {
        const bobot = s.opsi.map((_, j) => `${labelOpsi(j)} ${s.poin[j]}`).join(" · ");
        el("p", `Bobot opsi: ${bobot}. Opsi terbaik: ${opsiTerbaik(s).join(" / ")}.`).className = "catatan";
      } else {
        el("p", `Jawaban benar: ${labelOpsi(s.jawaban)}. ${s.opsi[s.jawaban]}`).className = "catatan";
      }
      el("p", "Pembahasan: " + s.bahas).className = "catatan";
    });

    const aksi = el("div");
    aksi.className = "aksi";
    el("button", "Latihan lagi", aksi).onclick = () => layarLatihan();
    el("button", "Beranda", aksi).onclick = beranda;
  }

  // ---------- Riwayat ujian ----------

  function riwayat() {
    app.textContent = "";
    el("h2", "Riwayat ujian");
    const nav = el("div");
    nav.className = "aksi";
    el("button", "Kembali", nav).onclick = beranda;
    const wadah = el("div");
    el("p", "Memuat riwayat...", wadah).className = "catatan";
    wadah.setAttribute("aria-busy", "true");

    const tunggu = simpanTerakhir ? Promise.resolve(simpanTerakhir).catch(() => {}) : Promise.resolve();
    tunggu.then(() => db.semua("examinations")).then(data => {
      if (!wadah.isConnected) return;
      wadah.textContent = "";
      wadah.removeAttribute("aria-busy");
      const daftar = (Array.isArray(data) ? data : []).slice()
        .sort((a, b) => (b.waktuSelesai || 0) - (a.waktuSelesai || 0));
      el("p", `${daftar.length} catatan ujian · penyimpanan: ${db.jenis}` +
        (db.jenis === "memori" ? " (riwayat tidak bertahan setelah halaman ditutup)" : ""),
        wadah).className = "catatan";
      if (!daftar.length) {
        el("p", "Belum ada riwayat ujian. Selesaikan satu sesi untuk mulai mencatat.", wadah);
        return;
      }
      daftar.forEach((r, idx) => {
        if (idx) el("hr", undefined, wadah);
        const k = r.konfigurasi || {};
        const baris = [];
        baris.push(formatWaktu(r.waktuSelesai));
        if (r.tipe) baris.push(r.tipe);
        baris.push(`konfigurasi ${k.status || "?"} (versi ${k.versi || "?"})`);
        if (r.kedaluwarsa) baris.push("waktu habis");
        el("p", baris.join(" · "), wadah).className = "catatan";
        const hasilR = Array.isArray(r.hasil) ? r.hasil : [];
        hasilR.forEach(h => {
          el("p", `${h.kategori}: ${h.skor}/${h.maks} (${persen(h.capai)}) — ambang ${h.teksAmbang} ${h.lulus ? "✅" : "❌"}`, wadah);
        });
        const jumlahSoal = Array.isArray(r.soal) ? r.soal.length
          : Array.isArray(r.pilihan) ? r.pilihan.length : 0;
        const terjawab = Array.isArray(r.pilihan)
          ? r.pilihan.filter(p => p !== null && p !== undefined).length : 0;
        el("p", `Dijawab ${terjawab} dari ${jumlahSoal} soal.`, wadah);

        const aksi = el("div", undefined, wadah);
        aksi.className = "aksi";
        const pesanUlang = el("div", undefined, wadah);
        el("button", "Hitung ulang", aksi).onclick = () => {
          pesanUlang.textContent = "";
          if (!Array.isArray(r.soal) || !r.konfigurasi || !r.konfigurasi.ambang || !Array.isArray(r.pilihan)) {
            el("p", "Data ujian tidak lengkap untuk dihitung ulang.", pesanUlang).className = "galat";
            return;
          }
          const ulang = hitungHasil(r.konfigurasi, r.soal, r.pilihan);
          const cocok = samaHasil(ulang, r.hasil);
          el("p", (cocok ? "Hasil hitung ulang cocok: " : "Hasil hitung ulang berbeda dari hasil tersimpan: ") +
            ringkasKeTeks(ulang), pesanUlang).className = cocok ? "info" : "galat";
        };
        el("button", "Hapus", aksi).onclick = () => {
          if (!confirm("Hapus catatan ujian ini?")) return;
          db.hapus("examinations", r.id).then(() => riwayat()).catch(() => {
            pesanUlang.textContent = "";
            el("p", "Gagal menghapus catatan ujian.", pesanUlang).className = "galat";
          });
        };
      });
    }).catch(() => {
      if (!wadah.isConnected) return;
      wadah.textContent = "";
      wadah.removeAttribute("aria-busy");
      el("p", "Riwayat tidak dapat dimuat dari penyimpanan browser.", wadah).className = "galat";
    });
  }

  // ---------- Jurnal kesalahan ----------

  function perbaruiJurnal(ujian) {
    return db.semua(journalMod.STORE).then(lama => {
      const { tersentuh } = journalMod.gabung(lama, ujian);
      return tersentuh.reduce((r, e) => r.then(() => db.tambah(journalMod.STORE, e)), Promise.resolve());
    });
  }

  function labelStatusJurnal(status) {
    if (status === "kosong") return "tidak dijawab";
    if (status === "sebagian") return "skor belum maksimal";
    if (status === "salah") return "jawaban salah";
    return "";
  }

  function labelOpsi(i) {
    return "ABCDEFGHIJ"[i] || String(i + 1);
  }

  function jurnal(pesan) {
    app.textContent = "";
    el("h2", "Jurnal kesalahan");
    if (pesan && pesan.sukses) el("p", pesan.sukses).className = "info";
    if (pesan && pesan.galat) el("p", pesan.galat).className = "galat";
    const nav = el("div");
    nav.className = "aksi";
    el("button", "Kembali", nav).onclick = beranda;
    const wadah = el("div");
    el("p", "Memuat jurnal...", wadah).className = "catatan";
    wadah.setAttribute("aria-busy", "true");

    const tunggu = simpanTerakhir ? Promise.resolve(simpanTerakhir).catch(() => {}) : Promise.resolve();
    tunggu.then(() => db.semua(journalMod.STORE)).then(data => {
      if (!wadah.isConnected) return;
      wadah.textContent = "";
      wadah.removeAttribute("aria-busy");
      const daftar = journalMod.urutkan(data);
      el("p", `${daftar.length} soal di jurnal · penyimpanan: ${db.jenis}` +
        (db.jenis === "memori" ? " (jurnal tidak bertahan setelah halaman ditutup)" : ""),
        wadah).className = "catatan";
      if (!daftar.length) {
        el("p", "Jurnal kesalahan kosong. Soal yang salah, tidak dijawab, atau belum " +
          "mencapai poin maksimal saat ujian akan tercatat di sini. Kamu juga bisa " +
          "menyimpan soal untuk ditinjau lewat menu Kelola soal.", wadah);
        return;
      }
      el("p", "Diurutkan dari yang paling sering salah. Soal dianggap kesalahan bila " +
        "skornya di bawah maksimum (termasuk kosong dan TKP di bawah bobot tertinggi).",
        wadah).className = "catatan";

      daftar.forEach((e, idx) => {
        const s = e.soal;
        if (idx) el("hr", undefined, wadah);
        const detail = [s.id || e.id, s.kategori];
        if (s.topik) detail.push(s.topik);
        if (s.subtopik) detail.push(s.subtopik);
        if (s.tingkat) detail.push(s.tingkat);
        detail.push(e.tinjauan === "sudah" ? "sudah ditinjau" : "belum ditinjau");
        el("p", detail.join(" · "), wadah).className = "catatan";

        if (e.jumlahSalah > 0) {
          const status = labelStatusJurnal(e.statusTerakhir);
          el("p", `Muncul ${e.jumlahSalah} kali · terakhir ${formatWaktu(e.waktuTerakhir)}` +
            (status ? ` · ${status}` : ""), wadah);
        } else {
          el("p", `Disimpan manual · ${formatWaktu(e.waktuTerakhir)}`, wadah);
        }
        el("p", s.soal, wadah);

        if (e.jumlahSalah > 0) {
          const p = e.pilihanTerakhir;
          const pilihTeks = p === null || p === undefined
            ? "(kosong)" : (s.opsi[p] || "(tidak valid)");
          el("p", `Jawabanmu terakhir: ${pilihTeks} (skor ${e.skorTerakhir}/${e.maksTerakhir})`, wadah);
        }
        if (s.kategori === "TKP") {
          const bobot = s.opsi.map((_, i) =>
            `${labelOpsi(i)} ${s.poin && s.poin[i] !== undefined ? s.poin[i] : "?"}`).join(" · ");
          el("p", `Bobot opsi: ${bobot}.`, wadah);
          el("p", `Opsi terbaik: ${opsiTerbaik(s).join(" / ")}.`, wadah);
        } else {
          const benar = s.jawaban;
          const teksBenar = s.opsi[benar] !== undefined ? `${labelOpsi(benar)}. ${s.opsi[benar]}` : "(tidak valid)";
          el("p", `Jawaban benar: ${teksBenar}`, wadah);
        }
        el("p", "Pembahasan: " + s.bahas, wadah);

        const form = el("div", undefined, wadah);
        form.className = "form";
        const ta = buatTextarea(e.catatan || "", 2);
        bungkusLabel(form, "Catatan pribadi", ta);
        const aksi = el("div", undefined, wadah);
        aksi.className = "aksi";

        el("button", e.tinjauan === "sudah" ? "Tandai belum ditinjau" : "Tandai sudah ditinjau", aksi)
          .onclick = () => {
            const sudah = e.tinjauan !== "sudah";
            const baru = journalMod.tandaiTinjauan(e, sudah);
            db.tambah(journalMod.STORE, baru).then(() => {
              jurnal({ sukses: sudah
                ? `Soal ${e.id} ditandai sudah ditinjau.`
                : `Soal ${e.id} dikembalikan ke belum ditinjau.` });
            }).catch(() => jurnal({ galat: "Gagal menyimpan status tinjauan." }));
          };
        el("button", "Simpan catatan", aksi).onclick = () => {
          const baru = journalMod.simpanCatatan(e, ta.value);
          db.tambah(journalMod.STORE, baru).then(() => {
            jurnal({ sukses: `Catatan untuk soal ${e.id} disimpan.` });
          }).catch(() => jurnal({ galat: "Gagal menyimpan catatan." }));
        };
        el("button", "Hapus dari jurnal", aksi).onclick = () => {
          if (!confirm(`Hapus soal ${e.id} dari jurnal?`)) return;
          db.hapus(journalMod.STORE, e.id).then(() => {
            jurnal({ sukses: `Soal ${e.id} dihapus dari jurnal.` });
          }).catch(() => jurnal({ galat: "Gagal menghapus dari jurnal." }));
        };
      });
    }).catch(() => {
      if (!wadah.isConnected) return;
      wadah.textContent = "";
      wadah.removeAttribute("aria-busy");
      el("p", "Jurnal kesalahan tidak dapat dimuat dari penyimpanan browser.", wadah).className = "galat";
    });
  }

  // ---------- Analitik ----------

  function formatKelompokAnalitik(label, g, ambang) {
    const rinci = `${g.maksimal} maksimal, ${g.sebagian} sebagian, ${g.salah} salah, ${g.kosong} kosong.`;
    if (g.cukup) {
      return `${label}: ${persen(g.capai)} (skor ${g.skor}/${g.maks}) · ${g.total} soal: ${rinci}`;
    }
    return `${label}: belum cukup (${g.total} soal; min. ${ambang}) · ` +
      `skor ${g.skor}/${g.maks}: ${rinci}`;
  }

  function tampilJenisAnalitik(induk, judul, dataJenis, jenis, ambang) {
    el("h3", judul, induk);
    if (dataJenis.jumlahSesi === 0) {
      el("p", jenis === "ujian"
        ? "Belum ada sesi simulasi ujian yang tercatat."
        : "Belum ada sesi latihan yang selesai.", induk);
      return;
    }
    el("p", `${dataJenis.jumlahSesi} sesi · ${dataJenis.jumlahSoal} percobaan soal. ` +
      (jenis === "ujian"
        ? "Hanya dari simulasi ujian (Riwayat ujian)."
        : "Hanya dari mode latihan; tidak digabung dengan simulasi ujian."), induk).className = "catatan";

    el("h4", "Akurasi per bagian", induk);
    dataJenis.bagian.forEach(g => {
      el("p", formatKelompokAnalitik(g.kategori, g, ambang.bagian), induk);
    });

    el("h4", "Akurasi per topik", induk);
    if (!dataJenis.topik.length) el("p", "Belum ada data topik.", induk);
    dataJenis.topik.forEach(g => {
      el("p", formatKelompokAnalitik(g.kunci, g, ambang.topik), induk);
    });
    const subtopikTerisi = dataJenis.subtopik.filter(g => g.subtopik !== analyticsMod.TANPA_SUBTOPIK);
    if (subtopikTerisi.length) {
      el("h5", "Subtopik", induk);
      subtopikTerisi.forEach(g => {
        el("p", formatKelompokAnalitik(g.kunci, g, ambang.topik), induk);
      });
    }

    el("h4", "Topik sering salah", induk);
    if (!dataJenis.seringSalah.length) {
      el("p", "Belum ada topik dengan jawaban di bawah skor maksimal.", induk);
    } else {
      dataJenis.seringSalah.slice(0, 5).forEach(g => {
        const akurasi = g.cukup
          ? ` · akurasi ${persen(g.capai)} (${g.total} soal)`
          : ` · belum cukup untuk persentase (${g.total} soal; min. ${ambang.topik})`;
        el("p", `${g.kunci} — ${g.tidakMaksimal} kali tidak maksimal, ` +
          `${g.poinHilang} poin hilang${akurasi}`, induk);
      });
      if (dataJenis.seringSalah.length > 5) {
        el("p", `Menampilkan 5 dari ${dataJenis.seringSalah.length} topik, ` +
          "diurutkan dari poin hilang terbanyak.", induk).className = "catatan";
      }
      el("p", "Poin hilang = total bobot maksimum topik dikurangi skor perolehan " +
        "(termasuk soal kosong dan TKP yang belum maksimal).", induk).className = "catatan";
    }

    el("h4", "Tren skor", induk);
    const tren = dataJenis.tren.slice(-10);
    el("p", `Menampilkan ${tren.length} dari ${dataJenis.tren.length} sesi terakhir ` +
      "(terlama → terbaru). Persentase per sesi adalah skor sesi itu sendiri dan bisa " +
      "naik-turun bila jumlah soalnya sedikit.", induk).className = "catatan";
    tren.forEach(t => {
      const baris = [
        t.waktu ? formatWaktu(t.waktu) : "waktu tidak tercatat",
        jenis === "ujian" ? "ujian" : "latihan",
        `total ${t.skor}/${t.maks} (${persen(t.capai)})`
      ];
      if (jenis === "ujian") {
        t.perKategori.forEach(k => {
          baris.push(`${k.kategori} ${k.skor}/${k.maks} (${persen(k.capai)})`);
        });
      } else if (t.pengaturan) {
        baris.push(`${t.pengaturan.kategori || "Semua kategori"} · ` +
          `${t.pengaturan.topik ? `topik ${t.pengaturan.topik}` : "semua topik"}`);
      } else {
        baris.push("pengaturan tidak tercatat");
      }
      el("p", baris.join(" · "), induk);
    });
  }

  function analitik() {
    app.textContent = "";
    el("h2", "Analitik");
    const nav = el("div");
    nav.className = "aksi";
    el("button", "Kembali", nav).onclick = beranda;
    const wadah = el("div");
    el("p", "Memuat analitik...", wadah).className = "catatan";
    wadah.setAttribute("aria-busy", "true");

    const tunggu = simpanTerakhir ? Promise.resolve(simpanTerakhir).catch(() => {}) : Promise.resolve();
    tunggu
      .then(() => Promise.all([
        db.semua("examinations"),
        db.semua(practiceMod.STORE)
      ]))
      .then(([ujian, latihan]) => {
        if (!wadah.isConnected) return;
        wadah.textContent = "";
        wadah.removeAttribute("aria-busy");
        const hasil = analyticsMod.hitung({ ujian, latihan }, { kategoriUrut: cfg.kategori });
        el("p", `${hasil.ujian.jumlahSesi} sesi simulasi ujian · ${hasil.latihan.jumlahSesi} sesi latihan · ` +
          `penyimpanan: ${db.jenis}` +
          (db.jenis === "memori" ? " (data tidak bertahan setelah halaman ditutup)" : ""),
          wadah).className = "catatan";
        if (!hasil.adaData) {
          el("p", "Belum ada data analitik. Selesaikan simulasi ujian atau mode latihan " +
            "untuk melihat ringkasan.", wadah);
          return;
        }
        const ambang = hasil.ambang;
        el("p", "Akurasi = total skor perolehan dibagi total skor maksimum (TWK/TIU setara " +
          "persentase jawaban benar; TKP setara persentase poin dari bobot tertinggi). " +
          `Persentase ditampilkan bila sampel minimal ${ambang.bagian} soal per bagian dan ` +
          `${ambang.topik} soal per topik; di bawah itu hanya jumlah yang ditampilkan.`,
          wadah).className = "catatan";
        el("p", "Simulasi ujian dan mode latihan dihitung terpisah dan tidak digabung. " +
          "Waktu respons rata-rata belum tersedia: " + hasil.waktuRespons.alasan,
          wadah).className = "catatan";

        tampilJenisAnalitik(wadah, "Simulasi ujian", hasil.ujian, "ujian", ambang);
        tampilJenisAnalitik(wadah, "Mode latihan", hasil.latihan, "latihan", ambang);
      })
      .catch(() => {
        if (!wadah.isConnected) return;
        wadah.textContent = "";
        wadah.removeAttribute("aria-busy");
        el("p", "Analitik tidak dapat dimuat dari penyimpanan browser.", wadah).className = "galat";
      });
  }

  // Melanjutkan sesi tersimpan setelah refresh. true bila tampilan sudah diganti.
  function lanjutkanSesi() {
    const data = sesi.muat();
    if (!data) return false;
    const peta = new Map(bank.map(s => [s.id, s]));
    const daftar = data.soalIds.map(id => peta.get(id));
    const cocok = daftar.every((s, i) => {
      if (!s) return false;
      const u = data.urutan[i];
      if (!Array.isArray(u) || u.length !== s.opsi.length) return false;
      const urut = u.slice().sort((a, b) => a - b);
      if (!urut.every((v, j) => v === j)) return false;
      const p = data.pilihan[i];
      return p === null || (Number.isInteger(p) && p >= 0 && p < s.opsi.length);
    });
    if (!cocok) {
      sesi.hapus();
      pesanBeranda = "Sesi tersimpan tidak cocok dengan bank soal saat ini, jadi diabaikan.";
      return false;
    }

    konfigurasi = data.konfigurasi;
    soal = daftar;
    urutan = data.urutan;
    pilihan = data.pilihan;
    ragu = data.ragu;
    no = data.no;
    selesaiPada = data.selesaiPada;
    clearInterval(timer);
    sisa = hitungSisa(selesaiPada);
    if (sisa > 0) {
      timer = setInterval(hitung, 1000);
      tampil();
    } else {
      timer = null;
      selesai({ kedaluwarsa: true });
    }
    return true;
  }

  // ---------- Kelola bank soal ----------

  function buatSelect(opsi, nilai) {
    const s = document.createElement("select");
    opsi.forEach(([val, teks]) => {
      const o = document.createElement("option");
      o.value = val;
      o.textContent = teks;
      if (val === nilai) o.selected = true;
      s.appendChild(o);
    });
    return s;
  }

  function buatInput(type, nilai, placeholder) {
    const i = document.createElement("input");
    i.type = type;
    i.value = nilai === undefined || nilai === null ? "" : nilai;
    if (placeholder) i.placeholder = placeholder;
    return i;
  }

  function buatTextarea(nilai, rows = 3) {
    const t = document.createElement("textarea");
    t.rows = rows;
    t.value = nilai || "";
    return t;
  }

  function bungkusLabel(induk, teks, kontrol) {
    const l = document.createElement("label");
    const s = document.createElement("span");
    s.textContent = teks;
    l.appendChild(s);
    l.appendChild(kontrol);
    induk.appendChild(l);
    return kontrol;
  }

  function kelolaSoal(info) {
    app.textContent = "";
    el("h2", "Kelola bank soal");
    if (info && info.sukses) el("p", info.sukses).className = "info";
    if (info && info.galat) {
      el("p", "Operasi ditolak:").className = "galat";
      (Array.isArray(info.galat) ? info.galat : [info.galat]).forEach(g => {
        el("p", "- " + g).className = "galat";
      });
    }
    el("p", `${bank.length} soal aktif (${seed.length} bawaan, ${custom.length} tambahan).`);

    const navAtas = el("div");
    navAtas.className = "aksi";
    el("button", "Tambah soal", navAtas).onclick = () => formSoal(null);
    el("button", "Kembali", navAtas).onclick = beranda;

    el("h3", "Impor / ekspor");
    el("p", "File JSON format skd-bank versi 1 memuat seluruh bank aktif. " +
      "Mode gabung menolak ID yang sudah dipakai; mode ganti mengganti seluruh bank tambahan.").className = "catatan";

    const mode = el("div");
    const opsiMode = [
      ["gabung", "Gabung (tolak jika ID bentrok dengan bank sekarang)"],
      ["ganti", "Ganti bank tambahan (soal bawaan ber-ID sama akan tertimpa)"]
    ];
    const radios = opsiMode.map(([nilai, teks]) => {
      const l = document.createElement("label");
      l.className = "pilihan";
      const r = document.createElement("input");
      r.type = "radio";
      r.name = "mode-impor";
      r.value = nilai;
      r.checked = nilai === "gabung";
      l.append(r, " " + teks);
      mode.appendChild(l);
      return r;
    });

    const aksiImpor = el("div");
    aksiImpor.className = "aksi";
    el("button", "Ekspor bank (JSON)", aksiImpor).onclick = eksporBank;
    const labelFile = document.createElement("label");
    labelFile.className = "unggah";
    labelFile.append("Impor dari file JSON: ");
    const inputFile = document.createElement("input");
    inputFile.type = "file";
    inputFile.accept = ".json,application/json";
    labelFile.appendChild(inputFile);
    aksiImpor.appendChild(labelFile);
    inputFile.onchange = () => {
      const file = inputFile.files && inputFile.files[0];
      if (!file) return;
      const modeDipilih = radios.find(r => r.checked).value;
      bacaFile(file, teks => {
        if (teks === null) kelolaSoal({ galat: ["File tidak dapat dibaca."] });
        else prosesImpor(teks, modeDipilih);
      });
    };

    el("h3", "Daftar soal");
    const idCustom = new Set(custom.map(s => s.id));
    const idSeed = new Set(seed.map(s => s.id));
    bank.forEach(q => {
      const asal = idCustom.has(q.id)
        ? (idSeed.has(q.id) ? "ubah bawaan" : "tambahan")
        : "bawaan";
      const detail = [q.id, q.kategori];
      if (q.topik) detail.push(q.topik);
      if (q.subtopik) detail.push(q.subtopik);
      if (q.tingkat) detail.push(q.tingkat);
      detail.push(asal);
      el("p", detail.join(" · ")).className = "catatan";
      el("p", q.soal.length > 100 ? q.soal.slice(0, 100) + "…" : q.soal);
      const aksi = el("div");
      aksi.className = "aksi";
      el("button", "Ubah", aksi).onclick = () => formSoal(q);
      el("button", "Simpan ke jurnal", aksi).onclick = event => {
        const tombol = event.currentTarget;
        tombol.disabled = true;
        tombol.textContent = "Menyimpan...";
        db.ambil(journalMod.STORE, q.id).then(ada => {
          if (ada) {
            kelolaSoal({ sukses: `Soal ${q.id} sudah ada di jurnal kesalahan.` });
            return;
          }
          return db.tambah(journalMod.STORE, journalMod.entriManual(q)).then(() => {
            kelolaSoal({ sukses: `Soal ${q.id} disimpan ke jurnal kesalahan.` });
          });
        }).catch(() => {
          kelolaSoal({ galat: ["Gagal menyimpan soal ke jurnal kesalahan."] });
        });
      };
      if (idCustom.has(q.id)) {
        el("button", "Hapus", aksi).onclick = () => {
          if (!confirm(`Hapus soal ${q.id}?`)) return;
          const baru = custom.filter(s => s.id !== q.id);
          if (!bankMod.simpanTambahan(baru)) {
            kelolaSoal({ galat: ["Gagal menyimpan perubahan ke penyimpanan browser."] });
            return;
          }
          muatUlangBank();
          kelolaSoal({ sukses: `Soal ${q.id} dihapus.` });
        };
      }
    });
  }

  function bacaFile(file, selesai) {
    if (file.text) {
      file.text().then(selesai).catch(() => selesai(null));
      return;
    }
    const r = new FileReader();
    r.onload = () => selesai(String(r.result));
    r.onerror = () => selesai(null);
    r.readAsText(file);
  }

  function eksporBank() {
    const data = bankMod.buatEkspor(bank);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bank-soal-skd.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function prosesImpor(teks, mode) {
    const baca = bankMod.bacaImporTeks(teks, cfg.kategori);
    if (!baca.ok) {
      kelolaSoal({ galat: baca.galat });
      return;
    }
    let baru;
    if (mode === "ganti") {
      baru = bankMod.tambahanUntukGanti(baca.soal, seed);
    } else {
      const bentrok = bankMod.cekBentrok(baca.soal, bank);
      if (bentrok.length) {
        kelolaSoal({ galat: bentrok });
        return;
      }
      baru = custom.concat(baca.soal);
    }
    if (!bankMod.simpanTambahan(baru)) {
      kelolaSoal({ galat: ["Gagal menyimpan ke penyimpanan browser."] });
      return;
    }
    muatUlangBank();
    kelolaSoal({ sukses: `Berhasil mengimpor ${baca.soal.length} soal (mode ${mode}).` });
  }

  function formSoal(existing) {
    app.textContent = "";
    el("h2", existing ? "Ubah soal" : "Tambah soal");
    const wadah = el("div");
    wadah.className = "form";

    const selKategori = buatSelect(
      cfg.kategori.map(k => [k, k]),
      existing ? existing.kategori : "TWK"
    );
    bungkusLabel(wadah, "Kategori", selKategori);

    const inId = buatInput("text", existing ? existing.id : "", existing ? "" : "Kosongkan untuk otomatis");
    if (existing) inId.disabled = true;
    bungkusLabel(wadah, "ID", inId);

    const inTopik = buatInput("text", existing && existing.topik ? existing.topik : "", "Opsional");
    bungkusLabel(wadah, "Topik", inTopik);
    const inSubtopik = buatInput("text", existing && existing.subtopik ? existing.subtopik : "", "Opsional");
    bungkusLabel(wadah, "Subtopik", inSubtopik);
    const selTingkat = buatSelect(
      [["", "—"], ["mudah", "mudah"], ["sedang", "sedang"], ["sulit", "sulit"]],
      existing && existing.tingkat ? existing.tingkat : ""
    );
    bungkusLabel(wadah, "Tingkat kesulitan", selTingkat);
    const inSumber = buatInput("text", existing && existing.sumber ? existing.sumber : "", "Opsional");
    bungkusLabel(wadah, "Sumber / referensi", inSumber);

    const taSoal = buatTextarea(existing ? existing.soal : "", 3);
    bungkusLabel(wadah, "Teks soal", taSoal);

    const huruf = "ABCDE".split("");
    const opsiInput = huruf.map((h, i) => {
      const nilai = existing && existing.opsi[i] !== undefined ? existing.opsi[i] : "";
      return bungkusLabel(wadah, "Opsi " + h, buatInput("text", nilai, "Opsi " + h));
    });

    const blokJawaban = document.createElement("div");
    wadah.appendChild(blokJawaban);
    const selJawaban = buatSelect(
      huruf.map((h, i) => [String(i), h]),
      existing && existing.jawaban !== undefined ? String(existing.jawaban) : "0"
    );
    bungkusLabel(blokJawaban, "Jawaban benar", selJawaban);

    const blokPoin = document.createElement("div");
    wadah.appendChild(blokPoin);
    const poinInput = huruf.map((h, i) => {
      const nilai = existing && existing.poin && existing.poin[i] !== undefined ? existing.poin[i] : 3;
      const inp = buatInput("number", nilai);
      inp.min = "1";
      inp.max = "5";
      inp.step = "1";
      return bungkusLabel(blokPoin, "Poin opsi " + h + " (1-5)", inp);
    });

    function aturJenis() {
      const tkp = selKategori.value === "TKP";
      blokJawaban.hidden = tkp;
      blokPoin.hidden = !tkp;
    }
    selKategori.onchange = aturJenis;

    const taBahas = buatTextarea(existing ? existing.bahas : "", 3);
    bungkusLabel(wadah, "Pembahasan", taBahas);

    const kotakGalat = el("div");
    function tampilGalat(daftar) {
      kotakGalat.textContent = "";
      daftar.forEach(g => {
        el("p", "- " + g, kotakGalat).className = "galat";
      });
    }

    const aksi = el("div");
    aksi.className = "aksi";
    const tombolSimpan = el("button", "Simpan", aksi);
    const tombolBatal = el("button", "Batal", aksi);
    tombolBatal.onclick = () => kelolaSoal();

    tombolSimpan.onclick = () => {
      kotakGalat.textContent = "";
      const kategori = selKategori.value;
      const sekarang = new Date().toISOString();
      const soalBaru = {
        kategori,
        soal: taSoal.value.trim(),
        opsi: opsiInput.map(i => i.value.trim()),
        bahas: taBahas.value.trim()
      };
      if (inTopik.value.trim()) soalBaru.topik = inTopik.value.trim();
      if (inSubtopik.value.trim()) soalBaru.subtopik = inSubtopik.value.trim();
      if (selTingkat.value) soalBaru.tingkat = selTingkat.value;
      if (inSumber.value.trim()) soalBaru.sumber = inSumber.value.trim();
      if (kategori === "TKP") {
        soalBaru.poin = poinInput.map(i => Number(i.value));
      } else {
        soalBaru.jawaban = Number(selJawaban.value);
      }

      if (existing) {
        soalBaru.id = existing.id;
        soalBaru.dibuat = existing.dibuat || sekarang;
        soalBaru.diubah = sekarang;
      } else {
        const idTerpakai = new Set(bank.map(s => s.id).concat(custom.map(s => s.id)));
        let id = inId.value.trim();
        if (!id) id = bankMod.buatIdBaru(kategori, idTerpakai);
        else if (idTerpakai.has(id)) {
          tampilGalat(["ID sudah dipakai: " + id]);
          return;
        }
        soalBaru.id = id;
        soalBaru.dibuat = sekarang;
        soalBaru.diubah = sekarang;
      }

      const cek = bankMod.validasiSoalImpor([soalBaru], cfg.kategori);
      if (!cek.ok) {
        tampilGalat(cek.galat);
        return;
      }
      const baru = custom.filter(s => s.id !== soalBaru.id).concat(cek.soal[0]);
      if (!bankMod.simpanTambahan(baru)) {
        tampilGalat(["Gagal menyimpan ke penyimpanan browser."]);
        return;
      }
      muatUlangBank();
      kelolaSoal({ sukses: `Soal ${cek.soal[0].id} tersimpan.` });
    };

    aturJenis();
  }

  // ---------- Inisialisasi ----------

  muatUlangBank();
  if (!lanjutkanSesi()) beranda();
})();
