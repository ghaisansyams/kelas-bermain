import { phoneKey } from "@/lib/utils/validation";

/**
 * Pesan WhatsApp manual untuk admin, isinya sama dengan empat email otomatis:
 *   tagihan (atau konfirmasi untuk kelas gratis), bukti diterima, lunas, bukti ditolak.
 *
 * Dipakai kalau email pendaftar salah ketik atau tidak sampai: admin membuka
 * pesannya di WhatsApp dan menekan Kirim sendiri. Tidak ada yang terkirim
 * otomatis. Tiket QR tidak bisa dilampirkan lewat tautan wa.me, jadi pesan lunas
 * mengarahkan ke halaman tiket di website.
 */

export type WhatsappTemplateKey = "tagihan" | "bukti" | "lunas" | "ditolak" | "gratis";

export interface WhatsappTemplate {
  key: WhatsappTemplateKey;
  label: string;
  /** Kapan template ini dipakai, ditampilkan di bawah pilihan. */
  hint: string;
  text: string;
}

export interface WhatsappInput {
  parentName: string;
  event: { title: string; date: string; time: string; location: string };
  children: { name: string; registrationNumber: string }[];
  leadNumber: string;
  total: string;
  invoiceNumber?: string;
  accounts: { bank: string; number: string; holder: string }[];
  /** Batas waktu bayar yang sudah diformat, atau kosong. */
  deadline?: string;
  statusUrl: string;
  rejectionReason?: string | null;
  officeHours: string;
  siteName: string;
}

/** Nomor internasional tanpa tanda plus: 0812… dan +62812… menjadi 62812…. */
export function waNumber(phone: string): string {
  return `62${phoneKey(phone)}`;
}

