import "server-only";

import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { footerNav, joinSteps, pillars, siteConfig } from "@/data/site";
import { COMMISSION_PER_PARTICIPANT } from "@/lib/config/affiliate";
import { formatRupiah } from "@/lib/utils/format";
import {
  ACTIVITIES_EXTRA,
  ACTIVITIES_HEADING,
  EVENTS_TEASER_EXTRA,
  AFFILIATE_DEFAULTS,
  AFFILIATE_STEP_DEFAULTS,
  CTA_DEFAULTS,
  EMPTY_STATE_DEFAULTS,
  EVENT_DETAIL_DEFAULTS,
  KEGIATAN_DETAIL_DEFAULTS,
  FOOTER_DEFAULTS,
  GALERI_DEFAULTS,
  HEADER_DEFAULTS,
  NOT_FOUND_DEFAULTS,
  EVENTS_TEASER_HEADING,
  GALLERY_HEADING,
  JOIN_STEPS_HEADING,
  PAGE_HEADINGS,
  PILLARS_HEADING,
  SOCIAL_FEED_DEFAULTS,
  TESTIMONIALS_HEADING,
} from "@/lib/cms/home-defaults";
import { GLOBAL_PAGE, HOME_PAGE, PAGES_PAGE, type PageDef } from "@/lib/cms/schema";
import { DEFAULT_HOME_CONTENT } from "@/lib/services/cms";

/**
 * Isi awal CMS: persis teks yang sudah tampil di website, sehingga editornya
 * langsung terisi dan hasil publiknya tidak berubah.
 */
type Json = Prisma.InputJsonValue;

/** Tulisan "Lihat di Instagram" tetap di kode; yang disimpan hanya kolom yang ada di editor. */
const SOCIAL_FIELDS = Object.fromEntries(
  Object.entries(SOCIAL_FEED_DEFAULTS).filter(([key]) => key !== "instagramLabel"),
);

const HOME_DEFAULTS: Record<string, Json> = {
  hero: { ...DEFAULT_HOME_CONTENT.hero },
  hero_slides: { mode: "auto", slides: [] },
  pillars: { ...PILLARS_HEADING },
  events_teaser: { ...EVENTS_TEASER_HEADING, ...EVENTS_TEASER_EXTRA },
  join_steps: { ...JOIN_STEPS_HEADING },
  activities: { ...ACTIVITIES_HEADING, ...ACTIVITIES_EXTRA, limit: 3 },
  gallery: { ...GALLERY_HEADING },
  testimonials: { ...TESTIMONIALS_HEADING },
  social_feed: { ...SOCIAL_FIELDS, limit: 6 },
  cta: { ...CTA_DEFAULTS },
};

const GLOBAL_DEFAULTS: Record<string, Json> = {
  identity: { name: siteConfig.name, tagline: siteConfig.tagline, description: siteConfig.description },
  footer: { ...FOOTER_DEFAULTS },
  header: { ...HEADER_DEFAULTS },
  errors: { ...NOT_FOUND_DEFAULTS },
};

const PAGES_DEFAULTS: Record<string, Json> = {
  ...Object.fromEntries(Object.entries(PAGE_HEADINGS).map(([key, heading]) => [key, { ...heading }])),
  event: { ...PAGE_HEADINGS.event, ...EMPTY_STATE_DEFAULTS.event },
  kegiatan: { ...PAGE_HEADINGS.kegiatan, ...EMPTY_STATE_DEFAULTS.kegiatan },
  update: { ...PAGE_HEADINGS.update, ...EMPTY_STATE_DEFAULTS.update },
  galeri: { ...GALERI_DEFAULTS },
  event_detail: { ...EVENT_DETAIL_DEFAULTS },
  kegiatan_detail: { ...KEGIATAN_DETAIL_DEFAULTS },
  affiliate: { ...PAGE_HEADINGS.affiliate, ...AFFILIATE_DEFAULTS },
};

/**
 * Bagian yang kolomnya bertambah setelah CMS pertama kali diisi. Kolom yang
 * belum ada di baris lamanya dilengkapi dengan teks bawaan (yang sudah tampil
 * di website), supaya editornya langsung terisi. Kolom yang sudah ada, termasuk
 * yang sengaja dikosongkan admin, tidak disentuh.
 */
