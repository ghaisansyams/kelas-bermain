/**
 * CMS field registry.
 *
 * Every editable part of the public site is described here as data, not as a
 * bespoke form. Adding a field to a section means adding one line below — the
 * admin UI, the save action and the public reader all follow automatically.
 * This is what keeps the CMS from turning into fifty hand-written forms.
 *
 * Labels are written for Kelas Bermain's staff, so nothing here says "JSON",
 * "schema" or "component".
 */

export type FieldType =
  | "text"
  | "textarea"
  | "image"
  | "url"
  | "color"
  | "number"
  | "boolean"
  | "select"
  | "richtext"
  | "video"
  | "icon";

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  hint?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
}

export interface SectionDef {
  key: string;
  label: string;
  /** Shown under the section title in the admin, in plain language. */
  description: string;
  fields: FieldDef[];
  /** A section fed by a collection links to that collection's editor. */
  collection?: string;
  /** Sections that only pull live data (events, gallery) have no body fields. */
  dataDriven?: boolean;
  /** Renders a purpose-built editor instead of the generic field list. */
  customEditor?: "hero_slides";
}

export interface CollectionDef {
  key: string;
  label: string;
  description: string;
  /** Used for the "Tambah …" button and the empty state. */
  itemNoun: string;
  fields: FieldDef[];
}

export interface PageDef {
  key: string;
  label: string;
  description: string;
  /** Public URL, used by the Preview button. */
  previewPath: string;
  sections: SectionDef[];
}

/* ------------------------------------------------------------------ */
/* Shared field groups                                                 */
/* ------------------------------------------------------------------ */

const headingFields: FieldDef[] = [
  { key: "eyebrow", label: "Label kecil di atas judul", type: "text" },
  { key: "title", label: "Judul", type: "text" },
  { key: "description", label: "Deskripsi", type: "textarea" },
];

const ACCENTS = [
  { value: "brand", label: "Merah bata" },
  { value: "pine", label: "Hijau pinus" },
  { value: "sun", label: "Kuning" },
  { value: "grape", label: "Ungu" },
  { value: "leaf", label: "Hijau daun" },
  { value: "sky", label: "Biru langit" },
];

const PILLAR_ICONS = [
  { value: "compass", label: "Kompas" },
  { value: "mountain", label: "Gunung" },
  { value: "footprints", label: "Jejak kaki" },
  { value: "message", label: "Percakapan" },
];

/* ------------------------------------------------------------------ */
/* Pages                                                               */
/* ------------------------------------------------------------------ */

/** Teks untuk tampilan kosong sebuah halaman daftar. */
function emptyFields(group: string, withButton: boolean): FieldDef[] {
  return [
    { key: "emptyTitle", label: `${group}: judul`, type: "text" },
    { key: "emptyDescription", label: `${group}: deskripsi`, type: "textarea" },
    ...(withButton ? [{ key: "emptyButton", label: `${group}: tulisan tombol`, type: "text" } as FieldDef] : []),
  ];
}

