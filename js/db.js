// Penyimpanan terstruktur: IndexedDB (skema berversi) dengan fallback
// localStorage lalu memori bila IndexedDB tidak tersedia/gagal.
(function (global) {
  "use strict";
  const SKD = (global.SKD = global.SKD || {});

  const NAMA_DB = "latihan-cpns";
  const VERSI_DB = 1;
  const TOKO = ["examinations", "practiceSessions", "mistakes", "settings"];
  const AWALAN_LOKAL = "skd-db-";

  function kunciDari(data) {
    return data && data.id !== undefined ? "id" : "kunci";
  }

  function buatDbIdb(idb) {
    let janjiDb = null;

    function buka() {
      if (!janjiDb) {
        janjiDb = new Promise((resolve, reject) => {
          let req;
          try {
            req = idb.open(NAMA_DB, VERSI_DB);
          } catch (e) {
            reject(e);
            return;
          }
          req.onupgradeneeded = () => {
            const db = req.result;
            for (const t of TOKO) {
              if (!db.objectStoreNames.contains(t)) {
                db.createObjectStore(t, { keyPath: t === "settings" ? "kunci" : "id" });
              }
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error || new Error("Gagal membuka IndexedDB"));
        }).catch(err => {
          janjiDb = null;
          throw err;
        });
      }
      return janjiDb;
    }

    function jalankan(toko, mode, aksi) {
      return buka().then(db => new Promise((resolve, reject) => {
        let tx;
        try {
          tx = db.transaction(toko, mode);
        } catch (e) {
          reject(e);
          return;
        }
        let req;
        try {
          req = aksi(tx.objectStore(toko));
        } catch (e) {
          reject(e);
          return;
        }
        tx.oncomplete = () => resolve(req && "result" in req ? req.result : undefined);
        tx.onerror = () => reject(tx.error || new Error("Kesalahan transaksi IndexedDB"));
        tx.onabort = () => reject(tx.error || new Error("Transaksi IndexedDB dibatalkan"));
      }));
    }

    return {
      jenis: "indexeddb",
      tambah(toko, data) {
        return jalankan(toko, "readwrite", st => st.put(data)).then(() => data);
      },
      semua(toko) {
        return jalankan(toko, "readonly", st => st.getAll()).then(h => h || []);
      },
      ambil(toko, id) {
        return jalankan(toko, "readonly", st => st.get(id)).then(x => (x === undefined ? null : x));
      },
      hapus(toko, id) {
        return jalankan(toko, "readwrite", st => st.delete(id)).then(() => true);
      }
    };
  }

  function buatDbLokal(storage) {
    function baca(toko) {
      try {
        const teks = storage.getItem(AWALAN_LOKAL + toko);
        const data = teks ? JSON.parse(teks) : [];
        return Array.isArray(data) ? data : [];
      } catch (e) {
        return [];
      }
    }
    function tulis(toko, data) {
      storage.setItem(AWALAN_LOKAL + toko, JSON.stringify(data));
    }
    return {
      jenis: "localstorage",
      tambah(toko, data) {
        return Promise.resolve().then(() => {
          const d = baca(toko);
          const k = kunciDari(data);
          const i = d.findIndex(x => x[k] === data[k]);
          if (i >= 0) d[i] = data;
          else d.push(data);
          tulis(toko, d);
          return data;
        });
      },
      semua(toko) {
        return Promise.resolve().then(() => baca(toko));
      },
      ambil(toko, id) {
        return Promise.resolve().then(() => baca(toko).find(x => x[kunciDari(x)] === id) || null);
      },
      hapus(toko, id) {
        return Promise.resolve().then(() => {
          tulis(toko, baca(toko).filter(x => x[kunciDari(x)] !== id));
          return true;
        });
      }
    };
  }

  function buatDbMemori() {
    const isi = {};
    const salin = x => JSON.parse(JSON.stringify(x));
    return {
      jenis: "memori",
      tambah(toko, data) {
        return Promise.resolve().then(() => {
          const d = (isi[toko] = isi[toko] || []);
          const k = kunciDari(data);
          const i = d.findIndex(x => x[k] === data[k]);
          if (i >= 0) d[i] = salin(data);
          else d.push(salin(data));
          return data;
        });
      },
      semua(toko) {
        return Promise.resolve().then(() => (isi[toko] || []).map(salin));
      },
      ambil(toko, id) {
        return Promise.resolve().then(() => {
          const x = (isi[toko] || []).find(y => y[kunciDari(y)] === id);
          return x ? salin(x) : null;
        });
      },
      hapus(toko, id) {
        return Promise.resolve().then(() => {
          isi[toko] = (isi[toko] || []).filter(x => x[kunciDari(x)] !== id);
          return true;
        });
      }
    };
  }

  // idb: objek IndexedDB (atau null). storage: localStorage (atau null).
  function buatFacade(idb, storage) {
    let aktif = null;

    function backend() {
      if (aktif) return aktif;
      if (idb) {
        aktif = buatDbIdb(idb);
      } else if (storage) {
        aktif = buatDbLokal(storage);
      } else {
        aktif = buatDbMemori();
      }
      return aktif;
    }

    function panggil(nama, args) {
      const b = backend();
      return b[nama](...args).catch(err => {
        if (b.jenis === "indexeddb") {
          // IndexedDB gagal dibuka/ditulis: pindah ke fallback lalu ulangi sekali.
          aktif = storage ? buatDbLokal(storage) : buatDbMemori();
          return aktif[nama](...args);
        }
        throw err;
      });
    }

    return {
      get jenis() {
        return backend().jenis;
      },
      tambah(toko, data) {
        return panggil("tambah", [toko, data]);
      },
      semua(toko) {
        return panggil("semua", [toko]);
      },
      ambil(toko, id) {
        return panggil("ambil", [toko, id]);
      },
      hapus(toko, id) {
        return panggil("hapus", [toko, id]);
      }
    };
  }

  function ambilStorageGlobal() {
    // Di lingkungan tanpa DOM (mis. Node), jangan sentuh localStorage global.
    if (typeof window === "undefined") return null;
    try {
      return global.localStorage;
    } catch (e) {
      return null;
    }
  }

  const idbGlobal = typeof window !== "undefined" && typeof indexedDB !== "undefined" ? indexedDB : null;
  const facade = buatFacade(idbGlobal, ambilStorageGlobal());
  facade.buatFacade = buatFacade;
  facade.buatLokal = buatDbLokal;
  facade.buatMemori = buatDbMemori;
  facade.NAMA_DB = NAMA_DB;
  facade.VERSI_DB = VERSI_DB;
  SKD.db = facade;

  if (typeof module !== "undefined" && module.exports) module.exports = SKD;
})(typeof window !== "undefined" ? window : globalThis);
