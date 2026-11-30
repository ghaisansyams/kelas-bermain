"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, FileText, Loader2, Upload } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { uploadPaymentProof } from "@/lib/services/payment-proof";
import { formatRupiah } from "@/lib/utils/format";

/**
 * Unggah bukti transfer. Dipakai di dua tempat: langsung di langkah
 * Pembayaran milik wizard (begitu pendaftaran dan tagihan sudah ada), dan di
 * halaman status /payment/[token] untuk orang tua yang kembali lagi nanti.
 * Satu implementasi, supaya aturannya — hanya bisa ke WAITING_VERIFICATION,
 * tidak pernah ke PAID — tidak perlu dijaga dua kali di dua berkas berbeda.
 *
 * Mengunggah di sini otomatis terlihat di /admin/payments: keduanya membaca
 * dan menulis baris `payments` yang sama, tidak ada jalur terpisah yang
 * perlu disambungkan ke admin.
 */
export function ProofUploadPanel({
  accessToken,
  amount,
  title = "Sudah transfer? Kirim buktinya",
  onCancel,
  onSubmitted,
}: {
  accessToken: string;
  /** Total tagihan, ditampilkan di tahap periksa supaya mudah dicocokkan dengan foto. */
  amount?: number;
  title?: string;
  /** Ada kalau panel ini dipakai untuk mengganti bukti: menampilkan tombol Batal. */
  onCancel?: () => void;
  onSubmitted?: () => void;
}) {
  const [markingProof, setMarkingProof] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);
  // Berkas yang sudah dipilih tapi BELUM dikirim: orang tua bisa memeriksa
  // namanya dulu, supaya tidak salah kirim bukti.
  const [staged, setStaged] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  // Nama berkas yang sudah terkirim.
  const [sentName, setSentName] = useState<string | null>(null);
  const [proofDone, setProofDone] = useState(false);
  const [replacing, setReplacing] = useState(false);
  // Kirim hanya bisa setelah pelanggan menyatakan sudah memeriksa fotonya.
  const [confirmed, setConfirmed] = useState(false);
  const proofInputRef = useRef<HTMLInputElement>(null);
  const reviewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!staged || !staged.type.startsWith("image/")) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(staged);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [staged]);

  // Setelah memilih foto, bawa tahap periksa ke layar: di HP kartunya bisa terlempar
  // di bawah lipatan dan tombol Kirim Bukti tidak terlihat.
  useEffect(() => {
    if (staged) reviewRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [staged]);

  function handleProofFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setProofError(null);
    setConfirmed(false);
    setStaged(file);
  }

  function clearStaged() {
    setStaged(null);
    setConfirmed(false);
    setProofError(null);
    if (proofInputRef.current) proofInputRef.current.value = "";
  }

  async function handleSendStaged() {
    if (!staged || markingProof || !confirmed) return;

    setProofError(null);
    setMarkingProof(true);
    const result = await uploadPaymentProof(accessToken, staged);
    setMarkingProof(false);

    if (!result.ok) {
      setProofError(result.error);
      return;
    }
    setSentName(staged.name);
    setProofDone(true);
    setReplacing(false);
    clearStaged();
    onSubmitted?.();
  }

  if (proofDone && !replacing) {
    return (
      <div className="rounded-card border border-pine/25 bg-pine-soft/50 p-5 sm:p-6">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-ink">
          <Upload className="size-4 text-pine" aria-hidden />
          Bukti sudah kami terima
        </h3>
        {sentName ? (
          <p className="mt-2 text-sm text-ink">
            Berkas terkirim: <span className="font-mono font-bold break-all">{sentName}</span>
          </p>
        ) : null}
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Status pendaftaranmu sekarang menunggu diperiksa tim kami. Tanda terima sudah kami
          kirim ke emailmu, dan hasil pemeriksaannya menyusul lewat email, jadi kamu tidak perlu
          menunggu di halaman ini.
        </p>
        <button
          type="button"
          onClick={() => setReplacing(true)}
          className="mt-3 text-sm font-bold text-brand hover:underline"
        >
          Salah kirim? Ganti bukti
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-card border border-brand/25 bg-brand-soft/35 p-5 sm:p-6">
      <h3 className="flex items-center gap-2 text-base font-extrabold text-ink">
        <Upload className="size-4 text-brand" aria-hidden />
        {title}
      </h3>

      {staged ? (
        // Tahap periksa: berkas sudah dipilih tapi BELUM terkirim. Pengiriman
        // hanya terjadi lewat tombol di sini, supaya salah pilih foto bisa
        // diganti sebelum sampai ke admin.
        <div ref={reviewRef} className="mt-4 rounded-xl border-2 border-sun/60 bg-surface p-4">
          <p className="inline-flex items-center gap-1.5 rounded-pill bg-sun-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-sun-dark">
            <AlertCircle className="size-3.5" aria-hidden />
            Belum terkirim
          </p>
          <h4 className="mt-2 text-base font-extrabold text-ink">Periksa dulu, lalu kirim</h4>

          <div className="mt-3 overflow-hidden rounded-xl border border-line bg-canvas-deep/30">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Pratinjau bukti transfer yang akan dikirim"
                className="mx-auto max-h-80 w-full object-contain"
              />
            ) : (
              <div className="flex items-center gap-3 p-4">
                <FileText className="size-8 shrink-0 text-brand" aria-hidden />
                <p className="min-w-0 text-sm font-semibold text-ink [overflow-wrap:anywhere]">PDF: {staged.name}</p>
              </div>
            )}
          </div>
          <p className="mt-2 text-xs text-muted [overflow-wrap:anywhere]">
            {staged.name} · {(staged.size / 1024).toFixed(0)} KB
          </p>

          <ul className="mt-3 space-y-1 text-sm leading-relaxed text-ink-soft">
            <li>Pastikan foto ini adalah bukti transfer milikmu.</li>
            <li>
              Nominal yang tertera{amount ? (
                <>
                  {" "}
                  <strong className="text-ink">{formatRupiah(amount)}</strong>
                </>
              ) : null}{" "}
              dan tulisannya jelas terbaca.
            </li>
          </ul>

          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-canvas-deep/30 p-3 text-sm leading-relaxed text-ink">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              disabled={markingProof}
              className="mt-0.5 size-5 shrink-0 accent-[var(--color-brand)]"
            />
            <span>Saya sudah memeriksa foto di atas. Ini bukti transfer saya dan nominalnya sesuai.</span>
          </label>

          <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => void handleSendStaged()}
              disabled={markingProof || !confirmed}
              className={buttonStyles({ size: "lg", className: "w-full sm:flex-1 disabled:cursor-not-allowed disabled:opacity-50" })}
            >
              {markingProof ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Upload className="size-4" aria-hidden />
              )}
              {markingProof ? "Mengirim…" : "Kirim Bukti"}
            </button>
            <button
              type="button"
              onClick={clearStaged}
              disabled={markingProof}
              className={buttonStyles({ variant: "secondary", size: "lg", className: "w-full sm:w-auto" })}
            >
              Ganti Foto
            </button>
          </div>
          {!confirmed ? (
            <p className="mt-2 text-xs text-muted">Centang pernyataan di atas untuk mengaktifkan tombol Kirim Bukti.</p>
          ) : null}
          {proofError ? (
            <p role="alert" className="mt-3 text-sm font-semibold text-brand-ink">
              {proofError}
            </p>
          ) : null}
        </div>
      ) : (
        <>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Pilih foto atau tangkapan layar bukti transfer. Fotonya <strong>belum terkirim</strong>{" "}
            sampai kamu menekan tombol Kirim Bukti di langkah berikutnya.
          </p>

          <div className="mt-4 rounded-xl border border-dashed border-brand/40 bg-surface p-4">
            <label htmlFor="paymentProof" className="text-sm font-bold text-ink">
              {replacing ? "Pilih bukti pengganti" : "Foto bukti transfer"}
            </label>
            <input
              ref={proofInputRef}
              id="paymentProof"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => handleProofFile(e.target.files)}
              className="mt-2 block w-full text-sm text-ink-soft file:mr-3 file:min-h-10 file:cursor-pointer file:rounded-pill file:border-0 file:bg-brand file:px-4 file:text-sm file:font-bold file:text-white"
            />
            <p className="mt-2 text-xs text-muted">
              JPG, PNG, WEBP, atau PDF. Maksimal 5 MB. Hanya tim Kelas Bermain yang bisa melihat
              berkas ini.
            </p>
            {replacing || onCancel ? (
              <button
                type="button"
                onClick={() => (onCancel ? onCancel() : setReplacing(false))}
                className="mt-3 inline-flex min-h-9 items-center text-sm font-bold text-muted hover:underline"
              >
                Batal ganti
              </button>
            ) : null}
            {proofError ? (
              <p role="alert" className="mt-2 text-xs font-semibold text-brand-ink">
                {proofError}
              </p>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
