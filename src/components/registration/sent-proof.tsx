"use client";

import { useState } from "react";
import { FileText, ImageIcon } from "lucide-react";
import { ProofUploadPanel } from "@/components/registration/proof-upload-panel";
import { buttonStyles } from "@/components/ui/button";

/**
 * Bukti yang sudah terkirim, ditampilkan kembali kepada pengirimnya. Tanpa ini,
 * layar langsung berganti ke "terima kasih" dan pelanggan tidak punya cara
 * memastikan foto yang terkirim benar, apalagi menggantinya. Mengganti masih
 * bisa selama admin belum memeriksa (status menunggu dicek).
 */
export function SentProof({
  accessToken,
  amount,
  proof,
  onReplaced,
}: {
  accessToken: string;
  amount: number;
  proof: { url: string; isPdf: boolean; sentAt: string | null };
  onReplaced: () => void;
}) {
  const [replacing, setReplacing] = useState(false);

  if (replacing) {
    return (
      <ProofUploadPanel
        accessToken={accessToken}
        amount={amount}
        title="Ganti bukti transfer"
        onCancel={() => setReplacing(false)}
        onSubmitted={() => {
          setReplacing(false);
          onReplaced();
        }}
      />
    );
  }

  const sent = proof.sentAt
    ? new Date(proof.sentAt).toLocaleString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Jakarta",
      })
    : null;

  return (
    <section className="rounded-card border border-line bg-surface p-5 sm:p-6" aria-labelledby="sent-proof-heading">
      <h3 id="sent-proof-heading" className="flex items-center gap-2 text-base font-extrabold text-ink">
        <ImageIcon className="size-4 text-brand" aria-hidden />
        Bukti yang kamu kirim
      </h3>
      {sent ? <p className="mt-1 text-xs text-muted">Dikirim {sent} WIB</p> : null}

      <div className="mt-3 overflow-hidden rounded-xl border border-line bg-canvas-deep/30">
        {proof.isPdf ? (
          <a
            href={proof.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-4 text-sm font-semibold text-brand hover:underline"
          >
            <FileText className="size-8 shrink-0" aria-hidden />
            Buka PDF yang kamu kirim
          </a>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={proof.url} alt="Bukti transfer yang kamu kirim" className="mx-auto max-h-80 w-full object-contain" />
        )}
      </div>

      <p className="mt-3 text-sm leading-relaxed text-ink-soft">
        Salah foto, atau nominalnya tidak terbaca? Ganti sekarang, selama tim kami belum selesai memeriksa.
      </p>
      <button
        type="button"
        onClick={() => setReplacing(true)}
        className={buttonStyles({ variant: "secondary", size: "lg", className: "mt-3 w-full sm:w-auto" })}
      >
        Salah kirim? Ganti bukti
      </button>
    </section>
  );
}
