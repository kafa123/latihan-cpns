# Latihan SKD CPNS (pribadi)

Aplikasi latihan SKD CPNS untuk pemakaian pribadi. **Bukan sistem resmi CAT/BKN/SSCASN** dan tidak berafiliasi dengan instansi mana pun. Ambang dan durasi yang dipakai adalah konfigurasi latihan yang belum diverifikasi ke sumber resmi.

## Cara menjalankan

Buka `index.html` langsung di browser (double-click). Tidak butuh server, akun, internet, atau build tool.

Semua aset lokal sehingga aplikasi tetap jalan tanpa koneksi. Bila dibuka lewat server statis lokal (`http://localhost`), Service Worker (`sw.js`) aktif dan menyimpan app shell di cache agar halaman berikutnya bisa dibuka walau server sudah dimatikan; di `file://` Service Worker tidak dipakai (aplikasi tetap jalan dari file lokal).

## Struktur

```
index.html          kerangka halaman + urutan script
sw.js               Service Worker: cache app shell, versi cache, pembersihan cache lama
css/style.css       tampilan
soal.js             bank soal bawaan (format lama, jangan diubah formatnya)
js/config.js        konfigurasi berversi: ambang, durasi, status
js/timer.js         perhitungan sisa waktu (timestamp absolut)
js/questions.js     validasi + normalisasi bank soal, pengacakan Fisher-Yates
js/tryout.js        logika murni tryout: komposisi 30/35/45, durasi 100 menit, pemilihan soal
js/scoring.js       mesin penilaian murni (tanpa DOM)
js/session.js       simpan/muat sesi ujian aktif (localStorage berversi)
js/bank.js          gabungan bank bawaan + tambahan, validasi impor/ekspor
js/db.js            penyimpanan terstruktur (IndexedDB + fallback localStorage/memori)
js/journal.js       logika jurnal kesalahan (entri dari ujian, tinjauan, catatan)
js/practice.js      logika mode latihan (filter bagian/topik, sesi, ringkasan)
js/analytics.js     logika analitik murni (akurasi bagian/topik, tren, sering salah)
js/app.js           UI: beranda, ujian, hasil, latihan, riwayat, jurnal, analitik, bank soal
js/offline.js       pendaftaran Service Worker + indikator status offline/pembaruan
tests/scoring.test.js  uji penilaian, timer, validasi soal
tests/session.test.js  uji penyimpanan sesi
tests/bank.test.js     uji bank soal, impor, ekspor, duplikat
tests/db.test.js       uji IndexedDB tiruan, fallback, localStorage, memori
tests/journal.test.js  uji jurnal kesalahan (penggabungan, kekambuhan, catatan)
tests/practice.test.js uji mode latihan (pengaturan, filter, sesi, ringkasan)
tests/analytics.test.js uji analitik (agregasi, ambang sampel, tren, sering salah)
tests/offline.test.js   uji cakupan cache Service Worker dan pendaftaran/status offline
tests/tryout.test.js    uji konfigurasi dan pemilihan soal tryout (komposisi, kekurangan bank)
```

Semua script berupa script klasik (bukan ES module) supaya tetap jalan saat `index.html` dibuka lewat `file://`.

## Konfigurasi

Ada di `js/config.js`, dengan `versi`, `status`, `sumber`, `tanggalBerlaku`, dan `komposisi`. Status saat ini `"latihan"` dan `sumber: null` (belum terverifikasi). Kalau nanti memakai aturan yang sudah diverifikasi, isi `sumber` dan `tanggalBerlaku`, lalu naikkan `versi`.

- `komposisi`: `{ TWK: 30, TIU: 35, TKP: 45 }` — jumlah soal tryout per bagian (total 110).
- `durasi.totalDetik`: `6000` (100 menit) — durasi tetap tryout; `acuanSoal: 110` mengikuti total komposisi.
- `timer.durasiTotalDetik` masih menyediakan hitungan proporsional `jumlah soal × (totalDetik / acuanSoal)` untuk kompatibilitas sesi lama; tryout memakai `durasi.totalDetik` langsung.

## Format data soal (`soal.js`)