/** Judul bagian atas halaman-halaman lain di website. */
export const PAGES_PAGE: PageDef = {
  key: "pages",
  label: "Judul Halaman",
  description: "Label, judul, dan kalimat pembuka di bagian atas halaman Event, Kegiatan, Update, dan lainnya.",
  previewPath: "/event",
  sections: [
    {
      key: "event",
      label: "Halaman Event",
      description: "Kalimat tentang jumlah kelas yang membuka pendaftaran ditambahkan otomatis di belakang deskripsi.",
      fields: [...headingFields, ...emptyFields("Tampilan kalau belum ada event", true)],
    },
    {
      key: "kegiatan",
      label: "Halaman Kegiatan",
      description: "Jumlah anak dan kegiatan ditambahkan otomatis di belakang deskripsi.",
      fields: [...headingFields, ...emptyFields("Tampilan kalau belum ada kegiatan", true)],
    },
    {
      key: "event_detail",
      label: "Halaman Detail Event",
      description: "Judul bagian di halaman tiap event. Isinya (kegiatan, benefits, ketentuan, rundown) diisi per event di menu Event.",
      fields: [
        { key: "aboutTitle", label: "Judul: Tentang Event", type: "text" },
        { key: "activitiesTitle", label: "Judul: Kegiatan", type: "text" },
        { key: "benefitsTitle", label: "Judul: Benefits", type: "text" },
        { key: "rulesTitle", label: "Judul: Ketentuan Peserta", type: "text" },
        { key: "agendaTitle", label: "Judul: Rundown", type: "text" },
        { key: "relatedTitle", label: "Judul: Event lainnya", type: "text" },
      ],
    },
    {
      key: "kegiatan_detail",
      label: "Halaman Detail Kegiatan",
      description: "Judul bagian di halaman tiap kegiatan. Isinya diisi per kegiatan di menu Kegiatan.",
      fields: [
        { key: "aboutTitle", label: "Judul: Tentang Kegiatan", type: "text" },
        { key: "timelineTitle", label: "Judul: Linimasa", type: "text" },
        { key: "highlightsTitle", label: "Judul: Sorotan", type: "text" },
        { key: "galleryTitle", label: "Judul: Galeri", type: "text" },
        { key: "relatedTitle", label: "Judul: Kegiatan lainnya", type: "text" },
      ],
    },
    {
      key: "update",
      label: "Halaman Update",
      description: "Bagian atas halaman Update.",
      fields: [...headingFields, ...emptyFields("Tampilan kalau belum ada update", false)],
    },
    {
      key: "galeri",
      label: "Halaman Galeri",
      description: "Banner di bagian atas, penjelasan folder Google Drive, dan kotak ajakan ke halaman Kegiatan. Tautan folder Drive diatur di tab Website → Galeri.",
      fields: [
        { key: "bannerLabel", label: "Banner: label kecil", type: "text" },
        { key: "bannerTitle", label: "Banner: judul", type: "text" },
        { key: "bannerCaption", label: "Banner: keterangan", type: "textarea" },
        { key: "bannerImage", label: "Banner: gambar", type: "image", hint: "Kosongkan untuk memakai gambar bawaan." },
        { key: "bannerAlt", label: "Banner: teks alternatif gambar", type: "text" },
        { key: "eyebrow", label: "Penjelasan Drive: label kecil", type: "text" },
        { key: "title", label: "Penjelasan Drive: judul", type: "text" },
        { key: "description", label: "Penjelasan Drive: deskripsi", type: "textarea" },
        { key: "driveEmptyNote", label: "Pesan kalau folder Drive belum diisi", type: "textarea", hint: "Tampil ke pengunjung selama tautan folder di Website → Galeri masih kosong." },
        { key: "cardTitle", label: "Kotak ajakan: judul", type: "text" },
        { key: "cardText", label: "Kotak ajakan: deskripsi", type: "textarea" },
        { key: "cardButton", label: "Kotak ajakan: tulisan tombol", type: "text" },
      ],
    },
    { key: "sertifikat", label: "Halaman Sertifikat", description: "Bagian atas halaman unduh sertifikat.", fields: headingFields },
    {
      key: "affiliate",
      label: "Halaman Affiliate",
      description: "Bagian atas halaman affiliate, kotak bonus, dan judul formulir. Empat langkahnya diatur di bawah.",
      collection: "affiliate_steps",
      fields: [
        ...headingFields,
        { key: "bonusTitle", label: "Kotak bonus: judul", type: "text" },
        { key: "bonusText", label: "Kotak bonus: deskripsi", type: "textarea" },
        { key: "formTitle", label: "Formulir: judul", type: "text" },
        { key: "formNote", label: "Formulir: catatan di bawah judul", type: "textarea" },
      ],
    },
    { key: "cek_tiket", label: "Halaman Cek Tiket", description: "Bagian atas halaman cek status pendaftaran. Label kecil tampil di lencana.", fields: headingFields },
  ],
};

