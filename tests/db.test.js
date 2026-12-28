// Uji lapisan penyimpanan: IndexedDB (dengan tiruan), fallback localStorage, memori.
// Jalankan: node tests/db.test.js
"use strict";

const assert = require("assert");

require("../js/db.js");
const SKD = globalThis.SKD;
const dbMod = SKD.db;

let lulus = 0;
let gagal = 0;
const daftarUji = [];
function uji(nama, fn) {
  daftarUji.push([nama, fn]);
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

// Tiruan kecil IndexedDB yang cukup untuk js/db.js.
function idbPalsu() {
  const toko = {};
  const db = {
    objectStoreNames: { contains: n => n in toko },
    createObjectStore(n, opt) {
      toko[n] = { keyPath: opt.keyPath, data: new Map() };
      return {};
    },
    transaction(n) {
      const tx = {};
      const antrean = [];
      let terjadwal = false;
      function jadwalkan() {
        if (terjadwal) return;
        terjadwal = true;
        setTimeout(() => {
          for (const aksi of antrean) aksi();
          antrean.length = 0;
          if (tx.oncomplete) tx.oncomplete();
        }, 0);
      }
      tx.objectStore = () => ({
        put(v) {
          const r = { result: v };
          antrean.push(() => { toko[n].data.set(v[toko[n].keyPath], v); });
          jadwalkan();
          return r;
        },
        getAll() {
          const r = {};
          antrean.push(() => { r.result = [...toko[n].data.values()]; });
          jadwalkan();
          return r;
        },
        get(k) {
          const r = {};
          antrean.push(() => { r.result = toko[n].data.get(k); });
          jadwalkan();
          return r;
        },
        delete(k) {
          const r = { result: undefined };
          antrean.push(() => { toko[n].data.delete(k); });
          jadwalkan();
          return r;
        }
      });
      return tx;
    }
  };

  return {
    toko,
    open() {
      const req = {};
      setTimeout(() => {
        req.result = db;
        if (req.onupgradeneeded) req.onupgradeneeded();
        if (req.onsuccess) req.onsuccess();
      }, 0);
      return req;
    }
  };
}

// --- localStorage fallback ---

uji("buatLokal: tambah, semua, ambil, ganti, hapus", async () => {
  const st = penyimpananPalsu();
  const db = dbMod.buatLokal(st);
  assert.strictEqual(db.jenis, "localstorage");
  await db.tambah("examinations", { id: "a", skor: 1 });
  await db.tambah("examinations", { id: "b", skor: 2 });
  await db.tambah("examinations", { id: "a", skor: 3 });
  const semua = await db.semua("examinations");
  assert.strictEqual(semua.length, 2);
  assert.deepStrictEqual(semua.find(x => x.id === "a"), { id: "a", skor: 3 });
  assert.deepStrictEqual(await db.ambil("examinations", "b"), { id: "b", skor: 2 });
  assert.strictEqual(await db.ambil("examinations", "tidak-ada"), null);
  await db.hapus("examinations", "a");
  assert.deepStrictEqual((await db.semua("examinations")).map(x => x.id), ["b"]);
  assert.ok(st.getItem("skd-db-examinations"));
});

uji("buatLokal: kunci default 'kunci' bila data tanpa id", async () => {
  const st = penyimpananPalsu();
  const db = dbMod.buatLokal(st);
  await db.tambah("settings", { kunci: "tema", nilai: "gelap" });
  await db.tambah("settings", { kunci: "tema", nilai: "terang" });
  const semua = await db.semua("settings");
  assert.strictEqual(semua.length, 1);
  assert.strictEqual(semua[0].nilai, "terang");
  assert.strictEqual((await db.ambil("settings", "tema")).nilai, "terang");
});

uji("buatLokal: JSON rusak / bukan array dianggap kosong", async () => {
  const st = penyimpananPalsu();
  const db = dbMod.buatLokal(st);
  st.setItem("skd-db-examinations", "{rusak");
  assert.deepStrictEqual(await db.semua("examinations"), []);
  st.setItem("skd-db-examinations", '{"bukan":"array"}');
  assert.deepStrictEqual(await db.semua("examinations"), []);
});

uji("buatLokal: gagal menulis membuat promise ditolak", async () => {
  const st = {
    getItem: () => null,
    setItem() { throw new Error("penuh"); },
    removeItem() {}
  };
  const db = dbMod.buatLokal(st);
  await assert.rejects(() => db.tambah("examinations", { id: "x" }), /penuh/);
});

// --- memori ---

uji("buatMemori: CRUD dan isolasi salinan", async () => {
  const db = dbMod.buatMemori();
  assert.strictEqual(db.jenis, "memori");
  const asli = { id: "m1", soal: [{ id: "TWK-001" }] };
  await db.tambah("examinations", asli);
  asli.soal.push({ id: "diubah-luar" });
  const baca = await db.semua("examinations");
  assert.strictEqual(baca[0].soal.length, 1);
  baca[0].soal[0].id = "diubah-pembaca";
  assert.strictEqual((await db.ambil("examinations", "m1")).soal[0].id, "TWK-001");
  await db.tambah("examinations", { id: "m2" });
  await db.hapus("examinations", "m1");
  assert.deepStrictEqual((await db.semua("examinations")).map(x => x.id), ["m2"]);
});

// --- facade / fallback ---

uji("facade: tanpa idb dan ada storage -> localstorage", async () => {
  const st = penyimpananPalsu();
  const db = dbMod.buatFacade(null, st);
  assert.strictEqual(db.jenis, "localstorage");
  await db.tambah("examinations", { id: "f1" });
  assert.ok(st.getItem("skd-db-examinations"));
});

uji("facade: tanpa idb dan tanpa storage -> memori", async () => {
  const db = dbMod.buatFacade(null, null);
  assert.strictEqual(db.jenis, "memori");
  await db.tambah("mistakes", { id: "k1" });
  assert.strictEqual((await db.ambil("mistakes", "k1")).id, "k1");
});

uji("facade: idb.open melempar sinkron -> fallback ke localstorage", async () => {
  const st = penyimpananPalsu();
  const idbRusak = { open() { throw new Error("diblokir"); } };
  const db = dbMod.buatFacade(idbRusak, st);
  assert.strictEqual(db.jenis, "indexeddb");
  await db.tambah("examinations", { id: "g1" });
  assert.strictEqual(db.jenis, "localstorage");
  assert.ok(st.getItem("skd-db-examinations"));
  assert.strictEqual((await db.ambil("examinations", "g1")).id, "g1");
});

uji("facade: idb.open gagal asinkron -> fallback ke memori bila tanpa storage", async () => {
  const req = {};
  const idbGagal = {
    open() {
      setTimeout(() => { if (req.onerror) req.onerror(); }, 0);
      return req;
    }
  };
  const db = dbMod.buatFacade(idbGagal, null);
  await db.tambah("examinations", { id: "h1" });
  assert.strictEqual(db.jenis, "memori");
  assert.strictEqual((await db.ambil("examinations", "h1")).id, "h1");
});

uji("facade: IndexedDB tiruan membuat 4 toko dan CRUD berjalan", async () => {
  const idb = idbPalsu();
  const db = dbMod.buatFacade(idb, penyimpananPalsu());
  assert.strictEqual(db.jenis, "indexeddb");
  await db.tambah("examinations", { id: "i1", nilai: 10 });
  await db.tambah("examinations", { id: "i2", nilai: 20 });
  await db.tambah("examinations", { id: "i1", nilai: 30 });
  assert.deepStrictEqual(Object.keys(idb.toko).sort(),
    ["examinations", "mistakes", "practiceSessions", "settings"]);
  assert.strictEqual(idb.toko.settings.keyPath, "kunci");
  assert.strictEqual(idb.toko.examinations.keyPath, "id");
  const semua = await db.semua("examinations");
  assert.strictEqual(semua.length, 2);
  assert.strictEqual((await db.ambil("examinations", "i1")).nilai, 30);
  assert.strictEqual(await db.ambil("examinations", "tidak-ada"), null);
  await db.hapus("examinations", "i1");
  assert.deepStrictEqual((await db.semua("examinations")).map(x => x.id), ["i2"]);
  assert.strictEqual(db.jenis, "indexeddb");
});

(async () => {
  for (const [nama, fn] of daftarUji) {
    try {
      await fn();
      lulus++;
    } catch (e) {
      gagal++;
      console.log("GAGAL: " + nama + "\n  " + (e && e.stack ? e.stack : e));
    }
  }
  console.log(`\n${lulus} lulus, ${gagal} gagal`);
  process.exit(gagal === 0 ? 0 : 1);
})();
