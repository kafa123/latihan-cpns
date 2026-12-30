// Uji pendaftaran Service Worker dan cakupan cache shell. Jalankan: node tests/offline.test.js
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");

require("../js/offline.js");
const o = globalThis.SKD.offline;

let lulus = 0;
let gagal = 0;
async function uji(nama, fn) {
  try {
    await fn();
    lulus++;
  } catch (e) {
    gagal++;
    console.log("GAGAL: " + nama + "\n  " + (e && e.stack ? e.stack : e));
  }
}

function tungguMikro() {
  return new Promise(r => setImmediate(r));
}

function pekerjaPalsu(state) {
  const pendengar = {};
  return {
    state,
    pesan: [],
    addEventListener(nama, fn) {
      pendengar[nama] = (pendengar[nama] || []).concat(fn);
    },
    postMessage(m) {
      this.pesan.push(m);
    },
    ubah(baru) {
      this.state = baru;
      (pendengar.statechange || []).forEach(fn => fn());
    }
  };
}

function registrasiPalsu({ installing = null, waiting = null, active = null } = {}) {
  const pendengar = {};
  return {
    installing,
    waiting,
    active,
    addEventListener(nama, fn) {
      pendengar[nama] = (pendengar[nama] || []).concat(fn);
    },
    update() {
      return Promise.resolve();
    },
    picuUpdatefound() {
      (pendengar.updatefound || []).forEach(fn => fn());
    }
  };
}

function swPalsu(register, controller = null) {
  const pendengar = {};
  return {
    controller,
    register,
    addEventListener(nama, fn) {
      pendengar[nama] = (pendengar[nama] || []).concat(fn);
    },
    picu(nama) {
      (pendengar[nama] || []).forEach(fn => fn());
    }
  };
}

function jendelaPalsu({ protokol = "http:", serviceWorker, onLine = true } = {}) {
  const pendengar = {};
  const win = {
    reload: 0,
    navigator: { onLine },
    location: {
      protocol: protokol,
      reload: () => { win.reload++; }
    },
    addEventListener(nama, fn) {
      pendengar[nama] = (pendengar[nama] || []).concat(fn);
    },
    picu(nama) {
      (pendengar[nama] || []).forEach(fn => fn());
    }
  };
  if (serviceWorker) win.navigator.serviceWorker = serviceWorker;
  return win;
}

// --- cakupan cache shell ---