TWK/TIU: `{ kategori, soal, opsi, jawaban, bahas }` — `jawaban` = indeks opsi benar (mulai 0).
TKP: `{ kategori, soal, opsi, poin, bahas }` — `poin` = array angka 1–5 sepanjang `opsi`.

Field opsional (boleh ada di `soal.js` maupun soal tambahan): `id`, `topik`, `subtopik`, `tingkat` (`"mudah"` / `"sedang"` / `"sulit"`), `sumber`, `dibuat`, `diubah`.

Saat aplikasi dimuat, `js/questions.js` memvalidasi setiap soal (kategori dikenal, opsi minimal 2, `poin` 1–5 dengan panjang sama, `jawaban` dalam jangkauan, `bahas` terisi, metadata valid). Soal yang tidak valid dilewati dan alasannya ditampilkan di beranda. ID bawaan (`TWK-001`, dst.) dibuat otomatis dan tidak ditulis balik ke `soal.js`.

## Kelola bank soal, impor, ekspor

Lewat tombol **Kelola soal** di beranda:

- **Tambah soal**: form 5 opsi (A–E), jawaban benar (TWK/TIU) atau poin 1–5 per opsi (TKP), plus topik/subtopik/tingkat/sumber/pembahasan. ID kosong = dibuat otomatis (`TWK-031`, dst.).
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
node tests/db.test.js
node tests/journal.test.js
node tests/practice.test.js
node tests/analytics.test.js
node tests/offline.test.js
node tests/tryout.test.js
```

`scoring.test.js` menguji penilaian TWK/TIU/TKP, ambang, timer, normalisasi/validasi bank soal, dan pengacakan. `session.test.js` menguji simpan/muat/hapus sesi, validasi versi dan bentuk data, serta ketahanan saat `localStorage` gagal. `bank.test.js` menguji metadata, validasi impor (id kosong/ganda, JSON rusak, versi salah), penggabungan, ekspor, deteksi bentrok, dan putaran penuh ekspor → impor → pulihkan. `db.test.js` menguji CRUD di IndexedDB tiruan (4 toko: `examinations`, `practiceSessions`, `mistakes`, `settings`), fallback ke `localStorage`/memori saat IndexedDB gagal, data rusak, dan isolasi salinan. `journal.test.js` menguji ekstraksi kesalahan dari ujian (salah, kosong, TKP sebagian), penggabungan berulang, batas riwayat percobaan, entri manual, normalisasi data rusak, pengurutan, status tinjauan, dan catatan. `practice.test.js` menguji normalisasi pengaturan, filter bagian/topik, penyusunan sesi (pengacakan, jumlah, salinan), status jawaban, ringkasan per kategori, dan catatan sesi. `analytics.test.js` menguji perhitungan percobaan per sesi, pengelompokan bagian/topik/subtopik, ambang sampel `cukup`, akurasi TKP berbasis poin, urutan topik sering salah, tren kronologis, pemisahan ujian vs latihan, dan ketahanan terhadap data rusak. `offline.test.js` menguji bahwa semua script/stylesheet di `index.html` masuk daftar cache `sw.js`, versi cache dan pembersihan cache lama, aturan fetch (hanya GET same-origin, fallback navigasi ke `index.html`), serta pendaftaran Service Worker dan status online/offline/pembaruan di `js/offline.js`. `tryout.test.js` menguji konfigurasi komposisi 30/35/45 dan durasi 100 menit, pemilihan soal acak per bagian, urutan bagian, deteksi kekurangan bank, serta ketersediaan minimal 110 soal valid di `soal.js`.

## Tryout SKD

Tombol **Mulai tryout (110 soal, 100 menit)** di beranda menjalankan simulasi tryout dengan komposisi tetap sesuai `js/config.js`:

- **Komposisi**: 30 TWK, 35 TIU, 45 TKP (total 110 soal). Soal diambil acak dari bank aktif per bagian, urutan bagian TWK → TIU → TKP, urutan opsi tiap soal juga diacak.
- **Waktu**: 100 menit tetap (`durasi.totalDetik = 6000`), bukan proporsional terhadap jumlah soal. Timer memakai timestamp absolut, berakhir otomatis saat habis, dan tetap berjalan walau halaman di-refresh.
- **Bank kurang**: bila bank aktif tidak memenuhi komposisi (misalnya setelah impor mode ganti), tryout menolak dimulai dan menampilkan kekurangan tiap bagian; tombol **Kembali** tersedia.
- **Tampilan soal**: header menunjukkan posisi di bagian dan total (`TWK 1/30 · Total 1/110`) beserta sisa waktu; palet 110 nomor, tombol **Tandai ragu**, **Sebelumnya/Berikutnya**, dan konfirmasi **Selesai** yang menyebut jumlah soal kosong/ragu.
- **Hasil**: skor tiap bagian terhadap ambang konfigurasi (status latihan, bukan aturan resmi), **Total skor** dari 550, ringkasan dijawab/ragu, dan pembahasan seluruh soal. Catatan tersimpan di **Riwayat ujian** dan kesalahan masuk **Jurnal kesalahan** seperti simulasi ujian sebelumnya.
- **Bukan aturan resmi**: komposisi, durasi, dan ambang berasal dari `js/config.js` berstatus `"latihan"` dengan `sumber: null`; tampilan beranda dan hasil menyebut status ini.

## Mode latihan

Lewat tombol **Mode latihan** di beranda (terpisah dari **Tryout SKD**):

- Pilih **Bagian** (semua kategori / TWK / TIU / TKP) dan **Topik** (opsional, dari metadata bank aktif), **Jumlah soal** (kosong = semua; ditolak bila melebihi soal tersedia), **Umpan balik** (langsung setelah menjawab atau di akhir), serta centang **Acak urutan soal** / **Acak urutan opsi**.
- Tanpa timer. Navigasi Sebelumnya/Berikutnya, tombol **Selesai** (konfirmasi bila masih ada yang kosong) dan **Batalkan**.
- Umpan balik langsung: setelah memilih jawaban, opsi terkunci dan langsung tampil status skor, kunci jawaban (TWK/TIU) atau bobot opsi (TKP), serta pembahasan.
- Umpan balik di akhir: jawaban masih bisa diubah; pembahasan dan kunci/bobot tampil setelah selesai.
- Ringkasan: `Dijawab X dari N`, hitungan `Benar (skor maksimal) / Sebagian / Salah / Kosong`, `Skor latihan: skor/maks (persen)`, rincian per kategori, lalu pembahasan semua soal.
- Skor latihan **tidak** dicatat di **Riwayat ujian** dan tidak dibandingkan dengan ambang. Ringkasan latihan disimpan ke toko IndexedDB `practiceSessions` (tipe `latihan`, berisi pengaturan, snapshot soal, urutan opsi, pilihan, ringkasan) dan kesalahan dari latihan ikut tercatat di **Jurnal kesalahan**.

## Analitik

Lewat tombol **Analitik** di beranda. Sumber data: toko `examinations` (simulasi ujian) dan `practiceSessions` (mode latihan); logikanya di `js/analytics.js` murni (tanpa DOM).

- **Akurasi** = total skor perolehan ÷ total skor maksimum. Untuk TWK/TIU setara persentase jawaban benar; untuk TKP setara persentase poin dari bobot tertinggi (bukan persentase jumlah benar).
- **Ambang sampel**: persentase hanya ditampilkan bila minimal **5 soal per bagian** dan **3 soal per topik/subtopik**; di bawah itu ditampilkan jumlah soal + skor tanpa persentase, supaya data kecil tidak menyesatkan.
- **Akurasi per bagian** (TWK/TIU/TKP), **per topik** (`KATEGORI · topik`; soal tanpa topik masuk `(tanpa topik)`), dan **subtopik** (hanya ditampilkan bila ada subtopik terisi; soal tanpa subtopik tidak dibuat baris).
- **Topik sering salah**: diurutkan dari `poin hilang` (total bobot maksimum − skor) terbanyak, lalu jumlah tidak maksimal, total soal, dan nama; maksimal 5 topik ditampilkan. Topik yang semua percobaannya maksimal tidak masuk.
- **Tren skor**: 10 sesi terakhir per jenis (terlama → terbaru), berisi total `skor/maks (persen)`; untuk simulasi ujian ditambah rincian per kategori, untuk latihan ditambah cakupan bagian/topik dari pengaturan sesi. Persentase per sesi adalah skor sesi itu sendiri apa adanya.
- **Pemisahan**: hasil simulasi ujian dan mode latihan dihitung terpisah, tidak pernah digabung; masing-masing punya bagian akurasi, topik sering salah, dan tren sendiri.
- **Waktu respons rata-rata** belum tersedia karena durasi hanya direkam per sesi, bukan per soal; layar menjelaskan hal ini.
- Sesi yang rusak/tidak lengkap dilewati tanpa menggagalkan tampilan; bila penyimpanan gagal dimuat, tampil pesan galat.

## Tampilan & aksesibilitas

- **Responsif**: konten dibatasi lebar 680px dan terpusat; padding serta ukuran judul mengecil di layar ≤480px; tombol minimal 44px; palet nomor soal memakai grid otomatis; opsi jawaban fleksibel.
- **Landmark & navigasi**: tautan **Lewati ke konten** di awal halaman, `<header>` untuk judul + keterangan non-resmi, `<main id="app" tabindex="-1">` untuk konten yang berganti-ganti.
- **Soal**: opsi TWK/TIU/TKP dibungkus `<fieldset class="grup-opsi">` dengan `<legend class="sr-only">Pilihan jawaban</legend>`; tiap opsi adalah `<label class="opsi">` berisi radio + teks; opsi terpilih ditandai kelas `terpilih` (latar/border biru), termasuk saat jawaban diganti atau terkunci di mode latihan.
- **Fokus & kontrol**: ring fokus `:focus-visible` yang jelas pada tombol, tautan, input, select, dan textarea; `aria-pressed` pada tombol ragu; `aria-current` pada palet soal aktif; `accent-color` untuk radio/checkbox; `prefers-reduced-motion` menonaktifkan transisi.
- **Status**: area `#status-offline` memakai `role="status"` dan `aria-live="polite"`.
- **Status kosong/memuat/sukses/galat**: Riwayat, Jurnal kesalahan, dan Analitik menampilkan placeholder `Memuat ...` dengan `aria-busy="true"` pada wadahnya sampai data penyimpanan selesai dimuat, lalu berganti menjadi isi, pesan kosong yang menjelaskan, atau pesan galat memuat. Aksi simpan/hapus/impor di Jurnal, Kelola soal, dan latihan menampilkan pesan sukses (`info`) atau galat; tombol **Simpan ke jurnal** menonaktifkan diri dan menampilkan `Menyimpan...` selama proses.

