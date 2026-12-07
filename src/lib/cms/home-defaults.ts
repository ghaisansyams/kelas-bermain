/**
 * Teks yang tampil di website kalau CMS belum mengisi apa pun. Dipakai dua
 * tempat: komponen publik sebagai cadangan, dan pembuatan isi awal CMS di
 * server baru. Karena sumbernya satu, isi awal CMS selalu sama persis dengan
 * yang sudah dilihat pengunjung.
 */

export interface HeadingDefaults {
  eyebrow: string;
  title: string;
  description: string;
}

export const PILLARS_HEADING: HeadingDefaults = {
  eyebrow: "Yang diasah",
  title: "Empat keterampilan yang diasah di setiap kegiatan",
  description:
    "Temanya berganti setiap pekan — memasak, bertani, mengenal profesi. Tapi empat hal ini selalu jadi tujuannya.",
};

export const EVENTS_TEASER_HEADING: HeadingDefaults = {
  eyebrow: "Jadwal kegiatan",
  title: "Kelas yang bisa diikuti si kecil",
  description:
    "Pilih yang paling sesuai usia dan minat anak. Detail agenda, biaya, dan fasilitas ada di setiap halaman kelas.",
};

export const JOIN_STEPS_HEADING: HeadingDefaults = {
  eyebrow: "Cara ikut",
  title: "Empat langkah, selesai dalam lima menit",
  description:
    "Pendaftaran dibuat sesederhana mungkin untuk Ayah dan Bunda. Tidak perlu membuat akun, tidak perlu mengunduh aplikasi.",
};

export const ACTIVITIES_HEADING: HeadingDefaults = {
  eyebrow: "Kegiatan terbaru",
  title: "Yang sudah kami jalankan",
  description:
    "Dokumentasi kelas yang sudah berlangsung — dari kebun di Tangerang Selatan sampai hangar pesawat di Jakarta.",
};

export const GALLERY_HEADING: HeadingDefaults = {
  eyebrow: "Galeri",
  title: "Sekilas keseruan di kelas",
  description: "Momen yang sempat kami abadikan di beberapa kegiatan terakhir.",
};

export const TESTIMONIALS_HEADING: HeadingDefaults = {
  eyebrow: "Kata orang tua",
  title: "Cerita dari Ayah & Bunda",
  description: "Video singkat dari orang tua peserta, direkam setelah kelas selesai.",
};

export const SOCIAL_FEED_DEFAULTS = {
  eyebrow: "Update terbaru",
  title: "Ikuti keseruan Kelas Bermain",
  description: "Kabar kegiatan, pengumuman, dan dokumentasi kelas terbaru kami.",
  buttonLabel: "Lihat Semua Update",
  buttonHref: "/update",
  instagramUrl: "https://instagram.com/kelasbermain.id",
  instagramLabel: "Lihat di Instagram",
};

export const CTA_DEFAULTS = {
  eyebrow: "Kuota terbatas",
  title: "Siap ikut kelas berikutnya?",
  description:
    "Pilih kelas yang sesuai usia anak, isi formulir singkat, selesaikan pembayaran, dan sampai jumpa di lokasi.",
  buttonLabel: "Daftar Kelas",
  buttonHref: "/event",
  secondaryLabel: "Lihat Galeri",
  secondaryHref: "/galeri",
};

/** Judul halaman-halaman lain (tab "Judul Halaman" di CMS). */
export const PAGE_HEADINGS: Record<string, HeadingDefaults> = {
  event: {
    eyebrow: "Agenda",
    title: "Jadwal Kelas Bermain",
    description: "Kelas satu hari untuk anak usia 3–15 tahun di Jabodetabek.",
  },
  kegiatan: {
    eyebrow: "Jejak kami",
    title: "Kegiatan Kelas Bermain",
    description: "Kelas yang sudah berlangsung.",
  },
  update: {
    eyebrow: "Update",
    title: "Update Kelas Bermain",
    description:
      "Postingan terbaru langsung dari Instagram Kelas Bermain — kegiatan, cerita, dan pengumuman kelas.",
  },
  sertifikat: {
    eyebrow: "Sertifikat",
    title: "Unduh sertifikat anak",
    description:
      "Masukkan nomor WhatsApp yang dipakai saat mendaftar, lalu nomor pendaftaran atau nama anak. Sertifikat yang sudah terbit bisa langsung diunduh sebagai PDF atau gambar.",
  },
  affiliate: {
    eyebrow: "Affiliate",
    title: "Dapat penghasilan tambahan, modal HP",
    description:
      "Bagikan kelas Kelas Bermain ke jaringanmu dengan kode pribadi. Setiap peserta yang mendaftar dan membayar memakai kodemu, kamu dapat komisi.",
  },
  cek_tiket: {
    eyebrow: "Cek Tiket",
    title: "Cek Status Pendaftaran",
    description:
      "Masukkan nomor pendaftaran dan kontak yang kamu pakai saat mendaftar untuk melihat apakah pembayarannya sudah berhasil atau masih menunggu.",
  },
};

/* ------------------------------------------------------------------ */
/* Teks lain yang dulu tertulis di kode, kini bisa diedit di CMS       */
/* ------------------------------------------------------------------ */

/** Dua tombol di header (CMS: Website → Tombol Header). */
export const HEADER_DEFAULTS = {
  ctaLabel: "Daftar Kelas",
  ctaHref: "/event",
  ticketLabel: "Cek Tiket",
  ticketHref: "/cek-tiket",
};

