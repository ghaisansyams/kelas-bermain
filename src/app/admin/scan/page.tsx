import { PageHeader } from "@/components/admin/admin-ui";
import { TicketScanner } from "@/components/admin/ticket-scanner";
import { requireAdmin } from "@/lib/admin/auth";
import { getEvents } from "@/lib/services/content";
import { formatDate } from "@/lib/utils/date";

export const dynamic = "force-dynamic";

export default async function AdminScanPage() {
  await requireAdmin();
  const events = await getEvents();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Scan Tiket"
        description="Pindai QR e-tiket peserta di lokasi. Check-in tercatat otomatis, dan tiket yang belum lunas ditolak."
      />
      <TicketScanner
        events={events.map((event) => ({
          id: event.id,
          label: `${event.title} — ${formatDate(event.startDate)}`,
        }))}
      />
    </div>
  );
}