## Mode offline (Service Worker)

- **Aktivasi**: hanya saat halaman dibuka lewat `http://`, `https://`, atau `localhost` dan browser mendukung Service Worker. Di `file://` tidak ada pendaftaran; aplikasi tetap jalan karena semua aset lokal.
- **Cache**: `sw.js` mem-prainstal app shell (`./`, `index.html`, CSS, `soal.js`, seluruh `js/*.js`) ke cache `skd-shell-v6` (versi saat ini). Request `GET` same-origin dilayani cache lebih dulu; bila belum ada, diambil dari jaringan lalu disimpan. Navigasi saat offline jatuh ke `index.html` yang tersimpan. Request non-GET dan lintas asal tidak disentuh/dicache. Data pribadi (riwayat, jurnal, latihan) tetap di IndexedDB/`localStorage`, bukan di Cache Storage.
- **Versi & pembaruan**: naikkan `VERSI_CACHE` di `sw.js` setiap aset shell berubah (mis. `skd-shell-v7`). Service Worker baru menunggu; halaman menampilkan `Versi baru aplikasi tersedia.` + tombol **Muat ulang untuk pembaruan**. Setelah diklik, halaman mengirim `SKIP_WAITING`, Service Worker baru aktif, menghapus cache versi lama, mengambil kendali, dan halaman dimuat ulang sekali.
- **Status**: area `#status-offline` (`role="status"`, `aria-live="polite"`) menampilkan `Mode offline siap: aset aplikasi tersimpan di cache.` setelah instal pertama, `Kamu sedang offline...` saat event offline, dan peringatan bila pendaftaran gagal saat online.
- **Keterbatasan**: kunjungan offline pertama tetap butuh satu kali pemuatan online agar cache terisi; cache hanya berisi aset statis; `file://` tidak memakai Service Worker.

