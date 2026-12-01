"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, ImageUp, Loader2, Send, Upload } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { uploadPaymentProof } from "@/lib/services/payment-proof";
import { formatRupiah } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { useSlowHint } from "@/lib/hooks/use-slow-hint";

/** Sisi terpanjang foto yang dikirim. Cukup tajam untuk membaca nominal dan nama bank. */
const MAX_EDGE = 2200;
const JPEG_QUALITY = 0.85;
/** Di bawah ini dan tidak lebih besar dari MAX_EDGE, foto dikirim apa adanya. */
const SKIP_BELOW_BYTES = 700 * 1024;

/**
 * Mengecilkan foto di browser sebelum dikirim. Foto kamera HP 4 sampai 12 MB;
 * mengunggahnya lewat koneksi seluler memakan belasan detik (dan yang di atas
 * 5 MB ditolak server). Dikecilkan ke ~2200 px dan JPEG 85% jadi ratusan KB,
 * tetap terbaca untuk memeriksa transfer. PDF dan berkas yang gagal diproses
 * dikirim apa adanya. Hasil yang malah lebih besar dibuang.
 */
async function shrinkImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    let bitmap: ImageBitmap;
    try {
      // Menghormati arah foto dari EXIF supaya foto tegak tidak jadi miring.
      bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      bitmap = await createImageBitmap(file);
    }
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= SKIP_BELOW_BYTES) {
      bitmap.close();
      return file;
    }
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    // JPEG tidak punya transparansi; tangkapan layar PNG bisa, jadi dialasi putih.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "bukti"}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

