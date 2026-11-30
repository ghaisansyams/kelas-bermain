"use server";

import { db } from "@/lib/db";
import { sendRegistrationReceived } from "@/lib/services/notify";

/**
 * Kirim ulang email pendaftaran dari layar konfirmasi ("Belum masuk?").
 *
 * Diamankan oleh access_token acak milik pendaftaran, bukan nomor berurutan:
 * hanya yang memegang tautan itu yang bisa memicunya. Dibatasi satu kali per
 * menit per pendaftaran supaya tombolnya tidak bisa dipakai membanjiri kotak
 * masuk orang lain, dan tujuannya selalu email yang tersimpan, bukan yang
 * dikirim browser.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COOLDOWN_MS = 60_000;
const lastSent = new Map<string, number>();

export type ResendResult = { ok: true } | { ok: false; error: string };

export async function resendRegistrationEmail(token: string): Promise<ResendResult> {
  if (!UUID.test(token)) return { ok: false, error: "Tautan tidak valid." };

  const now = Date.now();
  const previous = lastSent.get(token);
  if (previous && now - previous < COOLDOWN_MS) {
    return { ok: false, error: "Email baru saja dikirim. Tunggu satu menit sebelum mengirim ulang." };
  }

  const registration = await db.registrations.findFirst({
    where: { access_token: token },
    select: { id: true },
  });
  if (!registration) return { ok: false, error: "Pendaftaran tidak ditemukan." };

  lastSent.set(token, now);
  const outcome = await sendRegistrationReceived(registration.id);
  if (outcome === "sent") return { ok: true };
  lastSent.delete(token);
  return {
    ok: false,
    error:
      outcome === "no-email"
        ? "Pendaftaran ini belum punya alamat email."
        : "Email belum bisa terkirim. Coba lagi sebentar lagi.",
  };
}
