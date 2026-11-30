import { siteConfig } from "@/data/site";

/**
 * Empat email yang sengaja dibuat, tidak lebih:
 *   1. Pendaftaran diterima  — sekaligus tagihan dan cara bayar (kelas berbayar).
 *   2. Bukti diterima        — tanda bahwa unggahan masuk dan sedang diperiksa admin.
 *   3. Pembayaran lunas      — bukti pendaftaran sah, dikirim saat admin memverifikasi.
 *   4. Bukti belum sesuai    — alasan dan cara memperbaikinya.
 * Satu kejadian, satu email, satu tombol. Isinya HTML berbasis tabel dengan
 * gaya inline karena itulah yang dipahami Gmail, Outlook, dan Apple Mail.
 */

const BRAND = "#d93a2b";
const INK = "#1e1b18";
const MUTED = "#6b645d";
const LINE = "#e8e1d8";
const CANVAS = "#faf7f2";

export interface MailLine {
  label: string;
  value: string;
}

interface Layout {
  preheader: string;
  badge: string;
  badgeTone: "amber" | "green" | "red";
  title: string;
  intro: string;
  sections: { heading?: string; lines?: MailLine[]; total?: MailLine; html?: string }[];
  cta?: { label: string; url: string };
  footnote?: string;
}

export function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const TONES = {
  amber: { bg: "#fdf1d6", fg: "#8a5a00" },
  green: { bg: "#dff3e7", fg: "#1c6b3f" },
  red: { bg: "#fdecea", fg: "#8c2318" },
};

function renderLines(lines: MailLine[]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lines
    .map(
      (line) =>
        `<tr><td style="padding:6px 0;color:${MUTED};font-size:14px;vertical-align:top;width:40%">${esc(line.label)}</td><td style="padding:6px 0;color:${INK};font-size:14px;font-weight:600;text-align:right;vertical-align:top">${esc(line.value)}</td></tr>`,
    )
    .join("")}</table>`;
}

function render(layout: Layout): { html: string; text: string } {
  const tone = TONES[layout.badgeTone];
  const sections = layout.sections
    .map((section) => {
      const parts: string[] = [];
      if (section.heading) {
        parts.push(
          `<p style="margin:0 0 6px;color:${MUTED};font-size:12px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase">${esc(section.heading)}</p>`,
        );
      }
      if (section.lines) parts.push(renderLines(section.lines));
      if (section.total) {
        parts.push(
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;border-top:1px solid ${LINE}"><tr><td style="padding-top:10px;color:${INK};font-size:15px;font-weight:700">${esc(section.total.label)}</td><td style="padding-top:10px;color:${BRAND};font-size:20px;font-weight:800;text-align:right">${esc(section.total.value)}</td></tr></table>`,
        );
      }
      if (section.html) parts.push(section.html);
      return `<tr><td style="padding:0 28px 22px">${parts.join("")}</td></tr>`;
    })
    .join("");

  const cta = layout.cta
    ? `<tr><td style="padding:4px 28px 26px" align="center"><a href="${esc(layout.cta.url)}" style="display:inline-block;background:${BRAND};color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;padding:14px 28px;border-radius:999px">${esc(layout.cta.label)}</a></td></tr>`
    : "";

  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(layout.title)}</title></head>
<body style="margin:0;padding:0;background:${CANVAS};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(layout.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CANVAS}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ${LINE};border-radius:20px;overflow:hidden">
<tr><td style="background:${BRAND};padding:18px 28px;color:#ffffff;font-size:18px;font-weight:800">${esc(siteConfig.name)}</td></tr>
<tr><td style="padding:26px 28px 8px">
<span style="display:inline-block;background:${tone.bg};color:${tone.fg};font-size:11px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;padding:5px 12px;border-radius:999px">${esc(layout.badge)}</span>
<h1 style="margin:14px 0 8px;color:${INK};font-size:24px;line-height:1.25">${esc(layout.title)}</h1>
<p style="margin:0 0 18px;color:#453f39;font-size:15px;line-height:1.6">${esc(layout.intro)}</p>
</td></tr>
${sections}
${cta}
<tr><td style="padding:18px 28px 26px;border-top:1px solid ${LINE};color:${MUTED};font-size:12px;line-height:1.6">
${layout.footnote ? `${esc(layout.footnote)}<br><br>` : ""}Ada pertanyaan? Balas email ini atau tulis ke ${esc(siteConfig.email)}.<br>${esc(siteConfig.name)} · ${esc(siteConfig.serviceArea)}
</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    layout.title,
    "",
    layout.intro,
    "",
    ...layout.sections.flatMap((section) => [
      ...(section.heading ? [section.heading.toUpperCase()] : []),
      ...(section.lines ?? []).map((l) => `${l.label}: ${l.value}`),
      ...(section.total ? [`${section.total.label}: ${section.total.value}`] : []),
      "",
    ]),
    ...(layout.cta ? [`${layout.cta.label}: ${layout.cta.url}`, ""] : []),
    ...(layout.footnote ? [layout.footnote, ""] : []),
    `Ada pertanyaan? Balas email ini atau tulis ke ${siteConfig.email}.`,
    siteConfig.name,
  ].join("\n");

  return { html, text };
}

