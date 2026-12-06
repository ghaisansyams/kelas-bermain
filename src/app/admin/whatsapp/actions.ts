"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { db } from "@/lib/db";
import { loadWhatsappMessages, type WhatsappMessages } from "@/lib/services/notify";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEYS = new Set(["tagihan", "bukti", "lunas", "ditolak", "gratis"]);

/**
 * Pesan WhatsApp manual untuk satu pendaftaran, dimuat saat admin membuka
 * jendelanya. Hanya admin yang boleh: isinya memuat nomor rekening, tautan
 * tiket pendaftar, dan nomor WhatsApp mereka.
 */
export async function getWhatsappMessagesAction(registrationId: string): Promise<WhatsappMessages> {
  await requireAdmin();
  if (!UUID.test(String(registrationId))) return { ok: false, error: "Pendaftaran tidak ditemukan." };
  return loadWhatsappMessages(registrationId);
}

/**
 * Mencatat bahwa admin membuka pesan WhatsApp, supaya tim bisa melihat siapa
 * sudah menghubungi pendaftar ini dan tidak mengirim dua kali. WhatsApp tidak
 * memberi tahu apakah pesannya benar-benar dikirim, jadi ini catatan "dibuka".
 */
export async function logWhatsappOpenedAction(registrationId: string, template: string): Promise<void> {
  const session = await requireAdmin();
  if (!UUID.test(String(registrationId)) || !KEYS.has(template)) return;
  try {
    await db.activity_logs.create({
      data: {
        user_id: session.userId,
        action: "OPEN_WHATSAPP_MESSAGE",
        entity: "registrations",
        entity_id: registrationId,
        new_value: { template },
      },
    });
  } catch {
    // Catatan gagal tidak boleh menghalangi admin mengirim pesan.
  }
}