## Riwayat ujian dan penyimpanan

Setiap sesi yang selesai (termasuk karena waktu habis) disimpan ke penyimpanan terstruktur `js/db.js` dengan database IndexedDB `latihan-cpns` versi 1, toko `examinations`. Catatan berisi waktu mulai/selesai, snapshot konfigurasi, soal, jawaban, tanda ragu, status kedaluwarsa, dan hasil penilaian.

- Bila IndexedDB tidak tersedia atau gagal dibuka, `js/db.js` otomatis memakai `localStorage` (`skd-db-<toko>`), lalu memori sebagai upaya terakhir (riwayat memori hilang saat halaman ditutup; layar riwayat menampilkan jenis penyimpanan yang aktif).
- Layar **Riwayat** menampilkan catatan terbaru lebih dulu: waktu, konfigurasi, hasil per kategori, jumlah dijawab, tombol **Hitung ulang** (menghitung ulang dari snapshot soal + jawaban dan membandingkan dengan hasil tersimpan), dan **Hapus**.
- Layar hasil menampilkan bagian **Cara penilaian** (TWK/TIU benar 5 salah/kosong 0; TKP 1–5 per opsi, kosong 0; status/versi/sumber konfigurasi) dan tombol **Hitung ulang hasil**.

## Jurnal kesalahan

