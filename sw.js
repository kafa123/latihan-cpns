// Service Worker: cache app shell agar aplikasi tetap bisa dibuka offline
// setelah pemuatan pertama lewat http/https/localhost. Di file:// Service Worker
// tidak dipakai, tetapi aplikasi tetap jalan karena semua aset lokal.
"use strict";

const VERSI_CACHE = "skd-shell-v6";
const ASET = [
  "./",
  "./index.html",
  "./css/style.css",
  "./soal.js",
  "./js/config.js",
  "./js/timer.js",
  "./js/questions.js",
  "./js/tryout.js",
  "./js/scoring.js",
  "./js/session.js",
  "./js/bank.js",
  "./js/db.js",
  "./js/journal.js",
  "./js/practice.js",
  "./js/analytics.js",
  "./js/app.js",
  "./js/offline.js"
];

// Prainstal seluruh aset shell. Pembaruan menunggu sampai halaman mengirim
// pesan SKIP_WAITING agar pengguna bisa memilih memuat ulang.
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(VERSI_CACHE).then(cache => cache.addAll(ASET))
  );
});

// Hapus cache versi lama saat versi baru aktif, lalu ambil kendali klien.
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(kunci => Promise.all(
        kunci.filter(k => k !== VERSI_CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", event => {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // jangan sentuh/cache sumber lintas asal

  event.respondWith((async () => {
    const cache = await caches.open(VERSI_CACHE);
    const tersimpan = await cache.match(req, { ignoreSearch: req.mode === "navigate" });
    if (tersimpan) return tersimpan;
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === "basic") cache.put(req, res.clone());
      return res;
    } catch (e) {
      if (req.mode === "navigate") {
        const shell = await cache.match("./index.html");
        if (shell) return shell;
      }
      throw e;
    }
  })());
});
