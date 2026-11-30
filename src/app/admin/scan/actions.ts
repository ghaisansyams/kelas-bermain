"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin/auth";
import { asAdmin } from "@/lib/admin/actor";
import { db } from "@/lib/db";
import { ticketEligible } from "@/lib/services/package";

/**
 * Check-in lewat pemindaian QR tiket. Semua pemeriksaan di server, bukan di
 * kamera: QR hanya membawa nomor pendaftaran, jadi yang menentukan boleh
 * masuk atau tidak adalah status pembayaran di database saat dipindai.
 *
 * Hasilnya selalu sebuah nilai (tidak melempar), supaya layar petugas bisa
 * menampilkan alasan yang jelas: berhasil, sudah pernah masuk, belum lunas,
 * dibatalkan, atau tiket event lain.
 */

const NUMBER = /KB-REG-\d{4}-\d+/i;

export type ScanResult =
  | {
      ok: true;
      kind: "checked-in" | "already";
      childName: string;
      companionName: string;
      registrationNumber: string;
      eventTitle: string;
      eventId: string;
      /** ISO; waktu check-in (yang pertama kalau sudah pernah). */
      at: string;
      /** Rekap event ini setelah pemindaian: yang sudah hadir dari yang berhak masuk. */
      present: number;
      total: number;
    }
  | {
      ok: false;
      reason: "invalid" | "not-found" | "unpaid" | "cancelled" | "wrong-event" | "error";
      message: string;
      childName?: string;
      registrationNumber?: string;
    };

export async function scanTicketAction(raw: string, eventId?: string): Promise<ScanResult> {
  const session = await requireAdmin();

  const number = String(raw ?? "").match(NUMBER)?.[0]?.toUpperCase();
  if (!number) {
    return { ok: false, reason: "invalid", message: "QR ini bukan tiket Kelas Bermain." };
  }

  try {
    const registration = await db.registrations.findFirst({
      where: { registration_number: { equals: number, mode: "insensitive" } },
      select: {
        id: true,
        event_id: true,
        status: true,
        payment_status: true,
        attendance_status: true,
        children: { select: { full_name: true } },
        customers: { select: { full_name: true } },
        attendance_records: { select: { checked_in_at: true } },
      },
    });

    if (!registration) {
      return { ok: false, reason: "not-found", message: "Nomor tiket tidak ditemukan.", registrationNumber: number };
    }

    const childName = registration.children.full_name;
    const event = await db.events.findUnique({
      where: { id: registration.event_id },
      select: { title: true },
    });
    const eventTitle = event?.title ?? "—";

    if (registration.status === "CANCELLED") {
      return { ok: false, reason: "cancelled", message: "Pendaftaran ini sudah dibatalkan.", childName, registrationNumber: number };
    }
    if (!ticketEligible({ paymentStatus: registration.payment_status, status: registration.status })) {
      return {
        ok: false,
        reason: "unpaid",
        message: "Belum lunas. Tiket ini belum sah untuk masuk.",
        childName,
        registrationNumber: number,
      };
    }
    if (eventId && registration.event_id !== eventId) {
      return {
        ok: false,
        reason: "wrong-event",
        message: `Tiket ini untuk event lain: ${eventTitle}.`,
        childName,
        registrationNumber: number,
      };
    }

    const base = {
      ok: true as const,
      childName,
      companionName: registration.customers.full_name,
      registrationNumber: number,
      eventTitle,
      eventId: registration.event_id,
    };

    // Rekap hadir/berhak masuk untuk event ini, dihitung setelah pencatatan.
    const tally = async () => {
      const where = {
        event_id: registration.event_id,
        status: { not: "CANCELLED" },
        payment_status: { in: ["PAID", "NOT_REQUIRED"] },
      };
      const [total, present] = await Promise.all([
        db.registrations.count({ where }),
        db.registrations.count({ where: { ...where, attendance_status: "PRESENT" } }),
      ]);
      return { present, total };
    };

    // Dibaca sebelum ditulis: yang sudah masuk tidak menimpa jam kedatangan pertama.
    if (registration.attendance_status === "PRESENT") {
      const at = registration.attendance_records?.checked_in_at ?? new Date();
      return { ...base, kind: "already", at: at.toISOString(), ...(await tally()) };
    }

    await asAdmin(session, (tx) =>
      tx.$executeRaw`select admin_set_attendance(${registration.id}::uuid, ${"PRESENT"}, ${"QR"})`,
    );
    revalidatePath("/admin/attendance");
    revalidatePath("/admin");

    return { ...base, kind: "checked-in", at: new Date().toISOString(), ...(await tally()) };
  } catch {
    return { ok: false, reason: "error", message: "Gagal memproses tiket. Coba pindai lagi.", registrationNumber: number };
  }
}