Toko IndexedDB `mistakes` (satu entri per ID soal) menyimpan:

- Snapshot soal (teks, opsi, kunci/bobot poin, pembahasan, kategori, topik/subtopik, tingkat)
- Jawaban terakhir dan skor terakhir
- Waktu percobaan terakhir, waktu pertama, `jumlahSalah`, dan riwayat maksimal 20 percobaan terakhir
- Status tinjauan (`belum` / `sudah`) dan catatan pribadi

Soal masuk jurnal otomatis saat ujian selesai bila skornya di bawah maksimum: TWK/TIU salah atau kosong, TKP dengan poin di bawah bobot tertinggi atau kosong. Mengulang kesalahan yang sama menaikkan `jumlahSalah` tanpa menghapus status tinjauan/catatan. Soal juga bisa disimpan manual lewat tombol **Simpan ke jurnal** di Kelola bank soal (tercatat `Disimpan manual`, belum pernah salah).

Layar **Jurnal kesalahan** (dari beranda) mengurutkan entri dari `jumlahSalah` terbanyak lalu terbaru. Tiap entri menampilkan jawaban benar (TWK/TIU) atau bobot tiap opsi (TKP), pembahasan, tombol **Tandai sudah/belum ditinjau**, textarea **Catatan pribadi** + **Simpan catatan**, dan **Hapus dari jurnal**.

## Fitur saat ini

