"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { requireAdmin, requireRole } from "@/lib/admin/auth";
import { confirmationMatches } from "@/lib/admin/delete-records";
import { db } from "@/lib/db";
import { DELETE_ALL_PHRASE } from "@/lib/services/activity-mapper";

/** Semua yang di-cache website publik dari data kegiatan. */
function revalidatePublic(...slugs: (string | undefined)[]) {
  revalidatePath("/");
  revalidatePath("/kegiatan");
  revalidatePath("/sitemap.xml");
  for (const slug of slugs) if (slug) revalidatePath(`/kegiatan/${slug}`);
  revalidatePath("/admin/kegiatan");
}

async function logActivity(
  userId: string,
  action: string,
  entityId: string,
  newValue: unknown,
  oldValue?: unknown,
) {
  const json = (value: unknown) =>
    value === null || value === undefined ? Prisma.DbNull : (value as Prisma.InputJsonValue);

  await db.activity_logs.create({
    data: {
      user_id: userId,
      action,
      entity: "activities",
      entity_id: entityId,
      old_value: json(oldValue),
      new_value: json(newValue),
    },
  });
}

function lines(value: FormDataEntryValue | null): string[] {
  return String(value ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function pairedValues(formData: FormData, first: string, second: string): [string, string][] {
  const a = formData.getAll(first).map((value) => String(value).trim());
  const b = formData.getAll(second).map((value) => String(value).trim());
  return a.map((value, index) => [value, b[index] ?? ""]);
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

function buildPayload(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const date = String(formData.get("date") ?? "").trim();
  const endDate = String(formData.get("endDate") ?? "").trim();
  const participants = Math.floor(Number(formData.get("participants") ?? 0));

  return {
    title,
    // Slug yang diketik ikut dibersihkan: "little farmer 1" menjadi "little-farmer-1".
    slug: slugify(String(formData.get("slug") ?? "")) || slugify(title) || `kegiatan-${Date.now().toString(36)}`,
    category: String(formData.get("category") ?? "").trim(),
    summary: String(formData.get("summary") ?? "").trim(),
    description: lines(formData.get("description")),
    cover: {
      src: String(formData.get("coverSrc") ?? "").trim(),
      alt: String(formData.get("coverAlt") ?? "").trim(),
      width: 1600,
      height: 1000,
    },
    date,
    endDate: endDate && endDate !== date ? endDate : "",
    location: {
      venue: String(formData.get("venue") ?? "").trim(),
      city: String(formData.get("city") ?? "").trim(),
      address: String(formData.get("address") ?? "").trim() || undefined,
    },
    participants: Number.isFinite(participants) && participants > 0 ? participants : 0,
    highlights: pairedValues(formData, "highlightLabel", "highlightValue")
      .filter(([label, value]) => label && value)
      .map(([label, value]) => ({ label, value })),
    timeline: pairedValues(formData, "agendaTime", "agendaTitle")
      .filter(([time, title]) => time || title)
      .map(([time, title]) => ({ time, title: title || time })),
    published: String(formData.get("status") ?? "") === "PUBLISHED",
  };
}

type Payload = ReturnType<typeof buildPayload>;

function toData(payload: Payload) {
  return {
    slug: payload.slug,
    title: payload.title,
    summary: payload.summary,
    description: payload.description as Prisma.InputJsonValue,
    category: payload.category,
    cover: payload.cover as Prisma.InputJsonValue,
    date: new Date(payload.date),
    end_date: payload.endDate ? new Date(payload.endDate) : null,
    location: payload.location as Prisma.InputJsonValue,
    participants: payload.participants,
    highlights: payload.highlights as Prisma.InputJsonValue,
    timeline: payload.timeline as Prisma.InputJsonValue,
    published: payload.published,
  };
}

/** Kembali ke formulir dengan kode galat yang menjelaskan apa yang kurang. */
function invalidReason(payload: Payload): string | null {
  if (!payload.title) return "invalid";
  if (!isDay(payload.date) || (payload.endDate && !isDay(payload.endDate))) return "invalid-date";
  if (payload.endDate && payload.endDate < payload.date) return "invalid-date";
  if (!payload.cover.src) return "no-cover";
  if (!payload.category) return "invalid";
  return null;
}

/**
 * Kategori harus salah satu yang diatur di Event → Kategori. Kegiatan lama
 * yang kategorinya sudah dihapus dari daftar boleh tetap memakainya.
 */
async function categoryAllowed(category: string, current?: string): Promise<boolean> {
  if (!category) return false;
  if (category === current) return true;
  try {
    return (await db.event_categories.count({ where: { name: category } })) > 0;
  } catch {
    return false;
  }
}

export async function createActivityAction(formData: FormData) {
  const session = await requireAdmin();
  const payload = buildPayload(formData);

  const reason = invalidReason(payload);
  if (reason) redirect(`/admin/kegiatan/new?status=${reason}`);
  if (!(await categoryAllowed(payload.category))) redirect("/admin/kegiatan/new?status=bad-category");

  const id = `act-${Date.now().toString(36)}`;
  let outcome: "ok" | "slug-taken" | "error" = "ok";
  try {
    await db.activities.create({ data: { id, ...toData(payload) } });
    await logActivity(session.userId, "CREATE_ACTIVITY", id, {
      title: payload.title,
      published: payload.published,
    });
  } catch (error) {
    outcome =
      error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" ? "slug-taken" : "error";
  }
  if (outcome !== "ok") redirect(`/admin/kegiatan/new?status=${outcome}`);

  revalidatePublic(payload.slug);
  redirect(`/admin/kegiatan/${id}?status=${payload.published ? "created-live" : "created-draft"}`);
}

export async function updateActivityAction(formData: FormData) {
  const session = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/admin/kegiatan?status=error");

  const payload = buildPayload(formData);
  const reason = invalidReason(payload);
  if (reason) redirect(`/admin/kegiatan/${id}?status=${reason}`);

  const before = await db.activities.findUnique({
    where: { id },
    select: { title: true, slug: true, published: true, category: true },
  });
  if (!before) redirect("/admin/kegiatan?status=error");
  if (!(await categoryAllowed(payload.category, before.category))) {
    redirect(`/admin/kegiatan/${id}?status=bad-category`);
  }

  let outcome: "ok" | "slug-taken" | "error" = "ok";
  try {
    // gallery_ids dan related_slugs sengaja tidak disentuh: keduanya belum
    // punya kolom di formulir dan harus tetap seperti yang sudah tersimpan.
    await db.activities.update({ where: { id }, data: { ...toData(payload), updated_at: new Date() } });
    await logActivity(
      session.userId,
      "UPDATE_ACTIVITY",
      id,
      { title: payload.title, published: payload.published },
      before,
    );
  } catch (error) {
    outcome =
      error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" ? "slug-taken" : "error";
  }
  if (outcome !== "ok") redirect(`/admin/kegiatan/${id}?status=${outcome}`);

  revalidatePublic(payload.slug, before.slug);
  redirect(`/admin/kegiatan/${id}?status=${payload.published ? "saved" : "saved-draft"}`);
}

export async function setActivityPublishedAction(formData: FormData) {
  const session = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const published = String(formData.get("published") ?? "") === "true";
  if (!id) redirect("/admin/kegiatan?status=error");

  let slug: string | undefined;
  let failed = false;
  try {
    const before = await db.activities.findUnique({ where: { id }, select: { slug: true, published: true } });
    slug = before?.slug;
    await db.activities.update({ where: { id }, data: { published, updated_at: new Date() } });
    await logActivity(session.userId, "SET_ACTIVITY_PUBLISHED", id, { published }, before ?? undefined);
  } catch {
    failed = true;
  }
  if (failed) redirect("/admin/kegiatan?status=error");

  revalidatePublic(slug);
  if (formData.get("next") === "detail") {
    redirect(`/admin/kegiatan/${id}?status=${published ? "now-live" : "now-hidden"}`);
  }
  redirect("/admin/kegiatan?status=status-changed");
}

/**
 * Menghapus satu kegiatan secara permanen. Judul yang diketik admin dicocokkan
 * lagi di server. Isi lamanya dicatat di Activity Log.
 */
export async function deleteActivityAction(formData: FormData) {
  const session = await requireRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/admin/kegiatan?status=error");

  let outcome = "deleted";
  let slug: string | undefined;
  try {
    const row = await db.activities.findUnique({ where: { id } });
    if (!row) {
      outcome = "error";
    } else if (!confirmationMatches(formData.get("confirm"), row.title)) {
      outcome = "wrong-confirm";
    } else {
      slug = row.slug;
      await db.activities.delete({ where: { id } });
      await logActivity(session.userId, "DELETE_ACTIVITY", id, null, row);
    }
  } catch {
    outcome = "error";
  }

  if (outcome === "deleted") revalidatePublic(slug);
  redirect(`/admin/kegiatan?status=${outcome}`);
}

/** Menghapus seluruh kegiatan sekaligus. Hanya setelah mengetik "HAPUS SEMUA". */
export async function deleteAllActivitiesAction(formData: FormData) {
  const session = await requireRole("ADMIN");
  if (!confirmationMatches(formData.get("confirm"), DELETE_ALL_PHRASE)) {
    redirect("/admin/kegiatan?status=wrong-confirm");
  }

  let outcome = "deleted-all";
  let slugs: string[] = [];
  try {
    const rows = await db.activities.findMany();
    slugs = rows.map((row) => row.slug);
    await db.activities.deleteMany();
    await logActivity(session.userId, "DELETE_ALL_ACTIVITIES", "all", { count: rows.length }, rows);
  } catch {
    outcome = "error";
  }

  if (outcome === "deleted-all") revalidatePublic(...slugs);
  redirect(`/admin/kegiatan?status=${outcome}`);
}
