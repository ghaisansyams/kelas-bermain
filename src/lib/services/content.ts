import "server-only";

import { getCmsGallery, getCmsTestimonials } from "@/lib/services/cms-content";
import { getGalleryDriveSettings } from "@/lib/services/gallery-settings";
import { db } from "@/lib/db";
import { rowToEventRecord, type EventRow } from "./event-mapper";
import { rowToActivityRecord } from "./activity-mapper";
import { getEventCategories } from "@/lib/services/event-categories";
import { resolveCategoryStyle, type CategoryDef } from "@/lib/utils/event-categories";
import { galleryDrive, galleryFeatured, galleryItems } from "@/data/gallery";
import { speakers } from "@/data/speakers";
import { testimonials } from "@/data/testimonials";
import { isDeadlinePassed, resolveLifecycle } from "@/lib/utils/date";
import type {
  ActivityRecord,
  EventRecord,
  EventView,
  GalleryItem,
  RegistrationAvailability,
  Speaker,
  Testimonial,
} from "@/lib/types";

/**
 * Read model for published content.
 *
 * Everything is async on purpose: the current implementation resolves from the
 * static fixtures in `src/data`, but the signatures already match what a CMS or
 * database client would return, so swapping the source never reaches the UI.
 *
 * Call these from server components only — they compute event lifecycle against
 * the server clock, and passing the resolved values down keeps client and
 * server markup identical.
 */

function resolveAvailability(
  record: EventRecord,
  lifecycle: EventView["lifecycle"],
  now: Date,
): RegistrationAvailability {
  if (record.registration.status) return record.registration.status;
  if (lifecycle !== "upcoming") return "closed";
  if (isDeadlinePassed(record.registration.deadline, now)) return "closed";
  if (record.registered >= record.capacity) return "full";
  return "open";
}

function toEventView(record: EventRecord, now: Date, categories: readonly CategoryDef[]): EventView {
  const lifecycle = resolveLifecycle(record.startDate, record.endDate, now);
  const seatsLeft = Math.max(0, record.capacity - record.registered);
  const filledPercent =
    record.capacity > 0
      ? Math.min(100, Math.round((record.registered / record.capacity) * 100))
      : 0;
  const style = resolveCategoryStyle(record.category, categories);
  return {
    ...record,
    categoryTone: style.tone,
    categoryImage: style.image,
    lifecycle,
    availability: resolveAvailability(record, lifecycle, now),
    seatsLeft,
    filledPercent,
  };
}

/** Upcoming first (soonest first), then ongoing, then past (most recent first). */
const LIFECYCLE_ORDER: Record<EventView["lifecycle"], number> = {
  ongoing: 0,
  upcoming: 1,
  past: 2,
};

function sortEvents(a: EventView, b: EventView): number {
  const order = LIFECYCLE_ORDER[a.lifecycle] - LIFECYCLE_ORDER[b.lifecycle];
  if (order !== 0) return order;
  const aTime = new Date(a.startDate).getTime();
  const bTime = new Date(b.startDate).getTime();
  return a.lifecycle === "past" ? bTime - aTime : aTime - bTime;
}

/**
 * Event hanya berasal dari database dan diatur admin. Tidak ada katalog
 * contoh sebagai cadangan: tabel kosong, semua event disembunyikan, atau
 * database tidak terjangkau berarti daftar kosong, bukan data palsu.
 */
async function loadEventRecords(): Promise<EventRecord[]> {
  try {
    // Status yang dulu disaring get_public_events. DRAFT tidak ada di sini
    // dengan sengaja: kelas yang belum diumumkan tidak boleh bocor.
    const rows = await db.events.findMany({
      where: { status: { in: ["PUBLISHED", "ONGOING", "COMPLETED", "CANCELLED"] } },
      orderBy: { start_date: "asc" },
    });
    // Prisma mengirim tanggal sebagai objek Date.
    // Seluruh aplikasi memperlakukan tanggal event sebagai "YYYY-MM-DD", jadi
    // diseragamkan di sini daripada menyebar penyesuaian ke setiap pemakai.
    return rows
      .map((row) => ({
        ...row,
        start_date: row.start_date.toISOString().slice(0, 10),
        end_date: row.end_date.toISOString().slice(0, 10),
      }))
      .map((row) => rowToEventRecord(row as unknown as EventRow));
  } catch {
    return [];
  }
}

export async function getEvents(now: Date = new Date()): Promise<EventView[]> {
  const [records, categories] = await Promise.all([loadEventRecords(), getEventCategories()]);
  return records.map((event) => toEventView(event, now, categories)).sort(sortEvents);
}

export async function getUpcomingEvents(
  limit = 3,
  now: Date = new Date(),
): Promise<EventView[]> {
  const all = await getEvents(now);
  // Hanya yang berlangsung atau akan datang; kalau tidak ada, hasilnya kosong.
  return all.filter((event) => event.lifecycle !== "past").slice(0, limit);
}

/**
 * Parameter alamat di Next datang masih berbentuk persen ("testing%201"), jadi
 * dibuka dulu sebelum dibandingkan. Tanpa ini, event yang slug-nya berisi spasi
 * atau karakter khusus muncul di daftar tetapi halamannya "tidak ditemukan".
 */
