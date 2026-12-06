import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, ExternalLink } from "lucide-react";
import { setActivityPublishedAction, updateActivityAction } from "@/app/admin/kegiatan/actions";
import { FORM_NOTICES } from "@/app/admin/kegiatan/notices";
import { Notice, PageHeader } from "@/components/admin/admin-ui";
import { ActivityForm, type ActivityFormValues } from "@/components/admin/activity-form";
import { requireAdmin } from "@/lib/admin/auth";
import { db } from "@/lib/db";
import { rowToActivityRecord } from "@/lib/services/activity-mapper";
import { getEventCategories } from "@/lib/services/event-categories";

export const dynamic = "force-dynamic";

export default async function EditActivityPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { status } = await searchParams;

  // id dari URL yang bukan milik kegiatan mana pun berakhir di 404.
  const row = await db.activities.findUnique({ where: { id } });
  if (!row) notFound();

  const activity = rowToActivityRecord(row);
  const categories = (await getEventCategories()).map((item) => item.name);

  const initial: ActivityFormValues = {
    id: activity.id,
    slug: activity.slug,
    title: activity.title,
    category: activity.category,
    summary: activity.summary,
    description: activity.description.join("\n"),
    coverSrc: activity.cover.src,
    coverAlt: activity.cover.alt,
    date: activity.date,
    endDate: activity.endDate ?? "",
    venue: activity.location.venue,
    city: activity.location.city,
    address: activity.location.address ?? "",
    participants: activity.participants,
    highlights: activity.highlights.map((item) => ({ label: item.label, value: item.value })),
    timeline: activity.timeline.map((item) => ({ time: item.time, title: item.title })),
    published: activity.published,
  };

  const notice = status ? FORM_NOTICES[status] : undefined;

  return (
    <div className="space-y-5">
      <Link
        href="/admin/kegiatan"
        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted hover:text-brand"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Kembali ke daftar kegiatan
      </Link>

      <PageHeader
        title={activity.title}
        description={activity.published ? "Tampil di website." : "Draft. Belum tampil di website."}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {activity.published ? (
              <Link
                href={`/kegiatan/${activity.slug}`}
                target="_blank"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-pill border border-line bg-surface px-4 text-sm font-semibold text-ink-soft hover:border-brand/40 hover:text-brand"
              >
                <ExternalLink className="size-4" aria-hidden />
                Lihat di website
              </Link>
            ) : null}
            <form action={setActivityPublishedAction}>
              <input type="hidden" name="id" value={activity.id} />
              <input type="hidden" name="next" value="detail" />
              <input type="hidden" name="published" value={activity.published ? "false" : "true"} />
              <button
                type="submit"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-pill border border-line bg-surface px-4 text-sm font-semibold text-ink-soft hover:border-brand/40 hover:text-brand"
              >
                {activity.published ? (
                  <EyeOff className="size-4" aria-hidden />
                ) : (
                  <Eye className="size-4" aria-hidden />
                )}
                {activity.published ? "Sembunyikan dari website" : "Tayangkan di website"}
              </button>
            </form>
          </div>
        }
      />

      {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}

      <ActivityForm
        initial={initial}
        action={updateActivityAction}
        submitLabel="Simpan Perubahan"
        categories={categories}
      />
    </div>
  );
}