export const HOME_PAGE: PageDef = {
  key: "home",
  label: "Halaman Depan",
  description: "Semua bagian halaman depan, berurutan dari atas ke bawah.",
  previewPath: "/",
  sections: [
    {
      key: "hero",
      label: "Hero",
      description: "Bagian paling atas: judul besar, deskripsi, dan dua tombol.",
      fields: [
        { key: "eyebrow", label: "Label kecil di atas judul", type: "text" },
        { key: "title", label: "Judul besar", type: "textarea" },
        {
          key: "highlight",
          label: "Kata yang diberi warna",
          type: "text",
          hint: "Harus salah satu kata yang ada di judul besar.",
        },
        { key: "description", label: "Deskripsi", type: "textarea" },
        { key: "statValue", label: "Sorotan — isi", type: "text" },
        { key: "statLabel", label: "Sorotan — keterangan", type: "text" },
        {
          key: "emptyTitle",
          label: "Banner saat belum ada event — judul",
          type: "text",
          hint: "Tampil di tempat banner kalau belum ada event yang tayang.",
        },
        { key: "emptyDescription", label: "Banner saat belum ada event — deskripsi", type: "textarea" },
      ],
    },
    {
      key: "hero_slides",
      label: "Gambar Hero",
      description: "Gambar yang berganti otomatis di sebelah judul besar.",
      // Slides are stored as one array inside this section, not as a
      // collection, so the section card renders the existing slides editor
      // instead of the generic collection UI.
      customEditor: "hero_slides",
      fields: [],
    },
    {
      key: "pillars",
      label: "Yang Diasah",
      description: "Kemampuan yang dilatih setiap kegiatan.",
      collection: "pillars",
      fields: headingFields,
    },
    {
      key: "events_teaser",
      label: "Jadwal Kegiatan",
      description: "Judul bagian daftar kelas. Kelasnya sendiri diambil dari menu Event.",
      dataDriven: true,
      fields: [
        ...headingFields,
        { key: "buttonLabel", label: "Tombol Semua Event: tulisan", type: "text" },
        { key: "emptyTitle", label: "Kalau belum ada event: judul", type: "text" },
        { key: "emptyDescription", label: "Kalau belum ada event: deskripsi", type: "textarea" },
        { key: "limit", label: "Jumlah kelas yang ditampilkan", type: "number" },
        {
          key: "sort",
          label: "Urutan",
          type: "select",
          options: [
            { value: "SOONEST", label: "Tanggal terdekat" },
            { value: "NEWEST", label: "Paling baru dibuat" },
            { value: "FEATURED", label: "Yang disorot dulu" },
          ],
        },
        {
          key: "category",
          label: "Hanya kategori tertentu",
          type: "text",
          hint: "Kosongkan untuk menampilkan semua kategori.",
        },
      ],
    },
    {
      key: "join_steps",
      label: "Cara Ikut",
      description: "Langkah-langkah pendaftaran, ditulis ulang di sini kalau alurnya berubah.",
      collection: "join_steps",
      fields: headingFields,
    },
    {
      key: "activities",
      label: "Yang Sudah Kami Jalankan",
      description: "Kegiatan yang sudah berjalan. Isi kartunya diatur di menu Kegiatan; di sini hanya judul bagian dan jumlah yang tampil.",
      dataDriven: true,
      fields: [
        ...headingFields,
        { key: "buttonLabel", label: "Tombol Semua Kegiatan: tulisan", type: "text" },
        { key: "limit", label: "Jumlah yang ditampilkan", type: "number" },
      ],
    },
    {
      key: "gallery",
      label: "Galeri Foto",
      description:
        "Judul bagian galeri. Tautan folder Drive-nya diatur di tab Website → Galeri.",
      dataDriven: true,
      fields: headingFields,
    },
    {
      key: "testimonials",
      label: "Cerita Ayah & Bunda",
      description: "Cerita orang tua, dalam bentuk video.",
      collection: "testimonials",
      fields: headingFields,
    },
    {
      key: "social_feed",
      label: "Ikuti Keseruan",
      description: "Cuplikan Update terbaru dan tautan ke Instagram.",
      fields: [
        ...headingFields,
        { key: "buttonLabel", label: "Tombol — tulisan", type: "text" },
        { key: "buttonHref", label: "Tombol — tujuan", type: "url" },
        { key: "instagramUrl", label: "Tautan Instagram", type: "url" },
        { key: "limit", label: "Jumlah yang ditampilkan", type: "number" },
      ],
    },
    {
      key: "cta",
      label: "Ajakan Daftar",
      description: "Kotak ajakan di bagian paling bawah sebelum footer.",
      fields: [
        { key: "eyebrow", label: "Label kecil di atas judul", type: "text" },
        { key: "title", label: "Judul", type: "text" },
        { key: "description", label: "Deskripsi", type: "textarea" },
        { key: "buttonLabel", label: "Tombol utama — tulisan", type: "text" },
        { key: "buttonHref", label: "Tombol utama — tujuan", type: "url" },
        { key: "secondaryLabel", label: "Tombol kedua — tulisan", type: "text" },
        { key: "secondaryHref", label: "Tombol kedua — tujuan", type: "url" },
      ],
    },
  ],
};

