import Link from "next/link";
import { ExternalLink, Plus } from "lucide-react";
import {
  deleteActivityAction,
  deleteAllActivitiesAction,
  setActivityPublishedAction,
} from "@/app/admin/kegiatan/actions";
import { Card, Notice, PageHeader } from "@/components/admin/admin-ui";
import { EmptyRow, StatusBadge, TableShell, Td, Th } from "@/components/admin/data-table";
import { DeleteDialog } from "@/components/admin/delete-dialog";
import { hasRole, requireAdmin } from "@/lib/admin/auth";
import { db } from "@/lib/db";
import { DELETE_ALL_PHRASE } from "@/lib/services/activity-mapper";
import { formatDate } from "@/lib/utils/date";

export const dynamic = "force-dynamic";

const NOTICES: Record<string, { tone: "success" | "error"; text: string }> = {
  "status-changed": { tone: "success", text: "Status kegiatan diperbarui dan website disegarkan." },
  deleted: { tone: "success", text: "Kegiatan dihapus dari website dan dari daftar ini." },
  "deleted-all": { tone: "success", text: "Semua kegiatan dihapus. Website tidak lagi menampilkan kegiatan apa pun." },
  "wrong-confirm": { tone: "error", text: "Tulisan konfirmasi tidak cocok, jadi tidak ada yang dihapus." },
  error: { tone: "error", text: "Aksi gagal. Coba lagi." },
};

export default async function AdminActivitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const session = await requireAdmin();
  const { status } = await searchParams;
  const canDelete = hasRole(session.role, "ADMIN");

  let rows: {
    id: string;
    slug: string;
    title: string;
    category: string;
    date: string;
    participants: number;
    published: boolean;
  }[] = [];
  let error = false;

  try {
    const list = await db.activities.findMany({
      select: { id: true, slug: true, title: true, category: true, date: true, participants: true, published: true },
      orderBy: [{ date: "desc" }, { created_at: "desc" }],
      take: 300,
    });
    rows = list.map((row) => ({ ...row, date: row.date.toISOString().slice(0, 10) }));
  } catch {
    error = true;
  }

  const notice = status ? NOTICES[status] : undefined;
  const liveCount = rows.filter((row) => row.published).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kegiatan"
        description="Dokumentasi kegiatan yang sudah berjalan. Tampil di bagian Yang Sudah Kami Jalankan di beranda dan di halaman Kegiatan."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {canDelete && rows.length > 0 ? (
              <DeleteDialog
                action={deleteAllActivitiesAction}
                hidden={{}}
                code={DELETE_ALL_PHRASE}
                title="Hapus semua kegiatan?"
                summary={[
                  { label: "Jumlah kegiatan", value: String(rows.length) },
                  { label: "Sedang tampil", value: String(liveCount) },
                ]}
                consequences={[
                  `Seluruh ${rows.length} kegiatan beserta halaman detailnya di website`,
                  "Bagian Yang Sudah Kami Jalankan hilang dari beranda",
                  "Event dan pendaftaran tidak ikut terhapus",
                ]}
                permanent
                triggerLabel="Hapus semua"
                triggerClassName="inline-flex min-h-10 items-center gap-1.5 rounded-pill border border-line bg-surface px-4 text-sm font-semibold text-brand-ink hover:border-brand/40 hover:bg-brand-soft"
              />
            ) : null}
            <Link
              href="/admin/kegiatan/new"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-pill bg-brand px-4 text-sm font-semibold text-white"
            >
              <Plus className="size-4" aria-hidden />
              Kegiatan Baru
            </Link>
          </div>
        }
      />

      {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}
      {error ? (
        <Notice tone="error">Daftar kegiatan gagal dimuat. Coba muat ulang halaman ini.</Notice>
      ) : null}

      {!error && rows.length === 0 ? (
        <Card>
          <h2 className="text-base font-extrabold text-ink">Belum ada kegiatan</h2>
          <p className="mt-1.5 text-sm text-muted">
            Klik <strong className="text-ink">Kegiatan Baru</strong> di kanan atas untuk menambah kegiatan
            pertama. Selama kosong, bagian Yang Sudah Kami Jalankan disembunyikan dari beranda dan halaman Kegiatan menampilkan pesan &ldquo;Kegiatan segera hadir&rdquo;.
          </p>
        </Card>
      ) : null}

      {rows.length > 0 ? (
        <TableShell>
          <thead>
            <tr className="border-b border-line">
              <Th>Judul</Th>
              <Th>Kategori</Th>
              <Th>Tanggal</Th>
              <Th>Peserta</Th>
              <Th>Status</Th>
              <Th>Aksi</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 ? (
              <EmptyRow colSpan={6}>Belum ada kegiatan.</EmptyRow>
            ) : (
              rows.map((row) => (
                <tr key={row.id}>
                  <Td className="font-semibold text-ink">
                    {row.title}
                    <span className="block text-xs font-normal text-muted">/kegiatan/{row.slug}</span>
                  </Td>
                  <Td>{row.category}</Td>
                  <Td>{formatDate(row.date)}</Td>
                  <Td>{row.participants.toLocaleString("id-ID")}</Td>
                  <Td>
                    <StatusBadge tone={row.published ? "green" : "grey"}>
                      {row.published ? "Tampil" : "Draft"}
                    </StatusBadge>
                  </Td>
                  <Td>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/kegiatan/${row.id}`}
                        className="inline-flex min-h-9 items-center px-1 text-xs font-semibold text-brand hover:underline"
                      >
                        Ubah
                      </Link>
                      {row.published ? (
                        <Link
                          href={`/kegiatan/${row.slug}`}
                          target="_blank"
                          className="inline-flex min-h-9 items-center gap-1 px-1 text-xs font-semibold text-ink-soft hover:text-brand"
                        >
                          Lihat
                          <ExternalLink className="size-3" aria-hidden />
                        </Link>
                      ) : null}
                      <form action={setActivityPublishedAction}>
                        <input type="hidden" name="id" value={row.id} />
                        <input type="hidden" name="published" value={row.published ? "false" : "true"} />
                        <button
                          type="submit"
                          className="inline-flex min-h-9 items-center px-1 text-xs font-semibold text-ink-soft hover:text-brand"
                        >
                          {row.published ? "Sembunyikan" : "Tayangkan"}
                        </button>
                      </form>
                      {canDelete ? (
                        <DeleteDialog
                          action={deleteActivityAction}
                          hidden={{ id: row.id }}
                          code={row.title}
                          title="Hapus kegiatan?"
                          summary={[
                            { label: "Judul", value: row.title },
                            { label: "Tanggal", value: formatDate(row.date) },
                            { label: "Peserta", value: String(row.participants) },
                          ]}
                          consequences={["Kegiatan ini dan halaman detailnya di website"]}
                          permanent
                        />
                      ) : null}
                    </div>
                  </Td>
                </tr>
              ))
            )}
          </tbody>
        </TableShell>
      ) : null}
    </div>
  );
}
