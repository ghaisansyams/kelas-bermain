"use server";

import { verifyEmail } from "@/lib/services/email-verify";
import { emailHardProblem, type EmailVerdict } from "@/lib/utils/email-check";

/**
 * Dipanggil formulir saat orang selesai mengetik email, untuk memberi tahu
 * apakah alamat itu bisa menerima pesan. Hanya membaca; tidak menyimpan apa pun
 * dan tidak mengirim email. Hasilnya di-cache di server, jadi memanggilnya
 * berulang untuk alamat yang sama murah.
 */
export async function checkEmailAction(email: string): Promise<EmailVerdict> {
  const value = String(email ?? "").trim();
  if (value.length > 255 || emailHardProblem(value)) return { status: "unknown" };
  return verifyEmail(value);
}
