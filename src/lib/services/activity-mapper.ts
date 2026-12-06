import type {
  ActivityHighlight,
  ActivityRecord,
  AgendaItem,
  EventLocation,
  ImageAsset,
} from "@/lib/types";

/**
 * Baris tabel `activities` dan bentuk yang dipakai halaman publik.
 *
 * Murni (tanpa database) supaya bisa dipakai di server component publik,
 * halaman admin, dan aksi simpan tanpa saling bergantung.
 */
export interface ActivityRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: unknown;
  category: string;
  cover: unknown;
  date: Date | string;
  end_date: Date | string | null;
  location: unknown;
  participants: number;
  highlights: unknown;
  timeline: unknown;
  gallery_ids: unknown;
  related_slugs: unknown;
  published: boolean;
}

const isoDay = (value: Date | string): string =>
  (value instanceof Date ? value.toISOString() : String(value)).slice(0, 10);

function list<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function strings(value: unknown): string[] {
  return list<unknown>(value).filter((item): item is string => typeof item === "string");
}

export function rowToActivityRecord(row: ActivityRow): ActivityRecord {
  const cover = (row.cover ?? {}) as Partial<ImageAsset>;
  const location = (row.location ?? {}) as Partial<EventLocation>;

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    description: strings(row.description),
    category: row.category,
    cover: {
      src: cover.src ?? "",
      alt: cover.alt ?? "",
      width: cover.width ?? 1600,
      height: cover.height ?? 1000,
    },
    date: isoDay(row.date),
    endDate: row.end_date ? isoDay(row.end_date) : undefined,
    location: {
      venue: location.venue ?? "",
      city: location.city ?? "",
      address: location.address || undefined,
      note: location.note || undefined,
    },
    participants: row.participants,
    highlights: list<ActivityHighlight>(row.highlights),
    timeline: list<AgendaItem>(row.timeline),
    galleryIds: strings(row.gallery_ids),
    relatedSlugs: strings(row.related_slugs),
    published: row.published,
  };
}

/** Teks yang harus diketik admin untuk menghapus semua kegiatan sekaligus. */
export const DELETE_ALL_PHRASE = "HAPUS SEMUA";
