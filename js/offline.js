// Pendaftaran Service Worker dan indikator status offline/pembaruan.
// Di file:// atau browser tanpa Service Worker modul ini tidak mendaftarkan
// apa pun; aplikasi tetap berjalan karena semua aset berupa file lokal.
(function (global) {
  "use strict";
  const SKD = (global.SKD = global.SKD || {});

  const PESAN = {
    offline: "Kamu sedang offline. Aplikasi tetap berjalan dari cache lokal.",
    siap: "Mode offline siap: aset aplikasi tersimpan di cache.",
    pembaruan: "Versi baru aplikasi tersedia.",
    tombolMuatUlang: "Muat ulang untuk pembaruan",
    gagalDaftar: "Mode offline belum aktif di peramban ini; aplikasi tetap berjalan dari file lokal."
  };

  function ambilWadah() {
    return typeof document !== "undefined" ? document.getElementById("status-offline") : null;
  }

  function tulisStatus(teks, jenis) {
    const w = ambilWadah();
    if (!w) return;
    w.textContent = teks || "";
    w.className = "status" + (jenis ? " " + jenis : "");
  }

  function tampilPembaruan(pekerja) {
    const w = ambilWadah();
    if (!w) return;
    w.textContent = "";
    w.className = "status";
    const span = document.createElement("span");
    span.textContent = PESAN.pembaruan + " ";
    w.appendChild(span);
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = PESAN.tombolMuatUlang;
    b.onclick = () => {
      b.disabled = true;
      pekerja.postMessage({ type: "SKIP_WAITING" });
    };
    w.appendChild(b);
  }

  function daftar(env = {}) {
    const win = env.window || (typeof window !== "undefined" ? window : null);
    if (!win) return null;
    const nav = win.navigator || {};
    const tulis = env.tulis || tulisStatus;

    const perbaruiOnline = () => {
      if (nav.onLine === false) tulis(PESAN.offline, "offline");
      else tulis("", "");
    };
    if (typeof win.addEventListener === "function") {
      win.addEventListener("online", perbaruiOnline);
      win.addEventListener("offline", perbaruiOnline);
    }
    perbaruiOnline();

    const lokasi = win.location || {};
    const protokolAman = lokasi.protocol === "https:" || lokasi.protocol === "http:";
    if (!("serviceWorker" in nav) || !protokolAman) return null;

    const sw = nav.serviceWorker;
    const adaPengendaliAwal = !!sw.controller;
    let sudahMuatUlang = false;
    if (typeof sw.addEventListener === "function") {
      sw.addEventListener("controllerchange", () => {
        if (!adaPengendaliAwal || sudahMuatUlang) return;
        sudahMuatUlang = true;
        if (typeof lokasi.reload === "function") lokasi.reload();
      });
    }

    let pekerjaMenunggu = null;
    const tampilSiap = () => {
      if (!pekerjaMenunggu) tulis(PESAN.siap, "");
    };
    const tampilAdaPembaruan = pekerja => {
      pekerjaMenunggu = pekerja;
      tampilPembaruan(pekerja);
    };
    const pantau = pekerja => {
      if (!pekerja || typeof pekerja.addEventListener !== "function") return;
      const cek = () => {
        if (pekerja.state === "installed") {
          if (adaPengendaliAwal) tampilAdaPembaruan(pekerja);
          else tampilSiap();
        } else if (pekerja.state === "activated" && !adaPengendaliAwal) {
          tampilSiap();
        }
      };
      pekerja.addEventListener("statechange", cek);
      cek();
    };

    const janji = sw.register(env.url || "sw.js");
    if (!janji || typeof janji.then !== "function") return janji;
    return janji.then(reg => {
      if (!reg) return;
      if (reg.waiting && adaPengendaliAwal) tampilAdaPembaruan(reg.waiting);
      if (reg.installing) pantau(reg.installing);
      else if (reg.active && !adaPengendaliAwal) tampilSiap();
      if (typeof reg.addEventListener === "function") {
        reg.addEventListener("updatefound", () => pantau(reg.installing));
      }
      if (typeof reg.update === "function") {
        Promise.resolve(reg.update()).catch(() => {});
      }
    }).catch(() => {
      if (nav.onLine === false) return;
      tulis(PESAN.gagalDaftar, "");
    });
  }

  SKD.offline = { PESAN, daftar };

  if (typeof module !== "undefined" && module.exports) module.exports = SKD;

  if (typeof document !== "undefined" && typeof window !== "undefined") {
    const mulai = () => daftar();
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mulai);
    else mulai();
  }
})(typeof window !== "undefined" ? window : globalThis);
