import Link from "next/link";
import { ScanLine } from "lucide-react";
import { setAttendanceAction } from "@/app/admin/attendance/actions";
import { Card, Notice, PageHeader, StatCard } from "@/components/admin/admin-ui";
import {
  ATTENDANCE_LABEL,
  EmptyRow,
  FilterBar,
  RefCell,
  PAYMENT_LABEL,
  SearchField,
  SelectField,
  StatusBadge,
  TableShell,
  Td,
  Th,
} from "@/components/admin/data-table";
import { requireAdmin } from "@/lib/admin/auth";
import { getEvents } from "@/lib/services/content";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils/date";

export const dynamic = "force-dynamic";

interface AttendanceRow {
  id: string;
  registration_number: string;
  attendance_status: string;
  payment_status: string;
  children: { full_name: string } | null;
  customers: { full_name: string } | null;
  attendance_records: { checked_in_at: string | null; method: string }[] | null;
}

const METHOD_LABEL: Record<string, string> = {
  qr: "Scan QR",
  manual: "Manual",
  form: "Mandiri",
};

export default async function AdminAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string; status?: string; q?: string }>;
}) {
  await requireAdmin();
  const { event, status, q } = await searchParams;
  const query = (q ?? "").trim().toLowerCase();
  const events = await getEvents();
  // Tanpa pilihan, buka event yang sedang berlangsung, atau yang paling dekat
  // akan datang, atau yang terakhir selesai. Dulu selalu event pertama di
  // daftar, sehingga hasil scan hari ini tampak "tidak tercatat".
  const todayIso = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  const byStart = [...events].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const ongoing = byStart.find((item) => item.startDate.slice(0, 10) <= todayIso && todayIso <= item.endDate.slice(0, 10));
  const upcoming = byStart.find((item) => item.startDate.slice(0, 10) > todayIso);
  const lastPast = [...byStart].reverse().find((item) => item.endDate.slice(0, 10) < todayIso);
  const selected = event ?? (ongoing ?? upcoming ?? lastPast ?? events[0])?.id ?? "";

  let rows: AttendanceRow[] = [];
  let error = false;

  if (selected) {
    try {
      const found = await db.registrations.findMany({
        where: { event_id: selected, status: { not: "CANCELLED" } },
        select: {
          id: true,
          registration_number: true,
          attendance_status: true,
          payment_status: true,
          children: { select: { full_name: true } },
          customers: { select: { full_name: true } },
          attendance_records: { select: { checked_in_at: true, method: true } },
        },
        orderBy: { registration_number: "asc" },
        take: 500,
      });

      // Satu pendaftaran punya paling banyak satu catatan kehadiran. Halaman
      // ini dibangun untuk daftar, jadi dibungkus larik supaya tampilannya
      // tidak perlu berubah.
      rows = found.map((row) => ({
        ...row,
        attendance_records: row.attendance_records
          ? [
              {
                checked_in_at: row.attendance_records.checked_in_at?.toISOString() ?? null,
                method: row.attendance_records.method,
              },
            ]
          : [],
      }));
    } catch {
      error = true;
    }
  }

  // Statistik dihitung dari seluruh peserta event; pencarian hanya menyaring
  // daftar yang tampil, supaya angka tingkat kehadiran tidak ikut berubah.
  const visibleRows = query
    ? rows.filter((row) =>
        [row.children?.full_name, row.customers?.full_name, row.registration_number].some(
          (value) => value?.toLowerCase().includes(query),
        ),
      )
    : rows;

  const present = rows.filter((row) => row.attendance_status === "PRESENT").length;
  const absent = rows.filter((row) => row.attendance_status === "ABSENT").length;
  const waiting = rows.length - present - absent;
  const rate = rows.length > 0 ? Math.round((present / rows.length) * 100) : 0;
  const eventTitle = events.find((item) => item.id === selected)?.title ?? "—";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kehadiran"
        description="Pilih event, lalu tandai peserta yang datang. Tercatat lengkap dengan waktu check-in."
        action={
          <Link
            href="/admin/scan"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-pill bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
          >
            <ScanLine className="size-4" aria-hidden />
            Scan QR Tiket
          </Link>
        }
      />

      {status === "saved" ? <Notice tone="success">Kehadiran diperbarui.</Notice> : null}
      {status === "error" ? <Notice tone="error">Gagal memperbarui kehadiran.</Notice> : null}

      <FilterBar action="/admin/attendance">
        <SelectField
          name="event"
          label="Event"
          value={selected}
          options={events.map((item) => ({
            value: item.id,
            label: `${item.title} — ${formatDate(item.startDate)}`,
          }))}
        />
        <SearchField value={q} placeholder="Nama anak, pendamping, atau nomor" />
      </FilterBar>

      {query ? (
        <p className="text-sm text-muted">
          Menampilkan {visibleRows.length} dari {rows.length} peserta untuk &ldquo;{q}&rdquo;.{" "}
          <a
            href={`/admin/attendance?event=${encodeURIComponent(selected)}`}
            className="font-semibold text-brand hover:underline"
          >
            Hapus pencarian
          </a>
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total anak" value={String(rows.length)} hint={eventTitle} />
        <StatCard label="Hadir" value={String(present)} />
        <StatCard label="Belum check-in" value={String(waiting)} />
        <StatCard label="Tingkat kehadiran" value={`${rate}%`} />
      </div>

      {error ? (
        <Card>
          <p className="text-sm text-brand-ink">Data kehadiran gagal dimuat.</p>
        </Card>
      ) : (
        <TableShell>
          <thead>
            <tr className="border-b border-line">
              <Th>Registrasi</Th>
              <Th>Anak</Th>
              <Th>Pendamping</Th>
              <Th>Pembayaran</Th>
              <Th>Kehadiran</Th>
              <Th className="w-[11rem]">Check-in</Th>
              <Th className="w-[13rem]">Aksi</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visibleRows.length === 0 ? (
              <EmptyRow colSpan={7}>
                {rows.length === 0
                  ? "Belum ada anak terdaftar untuk event ini."
                  : `Tidak ada peserta yang cocok dengan "${q}".`}
              </EmptyRow>
            ) : (
              visibleRows.map((row) => {
                const attendance = ATTENDANCE_LABEL[row.attendance_status] ?? {
                  text: row.attendance_status,
                  tone: "grey",
                };
                const payment = PAYMENT_LABEL[row.payment_status] ?? {
                  text: row.payment_status,
                  tone: "grey",
                };
                const record = row.attendance_records?.[0];
                return (
                  <tr key={row.id}>
                    <Td>
                      <RefCell>{row.registration_number}</RefCell>
                    </Td>
                    <Td className="font-semibold text-ink">{row.children?.full_name ?? "—"}</Td>
                    <Td>{row.customers?.full_name ?? "—"}</Td>
                    <Td>
                      <StatusBadge tone={payment.tone}>{payment.text}</StatusBadge>
                    </Td>
                    <Td>
                      <StatusBadge tone={attendance.tone}>{attendance.text}</StatusBadge>
                    </Td>
                    <Td className="text-xs">
                      {record?.checked_in_at
                        ? `${new Date(record.checked_in_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} · ${METHOD_LABEL[record.method] ?? record.method}`
                        : "—"}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-1.5">
                        {row.attendance_status !== "PRESENT" ? (
                          <form action={setAttendanceAction}>
                            <input type="hidden" name="registrationId" value={row.id} />
                            <input type="hidden" name="eventId" value={selected} />
                            <input type="hidden" name="q" value={q ?? ""} />
                            <input type="hidden" name="status" value="PRESENT" />
                            <button
                              type="submit"
                              className="inline-flex min-h-9 items-center whitespace-nowrap rounded-pill bg-brand px-3.5 text-xs font-bold text-white transition-colors hover:bg-brand-ink"
                            >
                              Hadir
                            </button>
                          </form>
                        ) : null}
                        {row.attendance_status !== "ABSENT" ? (
                          <form action={setAttendanceAction}>
                            <input type="hidden" name="registrationId" value={row.id} />
                            <input type="hidden" name="eventId" value={selected} />
                            <input type="hidden" name="q" value={q ?? ""} />
                            <input type="hidden" name="status" value="ABSENT" />
                            <button
                              type="submit"
                              className="inline-flex min-h-9 items-center whitespace-nowrap rounded-pill border border-line px-3.5 text-xs font-semibold text-ink-soft transition-colors hover:border-brand/40 hover:text-brand"
                            >
                              Tidak hadir
                            </button>
                          </form>
                        ) : null}
                      </div>
                    </Td>
                  </tr>
                );
              })
            )}
          </tbody>
        </TableShell>
      )}
    </div>
  );
}
