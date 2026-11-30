import "server-only";

import nodemailer, { type Transporter } from "nodemailer";
import { siteConfig } from "@/data/site";

/**
 * Pengirim email lewat Gmail SMTP.
 *
 * Aturan yang dijaga di sini: mengirim email TIDAK PERNAH boleh menggagalkan
 * pendaftaran atau konfirmasi pembayaran. Pendaftaran sudah tersimpan di
 * database saat email dikirim; kalau Gmail menolak atau jaringan putus, orang
 * tua tetap bisa melihat semuanya di halaman status, dan kegagalannya hanya
 * tercatat di log server.
 *
 * Password-nya adalah App Password Google (16 karakter), bukan password akun.
 * Gmail membatasi ±500 email per hari, jauh di atas kebutuhan satu kelas.
 */

let cached: Transporter | null = null;

export function emailConfigured(): boolean {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

function transporter(): Transporter {
  if (!cached) {
    cached = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: process.env.GMAIL_USER,
        // Google menampilkan App Password dengan spasi; keduanya diterima.
        pass: (process.env.GMAIL_APP_PASSWORD ?? "").replace(/\s+/g, ""),
      },
    });
  }
  return cached;
}

export interface OutgoingMail {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: { filename: string; content: Buffer; cid?: string; contentType?: string }[];
}

export async function sendMail(mail: OutgoingMail): Promise<boolean> {
  if (!emailConfigured()) {
    console.warn("[email] GMAIL_USER / GMAIL_APP_PASSWORD belum diisi; email tidak dikirim.");
    return false;
  }
  try {
    await transporter().sendMail({
      from: { name: siteConfig.name, address: process.env.GMAIL_USER as string },
      replyTo: siteConfig.email,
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