function decodeSlug(slug: string): string {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

export async function getEventBySlug(
  slug: string,
  now: Date = new Date(),
): Promise<EventView | null> {
  const wanted = decodeSlug(slug);
  const [records, categories] = await Promise.all([loadEventRecords(), getEventCategories()]);
  const record = records.find((event) => event.slug === wanted || event.slug === slug);
  return record ? toEventView(record, now, categories) : null;
}

export async function getEventSlugs(): Promise<string[]> {
  const records = await loadEventRecords();
  return records.map((event) => event.slug);
}

export async function getRelatedEvents(
  slug: string,
  limit = 3,
  now: Date = new Date(),
): Promise<EventView[]> {
  const current = await getEventBySlug(slug, now);
  if (!current) return [];
  const all = await getEvents(now);
  const others = all.filter((event) => event.slug !== slug);
  const sameCategory = others.filter((event) => event.category === current.category);
  const rest = others.filter((event) => event.category !== current.category);
  return [...sameCategory, ...rest].slice(0, limit);
}

/**
 * "Event lainnya" as a chronological timeline: nearest upcoming first, then
 * further out, then past events last — exactly `getEvents`' own ordering,
 * just with the current event excluded. Unlike `getRelatedEvents`, category
 * plays no part, since the timeline's whole point is date order.
 */
export async function getEventTimeline(
  slug: string,
  limit = 6,
  now: Date = new Date(),
): Promise<EventView[]> {
  const all = await getEvents(now);
  return all.filter((event) => event.slug !== slug).slice(0, limit);
}

/**
 * Kegiatan yang sudah ditayangkan, terbaru dulu. Sumbernya tabel `activities`
 * (admin: menu Kegiatan). Kalau database tidak terjangkau, daftarnya kosong:
 * tidak ada salinan lain di kode, supaya kegiatan yang sudah dihapus admin
 * tidak muncul kembali.
 */
export async function getActivities(): Promise<ActivityRecord[]> {
  try {
    const [rows, categories] = await Promise.all([
      db.activities.findMany({ where: { published: true }, orderBy: [{ date: "desc" }, { created_at: "desc" }] }),
      getEventCategories(),
    ]);
    return rows.map((row) => {
      const record = rowToActivityRecord(row);
      return { ...record, categoryTone: resolveCategoryStyle(record.category, categories).tone };
    });
  } catch (error) {
    console.error("[kegiatan] gagal memuat dari database", error);
    return [];
  }
}

export async function getActivityBySlug(slug: string): Promise<ActivityRecord | null> {
  const all = await getActivities();
  return all.find((item) => item.slug === slug) ?? null;
}

export async function getActivitySlugs(): Promise<string[]> {
  const all = await getActivities();
  return all.map((activity) => activity.slug);
}

export async function getRelatedActivities(
  slug: string,
  limit = 3,
): Promise<ActivityRecord[]> {
  const current = await getActivityBySlug(slug);
  if (!current) return [];
  const all = await getActivities();
  const explicit = current.relatedSlugs
    .map((related) => all.find((item) => item.slug === related))
    .filter((item): item is ActivityRecord => Boolean(item));
  const filler = all.filter(
    (item) => item.slug !== slug && !explicit.some((pick) => pick.slug === item.slug),
  );
  return [...explicit, ...filler].slice(0, limit);
}

export async function getGalleryItems(): Promise<GalleryItem[]> {
  const fromCms = await getCmsGallery();
  if (fromCms) return fromCms;
  return [...galleryItems].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );
}

export async function getGalleryFeatured(): Promise<typeof galleryFeatured> {
  return galleryFeatured;
}

/** The Drive folder the gallery page links to, in place of a photo grid. */
/**
 * The Drive folder shown on /galeri.
 *
 * CMS first, shipped copy as fallback — so changing the folder is a CMS edit,
 * not a code change, and an unreachable CMS still shows a working link.
 */
export interface GalleryDriveView {
  title: string;
  description: string;
  url: string;
  updatedAt: string;
  contents: readonly string[];
  /** Button text, so "Buka Google Drive" is not frozen in the code. */
  buttonLabel?: string;
}

export async function getGalleryDrive(): Promise<GalleryDriveView> {
  const settings = await getGalleryDriveSettings();
  return {
    ...galleryDrive,
    title: settings.title,
    description: settings.description,
    url: settings.url,
    buttonLabel: settings.buttonLabel,
    updatedAt: settings.updatedAt,
  };
}

export async function getGalleryByIds(ids: readonly string[]): Promise<GalleryItem[]> {
  return ids
    .map((id) => galleryItems.find((item) => item.id === id))
    .filter((item): item is GalleryItem => Boolean(item));
}

export async function getSpeakersByIds(ids: readonly string[]): Promise<Speaker[]> {
  return ids
    .map((id) => speakers.find((speaker) => speaker.id === id))
    .filter((speaker): speaker is Speaker => Boolean(speaker));
}

export async function getSpeakers(): Promise<Speaker[]> {
  return speakers;
}

export async function getTestimonials(): Promise<Testimonial[]> {
  const fromCms = await getCmsTestimonials();
  if (fromCms) return fromCms;
  return testimonials;
}