/* ------------------------------------------------------------------ */

export interface MailEvent {
  title: string;
  date: string;
  time: string;
  location: string;
}

export interface MailChild {
  name: string;
  registrationNumber: string;
}

const eventLines = (event: MailEvent): MailLine[] => [
  { label: "Kelas", value: event.title },
  { label: "Tanggal", value: event.date },
  { label: "Waktu", value: event.time },
  { label: "Lokasi", value: event.location },
];

export interface MailTicket extends MailChild {
  /** Content-ID gambar QR yang dilampirkan pada email. */
  cid: string;
}

/** Satu kartu QR per anak; gambarnya dilampirkan inline lewat cid. */
function ticketsHtml(tickets: MailTicket[]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${tickets
    .map(
      (t) =>
        `<tr><td align="center" style="padding:6px 0 14px"><table role="presentation" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-radius:16px"><tr><td align="center" style="padding:16px 22px"><p style="margin:0 0 8px;color:${INK};font-size:15px;font-weight:800">${esc(t.name)}</p><img src="cid:${esc(t.cid)}" width="190" height="190" alt="QR tiket ${esc(t.registrationNumber)}" style="display:block;margin:0 auto;border-radius:8px"><p style="margin:8px 0 0;color:${INK};font-family:ui-monospace,Menlo,Consolas,monospace;font-size:14px;font-weight:700;letter-spacing:.5px">${esc(t.registrationNumber)}</p></td></tr></table></td></tr>`,
    )
    .join("")}</table><p style="margin:0;color:${MUTED};font-size:13px;line-height:1.6;text-align:center">Tunjukkan QR ini kepada petugas saat tiba di lokasi. Satu QR berlaku untuk satu anak.</p>`;
}

const childLines = (children: MailChild[]): MailLine[] =>
  children.map((child) => ({ label: child.name, value: child.registrationNumber }));

/** Email 1. Untuk kelas berbayar ini juga tagihannya: jumlah, rekening, batas waktu, tombol unggah bukti. */
export function registrationReceivedMail(input: {
  parentName: string;
  event: MailEvent;
  children: MailChild[];
  needsPayment: boolean;
  priceLines: MailLine[];
  total: string;
  accounts: { bank: string; number: string; holder: string }[];
  deadline?: string;
  statusUrl: string;
  /** Hanya untuk kelas gratis; kelas berbayar mendapat QR setelah lunas. */
  tickets?: MailTicket[];
}) {
  const sections: Layout["sections"] = [
    { heading: "Kelas", lines: eventLines(input.event) },
    { heading: "Nomor pendaftaran", lines: childLines(input.children) },
  ];
  if (input.tickets?.length) sections.push({ heading: "Tiket masuk", html: ticketsHtml(input.tickets) });

  if (input.needsPayment) {
    sections.push({ heading: "Rincian biaya", lines: input.priceLines, total: { label: "Total bayar", value: input.total } });
    const accountHtml = input.accounts
      .map(
        (a) =>
          `<tr><td style="padding:10px 12px;border:1px solid ${LINE};border-radius:12px"><span style="color:${MUTED};font-size:12px">${esc(a.bank)} · a.n. ${esc(a.holder)}</span><br><span style="color:${INK};font-size:20px;font-weight:800;letter-spacing:1px;font-family:ui-monospace,Menlo,Consolas,monospace">${esc(a.number)}</span></td></tr><tr><td style="height:8px"></td></tr>`,
      )
      .join("");
    sections.push({
      heading: "Cara bayar",
      html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${accountHtml}</table>
<ol style="margin:6px 0 0;padding-left:18px;color:#453f39;font-size:14px;line-height:1.7"><li>Transfer sesuai total ke salah satu rekening di atas.</li><li>Tulis nomor pendaftaran pada berita transfer.</li><li>Klik tombol di bawah, lalu unggah foto bukti transfernya.</li></ol>${input.deadline ? `<p style="margin:10px 0 0;color:#8a5a00;font-size:13px;font-weight:700">Mohon selesaikan sebelum ${esc(input.deadline)}.</p>` : ""}`,
    });
  }

  const layout: Layout = {
    preheader: input.needsPayment
      ? `Total ${input.total}. Selesaikan pembayaran dan unggah bukti transfernya.`
      : "Pendaftaran Ananda sudah kami terima.",
    badge: input.needsPayment ? "Menunggu pembayaran" : "Pendaftaran diterima",
    badgeTone: "amber",
    title: input.needsPayment ? "Pendaftaran diterima, tinggal satu langkah lagi" : "Pendaftaran Ananda sudah kami terima",
    intro: input.needsPayment
      ? `Halo ${input.parentName}, terima kasih sudah mendaftar. Kursi Ananda baru aman setelah pembayaran kami verifikasi.`
      : `Halo ${input.parentName}, terima kasih sudah mendaftar. Kelas ini gratis, jadi tidak ada yang perlu dibayar. Simpan email ini sebagai bukti pendaftaran.`,
    sections,
    cta: { label: input.needsPayment ? "Unggah Bukti Transfer" : "Lihat Status Pendaftaran", url: input.statusUrl },
    footnote: input.needsPayment
      ? "Setelah bukti kami periksa, Bunda/Ayah akan menerima email konfirmasi lunas."
      : "Kalau ada perubahan jadwal atau tempat, kami kabari lewat email ini.",
  };

  return {
    subject: input.needsPayment
      ? `Selesaikan pembayaran · ${input.event.title}`
      : `Pendaftaran diterima · ${input.event.title}`,
    ...render(layout),
  };
}

