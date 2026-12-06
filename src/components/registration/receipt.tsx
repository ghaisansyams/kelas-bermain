"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock, Loader2, Mail } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { Confetti } from "@/components/ui/playful";
import type { RegistrationBatch } from "@/lib/services/registration";
import { resendRegistrationEmail, updateRegistrationEmail } from "@/lib/services/registration-email";
import { EmailFeedback, useEmailCheck } from "@/components/registration/email-feedback";
import { emailHardProblem } from "@/lib/utils/email-check";
import type { EventView } from "@/lib/types";
import { formatDateRange } from "@/lib/utils/date";
import { formatRupiah } from "@/lib/utils/format";

/**
 * Layar "Konfirmasi", langkah terakhir formulir. Pendaftaran dan tagihannya
 * sudah tercatat (PENDING untuk kelas berbayar); layar ini tidak pernah
 * mengaku pembayaran berhasil, karena tidak ada yang bisa diverifikasi di
 * sini. Melunasi adalah pekerjaan admin setelah bukti transfer diperiksa.
 *
 * Alurnya: email terkirim -> (kelas berbayar) bukti diunggah lewat tombol di
 * email -> email lunas dan tiket QR dari tim. Layar ini hanya memberi tahu
 * bahwa email sudah dikirim; tidak ada tombol pembayaran di sini.
 */
