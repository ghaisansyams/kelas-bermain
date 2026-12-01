import "server-only";

import nodemailer, { type Transporter } from "nodemailer";
import { siteConfig } from "@/data/site";

/**
 * Pengirim email lewat SMTP, dikonfigurasi dari environment (tidak ada host
 * atau akun yang tertanam di kode).
 *
 * Produksi memakai Resend lewat SMTP:
 *   SMTP_HOST=smtp.resend.com  SMTP_PORT=465  SMTP_USER=resend
 *   SMTP_PASS=<API key Resend>  MAIL_FROM=noreply@kelasbermain.id
 * Tetap nodemailer, bukan SDK Resend: lampiran QR inline (cid) yang dipakai di
 * email lunas dan kelas gratis sudah teruji dengan cara ini.
 *
 * Tidak ada jalur cadangan: kalau SMTP_* belum lengkap, email tidak dikirim
 * (dan itu dicatat di log). Pengirimnya selalu MAIL_FROM, tidak pernah akun
 * pribadi siapa pun.
 *
 * Aturan yang dijaga: mengirim email TIDAK PERNAH boleh menggagalkan
 * pendaftaran atau konfirmasi pembayaran. Pendaftaran sudah tersimpan di
 * database saat email dikirim; kalau SMTP menolak atau jaringan putus, orang
 * tua tetap bisa melihat semuanya di halaman status, dan kegagalannya hanya
 * tercatat di log server.
 */

interface MailSettings {
  label: string;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string | { name: string; address: string };
}

const clean = (value: string | undefined) => (value ?? "").trim();

/** "noreply@x.id" menjadi {Kelas Bermain, noreply@x.id}; "Nama <a@b>" dipakai apa adanya. */
function senderFrom(address: string): MailSettings["from"] {
  return address.includes("<") ? address : { name: siteConfig.name, address };
}

function settings(): MailSettings | null {
  const host = clean(process.env.SMTP_HOST);
  const user = clean(process.env.SMTP_USER);
  const pass = clean(process.env.SMTP_PASS);
  const mailFrom = clean(process.env.MAIL_FROM);

  if (host && user && pass) {
    if (!mailFrom) {
      console.warn("[email] SMTP_* sudah diisi tetapi MAIL_FROM kosong; email tidak dikirim.");
      return null;
    }
    const port = Number(process.env.SMTP_PORT) || 465;
    const secureEnv = clean(process.env.SMTP_SECURE).toLowerCase();
    return {
      label: `SMTP ${host}:${port}`,
      host,
      port,
      // 465 = TLS langsung; 587 = STARTTLS (secure:false, nodemailer yang menaikkan).
      secure: secureEnv ? secureEnv === "true" : port === 465,
      user,
      pass,
      from: senderFrom(mailFrom),
    };
  }

  return null;
}

let cached: { key: string; transporter: Transporter } | null = null;
let announced = "";

export function emailConfigured(): boolean {
  return settings() !== null;
}

function transporterFor(config: MailSettings): Transporter {
  const key = `${config.host}|${config.port}|${config.secure}|${config.user}|${config.pass}`;
  if (!cached || cached.key !== key) {
    cached = {
      key,
      transporter: nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: { user: config.user, pass: config.pass },
      }),
    };
  }
  return cached.transporter;
}

export interface OutgoingMail {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: { filename: string; content: Buffer; cid?: string; contentType?: string }[];
}

export async function sendMail(mail: OutgoingMail): Promise<boolean> {
  const config = settings();
  if (!config) {
    console.warn("[email] Pengaturan SMTP belum lengkap (SMTP_HOST/USER/PASS + MAIL_FROM); email tidak dikirim.");
    return false;
  }
  if (announced !== config.label) {
    announced = config.label;
    console.info(`[email] Mengirim lewat ${config.label}`);
  }
  try {
    await transporterFor(config).sendMail({
      from: config.from,
      // Balasan orang tua masuk ke kotak masuk admin yang aktif, bukan ke
      // alamat noreply. Bisa diganti tanpa mengubah kode lewat MAIL_REPLY_TO.
      replyTo: clean(process.env.MAIL_REPLY_TO) || siteConfig.email,
      to: mail.to,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      attachments: mail.attachments,
    });
    return true;
  } catch (error) {
    console.error("[email] Gagal mengirim ke", mail.to.replace(/(.).+(@.+)/, "$1***$2"), error);
    return false;
  }
}
