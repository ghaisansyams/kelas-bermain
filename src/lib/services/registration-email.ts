"use server";

import { db } from "@/lib/db";
import { emailHardProblem, isBlockingVerdict, verdictMessage } from "@/lib/utils/email-check";
import { verifyEmail } from "@/lib/services/email-verify";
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

/**
 * Memperbaiki alamat email yang salah ketik, langsung dari layar Konfirmasi.
 *
 * Yang boleh mengubah hanya pemegang access_token pendaftaran, dan hanya selama
 * belum ada yang tidak bisa ditarik kembali: sudah lunas, sudah check-in, atau
 * dibatalkan menutup jalan ini (tiket QR tidak boleh dialihkan ke alamat lain).
 * Dibatasi seperti kirim ulang, ditambah batas jumlah perubahan per tautan,
 * supaya tombol ini tidak bisa dipakai membanjiri kotak masuk orang lain.
 * Setelah tersimpan, email pendaftaran dikirim ulang ke alamat yang baru.
 */
const MAX_CHANGES = 5;
const changeCount = new Map<string, number>();

export type ChangeEmailResult =
  | { ok: true; email: string; sent: boolean }
  | { ok: false; error: string };

export async function updateRegistrationEmail(token: string, rawEmail: string): Promise<ChangeEmailResult> {
  if (!UUID.test(token)) return { ok: false, error: "Tautan tidak valid." };

  const email = String(rawEmail ?? "").trim().toLowerCase();
  const hardProblem = emailHardProblem(email);
  if (hardProblem) return { ok: false, error: hardProblem };
  const verdict = await verifyEmail(email);
  if (isBlockingVerdict(verdict)) {
    return { ok: false, error: verdictMessage(verdict) ?? "Alamat email ini tidak bisa menerima email." };
  }

  const now = Date.now();
  const previous = lastSent.get(token);
  if (previous && now - previous < COOLDOWN_MS) {
    return { ok: false, error: "Email baru saja dikirim. Tunggu satu menit sebelum mengubah lagi." };
  }
  if ((changeCount.get(token) ?? 0) >= MAX_CHANGES) {
    return { ok: false, error: "Terlalu banyak perubahan. Hubungi kami lewat email kelasbermain.id@gmail.com." };
  }

  const registration = await db.registrations.findFirst({
    where: { access_token: token },
    select: {
      id: true,
      customer_id: true,
      status: true,
      payment_status: true,
      attendance_status: true,
      customers: { select: { email: true } },
    },
  });
  if (!registration) return { ok: false, error: "Pendaftaran tidak ditemukan." };

  if (
    registration.status === "CANCELLED" ||
    registration.payment_status === "PAID" ||
    registration.attendance_status === "PRESENT"
  ) {
    return {
      ok: false,
      error: "Email tidak bisa diubah lagi karena pendaftaran ini sudah lunas atau diproses. Hubungi kami untuk bantuan.",
    };
  }
  if ((registration.customers.email ?? "").toLowerCase() === email) {
    return { ok: false, error: "Alamat itu sama dengan yang sekarang. Gunakan Kirim ulang email." };
  }

  await db.customers.update({ where: { id: registration.customer_id }, data: { email } });
  changeCount.set(token, (changeCount.get(token) ?? 0) + 1);

  lastSent.set(token, now);
  const outcome = await sendRegistrationReceived(registration.id);
  if (outcome !== "sent") lastSent.delete(token);
  return { ok: true, email, sent: outcome === "sent" };
}