const kb = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`);

/**
 * Formulir unggah bukti transfer, dibuat seperti formulir biasa: kolom foto,
 * pernyataan, lalu tombol Kirim, semuanya tampak sekaligus. Memilih foto HANYA
 * mengisi kolom; tidak ada yang terkirim sampai Kirim ditekan. Tombol Kirim
 * baru aktif setelah foto dipilih dan pernyataan dicentang, supaya salah pilih
 * foto bisa diganti sebelum sampai ke admin.
 *
 * Satu implementasi dipakai di halaman status /payment/[token], baik untuk
 * pengiriman pertama maupun penggantian bukti. Aturan di server tidak berubah:
 * hanya bisa ke WAITING_VERIFICATION, tidak pernah ke PAID.
 */
export function ProofUploadPanel({
  accessToken,
  amount,
  title = "Sudah transfer? Kirim buktinya",
  onCancel,
  onSubmitted,
}: {
  accessToken: string;
  /** Total tagihan, ditampilkan di formulir supaya mudah dicocokkan dengan foto. */
  amount?: number;
  title?: string;
  /** Ada kalau formulir dipakai untuk mengganti bukti: menampilkan tombol Batal. */
  onCancel?: () => void;
  onSubmitted?: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  // Berkas yang benar-benar dikirim: foto yang sudah dikecilkan (atau aslinya).
  const [prepared, setPrepared] = useState<File | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [sending, setSending] = useState(false);
  const slowSend = useSlowHint(sending);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pickId = useRef(0);

  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function pick(files: FileList | null) {
    const chosen = files?.[0];
    if (!chosen) return;
    setError(null);
    setConfirmed(false);
    setFile(chosen);
    setPrepared(null);
    setPreparing(true);
    const id = ++pickId.current;
    void shrinkImage(chosen).then((result) => {
      // Abaikan hasil yang terlambat kalau pelanggan sudah memilih foto lain
      // atau mengosongkan pilihan.
      if (id !== pickId.current) return;
      setPrepared(result);
      setPreparing(false);
    });
  }

  function clearFile() {
    pickId.current++;
    setFile(null);
    setPrepared(null);
    setPreparing(false);
    setConfirmed(false);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function submit() {
    if (!file || !prepared || !confirmed || sending || preparing) return;
    setError(null);
    setSending(true);
    const result = await uploadPaymentProof(accessToken, prepared);
    setSending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    clearFile();
    onSubmitted?.();
  }

  const ready = Boolean(file) && Boolean(prepared) && !preparing && confirmed;
  const missing = !file ? "Pilih foto bukti transfer" : !confirmed ? "Centang pernyataan di atas" : "";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      noValidate
      className="rounded-card border border-brand/25 bg-brand-soft/35 p-5 sm:p-6"
    >
      <h3 className="flex items-center gap-2 text-base font-extrabold text-ink">
        <Upload className="size-4 text-brand" aria-hidden />
        {title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        Isi formulir di bawah, lalu tekan <strong>Kirim</strong>. Foto belum terkirim sebelum
        tombol Kirim ditekan.
      </p>

      <div className="mt-4 space-y-4 rounded-xl border border-line bg-surface p-4">
        {/* Kolom 1: foto */}
        <div>
          <label htmlFor="paymentProof" className="text-sm font-bold text-ink">
            Foto bukti transfer <span className="text-brand">*</span>
          </label>
          <input
            ref={inputRef}
            id="paymentProof"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            disabled={sending}
            onChange={(e) => pick(e.target.files)}
            className="sr-only"
          />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <label
              htmlFor="paymentProof"
              className={cn(
                "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill border border-brand px-4 text-sm font-bold text-brand transition-colors hover:bg-brand-soft focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand",
                sending && "pointer-events-none opacity-60",
              )}
            >
              <ImageUp className="size-4" aria-hidden />
              {file ? "Ganti foto" : "Pilih foto"}
            </label>
            <span className="min-w-0 text-sm text-ink-soft [overflow-wrap:anywhere]" aria-live="polite">
              {file ? `${file.name} · ${kb(file.size)}` : "Belum ada foto dipilih"}
            </span>
          </div>
          {file ? (
            <p className="mt-2 text-xs font-semibold text-pine-dark" aria-live="polite">
              {preparing
                ? "Menyiapkan foto…"
                : prepared && prepared !== file
                  ? `Dikecilkan otomatis agar cepat terkirim: ${kb(file.size)} jadi ${kb(prepared.size)}.`
                  : `Ukuran kirim: ${kb((prepared ?? file).size)}.`}
            </p>
          ) : null}
          <p className="mt-2 text-xs text-muted">
            JPG, PNG, WEBP, atau PDF. Foto dikecilkan otomatis. Hanya tim Kelas Bermain yang bisa
            melihat berkas ini.
          </p>

          {file ? (
            <div className="mt-3 overflow-hidden rounded-xl border border-line bg-canvas-deep/30">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Pratinjau bukti transfer yang dipilih"
                  className="mx-auto max-h-72 w-full object-contain"
                />
              ) : (
                <div className="flex items-center gap-3 p-4">
                  <FileText className="size-8 shrink-0 text-brand" aria-hidden />
                  <p className="min-w-0 text-sm font-semibold text-ink [overflow-wrap:anywhere]">PDF: {file.name}</p>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Kolom 2: pernyataan */}
        <label
          className={cn(
            "flex items-start gap-3 rounded-xl border p-3 text-sm leading-relaxed text-ink",
            file ? "cursor-pointer border-line bg-canvas-deep/30" : "cursor-not-allowed border-line/60 bg-canvas-deep/10 text-muted",
          )}
        >
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            disabled={!file || sending}
            className="mt-0.5 size-5 shrink-0 accent-[var(--color-brand)]"
          />
          <span>
            Saya sudah memeriksa foto di atas. Ini bukti transfer saya
            {amount ? (
              <>
                {" "}
                dan nominalnya sesuai <strong className="text-ink">{formatRupiah(amount)}</strong>
              </>
            ) : (
              " dan nominalnya sesuai"
            )}
            .
          </span>
        </label>
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-brand-ink">
          {error}
        </p>
      ) : null}

      {/* Bagian Kirim: selalu tampak, seperti tombol Submit di formulir. */}
      <div className="mt-4 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            disabled={sending}
            className="inline-flex min-h-11 items-center justify-center text-sm font-bold text-muted hover:underline"
          >
            Batal
          </button>
        ) : (
          <span />
        )}
        <div className="flex flex-col gap-1.5 sm:items-end">
          <button
            type="submit"
            disabled={!ready || sending}
            className={buttonStyles({
              size: "lg",
              className: "w-full sm:w-auto sm:min-w-44 disabled:cursor-not-allowed disabled:opacity-50",
            })}
          >
            {sending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
            {sending ? "Mengirim…" : preparing ? "Menyiapkan foto…" : "Kirim"}
          </button>
          {slowSend ? (
            <p role="status" aria-live="polite" className="text-xs font-semibold text-sun-dark sm:text-right">
              Masih mengirim. Koneksi internet sedang lambat, mohon tunggu dan jangan tutup halaman ini.
            </p>
          ) : null}
          {!ready && !sending ? <p className="text-xs text-muted sm:text-right">{missing} untuk mengaktifkan tombol Kirim.</p> : null}
        </div>
      </div>
    </form>
  );
}
