import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { db } from "@/lib/db";
import { PAYMENT_PROOF_DIR } from "@/lib/config/storage";

/**
 * Menampilkan kembali bukti transfer kepada PENGIRIMNYA, supaya setelah
 * menekan Kirim Bukti ia masih bisa memeriksa foto yang terkirim dan
 * menggantinya kalau salah.
 *
 * Kuncinya access_token acak milik pendaftaran, rahasia yang sama dengan
 * halaman status. Yang dilayani selalu bukti milik pendaftaran itu; nama berkas
 * dari database (bukan dari URL) dan pola ketatnya mencegah jalur keluar folder.
 */

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf)$/;
const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!UUID.test(token)) return new Response("Not found", { status: 404 });

  try {
    const registration = await db.registrations.findFirst({
      where: { access_token: token },
      select: { payments: { select: { proof_url: true }, take: 1 } },
    });
    const name = registration?.payments[0]?.proof_url;
    if (!name || !SAFE_NAME.test(name)) return new Response("Not found", { status: 404 });

    const bytes = await readFile(join(PAYMENT_PROOF_DIR, name));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": TYPES[name.split(".").pop() ?? ""] ?? "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
        "Content-Disposition": "inline",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