export const GLOBAL_PAGE: PageDef = {
  key: "global",
  label: "Website",
  description: "Pengaturan yang berlaku di seluruh halaman.",
  previewPath: "/",
  sections: [
    {
      key: "identity",
      label: "Identitas Website",
      description: "Nama, logo, dan akun media sosial.",
      fields: [
        { key: "name", label: "Nama website", type: "text" },
        { key: "tagline", label: "Tagline", type: "text" },
        { key: "description", label: "Deskripsi singkat", type: "textarea" },
        { key: "logoUrl", label: "Logo utama", type: "image" },
        { key: "logoMobileUrl", label: "Logo versi HP", type: "image" },
        { key: "faviconUrl", label: "Ikon tab browser", type: "image" },
        { key: "email", label: "Email", type: "text" },
        { key: "whatsapp", label: "WhatsApp", type: "text" },
        { key: "instagramUrl", label: "Instagram", type: "url" },
        { key: "youtubeUrl", label: "YouTube", type: "url" },
        { key: "tiktokUrl", label: "TikTok", type: "url" },
        { key: "facebookUrl", label: "Facebook", type: "url" },
        { key: "threadsUrl", label: "Threads", type: "url" },
      ],
    },
    {
      key: "footer",
      label: "Footer",
      description: "Bagian paling bawah di semua halaman. Daftar tautan Jelajahi diatur di bawah.",
      collection: "footer_links",
      fields: [
        { key: "description", label: "Deskripsi", type: "textarea" },
        { key: "exploreTitle", label: "Judul kolom tautan", type: "text" },
        { key: "contactTitle", label: "Judul kolom kontak", type: "text" },
        { key: "areaLabel", label: "Area kegiatan: label", type: "text" },
        { key: "serviceArea", label: "Area kegiatan: isi", type: "text" },
        { key: "locationNote", label: "Catatan lokasi", type: "text" },
        { key: "officeHours", label: "Jam layanan", type: "text" },
        { key: "dmNote", label: "Kalimat tentang Instagram", type: "text", hint: "Diikuti nama akun Instagram dari Identitas Website." },
        { key: "copyright", label: "Tulisan hak cipta", type: "text" },
        { key: "credit", label: "Tulisan di kanan bawah", type: "text" },
        {
          key: "showWhatsapp",
          label: "Tampilkan nomor WhatsApp",
          type: "boolean",
          hint: "Matikan bila nomor tidak boleh tampil publik.",
        },
      ],
    },
    {
      key: "header",
      label: "Tombol Header",
      description: "Dua tombol di kanan atas (dan di menu HP): tulisan dan tujuannya.",
      fields: [
        { key: "ctaLabel", label: "Tombol utama: tulisan", type: "text" },
        { key: "ctaHref", label: "Tombol utama: tujuan", type: "url" },
        { key: "ticketLabel", label: "Tombol kedua: tulisan", type: "text" },
        { key: "ticketHref", label: "Tombol kedua: tujuan", type: "url" },
      ],
    },
    {
      key: "errors",
      label: "Halaman Tidak Ditemukan",
      description: "Tulisan di halaman 404, saat alamat yang dibuka tidak ada.",
      fields: [
        { key: "title", label: "Judul", type: "text" },
        { key: "description", label: "Deskripsi", type: "textarea" },
        { key: "homeLabel", label: "Tombol pertama: tulisan", type: "text" },
        { key: "eventLabel", label: "Tombol kedua: tulisan", type: "text" },
      ],
    },
    {
      key: "seo",
      label: "SEO",
      description: "Judul dan deskripsi yang muncul di Google dan saat dibagikan.",
      fields: [
        { key: "siteTitle", label: "Judul website", type: "text" },
        { key: "description", label: "Deskripsi", type: "textarea" },
        { key: "keywords", label: "Kata kunci", type: "text" },
        { key: "ogImageUrl", label: "Gambar saat dibagikan", type: "image" },
      ],
    },
    {
      key: "theme",
      label: "Tampilan",
      description:
        "Warna dan bentuk. Kosongkan untuk memakai bawaan — ukuran huruf dan jarak tetap dijaga agar tampilan di HP tidak rusak.",
      fields: [
        { key: "brand", label: "Warna utama", type: "color" },
        { key: "brandInk", label: "Warna utama (gelap)", type: "color" },
        { key: "accent", label: "Warna aksen", type: "color" },
        { key: "canvas", label: "Warna latar halaman", type: "color" },
        { key: "surface", label: "Warna latar kartu", type: "color" },
        { key: "ink", label: "Warna teks", type: "color" },
        { key: "muted", label: "Warna teks samar", type: "color" },
        { key: "line", label: "Warna garis", type: "color" },
        {
          key: "radiusButton",
          label: "Kelengkungan tombol",
          type: "text",
          placeholder: "contoh: 999px",
        },
        {
          key: "radiusCard",
          label: "Kelengkungan kartu",
          type: "text",
          placeholder: "contoh: 20px",
        },
      ],
    },
  ],
};

