import { CheckCircle2, Download, QrCode } from "lucide-react";
import type { TicketView } from "@/lib/services/registration";

/**
 * E-tiket: satu kartu QR per anak. QR hanya berisi nomor pendaftaran; admin
 * memindainya di lokasi lewat /admin/scan. Kartu muncul hanya setelah lunas
 * (atau untuk kelas gratis), jadi adanya QR di layar adalah tanda tiketnya sah.
 */
export function TicketCards({
  tickets,
  eventTitle,
  eventDate,
  eventVenue,
}: {
  tickets: TicketView[];
  eventTitle: string;
  eventDate: string;
  eventVenue: string;
}) {
  if (tickets.length === 0) return null;

  return (
    <section aria-labelledby="eticket-heading" className="space-y-4">
      <div>
        <h3 id="eticket-heading" className="flex items-center gap-2 text-lg font-extrabold text-ink">
          <QrCode className="size-5 text-brand" aria-hidden />
          E-Tiket
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          Tunjukkan QR ke petugas saat tiba di lokasi. Satu QR berlaku untuk satu anak. Naikkan
          kecerahan layar supaya mudah dipindai.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {tickets.map((ticket) => (
          <article
            key={ticket.registrationNumber}
            className="overflow-hidden rounded-card border border-line bg-surface shadow-soft"
            aria-label={`Tiket ${ticket.childName}`}
          >
            <div className="border-b border-dashed border-line bg-brand-soft/50 px-4 py-3">
              <p className="truncate text-base font-extrabold text-ink">{ticket.childName}</p>
              <p className="mt-0.5 truncate text-xs text-ink-soft">{eventTitle}</p>
              <p className="truncate text-xs text-muted">
                {[eventDate, eventVenue].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="flex flex-col items-center px-4 py-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ticket.qr}
                alt={`QR tiket ${ticket.childName}, nomor ${ticket.registrationNumber}`}
                width={208}
                height={208}
                className="size-52 rounded-xl border border-line bg-white p-1.5"
              />
              <p className="mt-3 font-mono text-sm font-bold tracking-tight text-ink">
                {ticket.registrationNumber}
              </p>
              {ticket.checkedInAt ? (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-pill bg-pine-soft px-3 py-1 text-xs font-bold text-pine-dark">
                  <CheckCircle2 className="size-3.5" aria-hidden />
                  Sudah check-in
                </p>
              ) : null}
              <a
                href={ticket.qr}
                download={`tiket-${ticket.registrationNumber}.png`}
                className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-pill border border-line px-4 text-sm font-semibold text-ink-soft transition-colors hover:border-brand/40 hover:text-brand"
              >
                <Download className="size-4" aria-hidden />
                Simpan QR
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