- Tryout SKD: 110 soal (30 TWK, 35 TIU, 45 TKP) urut TWK → TIU → TKP, soal dan opsi diacak, waktu tetap 100 menit.
- Timer mundur berbasis timestamp absolut, berakhir otomatis saat habis.
- Palet nomor soal: hijau = dijawab, kuning = ditandai ragu, garis tebal = soal aktif; klik untuk lompat.
- Tombol tandai/batal tandai ragu per soal.
- Navigasi Sebelumnya/Berikutnya, konfirmasi sebelum Selesai (menyebut jumlah soal kosong dan ragu).
- **Sesi ujian persisten**: jawaban, soal ragu, posisi nomor, dan batas waktu disimpan di `localStorage` (`skd-sesi-aktif`). Refresh melanjutkan sesi; jika waktu sudah habis saat halaman ditutup, hasil langsung dihitung dan ditandai "Waktu habis".
- Hasil per kategori + total skor + ringkasan jumlah dijawab/ragu + pembahasan status benar/salah/sebagian/kosong.
- Skor terakhir disimpan di `localStorage` (`skor-terakhir`).
- Kelola bank soal: daftar soal + asal (bawaan/tambahan/ubah bawaan), tambah/ubah/hapus, impor/ekspor JSON tervalidasi.
- Penjelasan cara penilaian di layar hasil, tombol **Hitung ulang hasil** untuk memverifikasi perhitungan.
- Riwayat ujian tersimpan di IndexedDB (fallback `localStorage`/memori), dengan hitung ulang dan hapus per catatan.
- Jurnal kesalahan: mencatat soal yang belum benar (termasuk kosong dan TKP di bawah poin maksimal) beserta jumlah kemunculan, jawaban terakhir, kunci/bobot, pembahasan, status tinjauan, catatan pribadi, dan simpan manual dari Kelola soal.
- Mode latihan: pilih bagian/topik, jumlah soal, umpan balik langsung atau di akhir, acak soal/opsi opsional, ringkasan sesi dan pembahasan; terpisah dari riwayat simulasi ujian.
- Analitik: akurasi per bagian/topik/subtopik dengan ambang sampel (5 soal bagian, 3 soal topik), topik sering salah berdasarkan poin hilang, dan tren skor 10 sesi terakhir; simulasi ujian dan mode latihan dipisah.
- Offline: Service Worker menyimpan app shell (cache berversi, pembersihan cache lama, prompt pembaruan) dan indikator status online/offline.
- Tampilan & aksesibilitas: layout responsif, skip link, landmark `header`/`main`, opsi soal dalam `fieldset`/`legend`, penanda opsi terpilih, ring fokus terlihat, dan dukungan `prefers-reduced-motion`.
- Status antarmuka: placeholder memuat (`aria-busy`) di Riwayat/Jurnal/Analitik, pesan kosong dan galat yang jelas, pesan sukses untuk aksi simpan/hapus/impor, serta umpan balik `Menyimpan...` saat menyimpan soal ke jurnal.

## Keterbatasan / belum ada

- Analitik belum merekam waktu respons per soal (waktu hanya tersimpan per sesi), sehingga rata-rata waktu per soal belum bisa ditampilkan.
- Analitik memakai snapshot soal yang tersimpan di tiap sesi; soal tanpa metadata `topik`/`subtopik` dikelompokkan ke `(tanpa topik)` / `(tanpa subtopik)`. Tren dibatasi 10 sesi terakhir per jenis dan topik sering salah 5 teratas.
- Latihan yang sedang berjalan belum dipersistenkan; hanya sesi latihan yang selesai yang masuk analitik.
- Ujian yang selesai sebelum fitur riwayat/jurnal ada tidak tercatat; keduanya hanya mulai dari sesi yang selesai setelah pembaruan ini.
- Sesi latihan yang sedang berjalan belum dipersistenkan: refresh membuang progres latihan aktif. Ringkasan sesi yang selesai tersimpan di `practiceSessions` dan dipakai di Analitik (belum ada layar riwayat latihan terpisah).
- Jurnal menyimpan snapshot soal per ID; mengubah soal di bank tidak memperbarui snapshot jurnal sampai soal itu muncul lagi di ujian.
- Bila IndexedDB gagal, riwayat jatuh ke `localStorage` (`skd-db-examinations`); bila keduanya tidak tersedia, hanya bertahan di memori selama halaman terbuka.
- Bank tambahan dan sesi ujian aktif masih di `localStorage` (per browser/per perangkat, tidak tersinkron).
- Form tambah/ubah memakai 5 opsi (A–E); impor JSON mendukung jumlah opsi ≥ 2.
- Impor bersifat semua-atau-tidak-sama-sekali: satu soal rusak/duplikat menolak seluruh file.
- Service Worker hanya aktif lewat http/https/localhost; di `file://` tidak ada cache/update terkelola, tetapi aplikasi tetap jalan offline dari file lokal. Cache hanya menyimpan app shell statis (bukan data pengguna).
- Bank soal bawaan berisi 110 soal orisinal buatan sendiri (30 TWK, 35 TIU, 45 TKP); kualitas dan cakupan materi belum divalidasi ahli.
- Sesi tersimpan hanya satu (ujian aktif terakhir); membuka tab lain dengan sesi yang sama akan saling menimpa saat menyimpan.
- Sesi ujian yang memakai soal tambahan akan diabaikan jika soal tambahan itu dihapus sebelum sesi selesai.
