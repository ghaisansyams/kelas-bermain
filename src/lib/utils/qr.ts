import "server-only";

import QRCode from "qrcode";

/**
 * QR tiket. Isinya hanya nomor pendaftaran (KB-REG-2026-00012): admin yang
 * memindainya, dan pemindaian itu sendiri diperiksa di server (harus admin,
 * harus lunas, tidak dua kali), jadi QR tidak perlu membawa rahasia.
 */
const COLORS = { dark: "#1e1b18", light: "#ffffff" };

/** Untuk ditanam langsung di halaman. */
export async function qrDataUrl(value: string): Promise<string> {
  return QRCode.toDataURL(value, { margin: 1, width: 320, color: COLORS });
}

/** Untuk lampiran email (dirujuk lewat cid). */
export async function qrPng(value: string): Promise<Buffer> {
  return QRCode.toBuffer(value, { margin: 1, width: 400, color: COLORS });
}
