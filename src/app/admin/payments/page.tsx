import {
  confirmPaymentAction,
  refundPaymentAction,
  rejectPaymentAction,
} from "@/app/admin/payments/actions";
import { ProofViewer } from "@/components/admin/proof-viewer";
import { Card, Notice, PageHeader, StatCard } from "@/components/admin/admin-ui";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { WhatsappDialog } from "@/components/admin/whatsapp-dialog";
import {
  EmptyRow,
  FilterBar,
  PAYMENT_LABEL,
  Pagination,
  SearchField,
  SelectField,
  StatusBadge,
  TableShell,
  Td,
  Th,
} from "@/components/admin/data-table";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { requireAdmin } from "@/lib/admin/auth";
import { getEvents } from "@/lib/services/content";
import { db } from "@/lib/db";
import { formatDate, formatDateShort } from "@/lib/utils/date";
import { formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 20;

const STATUS_NOTICE: Record<string, { tone: "success" | "error"; text: string }> = {
  confirmed: { tone: "success", text: "Pembayaran ditandai LUNAS dan tercatat di keuangan." },
  refunded: { tone: "success", text: "Refund tercatat. Transaksi awal tetap tersimpan." },
  rejected: {
    tone: "success",
    text: "Bukti pembayaran ditolak. Alasannya terlihat oleh pendaftar di halaman pembayaran.",
  },
  error: { tone: "error", text: "Aksi gagal. Coba lagi atau periksa hak akses Anda." },
};

const MAIL_NOTE: Record<string, string> = {
  sent: "Email pemberitahuan sudah dikirim ke pendaftar.",
  "no-email":
    "Pendaftar ini tidak punya alamat email (mendaftar sebelum kolom email ada), jadi tidak ada email yang dikirim. Hubungi lewat tombol WhatsApp di baris ini.",
  failed:
    "Email pemberitahuan gagal terkirim. Cek pengaturan email (SMTP) di server, atau kirim pesannya lewat tombol WhatsApp di baris ini.",
};

interface PaymentRow {
  id: string;
  payment_number: string;
  invoice_number: string | null;
  amount: number;
  status: string;
  method: string;
  created_at: Date;
  paid_at: Date | null;
  proof_url: string | null;
  proof_submitted_at: Date | null;
  rejection_reason: string | null;
  event_id: string;
  registrations: { id: string; registration_number: string; children: { full_name: string } | null } | null;
  customers: { full_name: string; whatsapp: string } | null;
}

/** Tab status: nilai kosong = semua. Urutan = urutan kerja admin. */
const TABS: { key: string; label: string; statuses?: string[] }[] = [
  { key: "", label: "Semua" },
  { key: "WAITING_VERIFICATION", label: "Perlu dicek", statuses: ["WAITING_VERIFICATION"] },
  { key: "PENDING", label: "Belum bayar", statuses: ["PENDING"] },
  { key: "PAID", label: "Lunas", statuses: ["PAID"] },
  { key: "REJECTED", label: "Ditolak", statuses: ["REJECTED", "FAILED"] },
  { key: "OTHER", label: "Lainnya", statuses: ["EXPIRED", "CANCELLED", "REFUNDED"] },
];

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; event?: string; status?: string; page?: string; mail?: string }>;
}) {
  const session = await requireAdmin();
  const { q: rawQ, event, status, page: pageParam, mail } = await searchParams;
  const q = (rawQ ?? "").trim();
  const page = Math.max(1, Number(pageParam ?? 1) || 1);
  const events = await getEvents();

  // ?status= dipakai dua hal sekaligus: penyaring daftar (nilai tab di atas),
  // dan penanda hasil aksi (?status=confirmed). Hanya nilai tab yang menyaring;
  // kalau tidak, begitu pembayaran dikonfirmasi daftar disaring dengan
  // "confirmed" dan admin melihat tabel kosong tepat setelah berhasil.
  const activeTab = TABS.find((tab) => tab.key && tab.key === status);

  const search = q
    ? {
        OR: [
          { invoice_number: { contains: q, mode: "insensitive" as const } },
          { payment_number: { contains: q, mode: "insensitive" as const } },
          { registrations: { registration_number: { contains: q, mode: "insensitive" as const } } },
          { registrations: { children: { full_name: { contains: q, mode: "insensitive" as const } } } },
          { customers: { full_name: { contains: q, mode: "insensitive" as const } } },
          { customers: { whatsapp: { contains: q } } },
        ],
      }
    : {};
  const base = { ...search, ...(event ? { event_id: event } : {}) };
  const where = { ...base, ...(activeTab?.statuses ? { status: { in: activeTab.statuses } } : {}) };

  let rows: PaymentRow[] = [];
  let count = 0;
  let pending = 0;
  let pendingCount = 0;
  let waiting = 0;
  let paid = 0;
  let paidCount = 0;
  let tabCounts: Record<string, number> = {};
  let error = false;

  try {
    const [list, total, overall, byStatus] = await Promise.all([
      db.payments.findMany({
        where,
        select: {
          id: true,
          payment_number: true,
          invoice_number: true,
          amount: true,
          status: true,
          method: true,
          created_at: true,
          paid_at: true,
          proof_url: true,
          proof_submitted_at: true,
          rejection_reason: true,
          event_id: true,
          registrations: {
            select: { id: true, registration_number: true, children: { select: { full_name: true } } },
          },
          customers: { select: { full_name: true, whatsapp: true } },
        },
        orderBy: { created_at: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      db.payments.count({ where }),
      // Angka ringkasan selalu seluruh transaksi, tidak ikut pencarian.
      db.payments.groupBy({ by: ["status"], _count: true, _sum: { amount: true } }),
      // Hitungan di tab mengikuti pencarian dan event yang sedang dipilih.
      db.payments.groupBy({ by: ["status"], _count: true, where: base }),
    ]);

    rows = list.map((row) => ({ ...row, amount: Number(row.amount) })) as PaymentRow[];
    count = total;
    for (const item of overall) {
      if (item.status === "PENDING") {
        pending = Number(item._sum.amount ?? 0);
        pendingCount = item._count;
      }
      if (item.status === "WAITING_VERIFICATION") waiting = item._count;
      if (item.status === "PAID") {
        paid = Number(item._sum.amount ?? 0);
        paidCount = item._count;
      }
    }
    const counts = new Map(byStatus.map((item) => [item.status, item._count]));
    tabCounts = Object.fromEntries(
      TABS.map((tab) => [
        tab.key,
        tab.statuses
          ? tab.statuses.reduce((sum, name) => sum + (counts.get(name) ?? 0), 0)
          : byStatus.reduce((sum, item) => sum + item._count, 0),
      ]),
    );
  } catch {
    error = true;
  }

  // Bukti transfer dilayani lewat rute khusus admin yang memeriksa sesi setiap
  // kali dibuka. Berkasnya di luar public/, jadi tidak ada URL yang bisa
  // ditebak atau dibagikan.
  const proofLinks = new Map<string, string>();
  for (const row of rows) {
    if (row.proof_url) {
      proofLinks.set(row.proof_url, `/admin/payments/proof/${encodeURIComponent(row.proof_url)}`);
    }
  }

  const notice = status;
  const noticeConfig = notice ? STATUS_NOTICE[notice] : undefined;
  const mailNote =
    notice === "confirmed" || notice === "rejected" ? MAIL_NOTE[mail ?? ""] ?? undefined : undefined;
  const eventTitle = (id: string) => events.find((item) => item.id === id)?.title ?? id;

  const tabHref = (key: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (event) params.set("event", event);
    if (key) params.set("status", key);
    const query = params.toString();
    return `/admin/payments${query ? `?${query}` : ""}`;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pembayaran"
        description="Periksa bukti transfer yang masuk, lalu konfirmasi atau tolak. Pendaftar langsung diberi tahu lewat email. Kalau emailnya salah atau tidak sampai, kirim pesan yang sama lewat tombol WhatsApp."
      />

      {noticeConfig ? (
        <Notice tone={noticeConfig.tone}>
          {noticeConfig.text}
          {mailNote ? ` ${mailNote}` : ""}
        </Notice>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href={tabHref("WAITING_VERIFICATION")}
          className={cn(
            "rounded-card border p-4 shadow-soft transition-colors",
            waiting > 0 ? "border-sun/50 bg-sun-soft/60 hover:bg-sun-soft" : "border-line bg-surface",
          )}
        >
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Perlu dicek</p>
          <p className="mt-2 text-2xl font-extrabold text-ink">{waiting}</p>
          <p className="mt-1 text-xs text-muted">
            {waiting > 0 ? "Bukti transfer menunggu diperiksa" : "Tidak ada antrean"}
          </p>
        </Link>
        <StatCard label="Menunggu pembayaran" value={formatRupiah(pending)} hint={`${pendingCount} tagihan`} />
        <StatCard label="Sudah lunas" value={formatRupiah(paid)} hint={`${paidCount} transaksi`} />
        <StatCard label="Transaksi (sesuai filter)" value={String(count)} />
      </div>

      <FilterBar action="/admin/payments">
        <SearchField value={q} placeholder="Nama anak, pendamping, no. registrasi, invoice" />
        <SelectField
          name="event"
          label="Event"
          value={event}
          options={[{ value: "", label: "Semua event" }, ...events.map((item) => ({ value: item.id, label: item.title }))]}
        />
        {activeTab ? <input type="hidden" name="status" value={activeTab.key} /> : null}
      </FilterBar>

      <nav aria-label="Saring menurut status" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {TABS.map((tab) => {
          const active = (activeTab?.key ?? "") === tab.key;
          const n = tabCounts[tab.key] ?? 0;
          return (
            <Link
              key={tab.key || "all"}
              href={tabHref(tab.key)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-pill px-4 text-sm font-semibold transition-colors",
                active ? "bg-ink text-canvas" : "border border-line bg-surface text-ink-soft hover:border-brand/40 hover:text-brand",
              )}
            >
              {tab.label}
              <span
                className={cn(
                  "rounded-pill px-2 py-0.5 text-xs font-bold",
                  active
                    ? "bg-white/20 text-canvas"
                    : tab.key === "WAITING_VERIFICATION" && n > 0
                      ? "bg-sun text-ink"
                      : "bg-canvas-deep text-muted",
                )}
              >
                {n}
              </span>
            </Link>
          );
        })}
      </nav>

      {error ? (
        <Card>
          <p className="text-sm text-brand-ink">Data gagal dimuat. Coba muat ulang halaman ini.</p>
        </Card>
      ) : (
        <>
          <TableShell>
            <thead>
              <tr className="border-b border-line">
                <Th>Pembayaran</Th>
                <Th>Peserta</Th>
                <Th>Event</Th>
                <Th className="text-right">Nominal</Th>
                <Th>Bukti</Th>
                <Th className="w-[11rem]">Status</Th>
                <Th className="w-[10.5rem]">Aksi</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.length === 0 ? (
                <EmptyRow colSpan={7}>
                  {q || event || activeTab
                    ? "Tidak ada pembayaran yang cocok dengan penyaring ini."
                    : "Belum ada transaksi pembayaran."}
                </EmptyRow>
              ) : (
                rows.map((row) => {
                  const label = PAYMENT_LABEL[row.status] ?? { text: row.status, tone: "grey" };
                  const participant = row.registrations?.children?.full_name ?? "—";
                  const needsCheck = row.status === "WAITING_VERIFICATION";
                  const canAct =
                    row.status === "PENDING" || row.status === "WAITING_VERIFICATION" || row.status === "REJECTED";
                  const summary = [
                    { label: "Invoice", value: row.invoice_number ?? row.payment_number },
                    { label: "Anak", value: participant },
                    { label: "Pendamping", value: row.customers?.full_name ?? "—" },
                    { label: "Event", value: eventTitle(row.event_id) },
                    { label: "Total", value: formatRupiah(Number(row.amount)) },
                  ];
                  return (
                    <tr key={row.id} className={cn(needsCheck && "bg-sun-soft/30")}>
                      <Td className="align-top">
                        <span className="block whitespace-nowrap font-mono text-xs font-bold text-ink">
                          {row.invoice_number ?? row.payment_number}
                        </span>
                        <span className="mt-1 block whitespace-nowrap font-mono text-[0.6875rem] text-muted">
                          {row.registrations?.registration_number ?? "—"}
                        </span>
                        <span className="mt-0.5 block whitespace-nowrap text-xs text-muted">
                          Dibuat {formatDateShort(row.created_at.toISOString())}
                        </span>
                      </Td>
                      <Td className="align-top">
                        <span className="block font-semibold text-ink">{participant}</span>
                        <span className="mt-0.5 block text-xs text-muted">{row.customers?.full_name ?? "—"}</span>
                        <span className="block whitespace-nowrap text-xs text-muted">{row.customers?.whatsapp ?? ""}</span>
                      </Td>
                      <Td className="max-w-[13rem] align-top">
                        <span className="line-clamp-2 text-ink">{eventTitle(row.event_id)}</span>
                      </Td>
                      <Td className="whitespace-nowrap text-right align-top font-bold tabular-nums text-ink">
                        {formatRupiah(Number(row.amount))}
                      </Td>
                      <Td className="align-top">
                        <ProofCell
                          url={row.proof_url ? proofLinks.get(row.proof_url) : undefined}
                          path={row.proof_url}
                          submittedAt={row.proof_submitted_at}
                        />
                      </Td>
                      <Td className="align-top">
                        <StatusBadge tone={label.tone}>{label.text}</StatusBadge>
                        {row.paid_at ? (
                          <span className="mt-1.5 block whitespace-nowrap text-xs text-muted">
                            {formatDateShort(row.paid_at.toISOString())}
                          </span>
                        ) : null}
                        {row.status === "REJECTED" && row.rejection_reason ? (
                          <span className="mt-1.5 line-clamp-3 block text-xs text-muted">{row.rejection_reason}</span>
                        ) : null}
                      </Td>
                      <Td className="align-top">
                        <div className="flex w-full flex-col gap-1.5">
                        {canAct ? (
                          <div className="flex w-full flex-col gap-1.5">
                            <ConfirmDialog
                              action={confirmPaymentAction}
                              hidden={{ paymentId: row.id, method: row.method }}
                              trigger="Konfirmasi Lunas"
                              title="Tandai pembayaran sebagai LUNAS?"
                              description="Pastikan dana benar-benar sudah masuk ke rekening. Tiket QR dan email lunas langsung dikirim ke pendaftar. Tindakan ini tercatat di Activity Log."
                              summary={summary}
                              confirmLabel="Konfirmasi Lunas"
                              fullWidth
                              triggerStyle={needsCheck ? "solid" : "outline"}
                            />
                            {needsCheck ? (
                              <ConfirmDialog
                                action={rejectPaymentAction}
                                hidden={{ paymentId: row.id }}
                                trigger="Tolak Bukti"
                                tone="danger"
                                title="Tolak bukti pembayaran ini?"
                                description="Pendaftaran tidak dihapus. Alasan di bawah dikirim ke pendaftar lewat email dan tampil di halaman pembayaran supaya mereka bisa mengunggah ulang."
                                summary={summary}
                                confirmLabel="Tolak Bukti"
                                fullWidth
                                reasonField={{
                                  name: "reason",
                                  label: "Alasan penolakan",
                                  placeholder: "Contoh: nominal transfer tidak sesuai",
                                }}
                              />
                            ) : null}
                          </div>
                        ) : row.status === "PAID" && session.role === "SUPER_ADMIN" ? (
                          <ConfirmDialog
                            action={refundPaymentAction}
                            hidden={{ paymentId: row.id }}
                            trigger="Refund"
                            tone="danger"
                            title="Refund pembayaran yang sudah LUNAS?"
                            description="Transaksi awal tidak dihapus. Sistem mencatat transaksi refund terpisah, dan tiket QR peserta di paket ini dicabut."
                            summary={summary}
                            confirmLabel="Proses Refund"
                            fullWidth
                            reasonField={{
                              name: "reason",
                              label: "Alasan refund",
                              placeholder: "Contoh: peserta batal hadir",
                            }}
                          />
                        ) : null}
                        {row.registrations ? <WhatsappDialog registrationId={row.registrations.id} fullWidth /> : null}
                        </div>
                      </Td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </TableShell>
          <Pagination page={page} pageSize={PAGE_SIZE} total={count} basePath="/admin/payments" params={{ q, event, status: activeTab?.key }} />
        </>
      )}
    </div>
  );
}

/**
 * The proof, as a picture. An admin is deciding whether a transfer happened,
 * and a link they have to open in another tab for every row turns a minute
 * of verifying into ten. A PDF has no thumbnail to show, so that one stays
 * a link.
 */
function ProofCell({
  url,
  path,
  submittedAt,
}: {
  url?: string;
  path: string | null;
  submittedAt: Date | null;
}) {
  const isPdf = Boolean(path?.toLowerCase().endsWith(".pdf"));

  return (
    <div className="space-y-1">
      {path && url ? (
        <ProofViewer url={url} isPdf={isPdf} />
      ) : path ? (
        <span className="text-xs text-muted">Berkas tidak terbaca</span>
      ) : submittedAt ? (
        <span className="text-xs text-muted">Tanpa berkas</span>
      ) : (
        <span className="text-xs text-muted">—</span>
      )}
      {submittedAt ? (
        <span className="block text-xs text-muted">{formatDate(submittedAt.toISOString())}</span>
      ) : null}
    </div>
  );
}
