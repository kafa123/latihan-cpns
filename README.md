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
js/app.js           UI dan alur ujian
tests/scoring.test.js  uji otomatis Node polos
```

Semua script berupa script klasik (bukan ES module) supaya tetap jalan saat `index.html` dibuka lewat `file://`.

## Konfigurasi

Ada di `js/config.js`, dengan `versi`, `status`, `sumber`, dan `tanggalBerlaku`. Status saat ini `"latihan"` dan `sumber: null` (belum terverifikasi). Kalau nanti memakai aturan yang sudah diverifikasi, isi `sumber` dan `tanggalBerlaku`, lalu naikkan `versi`.

Durasi ujian dihitung proporsional: `jumlah soal × (totalDetik / acuanSoal)`.

## Format data soal (`soal.js`)

TWK/TIU: `{ kategori, soal, opsi, jawaban, bahas }` — `jawaban` = indeks opsi benar (mulai 0).
TKP: `{ kategori, soal, opsi, poin, bahas }` — `poin` = array angka 1–5 sepanjang `opsi`.

Saat aplikasi dimuat, `js/questions.js` memvalidasi setiap soal (kategori dikenal, opsi minimal 2, `poin` 1–5 dengan panjang sama, `jawaban` dalam jangkauan, `bahas` terisi). Soal yang tidak valid dilewati dan alasannya ditampilkan di beranda. ID internal (`TWK-001`, dst.) dibuat otomatis dan tidak ditulis balik ke `soal.js`.

## Tes

```
node tests/scoring.test.js
```

Menguji penilaian TWK/TIU/TKP, ambang, timer, normalisasi/validasi bank soal, dan pengacakan.

## Fitur saat ini

- Latihan ujian mini: urut TWK → TIU → TKP, soal dan opsi diacak.
- Timer mundur proporsional, berakhir otomatis saat habis.
- Navigasi Sebelumnya/Berikutnya, peringatan soal kosong sebelum Selesai.
- Hasil per kategori + pembahasan dengan status benar/salah/sebagian/kosong.
- Skor terakhir disimpan di `localStorage`.

## Keterbatasan / belum ada

- Sesi ujian belum persisten — refresh menghilangkan progres dan mengulang timer.
- Belum ada palet soal, tandai ragu, lompat nomor, mode latihan terpisah, riwayat, analitik, jurnal kesalahan.
- Belum ada import/export soal dengan validasi, dan belum memakai IndexedDB.
- Belum ada Service Worker; aplikasi tetap jalan offline karena semua aset lokal (tanpa jaringan), tetapi belum ada cache/update terkelola.
- Bank soal bawaan baru 8 soal contoh.