export const PAGES: PageDef[] = [GLOBAL_PAGE, HOME_PAGE, PAGES_PAGE];

/* ------------------------------------------------------------------ */
/* Collections                                                         */
/* ------------------------------------------------------------------ */

export const COLLECTIONS: CollectionDef[] = [
  {
    key: "join_steps",
    label: "Cara Ikut",
    description: "Langkah pendaftaran yang tampil berurutan di beranda.",
    itemNoun: "langkah",
    fields: [
      { key: "title", label: "Nama langkah", type: "text" },
      { key: "description", label: "Penjelasan", type: "textarea" },
    ],
  },
  {
    key: "pillars",
    label: "Yang Diasah",
    description: "Kemampuan yang dilatih di setiap kegiatan.",
    itemNoun: "kemampuan",
    fields: [
      { key: "title", label: "Nama kemampuan", type: "text" },
      { key: "description", label: "Penjelasan", type: "textarea" },
      { key: "icon", label: "Ikon", type: "select", options: PILLAR_ICONS },
      { key: "accent", label: "Warna", type: "select", options: ACCENTS },
    ],
  },
  {
    key: "footer_links",
    label: "Tautan Footer",
    description: "Daftar tautan di kolom Jelajahi pada footer.",
    itemNoun: "tautan",
    fields: [
      { key: "label", label: "Tulisan", type: "text" },
      { key: "href", label: "Tujuan", type: "url", placeholder: "/event" },
    ],
  },
  {
    key: "affiliate_steps",
    label: "Langkah Affiliate",
    description: "Langkah-langkah yang tampil berurutan di halaman Affiliate.",
    itemNoun: "langkah",
    fields: [
      { key: "title", label: "Nama langkah", type: "text" },
      { key: "description", label: "Penjelasan", type: "textarea" },
    ],
  },
  {
    key: "testimonials",
    label: "Cerita Ayah & Bunda",
    description: "Cerita orang tua dalam bentuk video.",
    itemNoun: "cerita",
    fields: [
      { key: "name", label: "Nama", type: "text" },
      { key: "role", label: "Keterangan", type: "text", placeholder: "Bunda dari Alya, 6 tahun" },
      { key: "quote", label: "Kutipan (deskripsi)", type: "textarea" },
      {
        key: "video",
        label: "Video",
        type: "video",
        hint: "Tempel tautan YouTube, atau unggah video dari file (MP4 atau WEBM, maksimal 50 MB). Boleh dikosongkan: kartu tampil dengan tulisan Segera hadir.",
      },
      { key: "thumbnailUrl", label: "Gambar sampul", type: "image", hint: "Opsional. Kalau kosong, dipakai gambar dari YouTube atau bingkai pertama video." },
      { key: "eventTitle", label: "Kelas yang diikuti", type: "text" },
    ],
  },
  {
    key: "updates",
    label: "Update",
    description: "Kabar singkat bergaya Instagram di halaman Update.",
    itemNoun: "update",
    fields: [
      { key: "title", label: "Judul", type: "text" },
      { key: "slug", label: "Alamat halaman", type: "text" },
      { key: "excerpt", label: "Ringkasan", type: "textarea" },
      { key: "caption", label: "Caption lengkap (termasuk hashtag)", type: "textarea" },
      { key: "imageUrl", label: "Gambar", type: "image" },
      { key: "category", label: "Kategori", type: "text" },
      { key: "postUrl", label: "Tautan postingan Instagram", type: "url" },
      { key: "publishedAt", label: "Tanggal", type: "text", placeholder: "2026-10-06" },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "DRAFT", label: "Draf — belum tayang" },
          { value: "PUBLISHED", label: "Terbit" },
          { value: "ARCHIVED", label: "Diarsipkan" },
        ],
      },
    ],
  },
];

export function findCollection(key: string): CollectionDef | undefined {
  return COLLECTIONS.find((item) => item.key === key);
}

export function findPage(key: string): PageDef | undefined {
  return PAGES.find((item) => item.key === key);
}

export function findSection(pageKey: string, sectionKey: string): SectionDef | undefined {
  return findPage(pageKey)?.sections.find((item) => item.key === sectionKey);
}
