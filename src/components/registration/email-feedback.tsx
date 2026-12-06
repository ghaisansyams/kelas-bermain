"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { checkEmailAction } from "@/lib/services/email-check-action";
import {
  emailHardProblem,
  gmailProblem,
  isBlockingVerdict,
  suggestEmail,
  verdictMessage,
  type EmailVerdict,
} from "@/lib/utils/email-check";
import { cn } from "@/lib/utils/cn";

/** Jeda setelah berhenti mengetik sebelum alamat ditanyakan ke server. */
const DEBOUNCE_MS = 700;

export interface EmailCheck {
  /** Alamat yang dikoreksi sistem, atau null kalau tidak ada / sudah ditolak orangnya. */
  suggestion: string | null;
  dismissSuggestion: () => void;
  /** Hasil dari server untuk alamat yang sedang tertulis; null selama belum ada. */
  verdict: EmailVerdict | null;
  /** Sedang menunggu jawaban server. */
  checking: boolean;
  /** Peringatan atau kesalahan aturan nama Gmail, langsung tanpa menunggu server. */
  gmail: { level: "error" | "warn"; message: string } | null;
  /** Alasan alamat ini pasti tidak bisa dipakai; null kalau boleh lanjut. */
  blocking: string | null;
}

/**
 * Memeriksa alamat email selagi diketik: koreksi salah ketik (hanya disarankan,
 * tidak pernah dipasang sendiri), aturan nama Gmail, dan apakah alamatnya bisa
 * menerima email. Jawaban "tidak bisa dipastikan" tidak pernah dianggap salah.
 */
export function useEmailCheck(value: string): EmailCheck {
  const email = value.trim();
  const [answer, setAnswer] = useState<{ email: string; verdict: EmailVerdict } | null>(null);
  const [dismissed, setDismissed] = useState("");

  const formatOk = email !== "" && emailHardProblem(email) === null;

  useEffect(() => {
    if (!formatOk) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      checkEmailAction(email)
        .then((verdict) => {
          if (!cancelled) setAnswer({ email, verdict });
        })
        .catch(() => {
          if (!cancelled) setAnswer({ email, verdict: { status: "unknown" } });
        });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [email, formatOk]);

  const verdict = formatOk && answer?.email === email ? answer.verdict : null;
  const gmail = email ? gmailProblem(email) : null;
  const suggested = email ? suggestEmail(email) : null;

  return {
    suggestion: suggested && dismissed !== email ? suggested : null,
    dismissSuggestion: () => setDismissed(email),
    verdict,
    checking: formatOk && verdict === null,
    gmail,
    blocking: verdict && isBlockingVerdict(verdict) ? verdictMessage(verdict) : null,
  };
}

const BOX = "mt-2 flex items-start gap-2 rounded-xl px-3 py-2 text-sm leading-snug";

/**
 * Umpan balik di bawah kolom email. `onApply` dipanggil hanya saat orangnya
 * menekan "Ya, pakai ini".
 */
export function EmailFeedback({
  check,
  onApply,
  className,
}: {
  check: EmailCheck;
  onApply: (email: string) => void;
  className?: string;
}) {
  const { suggestion, verdict, checking, gmail } = check;
  const blockingText = verdict ? verdictMessage(verdict) : null;

  return (
    <div className={className} aria-live="polite">
      {suggestion ? (
        <div role="group" aria-label="Koreksi email" className={cn(BOX, "flex-col bg-sun-soft text-sun-dark")}>
          <p className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              Maksud Anda <strong className="font-extrabold [overflow-wrap:anywhere]">{suggestion}</strong>? Apakah ini
              email yang benar?
            </span>
          </p>
          <span className="flex flex-wrap gap-2 pl-6">
            <button
              type="button"
              onClick={() => onApply(suggestion)}
              className="inline-flex min-h-9 items-center rounded-pill bg-sun-dark px-3.5 text-xs font-bold text-white transition-colors hover:opacity-90"
            >
              Ya, pakai ini
            </button>
            <button
              type="button"
              onClick={check.dismissSuggestion}
              className="inline-flex min-h-9 items-center rounded-pill border border-sun-dark/30 px-3.5 text-xs font-semibold text-sun-dark transition-colors hover:bg-surface/60"
            >
              Bukan, email saya sudah benar
            </button>
          </span>
        </div>
      ) : null}

      {/* Peringatan panjang nama hanya tebakan; kalau Gmail sudah memastikan akunnya ada, tidak relevan. */}
      {gmail && !(gmail.level === "warn" && verdict?.status === "exists") ? (
        <p
          role={gmail.level === "error" ? "alert" : undefined}
          className={cn(BOX, gmail.level === "error" ? "bg-brand-soft text-brand-ink" : "bg-sun-soft text-sun-dark")}
        >
          {gmail.level === "error" ? (
            <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          ) : (
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          )}
          <span>{gmail.message}</span>
        </p>
      ) : null}

      {!gmail || gmail.level === "warn" ? (
        checking ? (
          <p className="mt-2 flex items-center gap-2 text-xs font-medium text-muted">
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
            Memeriksa email…
          </p>
        ) : blockingText ? (
          <p role="alert" className={cn(BOX, "bg-brand-soft text-brand-ink")}>
            <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{blockingText}</span>
          </p>
        ) : verdict?.status === "exists" ? (
          <p className={cn(BOX, "bg-pine-soft/60 text-pine-dark")}>
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>Gmail ini aktif dan bisa menerima email. Pastikan ejaannya sama persis dengan milik Anda.</span>
          </p>
        ) : verdict?.status === "ok" && !suggestion ? (
          <p className={cn(BOX, "bg-pine-soft/60 text-pine-dark")}>
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>Format dan domain email valid. Pastikan ejaannya sudah benar.</span>
          </p>
        ) : null
      ) : null}
    </div>
  );
}