export function RegistrationReceipt({
  event,
  batch,
  parentName,
  email: initialEmail,
}: {
  event: EventView;
  batch: RegistrationBatch;
  parentName: string;
  /** Alamat yang diketik orang tua; email dikirim ke alamat tersimpan yang sama. */
  email: string;
}) {
  const lead = batch.registrations[0];
  const isFree = batch.paymentMethod === "NONE";

  // Harga penuh = tanpa diskon dan voucher, dengan biaya pendamping tambahan
  // tetap ikut (biaya itu memang tidak didiskon).
  const pricing = batch.pricing;
  const fullPrice = pricing.subtotal + pricing.extraCompanionTotal;
  const savings = Math.max(0, fullPrice - batch.totalAmount);
  const savingsNote = [pricing.discountLabel, pricing.voucher?.label].filter(Boolean).join(" + ");

  const [resend, setResend] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [resendMessage, setResendMessage] = useState("");
  // Alamat yang sedang berlaku; berubah kalau pelanggan membetulkan salah ketik.
  const [email, setEmail] = useState(initialEmail);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(initialEmail);
  const draftCheck = useEmailCheck(editing ? draft : "");
  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSaveEmail() {
    const value = draft.trim();
    const problem = emailHardProblem(value) ?? draftCheck.blocking;
    if (problem) {
      setEditError(problem);
      return;
    }
    setSaving(true);
    setEditError("");
    const result = await updateRegistrationEmail(lead.accessToken ?? "", value);
    setSaving(false);
    if (!result.ok) {
      setEditError(result.error);
      return;
    }
    setEmail(result.email);
    setEditing(false);
    setResend(result.sent ? "sent" : "error");
    setResendMessage(
      result.sent
        ? "Email diperbarui. Tagihan sudah dikirim ulang ke alamat yang baru."
        : "Email diperbarui, tetapi pengiriman belum berhasil. Tekan Kirim ulang email.",
    );
  }

  async function handleResend() {
    setResend("sending");
    const result = await resendRegistrationEmail(lead.accessToken ?? "");
    if (result.ok) {
      setResend("sent");
      setResendMessage("Email dikirim ulang. Cek kotak masuk dan folder Spam.");
    } else {
      setResend("error");
      setResendMessage(result.error);
    }
  }

  // Tetap kuning, bukan hijau: ini belum selesai. Kelas berbayar masih butuh
  // transfer yang diverifikasi, dan "lunas" hanya boleh dinyatakan admin.
  const headline = isFree ? "Pendaftaran Ananda Sudah Kami Terima" : "Satu Langkah Lagi: Selesaikan Pembayaran";
  const standfirst = isFree
    ? "Kelas ini gratis, jadi tidak ada yang perlu dibayar. Konfirmasi dan nomor pendaftaran sudah kami kirim ke email Anda."
    : "Rincian tagihan dan cara bayar sudah kami kirim ke email Anda. Buka email itu, lalu ikuti langkah di bawah.";

  return (
    <div className="space-y-6">
      <div className="relative rounded-card border border-sun/40 bg-sun-soft/60 p-6 text-center sm:p-8">
        {/* Letusan konfeti sekali, tepat saat pendaftaran berhasil tercatat. */}
        <Confetti />
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-sun-dark text-white motion-safe:animate-fade-up">
          <Clock className="size-8" aria-hidden />
        </span>
        <p className="mt-4 inline-flex items-center gap-1.5 rounded-pill bg-sun-dark/15 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-sun-dark">
          {isFree ? "Pendaftaran Diterima" : "Menunggu Pembayaran"}
        </p>
        <h2 className="mt-3 text-2xl font-extrabold text-ink sm:text-3xl">{headline}</h2>
        <p className="mx-auto mt-3 max-w-md text-[0.9375rem] leading-relaxed text-ink-soft">
          {standfirst}
        </p>

        {/* Email adalah satu-satunya saluran konfirmasi, jadi ditaruh paling
            menonjol, lengkap dengan jalan keluar kalau tidak masuk. */}
        <div className="mx-auto mt-6 flex max-w-md items-start gap-3 rounded-2xl border border-sun/30 bg-surface p-4 text-left">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <Mail className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 text-sm">
            <p className="font-bold text-ink">Email dikirim ke</p>
            {editing ? (
              <div className="mt-1.5">
                <label htmlFor="change-email" className="sr-only">
                  Alamat email yang benar
                </label>
                <input
                  id="change-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  autoFocus
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleSaveEmail();
                    }
                  }}
                  disabled={saving}
                  aria-invalid={editError ? true : undefined}
                  className="block min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-[0.9375rem] text-ink focus:border-brand focus:outline-none"
                />
                <EmailFeedback check={draftCheck} onApply={(corrected) => { setDraft(corrected); setEditError(""); }} />
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  Setelah disimpan, tagihan dikirim ulang ke alamat ini.
                </p>
                {editError ? (
                  <p role="alert" className="mt-1.5 text-xs font-semibold text-brand-ink">
                    {editError}
                  </p>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveEmail()}
                    disabled={saving}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-pill bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                    Simpan &amp; kirim
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setEditError("");
                      setDraft(email);
                    }}
                    disabled={saving}
                    className="inline-flex min-h-10 items-center rounded-pill border border-line px-4 text-sm font-semibold text-ink-soft hover:border-brand/40 hover:text-brand"
                  >
                    Batal
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="font-semibold text-brand [overflow-wrap:anywhere]">{email}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  Belum masuk dalam beberapa menit? Cek folder Spam atau Promosi.
                </p>
                <div className="mt-1 flex flex-wrap gap-x-4">
                  <button
                    type="button"
                    onClick={() => void handleResend()}
                    disabled={resend === "sending"}
                    className="inline-flex min-h-9 items-center gap-1.5 text-xs font-bold text-brand hover:underline disabled:opacity-60"
                  >
                    {resend === "sending" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
                    Kirim ulang email
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(email);
                      setEditError("");
                      setEditing(true);
                    }}
                    className="inline-flex min-h-9 items-center text-xs font-bold text-brand hover:underline"
                  >
                    Salah ketik? Ubah email
                  </button>
                </div>
              </>
            )}
            {resendMessage && !editing ? (
              <p
                role={resend === "error" ? "alert" : "status"}
                className={`text-xs font-semibold ${resend === "error" ? "text-brand-ink" : "text-pine-dark"}`}
              >
                {resendMessage}
              </p>
            ) : null}
          </div>
        </div>

        <dl className="mx-auto mt-4 max-w-md space-y-3 rounded-2xl border border-sun/30 bg-surface p-4 text-left text-sm">
          <Line label="Kelas" value={event.title} />
          <Line label="Tanggal" value={formatDateRange(event.startDate, event.endDate)} />
          <Line label="Lokasi" value={`${event.location.venue}, ${event.location.city}`} />
          <Line label="Pendamping" value={parentName} />
          {!isFree ? (
            <Line
              label="Total bayar"
              value={formatRupiah(batch.totalAmount)}
              // Harga sebelum diskon dicoret kalau ada potongan (affiliate,
              // sibling, group, atau voucher), supaya orang tua melihat
              // bahwa angkanya sudah dikurangi.
              struck={savings > 0 ? formatRupiah(fullPrice) : undefined}
              note={savings > 0 ? savingsNote : undefined}
            />
          ) : null}
        </dl>

        <div className="mx-auto mt-4 max-w-md space-y-2.5">
          {batch.registrations.map((registration, index) => (
            <div
              key={registration.id}
              className="rounded-2xl border border-sun/30 bg-surface p-4 text-left"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-muted">
                Nomor Pendaftaran · Anak {index + 1}
              </p>
              <p className="mt-1 font-mono text-base font-extrabold tracking-tight text-ink">
                {registration.registrationNumber}
              </p>
            </div>
          ))}
        </div>

        {!isFree ? (
          <ol className="mx-auto mt-5 max-w-md space-y-1.5 text-left text-sm text-ink-soft">
            <li className="flex gap-2.5">
              <Step n={1} />
              <span>Buka email dari Kelas Bermain di kotak masuk Anda.</span>
            </li>
            <li className="flex gap-2.5">
              <Step n={2} />
              <span>Transfer sesuai total, cantumkan nomor pendaftaran.</span>
            </li>
            <li className="flex gap-2.5">
              <Step n={3} />
              <span>Klik tombol <strong className="text-ink">Unggah Bukti Transfer</strong> di email, lalu kirim foto buktinya.</span>
            </li>
            <li className="flex gap-2.5">
              <Step n={4} />
              <span>Tunggu email konfirmasi lunas dan tiket QR dari kami.</span>
            </li>
          </ol>
        ) : null}
      </div>

      {/* Kelas berbayar tidak punya tombol di sini: tagihan, cara bayar, dan tombol
          unggah bukti ada di email, jadi satu jalan saja yang perlu diikuti.
          Kelas gratis sudah selesai begitu email terkirim. */}
      {isFree ? (
        <div className="flex justify-end">
          <Link
            href="/event"
            className={buttonStyles({ variant: "secondary", size: "lg", className: "w-full sm:w-auto" })}
          >
            Lihat Kelas Lainnya
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function Step({ n }: { n: number }) {
  return (
    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-sun-dark/15 text-xs font-bold text-sun-dark">
      {n}
    </span>
  );
}

function Line({
  label,
  value,
  mono,
  struck,
  note,
}: {
  label: string;
  value: string;
  mono?: boolean;
  /** Harga sebelum dikurangi; tampil dicoret di sebelah `value`. */
  struck?: string;
  /** Keterangan kecil di bawah angka, mis. nama diskonnya. */
  note?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className={`text-right font-semibold text-ink ${mono ? "font-mono" : ""}`}>
        {struck ? (
          <span className="mr-2 font-medium text-muted line-through decoration-brand/70">
            {struck}
          </span>
        ) : null}
        {value}
        {note ? <span className="block text-xs font-semibold text-pine-dark">{note}</span> : null}
      </dd>
    </div>
  );
}
