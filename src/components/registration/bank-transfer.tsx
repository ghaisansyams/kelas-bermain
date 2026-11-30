"use client";

import { useState } from "react";
import { Check, Copy, Landmark } from "lucide-react";
import { paymentAccounts } from "@/data/payment-accounts";
import { formatRupiah } from "@/lib/utils/format";

/**
 * Manual bank transfer instructions.
 *
 * Isinya sama dengan yang tertulis di email tagihan, supaya halaman dan email
 * tidak pernah saling bertentangan. Bukti transfer diunggah di panel di
 * bawahnya; tidak ada lagi jalur lewat WhatsApp.
 *
 * The amount is always the real total for this registration. The team's
 * template happens to quote Rp160.000 because that was one particular class;
 * hard-coding it would bill every other class wrongly.
 */
export function BankTransferPanel({
  amount,
  registrationNumber,
}: {
  amount: number;
  registrationNumber: string;
}) {
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      // Clipboard can be blocked; the number is on screen either way.
    }
  }

  return (
    <div className="rounded-card border border-sun/30 bg-sun-soft/50 p-5 sm:p-6">
      <p className="text-[0.9375rem] leading-relaxed text-ink">
        Halo Bunda, terima kasih ya sudah melengkapi data pendaftarannya. 🤍
      </p>

      <h3 className="mt-5 flex items-center gap-2 text-base font-extrabold text-ink">
        <Landmark className="size-5 text-sun-dark" aria-hidden />
        Pembayaran
      </h3>

      <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">
        Bunda dapat melakukan pembayaran sebesar{" "}
        <strong className="font-extrabold text-ink">{formatRupiah(amount)}</strong> ke
        rekening berikut. Cantumkan{" "}
        <strong className="font-mono font-bold text-ink">{registrationNumber}</strong> pada
        berita transfer:
      </p>

      <div className="mt-4 space-y-2.5">
        <p className="text-sm text-ink-soft">
          Atas Nama:{" "}
          <strong className="font-bold text-ink">{paymentAccounts[0]?.holder}</strong>
        </p>

        {paymentAccounts.map((account) => (
          <div
            key={account.number}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sun/25 bg-surface px-4 py-3"
          >
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-muted">{account.bank}</span>
              <span className="block font-mono text-base font-extrabold tracking-tight text-ink">
                {account.number}
              </span>
            </span>
            <button
              type="button"
              onClick={() => copy(account.number)}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-pill border border-line bg-canvas px-3.5 text-xs font-bold text-ink-soft transition-colors hover:border-brand/40 hover:text-brand"
            >
              {copied === account.number ? (
                <>
                  <Check className="size-3.5" aria-hidden />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="size-3.5" aria-hidden />
                  Salin
                </>
              )}
            </button>
          </div>
        ))}
      </div>

      <div className="mt-5 rounded-xl border border-line bg-surface p-4">
        <p className="text-sm leading-relaxed text-ink-soft">
          Setelah melakukan pembayaran, mohon unggah bukti transfer di bawah ini agar kami
          dapat segera memproses pendaftaran Ananda dan mengamankan kuotanya. 🙏🏻
        </p>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          Terima kasih banyak, Bunda. Konfirmasi lunas kami kirim lewat email ya. Semoga Bunda dan Ananda
          bisa segera bergabung bersama kami di Kelas Bermain! 🥰✨
        </p>
      </div>
    </div>
  );
}
