import "server-only";

import { db } from "@/lib/db";

/**
 * Angka pemberitahuan di sidebar admin.
 *
 * "Pendaftaran baru" = pendaftaran yang masuk setelah admin ini terakhir
 * membuka menu Registrasi. Satu kiriman formulir dihitung satu, walau isinya
 * beberapa anak (semua anak dalam satu kiriman memakai package_id yang sama).
 * Disimpan per admin, jadi admin yang sudah mengecek tidak menghilangkan
 * angka milik admin lain.
 */

export interface AdminBadges {
  registrations: number;
}

export async function getAdminBadges(userId: string): Promise<AdminBadges> {
  try {
    const admin = await db.admin_users.findUnique({
      where: { user_id: userId },
      select: { registrations_seen_at: true },
    });
    if (!admin) return { registrations: 0 };

    const rows = await db.$queryRaw<{ n: number }[]>`
      select count(distinct coalesce(package_id::text, id::text))::int as n
      from registrations
      where registration_date > ${admin.registrations_seen_at}
        and status <> 'CANCELLED'`;
    return { registrations: rows[0]?.n ?? 0 };
  } catch (error) {
    // Badge hanya pelengkap; kegagalan menghitung tidak boleh merusak halaman admin.
    console.error("[admin] badge", error);
    return { registrations: 0 };
  }
}

/** Admin ini sudah membuka Registrasi: semua yang masuk sampai sekarang dianggap sudah dicek. */
export async function markRegistrationsSeen(userId: string): Promise<void> {
  await db.admin_users.updateMany({
    where: { user_id: userId },
    data: { registrations_seen_at: new Date() },
  });
}
