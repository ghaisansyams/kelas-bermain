"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, ExternalLink, Loader2, MessageCircle, X } from "lucide-react";
import { getWhatsappMessagesAction, logWhatsappOpenedAction } from "@/app/admin/whatsapp/actions";
import type { WhatsappMessages } from "@/lib/services/notify";
import { waLink, type WhatsappTemplateKey } from "@/lib/whatsapp/templates";
import { cn } from "@/lib/utils/cn";

type Loaded = Extract<WhatsappMessages, { ok: true }>;

/**
 * Jalur manual untuk pendaftar yang emailnya salah ketik atau tidak sampai:
 * admin memilih pesan (sama dengan email otomatis), boleh menyuntingnya, lalu
 * membuka WhatsApp dengan pesan yang sudah terisi dan menekan Kirim sendiri.
 * Tidak ada yang terkirim otomatis dari sini.
 */
export function WhatsappDialog({
  registrationId,
  fullWidth = false,
  className,
}: {
  /** Pendaftaran mana pun dalam paket; server mencari pendaftaran yang memegang tagihan. */
  registrationId: string;
  fullWidth?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<WhatsappTemplateKey>("tagihan");
  const [edits, setEdits] = useState<Partial<Record<WhatsappTemplateKey, string>>>({});
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function openDialog() {
    setOpen(true);
    setCopied(false);
    // Dimuat ulang tiap dibuka: status pembayaran bisa berubah sejak terakhir, dan
    // pesan yang disarankan harus mengikuti status terbaru.
    setLoaded(null);
    setLoading(true);
    setError("");
    try {
      const result = await getWhatsappMessagesAction(registrationId);
      if (result.ok) {
        setLoaded(result);
        setSelected(result.recommended);
      } else {
        setError(result.error);
      }
    } catch {
      setError("Pesan gagal dimuat. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  const template = loaded?.templates.find((item) => item.key === selected) ?? loaded?.templates[0];
  const text = template ? (edits[template.key] ?? template.text) : "";
  const edited = Boolean(template && edits[template.key] !== undefined && edits[template.key] !== template.text);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Pesan tidak bisa disalin otomatis. Blok teksnya lalu salin manual.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void openDialog()}
        className={cn(
          "inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-pill border border-pine/40 bg-pine-soft/50 px-3 text-xs font-semibold text-pine-dark transition-colors hover:bg-pine-soft",
          fullWidth && "w-full",
          className,
        )}
      >
        <MessageCircle className="size-3.5" aria-hidden />
        WhatsApp
      </button>

      {open
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Kirim lewat WhatsApp"
              className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/70 p-4"
              onClick={() => setOpen(false)}
            >
              <div
                onClick={(event) => event.stopPropagation()}
                className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-card bg-canvas shadow-lift"
              >
                <div className="flex items-start justify-between gap-3 border-b border-line p-5">
                  <div className="min-w-0">
                    <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
                      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-pine-soft text-pine-dark">
                        <MessageCircle className="size-4" aria-hidden />
                      </span>
                      Kirim lewat WhatsApp
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      Jalur manual kalau email pendaftar salah atau tidak sampai. Isinya sama dengan email
                      otomatis.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Tutup"
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-canvas-deep hover:text-ink"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </div>

                <div className="space-y-4 overflow-y-auto p-5">
                  {loading ? (
                    <p className="flex items-center gap-2 text-sm text-muted">
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                      Menyiapkan pesan…
                    </p>
                  ) : null}

                  {error ? (
                    <p role="alert" className="rounded-xl border border-brand/30 bg-brand-soft p-3 text-sm font-medium text-brand-ink">
                      {error}
                    </p>
                  ) : null}

                  {loaded && template ? (
                    <>
                      <dl className="divide-y divide-line rounded-xl border border-line bg-surface text-sm">
                        <div className="flex justify-between gap-4 px-3.5 py-2.5">
                          <dt className="text-muted">Dikirim ke</dt>
                          <dd className="text-right font-semibold text-ink">
                            {loaded.parentName}
                            <span className="block font-mono text-xs font-normal text-muted">{loaded.whatsapp}</span>
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4 px-3.5 py-2.5">
                          <dt className="text-muted">Email tersimpan</dt>
                          <dd className="text-right font-semibold text-ink [overflow-wrap:anywhere]">
                            {loaded.email ?? <span className="font-normal text-muted">Belum ada</span>}
                          </dd>
                        </div>
                      </dl>

                      {loaded.templates.length > 1 ? (
                        <div role="radiogroup" aria-label="Pilih pesan" className="flex flex-wrap gap-2">
                          {loaded.templates.map((item) => {
                            const active = item.key === template.key;
                            return (
                              <button
                                key={item.key}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                onClick={() => {
                                  setSelected(item.key);
                                  setCopied(false);
                                }}
                                className={cn(
                                  "inline-flex min-h-10 items-center gap-2 rounded-pill px-4 text-sm font-semibold transition-colors",
                                  active
                                    ? "bg-ink text-canvas"
                                    : "border border-line bg-surface text-ink-soft hover:border-brand/40 hover:text-brand",
                                )}
                              >
                                {item.label}
                                {item.key === loaded.recommended ? (
                                  <span
                                    className={cn(
                                      "rounded-pill px-2 py-0.5 text-[0.6875rem] font-bold",
                                      active ? "bg-white/20 text-canvas" : "bg-pine-soft text-pine-dark",
                                    )}
                                  >
                                    Disarankan
                                  </span>
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                      <p className="text-xs text-muted">{template.hint}</p>

                      <div>
                        <label htmlFor="wa-text" className="text-sm font-semibold text-ink">
                          Isi pesan <span className="text-xs font-medium text-muted">(boleh disunting sebelum dikirim)</span>
                        </label>
                        <textarea
                          id="wa-text"
                          value={text}
                          onChange={(event) => setEdits((current) => ({ ...current, [template.key]: event.target.value }))}
                          rows={14}
                          className="mt-1.5 block w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-sm leading-relaxed text-ink outline-none focus:border-brand focus:ring-4 focus:ring-brand/12"
                        />
                        {edited ? (
                          <button
                            type="button"
                            onClick={() =>
                              setEdits((current) => {
                                const next = { ...current };
                                delete next[template.key];
                                return next;
                              })
                            }
                            className="mt-1.5 text-xs font-semibold text-brand hover:underline"
                          >
                            Kembalikan ke teks asli
                          </button>
                        ) : null}
                      </div>

                      <p className="text-xs leading-relaxed text-muted">
                        WhatsApp terbuka dengan pesan sudah terisi. Tekan Kirim di WhatsApp untuk mengirimnya. Sistem
                        tidak mengirim apa pun sendiri.
                      </p>
                    </>
                  ) : null}
                </div>

                {loaded && template ? (
                  <div className="flex flex-col-reverse gap-2 border-t border-line p-4 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={() => void copy()}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-pill border border-line bg-surface px-5 text-sm font-semibold text-ink-soft hover:border-brand/40 hover:text-brand"
                    >
                      {copied ? <Check className="size-4 text-pine-dark" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                      {copied ? "Tersalin" : "Salin pesan"}
                    </button>
                    <a
                      href={waLink(loaded.whatsapp, text)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => void logWhatsappOpenedAction(registrationId, template.key)}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-pill bg-pine px-5 text-sm font-bold text-white transition-colors hover:bg-pine-dark"
                    >
                      <ExternalLink className="size-4" aria-hidden />
                      Buka WhatsApp
                    </a>
                  </div>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
