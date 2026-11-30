import "server-only";

import { db } from "@/lib/db";

/**
 * Paket pendaftaran: semua pendaftaran dari satu kiriman formulir, ditandai
 * `package_id` yang sama (diisi createRegistration; data lama diisi migrasi).
 * Satu pembayaran menutup seluruh paket, tetapi tagihannya menempel di
 * pendaftaran pertama saja. Pendaftaran tanpa package_id berdiri sendiri.
 */

export interface PackageMember {
  id: string;
  registrationNumber: string;
  childName: string;
  paymentStatus: string;
  status: string;
  attendanceStatus: string;
  checkedInAt: Date | null;
}

export async function getPackageMembers(leadRegistrationId: string): Promise<PackageMember[]> {
  const lead = await db.registrations.findUnique({
    where: { id: leadRegistrationId },
    select: { id: true, package_id: true },
  });
  if (!lead) return [];

  const rows = await db.registrations.findMany({
    where: {
      status: { not: "CANCELLED" },
      ...(lead.package_id ? { package_id: lead.package_id } : { id: lead.id }),
    },
    select: {
      id: true,
      registration_number: true,
      payment_status: true,
      status: true,
      attendance_status: true,
      children: { select: { full_name: true } },
      attendance_records: { select: { checked_in_at: true } },
    },
    orderBy: { registration_number: "asc" },
  });

  return rows.map((row) => ({
    id: row.id,
    registrationNumber: row.registration_number,
    childName: row.children.full_name,
    paymentStatus: row.payment_status,
    status: row.status,
    attendanceStatus: row.attendance_status,
    checkedInAt: row.attendance_records?.checked_in_at ?? null,
  }));
}

/** Tiket QR hanya untuk yang lunas atau memang tidak perlu membayar. */
export function ticketEligible(member: { paymentStatus: string; status: string }): boolean {
  return (
    member.status !== "CANCELLED" &&
    (member.paymentStatus === "PAID" || member.paymentStatus === "NOT_REQUIRED")
  );
}

/**
 * Menyamakan status pembayaran anggota paket dengan pendaftaran pertama,
 * dipanggil setelah admin mengonfirmasi atau me-refund. Tanpa ini hanya anak
 * pertama yang tercatat lunas padahal satu pembayaran menutup semuanya.
 */
export async function syncPackagePaymentStatus(paymentId: string): Promise<void> {
  const payment = await db.payments.findUnique({
    where: { id: paymentId },
    select: { registration_id: true },
  });
  if (!payment) return;

  const lead = await db.registrations.findUnique({
    where: { id: payment.registration_id },
    select: { id: true, package_id: true, payment_status: true },
  });
  if (!lead?.package_id) return;

  await db.registrations.updateMany({
    where: {
      package_id: lead.package_id,
      id: { not: lead.id },
      status: { not: "CANCELLED" },
    },
    data: {
      payment_status: lead.payment_status,
      ...(lead.payment_status === "PAID" ? { status: "CONFIRMED" } : {}),
    },
  });
}
