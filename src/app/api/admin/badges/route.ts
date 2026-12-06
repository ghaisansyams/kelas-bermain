import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/auth";
import { getAdminBadges, markRegistrationsSeen } from "@/lib/admin/badges";

/**
 * Angka badge sidebar, dipoli browser admin tiap beberapa detik supaya
 * pendaftaran baru muncul tanpa memuat ulang halaman.
 *
 * Hanya untuk admin yang sedang masuk, dan hanya mengembalikan hitungan.
 * POST menandai Registrasi sebagai sudah dicek oleh admin ini.
 */

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  return NextResponse.json(await getAdminBadges(session.userId), { headers: NO_STORE });
}

export async function POST() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  await markRegistrationsSeen(session.userId);
  return NextResponse.json({ registrations: 0 }, { headers: NO_STORE });
}
