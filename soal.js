// Bank soal. TWK/TIU: "jawaban" = indeks opsi benar (mulai dari 0).
// TKP: "poin" = nilai 1-5 untuk tiap opsi.
const BANK_SOAL = [
  { kategori: "TWK", soal: "Pancasila sebagai dasar negara tercantum dalam Pembukaan UUD 1945 alinea ke-...",
    opsi: ["Satu", "Dua", "Tiga", "Empat", "Lima"], jawaban: 3,
    bahas: "Rumusan Pancasila ada di alinea keempat." },
  { kategori: "TWK", soal: "Semboyan Bhinneka Tunggal Ika berasal dari kitab...",
    opsi: ["Negarakertagama", "Sutasoma", "Pararaton", "Arjunawiwaha", "Bharatayuddha"], jawaban: 1,
    bahas: "Kitab Sutasoma karya Mpu Tantular." },
  { kategori: "TWK", soal: "Sumpah Pemuda diikrarkan pada tanggal...",
    opsi: ["20 Mei 1908", "28 Oktober 1928", "1 Juni 1945", "17 Agustus 1945", "10 November 1945"], jawaban: 1,
    bahas: "Hasil Kongres Pemuda II." },

  { kategori: "TIU", soal: "2, 6, 12, 20, 30, ...",
    opsi: ["36", "40", "42", "44", "48"], jawaban: 2,
    bahas: "Selisihnya 4, 6, 8, 10, lalu 12." },
  { kategori: "TIU", soal: "DOKTER : PASIEN = GURU : ...",
    opsi: ["Sekolah", "Buku", "Murid", "Kelas", "Ilmu"], jawaban: 2,
    bahas: "Dokter melayani pasien, guru mengajar murid." },
  { kategori: "TIU", soal: "3^10 + 3^10 + 3^10 = ...",
    opsi: ["3^11", "3^20", "3^30", "9^10", "9^30"], jawaban: 0,
    bahas: "3 x 3^10 = 3^11." },

  { kategori: "TKP", soal: "Warga mengeluh antrean pelayanan terlalu lama saat Anda bertugas. Anda...",
    opsi: ["Meminta warga bersabar", "Meminta maaf, menjelaskan, lalu membantu mempercepat proses",
           "Melaporkan ke atasan saja", "Tetap bekerja seperti biasa", "Menyarankan datang besok"],
    poin: [3, 5, 4, 2, 1], bahas: "Utamakan empati dan solusi langsung." },
  { kategori: "TKP", soal: "Kantor menerapkan aplikasi baru yang belum Anda kuasai. Anda...",
    opsi: ["Menunggu pelatihan resmi", "Mempelajarinya sendiri dan bertanya bila perlu",
           "Meminta rekan mengerjakannya", "Tetap memakai cara lama", "Mengikuti setelah rekan lain bisa"],
    poin: [3, 5, 2, 1, 4], bahas: "Tunjukkan inisiatif belajar." }
];