/** Email 2. Dikirim begitu bukti transfer terunggah, sebelum admin memeriksanya. */
export function proofReceivedMail(input: {
  parentName: string;
  event: MailEvent;
  registrationNumber: string;
  total: string;
  statusUrl: string;
}) {
  const layout: Layout = {
    preheader: "Bukti transfer sudah kami terima dan sedang diperiksa tim.",
    badge: "Sedang diperiksa",
    badgeTone: "amber",
    title: "Bukti transfer diterima, sedang kami periksa",
    intro: `Halo ${input.parentName}, terima kasih. Bukti transfer untuk pendaftaran ${input.registrationNumber} sudah masuk dan sedang dicek tim Kelas Bermain.`,
    sections: [
      { heading: "Kelas", lines: eventLines(input.event), total: { label: "Total bayar", value: input.total } },
      {
        heading: "Selanjutnya",
        html: `<ol style="margin:0;padding-left:18px;color:#453f39;font-size:14px;line-height:1.7"><li>Tim kami memeriksa pembayaran pada jam kerja (${esc(siteConfig.officeHours)}).</li><li>Hasilnya kami kirim ke email ini, lunas atau perlu perbaikan.</li><li>Tidak perlu mengirim ulang atau menghubungi kami lewat chat.</li></ol>`,
      },
    ],
    cta: { label: "Lihat Status Pendaftaran", url: input.statusUrl },
    footnote: "Kursi Ananda baru terkunci setelah pembayaran kami verifikasi.",
  };
  return { subject: `Bukti transfer diterima · ${input.event.title}`, ...render(layout) };
}

/** Email 3. Dikirim saat admin menandai lunas. */
export function paymentConfirmedMail(input: {
  parentName: string;
  event: MailEvent;
  children: MailChild[];
  total: string;
  invoiceNumber?: string;
  statusUrl: string;
  tickets: MailTicket[];
}) {
  const layout: Layout = {
    preheader: "Pembayaran sudah kami terima. Sampai jumpa di kelas!",
    badge: "Lunas",
    badgeTone: "green",
    title: "Pembayaran diterima, sampai jumpa di kelas!",
    intro: `Halo ${input.parentName}, pembayaran sudah kami verifikasi dan kursi Ananda resmi terkunci.`,
    sections: [
      { heading: "Kelas", lines: eventLines(input.event) },
      { heading: input.tickets.length > 1 ? "Tiket masuk (satu QR per anak)" : "Tiket masuk", html: ticketsHtml(input.tickets) },
      {
        heading: "Pembayaran",
        lines: input.invoiceNumber ? [{ label: "Nomor invoice", value: input.invoiceNumber }] : [],
        total: { label: "Total dibayar", value: input.total },
      },
    ],
    cta: { label: "Buka Tiket di Website", url: input.statusUrl },
    footnote: "QR juga bisa dibuka kapan saja lewat tombol di atas. Kalau layar HP terlalu redup, naikkan kecerahan sebelum dipindai.",
  };
  return { subject: `Lunas · ${input.event.title}`, ...render(layout) };
}

/** Email 4. Bukti transfer belum bisa diverifikasi. */
export function paymentRejectedMail(input: {
  parentName: string;
  event: MailEvent;
  registrationNumber: string;
  reason: string;
  total: string;
  statusUrl: string;
}) {
  const layout: Layout = {
    preheader: "Bukti transfer belum bisa kami verifikasi. Mohon kirim ulang.",
    badge: "Perlu tindakan",
    badgeTone: "red",
    title: "Bukti transfer belum bisa kami verifikasi",
    intro: `Halo ${input.parentName}, kami belum bisa memverifikasi bukti transfer untuk pendaftaran ${input.registrationNumber}.`,
    sections: [
      { heading: "Alasan dari tim kami", html: `<p style="margin:0;padding:12px 14px;background:#fdecea;border-radius:12px;color:#8c2318;font-size:14px;line-height:1.6">${esc(input.reason)}</p>` },
      { heading: "Kelas", lines: eventLines(input.event), total: { label: "Total bayar", value: input.total } },
    ],
    cta: { label: "Kirim Ulang Bukti", url: input.statusUrl },
    footnote: "Kursi Ananda tetap kami simpan selama batas waktu pembayaran masih berlaku.",
  };
  return { subject: `Bukti transfer perlu dikirim ulang · ${input.event.title}`, ...render(layout) };
}
