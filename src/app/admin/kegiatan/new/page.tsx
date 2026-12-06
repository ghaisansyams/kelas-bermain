import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createActivityAction } from "@/app/admin/kegiatan/actions";
import { Notice, PageHeader } from "@/components/admin/admin-ui";
import { ActivityForm, type ActivityFormValues } from "@/components/admin/activity-form";
import { FORM_NOTICES } from "@/app/admin/kegiatan/notices";
import { requireAdmin } from "@/lib/admin/auth";
import { getEventCategories } from "@/lib/services/event-categories";

export const dynamic = "force-dynamic";

const EMPTY: ActivityFormValues = {
  slug: "",
  title: "",
  category: "",
  summary: "",
  description: "",
  coverSrc: "",
  coverAlt: "",
  date: "",
  endDate: "",
  venue: "",
  city: "",
  address: "",
  participants: 0,
  highlights: [],
  timeline: [],
  published: true,
};

export default async function NewActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdmin();
  const { status } = await searchParams;
  const categories = (await getEventCategories()).map((item) => item.name);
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
        title="Kegiatan Baru"
        description="Isi dokumentasi kegiatan yang sudah berjalan, lalu pilih langsung tampil di website atau simpan sebagai draft."
      />

      {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}

      <ActivityForm
        initial={{ ...EMPTY, category: categories[0] ?? "" }}
        action={createActivityAction}
        submitLabel="Simpan Kegiatan"
        categories={categories}
      />
    </div>
  );
}