async function main() {

await uji("sw.js: daftar cache mencakup semua script dan stylesheet di index.html", () => {
  const root = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  const mAset = sw.match(/const ASET = \[([\s\S]*?)\];/);
  assert.ok(mAset, "ASET harus didefinisikan di sw.js");
  const aset = [...mAset[1].matchAll(/"([^"]+)"/g)].map(m => m[1]);
  assert.ok(aset.length >= 10);
  aset.forEach(a => assert.ok(a.startsWith("./"), `aset harus relatif: ${a}`));
  assert.ok(aset.includes("./"));
  assert.ok(aset.includes("./index.html"));

  const rujukan = [];
  [...html.matchAll(/<script\s+src="([^"]+)"/g)].forEach(m => rujukan.push(m[1]));
  [...html.matchAll(/<link[^>]+href="([^"]+)"/g)].forEach(m => rujukan.push(m[1]));
  assert.ok(rujukan.length >= 12);
  rujukan.forEach(r => {
    const kunci = "./" + r.replace(/^\.\//, "");
    assert.ok(aset.includes(kunci), `aset tidak ada di cache SW: ${kunci}`);
  });
  assert.ok(sw.includes("skd-shell-v"), "versi cache harus eksplisit");
  assert.match(sw, /const VERSI_CACHE = "skd-shell-v\d+"/);
});

await uji("sw.js: berversi, membersihkan cache lama, dan tidak menangani non-GET/lintas asal", () => {
  const sw = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8");
  assert.ok(sw.includes("caches.keys()"));
  assert.ok(sw.includes("caches.delete"));
  assert.ok(sw.includes("self.clients.claim()"));
  assert.ok(sw.includes("self.skipWaiting()"));
  assert.ok(sw.includes('data.type === "SKIP_WAITING"'));
  assert.ok(sw.includes('req.method !== "GET"'));
  assert.ok(sw.includes("url.origin !== self.location.origin"));
  assert.ok(sw.includes('req.mode === "navigate"'));
  assert.ok(sw.includes('cache.match("./index.html")'));
});

await uji("index.html: punya wadah status offline dan memuat js/offline.js", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.ok(html.includes('id="status-offline"'));
  assert.ok(html.includes('role="status"'));
  assert.ok(html.includes('aria-live="polite"'));
  assert.ok(/<script\s+src="js\/offline\.js"><\/script>/.test(html));
});

// --- perilaku pendaftaran ---

await uji("daftar: tanpa jendela atau tanpa Service Worker tidak melakukan apa pun", () => {
  assert.strictEqual(o.daftar({}), null);
  assert.strictEqual(o.daftar({ window: null }), null);
  const win = jendelaPalsu({ protokol: "http:" });
  const catatan = [];
  assert.strictEqual(o.daftar({ window: win, tulis: (t, j) => catatan.push([t, j]) }), null);
  assert.deepStrictEqual(catatan, [["", ""]]);
});

await uji("daftar: di file:// tidak mendaftarkan Service Worker", () => {
  let dipanggil = false;
  const sw = swPalsu(() => { dipanggil = true; return Promise.resolve(null); });
  const win = jendelaPalsu({ protokol: "file:", serviceWorker: sw });
  const catatan = [];
  assert.strictEqual(o.daftar({ window: win, tulis: (t, j) => catatan.push([t, j]) }), null);
  assert.strictEqual(dipanggil, false);
  assert.deepStrictEqual(catatan, [["", ""]]);
});

await uji("daftar: status online/offline mengikuti event jendela", () => {
  const win = jendelaPalsu({ protokol: "file:" });
  const catatan = [];
  const tulis = (t, j) => catatan.push([t, j]);
  o.daftar({ window: win, tulis });
  assert.deepStrictEqual(catatan.pop(), ["", ""]);
  win.navigator.onLine = false;
  win.picu("offline");
  assert.deepStrictEqual(catatan.pop(), [o.PESAN.offline, "offline"]);
  win.navigator.onLine = true;
  win.picu("online");
  assert.deepStrictEqual(catatan.pop(), ["", ""]);
});

await uji("daftar: http mendaftarkan sw.js dan menampilkan siap setelah instal pertama", async () => {
  const daftarUrl = [];
  const p = pekerjaPalsu("installing");
  const reg = registrasiPalsu({ installing: p });
  const sw = swPalsu(url => {
    daftarUrl.push(url);
    return Promise.resolve(reg);
  });
  const win = jendelaPalsu({ protokol: "http:", serviceWorker: sw });
  const catatan = [];
  const hasil = o.daftar({ window: win, tulis: (t, j) => catatan.push([t, j]) });
  assert.ok(hasil && typeof hasil.then === "function");
  await tungguMikro();
  assert.deepStrictEqual(daftarUrl, ["sw.js"]);
  assert.deepStrictEqual(catatan[catatan.length - 1], ["", ""]);

  p.ubah("installed");
  assert.deepStrictEqual(catatan[catatan.length - 1], [o.PESAN.siap, ""]);

  // Tanpa pengendali awal, controllerchange (klaim pertama) tidak memuat ulang halaman.
  sw.picu("controllerchange");
  assert.strictEqual(win.reload, 0);
});

await uji("daftar: env.url dipakai dan reg aktif tanpa installing menampilkan siap", async () => {
  const daftarUrl = [];
  const reg = registrasiPalsu({ active: pekerjaPalsu("activated") });
  const sw = swPalsu(url => {
    daftarUrl.push(url);
    return Promise.resolve(reg);
  });
  const win = jendelaPalsu({ protokol: "https:", serviceWorker: sw });
  const catatan = [];
  o.daftar({ window: win, url: "sw-kustom.js", tulis: (t, j) => catatan.push([t, j]) });
  await tungguMikro();
  assert.deepStrictEqual(daftarUrl, ["sw-kustom.js"]);
  assert.deepStrictEqual(catatan[catatan.length - 1], [o.PESAN.siap, ""]);
});

await uji("daftar: pembaruan saat sudah dikendalikan memuat ulang sekali setelah controllerchange", async () => {
  const p = pekerjaPalsu("installing");
  const reg = registrasiPalsu({ installing: p, active: pekerjaPalsu("activated") });
  const sw = swPalsu(() => Promise.resolve(reg), { scope: "lama" });
  const win = jendelaPalsu({ protokol: "http:", serviceWorker: sw });
  const catatan = [];
  o.daftar({ window: win, tulis: (t, j) => catatan.push([t, j]) });
  await tungguMikro();
  p.ubah("installed"); // ada pengendali -> jalur pembaruan (tanpa DOM tidak melempar)
  assert.strictEqual(win.reload, 0);
  sw.picu("controllerchange");
  sw.picu("controllerchange");
  assert.strictEqual(win.reload, 1);
});

await uji("daftar: worker menunggu (waiting) saat halaman dibuka tidak melempar", async () => {
  const menunggu = pekerjaPalsu("installed");
  const reg = registrasiPalsu({ waiting: menunggu, active: pekerjaPalsu("activated") });
  const sw = swPalsu(() => Promise.resolve(reg), { scope: "lama" });
  const win = jendelaPalsu({ protokol: "http:", serviceWorker: sw });
  const catatan = [];
  await o.daftar({ window: win, tulis: (t, j) => catatan.push([t, j]) });
  await tungguMikro();
  assert.deepStrictEqual(catatan[catatan.length - 1], ["", ""]);
});

await uji("daftar: gagal mendaftar saat online menampilkan pesan; saat offline tidak menimpa status offline", async () => {
  const swGagal = () => Promise.reject(new Error("gagal"));
  const winOnline = jendelaPalsu({ protokol: "http:", serviceWorker: swPalsu(swGagal) });
  const catatanOnline = [];
  await o.daftar({ window: winOnline, tulis: (t, j) => catatanOnline.push([t, j]) });
  await tungguMikro();
  assert.deepStrictEqual(catatanOnline[catatanOnline.length - 1], [o.PESAN.gagalDaftar, ""]);

  const winOffline = jendelaPalsu({ protokol: "http:", serviceWorker: swPalsu(swGagal), onLine: false });
  const catatanOffline = [];
  await o.daftar({ window: winOffline, tulis: (t, j) => catatanOffline.push([t, j]) });
  await tungguMikro();
  assert.deepStrictEqual(catatanOffline, [[o.PESAN.offline, "offline"]]);
});

await uji("pesan status tersedia dan jelas", () => {
  assert.ok(/offline/i.test(o.PESAN.offline));
  assert.ok(/offline/i.test(o.PESAN.siap));
  assert.ok(/Versi baru/i.test(o.PESAN.pembaruan));
  assert.ok(/Muat ulang/i.test(o.PESAN.tombolMuatUlang));
  assert.ok(o.PESAN.gagalDaftar.length > 10);
});

}

main().then(() => {
  console.log(`\n${lulus} lulus, ${gagal} gagal`);
  process.exit(gagal === 0 ? 0 : 1);
}).catch(e => {
  console.error(e);
  process.exit(1);
});