const FILL_MISSING: Record<string, string[]> = {
  home: ["events_teaser", "activities"],
  global: ["footer", "header", "errors"],
  pages: ["event", "kegiatan", "update", "galeri", "affiliate", "event_detail", "kegiatan_detail"],
};

async function seedPage(page: PageDef, defaults: Record<string, Json>, userId: string) {
  const rows = await db.cms_sections.findMany({
    where: { page_key: page.key },
    select: { id: true, section_key: true, draft: true, published: true, sort_order: true },
  });
  const have = new Set(rows.map((row) => row.section_key));
  const now = new Date();

  // Bagian yang belum punya baris (halaman baru, atau bagian yang baru ditambahkan).
  const missing = page.sections.filter((section) => !have.has(section.key));
  if (missing.length > 0) {
    const start = rows.reduce((max, row) => Math.max(max, row.sort_order), 0);
    await db.cms_sections.createMany({
      data: missing.map((section, index) => ({
        page_key: page.key,
        section_key: section.key,
        section_type: section.key,
        label: section.label,
        draft: defaults[section.key] ?? {},
        published: defaults[section.key] ?? {},
        published_at: now,
        sort_order: rows.length === 0 ? (page.sections.indexOf(section) + 1) * 10 : start + (index + 1) * 10,
        is_visible: true,
        updated_by: userId,
      })),
      skipDuplicates: true,
    });
  }

  // Kolom baru pada bagian yang sudah ada.
  for (const row of rows) {
    if (!FILL_MISSING[page.key]?.includes(row.section_key)) continue;
    const base = defaults[row.section_key] as Record<string, Json> | undefined;
    if (!base) continue;
    const fill = (current: unknown) => {
      const existing = (current && typeof current === "object" ? current : {}) as Record<string, Json>;
      const merged = { ...base, ...existing };
      return Object.keys(merged).length === Object.keys(existing).length ? null : merged;
    };
    const draft = fill(row.draft);
    // "published" kosong berarti belum pernah terbit; tidak dibuat dari sini.
    const published = row.published ? fill(row.published) : null;
    if (!draft && !published) continue;
    await db.cms_sections.update({
      where: { id: row.id },
      data: { ...(draft ? { draft: draft as Json } : {}), ...(published ? { published: published as Json } : {}) },
    });
  }
}

async function seedCollection(
  key: string,
  items: Record<string, string>[],
  userId: string,
) {
  if ((await db.cms_collections.count({ where: { collection_key: key } })) > 0) return;
  const now = new Date();
  await db.cms_collections.createMany({
    data: items.map((content, index) => ({
      collection_key: key,
      item_key: `${key}-${index + 1}`,
      draft: content,
      published: content,
      published_at: now,
      sort_order: (index + 1) * 10,
      is_visible: true,
      updated_by: userId,
    })),
    skipDuplicates: true,
  });
}

/**
 * Database baru (misalnya di server hosting) hanya berisi tabel kosong, jadi
 * tab-tab CMS tidak punya bagian untuk dipilih dan tidak ada yang bisa
 * diedit. Setiap halaman dan koleksi diisi sekali kalau masih kosong sama
 * sekali; yang sudah ada tidak disentuh. Beranda tidak perlu disegarkan:
 * tanpa baris pun, website sudah memakai isi bawaan yang sama.
 */
export async function ensureCmsDefaults(userId: string): Promise<void> {
  try {
    await seedPage(HOME_PAGE, HOME_DEFAULTS, userId);
    await seedPage(GLOBAL_PAGE, GLOBAL_DEFAULTS, userId);
    await seedPage(PAGES_PAGE, PAGES_DEFAULTS, userId);
    await seedCollection(
      "pillars",
      pillars.map((item) => ({ title: item.title, description: item.description, icon: item.icon, accent: item.accent })),
      userId,
    );
    await seedCollection(
      "join_steps",
      joinSteps.map((item) => ({ title: item.title, description: item.description })),
      userId,
    );
    await seedCollection(
      "footer_links",
      (footerNav[0]?.links ?? []).map((link) => ({ label: link.label, href: link.href })),
      userId,
    );
    await seedCollection(
      "affiliate_steps",
      AFFILIATE_STEP_DEFAULTS(formatRupiah(COMMISSION_PER_PARTICIPANT)),
      userId,
    );
  } catch {
    // Gagal di sini tidak boleh merusak halaman CMS; daftarnya kosong seperti sebelumnya.
  }
}