/** Teks di footer selain deskripsi, kontak, dan hak cipta (CMS: Website → Footer). */
export const FOOTER_DEFAULTS = {
  exploreTitle: "Jelajahi",
  areaLabel: "Area kegiatan",
  serviceArea: "Jabodetabek",
  locationNote: "Lokasi berpindah mengikuti jadwal tiap kelas.",
  officeHours: "Senin – Jumat, 09.00 – 17.00 WIB",
  dmNote: "Pertanyaan paling cepat dijawab lewat direct message Instagram",
  credit: "Dibangun untuk komunitas belajar di Indonesia.",
};

/** Halaman 404 (CMS: Website → Halaman Tidak Ditemukan). */
export const NOT_FOUND_DEFAULTS = {
  title: "Halaman ini tidak ditemukan",
  description:
    "Tautannya mungkin salah ketik, atau halaman yang kamu cari sudah dipindahkan. Coba mulai lagi dari salah satu halaman berikut.",
  homeLabel: "Kembali ke Beranda",
  eventLabel: "Lihat Event",
};

/** Halaman Galeri: banner dan dua blok teks di bawahnya (CMS: Judul Halaman → Halaman Galeri). */
export const GALERI_DEFAULTS = {
  eyebrow: "Dokumentasi",
  title: "Semua foto ada di Google Drive",
  description:
    "Agar Ayah dan Bunda mudah mengunduhnya, dokumentasi lengkap setiap kelas kami simpan di satu folder Google Drive yang terbuka untuk umum.",
  bannerLabel: "Galeri",
  bannerTitle: "Keseruan Kelas Bermain dalam gambar",
  bannerCaption: "Dokumentasi dari kelas memasak sampai kunjungan ke hangar pesawat.",
  bannerAlt: "Anak-anak duduk bersama mengangkat tangan saat mengikuti kegiatan Kelas Bermain",
  bannerImage: "",
  cardTitle: "Mencari dokumentasi satu kelas tertentu?",
  cardText: "Setiap halaman kegiatan memuat cerita, linimasa, dan foto dari kelas tersebut.",
  cardButton: "Lihat Kegiatan",
  driveEmptyNote: "Folder dokumentasi sedang kami siapkan dan akan segera bisa dibuka di sini.",
};

/** Bonus dan formulir di halaman Affiliate. Empat langkahnya ada di koleksi "Langkah Affiliate". */
export const AFFILIATE_DEFAULTS = {
  bonusTitle: "Bonus Affiliator",
  bonusText: "Ikut kegiatan Kelas Bermain sendiri? Affiliator aktif mendapat potongan harga khusus.",
  formTitle: "Form Pendaftaran Affiliator",
  formNote: "Data rekening dipakai khusus untuk pencairan komisi dan hanya bisa dilihat tim internal.",
};

/** Tampilan kosong di halaman daftar, saat belum ada isinya. */
export const EMPTY_STATE_DEFAULTS = {
  event: {
    emptyTitle: "Segera hadir",
    emptyDescription: "Jadwal kelas berikutnya sedang kami siapkan. Ikuti kabar terbarunya di halaman Update.",
    emptyButton: "Lihat Update",
  },
  kegiatan: {
    emptyTitle: "Kegiatan segera hadir",
    emptyDescription:
      "Dokumentasi kegiatan kami sedang disiapkan. Sementara itu, lihat jadwal kelas yang bisa kamu ikuti.",
    emptyButton: "Lihat Event",
  },
  update: {
    emptyTitle: "Belum ada update",
    emptyDescription: "Postingan Instagram terbaru akan muncul di sini setelah sinkronisasi berikutnya.",
  },
};

/** Empat langkah di halaman Affiliate. Judul langkah ketiga memuat nominal komisi. */
export const AFFILIATE_STEP_DEFAULTS = (commission: string): { title: string; description: string }[] => [
  {
    title: "Daftar Affiliator",
    description: "Isi data pendaftaran di bawah. Kode affiliate pribadimu diterbitkan setelah tim kami verifikasi.",
  },
  {
    title: "Gabung Grup & Share",
    description: "Tim menyiapkan flyer, caption, dan info kegiatan. Share ke keluarga, teman, atau media sosialmu.",
  },
  {
    title: `Komisi ${commission}/Peserta`,
    description: "Setiap peserta yang daftar dan membayar memakai kodemu, kamu mendapat komisi.",
  },
  {
    title: "Cair H-1",
    description: "Komisi ditransfer ke rekening yang kamu daftarkan, sehari sebelum kegiatan berlangsung.",
  },
];

/** Judul bagian di halaman detail event (CMS: Judul Halaman → Halaman Detail Event). */
export const EVENT_DETAIL_DEFAULTS = {
  aboutTitle: "Tentang Event",
  activitiesTitle: "Kegiatan",
  benefitsTitle: "Benefits",
  rulesTitle: "Ketentuan Peserta",
  agendaTitle: "Rundown",
  relatedTitle: "Event lainnya",
};

/** Judul bagian di halaman detail kegiatan (CMS: Judul Halaman → Halaman Detail Kegiatan). */
export const KEGIATAN_DETAIL_DEFAULTS = {
  aboutTitle: "Tentang Kegiatan",
  timelineTitle: "Linimasa Kegiatan",
  highlightsTitle: "Sorotan",
  galleryTitle: "Galeri Kegiatan",
  relatedTitle: "Kegiatan lainnya",
};

/** Tombol dan tampilan kosong pada dua bagian beranda (CMS: Halaman Depan). */
export const EVENTS_TEASER_EXTRA = {
  buttonLabel: "Semua Event",
  emptyTitle: "Segera hadir",
  emptyDescription:
    "Jadwal kelas berikutnya sedang kami siapkan. Ikuti Instagram kami agar tidak ketinggalan pengumuman.",
};

export const ACTIVITIES_EXTRA = {
  buttonLabel: "Semua Kegiatan",
};
