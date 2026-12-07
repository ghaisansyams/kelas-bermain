import type { Testimonial } from "@/lib/types";

/**
 * Cerita orang tua. Isinya masih contoh (lorem ipsum) sampai testimoni asli
 * dan rekaman videonya tersedia. Tanpa `video`, kartunya tampil dengan tulisan
 * "Segera hadir"; tambahkan `video` per item (atau isi lewat CMS) begitu
 * rekamannya ada, komponennya tidak perlu berubah.
 */
const LOREM =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.";

export const testimonials: Testimonial[] = [
  {
    id: "tst-001",
    name: "Bunda Sekar",
    role: "Orang tua peserta, Depok",
    quote: LOREM,
    avatar: { src: "/images/orangtua-01.jpg", alt: "Potret Bunda Sekar", width: 320, height: 320 },
    eventTitle: "Pemadam Cilik",
  },
  {
    id: "tst-002",
    name: "Ayah Fajar",
    role: "Orang tua peserta, Jakarta",
    quote: LOREM,
    avatar: { src: "/images/orangtua-02.jpg", alt: "Potret Ayah Fajar", width: 320, height: 320 },
    eventTitle: "Tentara Cilik",
  },
  {
    id: "tst-003",
    name: "Bunda Nabila",
    role: "Orang tua peserta, Tangerang Selatan",
    quote: LOREM,
    avatar: { src: "/images/orangtua-03.jpg", alt: "Potret Bunda Nabila", width: 320, height: 320 },
    eventTitle: "Little Farmer",
  },
  {
    id: "tst-004",
    name: "Bunda Rani",
    role: "Orang tua peserta, Depok",
    quote: LOREM,
    avatar: { src: "/images/orangtua-04.jpg", alt: "Potret Bunda Rani", width: 320, height: 320 },
    eventTitle: "Decorate Mini Cake",
  },
];