export function waLink(phone: string, text: string): string {
  return `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;
}

const eventBlock = (input: WhatsappInput): string[] => [
  `*Kelas*: ${input.event.title}`,
  `*Tanggal*: ${input.event.date}`,
  `*Waktu*: ${input.event.time}`,
  `*Lokasi*: ${input.event.location}`,
];

const childBlock = (input: WhatsappInput): string[] => [
  "*Nomor pendaftaran*",
  ...input.children.map((child) => `- ${child.name}: ${child.registrationNumber}`),
];

const closing = (input: WhatsappInput): string[] => [
  "",
  `Kalau ada yang ingin ditanyakan, balas pesan ini ya. Terima kasih, ${input.siteName}.`,
];

function tagihan(input: WhatsappInput): string {
  return [
    `Halo ${input.parentName}, terima kasih sudah mendaftar di ${input.siteName}.`,
    "",
    "Pendaftaran Ananda sudah kami terima, tinggal satu langkah lagi yaitu pembayaran. Kursi Ananda baru aman setelah pembayaran kami verifikasi.",
    "",
    ...eventBlock(input),
    "",
    ...childBlock(input),
    "",
    `*Total bayar: ${input.total}*`,
    "",
    "*Cara bayar*",
    "1. Transfer sesuai total ke salah satu rekening ini:",
    ...input.accounts.map((a) => `   ${a.bank} ${a.number} a.n. ${a.holder}`),
    "2. Tulis nomor pendaftaran pada berita transfer.",
    "3. Kirim foto bukti transfer lewat tautan ini:",
    input.statusUrl,
    ...(input.deadline ? ["", `Mohon selesaikan sebelum ${input.deadline}.`] : []),
    ...closing(input),
  ].join("\n");
}

function gratis(input: WhatsappInput): string {
  return [
    `Halo ${input.parentName}, terima kasih sudah mendaftar di ${input.siteName}.`,
    "",
    "Pendaftaran Ananda sudah kami terima. Kelas ini gratis, jadi tidak ada yang perlu dibayar. Simpan pesan ini sebagai bukti pendaftaran.",
    "",
    ...eventBlock(input),
    "",
    ...childBlock(input),
    "",
    "Tiket QR masuk bisa dibuka di tautan ini (satu QR untuk satu anak, tunjukkan kepada petugas saat tiba):",
    input.statusUrl,
    ...closing(input),
  ].join("\n");
}

function bukti(input: WhatsappInput): string {
  return [
    `Halo ${input.parentName}, terima kasih. Bukti transfer untuk pendaftaran ${input.leadNumber} sudah kami terima dan sedang diperiksa tim ${input.siteName}.`,
    "",
    ...eventBlock(input),
    `*Total bayar*: ${input.total}`,
    "",
    "*Selanjutnya*",
    `1. Tim kami memeriksa pembayaran pada jam kerja (${input.officeHours}).`,
    "2. Hasilnya kami kabari lewat WhatsApp ini, lunas atau perlu perbaikan.",
    "3. Tidak perlu mengirim ulang bukti transfer.",
    "",
    "Status pendaftaran bisa dilihat di sini:",
    input.statusUrl,
    "",
    "Kursi Ananda baru terkunci setelah pembayaran kami verifikasi.",
    ...closing(input),
  ].join("\n");
}

function lunas(input: WhatsappInput): string {
  return [
    `Halo ${input.parentName}, pembayaran sudah kami verifikasi dan kursi Ananda resmi terkunci. Sampai jumpa di kelas!`,
    "",
    ...eventBlock(input),
    "",
    ...childBlock(input),
    "",
    ...(input.invoiceNumber ? [`*Nomor invoice*: ${input.invoiceNumber}`] : []),
    `*Total dibayar*: ${input.total}`,
    "",
    `*Tiket masuk*${input.children.length > 1 ? " (satu QR per anak)" : ""}`,
    "Buka tiket QR di tautan ini dan tunjukkan kepada petugas saat tiba di lokasi:",
    input.statusUrl,
    "Kalau layar HP terlalu redup, naikkan kecerahan sebelum dipindai.",
    ...closing(input),
  ].join("\n");
}

function ditolak(input: WhatsappInput): string {
  return [
    `Halo ${input.parentName}, mohon maaf, kami belum bisa memverifikasi bukti transfer untuk pendaftaran ${input.leadNumber}.`,
    "",
    `*Alasan dari tim kami*: ${input.rejectionReason?.trim() || "(tulis alasannya di sini)"}`,
    "",
    ...eventBlock(input),
    `*Total bayar*: ${input.total}`,
    "",
    "Silakan kirim ulang bukti transfer yang sesuai lewat tautan ini:",
    input.statusUrl,
    "",
    "Kursi Ananda tetap kami simpan selama batas waktu pembayaran masih berlaku.",
    ...closing(input),
  ].join("\n");
}

/** Template yang relevan: kelas gratis hanya punya satu, kelas berbayar empat. */
export function buildWhatsappTemplates(input: WhatsappInput, needsPayment: boolean): WhatsappTemplate[] {
  if (!needsPayment) {
    return [
      {
        key: "gratis",
        label: "Pendaftaran diterima",
        hint: "Konfirmasi pendaftaran kelas gratis, sama dengan email pertama.",
        text: gratis(input),
      },
    ];
  }
  return [
    {
      key: "tagihan",
      label: "Tagihan",
      hint: "Total, nomor rekening, dan cara bayar. Sama dengan email pendaftaran.",
      text: tagihan(input),
    },
    {
      key: "bukti",
      label: "Bukti diterima",
      hint: "Memberi tahu bukti transfer sudah masuk dan sedang diperiksa.",
      text: bukti(input),
    },
    {
      key: "lunas",
      label: "Lunas",
      hint: "Pembayaran terverifikasi, dengan tautan tiket QR.",
      text: lunas(input),
    },
    {
      key: "ditolak",
      label: "Bukti ditolak",
      hint: "Bukti transfer belum sesuai, lengkap dengan alasan dan tautan kirim ulang.",
      text: ditolak(input),
    },
  ];
}

/** Template yang paling cocok untuk status pembayaran saat ini. */
export function recommendedTemplate(status: string | null, needsPayment: boolean): WhatsappTemplateKey {
  if (!needsPayment) return "gratis";
  if (status === "WAITING_VERIFICATION") return "bukti";
  if (status === "PAID") return "lunas";
  if (status === "REJECTED" || status === "FAILED") return "ditolak";
  return "tagihan";
}
