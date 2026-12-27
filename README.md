# Latihan SKD CPNS (pribadi)

Aplikasi latihan SKD CPNS untuk pemakaian pribadi. **Bukan sistem resmi CAT/BKN/SSCASN** dan tidak berafiliasi dengan instansi mana pun. Ambang dan durasi yang dipakai adalah konfigurasi latihan yang belum diverifikasi ke sumber resmi.

## Cara menjalankan

Buka `index.html` langsung di browser (double-click). Tidak butuh server, akun, internet, atau build tool.

## Struktur

```
index.html          kerangka halaman + urutan script
css/style.css       tampilan
soal.js             bank soal bawaan (format lama, jangan diubah formatnya)
js/config.js        konfigurasi berversi: ambang, durasi, status
js/timer.js         perhitungan sisa waktu (timestamp absolut)
js/questions.js     validasi + normalisasi bank soal, pengacakan Fisher-Yates
js/scoring.js       mesin penilaian murni (tanpa DOM)
js/session.js       simpan/muat sesi ujian aktif (localStorage berversi)
js/bank.js          gabungan bank bawaan + tambahan, validasi impor/ekspor
js/app.js           UI: beranda, ujian, hasil, kelola bank soal
tests/scoring.test.js  uji penilaian, timer, validasi soal
tests/session.test.js  uji penyimpanan sesi
tests/bank.test.js     uji bank soal, impor, ekspor, duplikat
```

Semua script berupa script klasik (bukan ES module) supaya tetap jalan saat `index.html` dibuka lewat `file://`.

## Konfigurasi

Ada di `js/config.js`, dengan `versi`, `status`, `sumber`, dan `tanggalBerlaku`. Status saat ini `"latihan"` dan `sumber: null` (belum terverifikasi). Kalau nanti memakai aturan yang sudah diverifikasi, isi `sumber` dan `tanggalBerlaku`, lalu naikkan `versi`.

Durasi ujian dihitung proporsional: `jumlah soal × (totalDetik / acuanSoal)`.

## Format data soal (`soal.js`)

TWK/TIU: `{ kategori, soal, opsi, jawaban, bahas }` — `jawaban` = indeks opsi benar (mulai 0).
TKP: `{ kategori, soal, opsi, poin, bahas }` — `poin` = array angka 1–5 sepanjang `opsi`.

Field opsional (boleh ada di `soal.js` maupun soal tambahan): `id`, `topik`, `subtopik`, `tingkat` (`"mudah"` / `"sedang"` / `"sulit"`), `sumber`, `dibuat`, `diubah`.

Saat aplikasi dimuat, `js/questions.js` memvalidasi setiap soal (kategori dikenal, opsi minimal 2, `poin` 1–5 dengan panjang sama, `jawaban` dalam jangkauan, `bahas` terisi, metadata valid). Soal yang tidak valid dilewati dan alasannya ditampilkan di beranda. ID bawaan (`TWK-001`, dst.) dibuat otomatis dan tidak ditulis balik ke `soal.js`.

## Kelola bank soal, impor, ekspor

Lewat tombol **Kelola soal** di beranda:

- **Tambah soal**: form 5 opsi (A–E), jawaban benar (TWK/TIU) atau poin 1–5 per opsi (TKP), plus topik/subtopik/tingkat/sumber/pembahasan. ID kosong = dibuat otomatis (`TWK-004`, dst.).
- **Ubah / Hapus**: soal bawaan tidak diubah di `soal.js`; hasil ubah disimpan sebagai *ubah bawaan* di `localStorage` (`skd-soal-tambahan`, versi 1, bertipe `{ versi, soal }`). Menghapusnya mengembalikan soal bawaan asli.
- **Ekspor**: mengunduh `bank-soal-skd.json` berisi seluruh bank aktif:
  ```json
  { "format": "skd-bank", "versi": 1, "dieksporPada": "ISO-8601", "soal": [ ... ] }
  ```
- **Impor**: memilih file JSON dengan format di atas. Semua soal divalidasi; file ditolak seluruhnya jika ada satu saja soal rusak, `id` kosong, `id` ganda dalam file, atau (mode gabung) `id` bentrok dengan bank sekarang. Dua mode:
  - *Gabung*: menambah ke bank tambahan; ID yang sudah dipakai ditolak.
  - *Ganti*: mengganti seluruh bank tambahan dengan isi file; soal bawaan ber-ID sama akan tertimpa. Ekspor lalu impor mode ganti memulihkan bank aktif seperti semula.

## Tes

```
node tests/scoring.test.js
node tests/session.test.js
node tests/bank.test.js
```

`scoring.test.js` menguji penilaian TWK/TIU/TKP, ambang, timer, normalisasi/validasi bank soal, dan pengacakan. `session.test.js` menguji simpan/muat/hapus sesi, validasi versi dan bentuk data, serta ketahanan saat `localStorage` gagal. `bank.test.js` menguji metadata, validasi impor (id kosong/ganda, JSON rusak, versi salah), penggabungan, ekspor, deteksi bentrok, dan putaran penuh ekspor → impor → pulihkan.

## Fitur saat ini

- Latihan ujian mini: urut TWK → TIU → TKP, soal dan opsi diacak.
- Timer mundur proporsional (timestamp absolut), berakhir otomatis saat habis.
- Palet nomor soal: hijau = dijawab, kuning = ditandai ragu, garis tebal = soal aktif; klik untuk lompat.
- Tombol tandai/batal tandai ragu per soal.
- Navigasi Sebelumnya/Berikutnya, konfirmasi sebelum Selesai (menyebut jumlah soal kosong dan ragu).
- **Sesi ujian persisten**: jawaban, soal ragu, posisi nomor, dan batas waktu disimpan di `localStorage` (`skd-sesi-aktif`). Refresh melanjutkan sesi; jika waktu sudah habis saat halaman ditutup, hasil langsung dihitung dan ditandai "Waktu habis".
- Hasil per kategori + ringkasan jumlah dijawab/ragu + pembahasan status benar/salah/sebagian/kosong.
- Skor terakhir disimpan di `localStorage` (`skor-terakhir`).
- Kelola bank soal: daftar soal + asal (bawaan/tambahan/ubah bawaan), tambah/ubah/hapus, impor/ekspor JSON tervalidasi.

## Keterbatasan / belum ada

- Belum ada mode latihan terpisah, riwayat, analitik, jurnal kesalahan.
- Belum memakai IndexedDB; bank tambahan dan sesi masih di `localStorage` (per browser/per perangkat, tidak tersinkron).
- Form tambah/ubah memakai 5 opsi (A–E); impor JSON mendukung jumlah opsi ≥ 2.
- Impor bersifat semua-atau-tidak-sama-sekali: satu soal rusak/duplikat menolak seluruh file.
- Belum ada Service Worker; aplikasi tetap jalan offline karena semua aset lokal (tanpa jaringan), tetapi belum ada cache/update terkelola.
- Bank soal bawaan baru 8 soal contoh.
- Sesi tersimpan hanya satu (ujian aktif terakhir); membuka tab lain dengan sesi yang sama akan saling menimpa saat menyimpan.
- Sesi ujian yang memakai soal tambahan akan diabaikan jika soal tambahan itu dihapus sebelum sesi selesai.
