"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import Link from "next/link";
import { Camera, CameraOff, CheckCircle2, ImageUp, ScanLine, ShieldAlert, XCircle } from "lucide-react";
import { scanTicketAction, type ScanResult } from "@/app/admin/scan/actions";
import { cn } from "@/lib/utils/cn";

const NUMBER = /KB-REG-\d{4}-\d+/i;

interface LogEntry {
  id: number;
  result: ScanResult;
  at: number;
}

/** Membaca QR dari ImageData, termasuk yang warnanya terbalik (layar gelap). */
function readQr(img: ImageData): string | null {
  return jsQR(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" })?.data ?? null;
}

const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).replace(":", ".");

export function TicketScanner({ events }: { events: { id: string; label: string }[] }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const lastRef = useRef({ code: "", at: 0 });
  const busyRef = useRef(false);
  const idRef = useRef(0);
  const eventRef = useRef("");
  const [eventId, setEventId] = useState("");
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [log, setLog] = useState<LogEntry[]>([]);
  const [manual, setManual] = useState("");
  const [flash, setFlash] = useState<"ok" | "warn" | "bad" | null>(null);
  // Seret-lepas gambar QR ke kartu kiri; true selama berkas sedang diseret di atasnya.
  const [dragging, setDragging] = useState(false);

  // Kamera hanya jalan di HTTPS atau localhost; unggah foto jalan di mana saja.
  const [cameraOk, setCameraOk] = useState(true);
  useEffect(() => {
    setCameraOk(window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia));
  }, []);
  useEffect(() => {
    eventRef.current = eventId;
  }, [eventId]);
  // Gambar yang meleset dari kartu tidak boleh dibuka browser dan meninggalkan halaman ini.
  useEffect(() => {
    const keep = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    window.addEventListener("dragover", keep);
    window.addEventListener("drop", keep);
    return () => {
      window.removeEventListener("dragover", keep);
      window.removeEventListener("drop", keep);
    };
  }, []);

  const push = useCallback((result: ScanResult) => {
    setLog((entries) => [{ id: ++idRef.current, result, at: Date.now() }, ...entries].slice(0, 8));
    setFlash(result.ok ? (result.kind === "already" ? "warn" : "ok") : "bad");
    if (navigator.vibrate) navigator.vibrate(result.ok && result.kind === "checked-in" ? 120 : [80, 60, 80]);
  }, []);

  const handleCode = useCallback(
    async (raw: string) => {
      const number = raw.match(NUMBER)?.[0]?.toUpperCase();
      if (!number) {
        // QR asing tetap dilaporkan, tapi tidak berulang-ulang selagi masih di depan kamera.
        if (lastRef.current.code !== raw || Date.now() - lastRef.current.at > 3000) {
          lastRef.current = { code: raw, at: Date.now() };
          push({ ok: false, reason: "invalid", message: "QR ini bukan tiket Kelas Bermain." });
        }
        return;
      }
      // QR yang sama tetap di depan kamera satu-dua detik: proses sekali saja.
      if (lastRef.current.code === number && Date.now() - lastRef.current.at < 4000) return;
      if (busyRef.current) return;
      busyRef.current = true;
      lastRef.current = { code: number, at: Date.now() };
      try {
        push(await scanTicketAction(number, eventRef.current || undefined));
      } catch {
        push({ ok: false, reason: "error", message: "Gagal menghubungi server. Pindai lagi." });
      } finally {
        busyRef.current = false;
        lastRef.current.at = Date.now();
      }
    },
    [push],
  );

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  }, []);
  useEffect(() => stop, [stop]);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 900);
    return () => clearTimeout(timer);
  }, [flash, log]);

  async function start() {
    setCameraError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();
      setScanning(true);
      const tick = () => {
        const v = videoRef.current;
        const c = canvasRef.current;
        if (v && c && v.readyState >= 2 && v.videoWidth) {
          const scale = Math.min(1, 640 / v.videoWidth);
          c.width = Math.round(v.videoWidth * scale);
          c.height = Math.round(v.videoHeight * scale);
          const g = c.getContext("2d", { willReadFrequently: true });
          if (g) {
            g.drawImage(v, 0, 0, c.width, c.height);
            const code = readQr(g.getImageData(0, 0, c.width, c.height));
            if (code) void handleCode(code);
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (error) {
      stop();
      const name = error instanceof DOMException ? error.name : "";
      setCameraError(
        name === "NotAllowedError"
          ? "Izin kamera ditolak. Izinkan kamera untuk situs ini di pengaturan browser."
          : name === "NotFoundError"
            ? "Kamera tidak ditemukan di perangkat ini."
            : "Kamera tidak bisa dibuka. Pakai unggah foto QR atau ketik nomor tiket.",
      );
    }
  }

  async function fromPhoto(file: File | undefined) {
    if (!file) return;
    setCameraError("");
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bitmap.width * scale);
      c.height = Math.round(bitmap.height * scale);
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) return;
      g.drawImage(bitmap, 0, 0, c.width, c.height);
      const code = readQr(g.getImageData(0, 0, c.width, c.height));
      if (code) {
        lastRef.current = { code: "", at: 0 };
        await handleCode(code);
      } else {
        push({ ok: false, reason: "invalid", message: "QR tidak terbaca di foto itu. Coba foto lebih dekat dan terang." });
      }
    } catch {
      setCameraError("Foto tidak bisa dibaca.");
    }
  }

  /**
   * Seret-lepas: satu atau beberapa gambar QR sekaligus, dibaca satu per satu
   * (tiap tiket harus selesai tercatat sebelum yang berikutnya). Berkas bukan
   * gambar diabaikan dengan pesan, bukan dibuka browser di tab ini.
   */
  async function onDropFiles(files: FileList | File[]) {
    const list = Array.from(files);
    const images = list.filter((file) => file.type.startsWith("image/"));
    if (images.length === 0) {
      push({ ok: false, reason: "invalid", message: "Yang dilepas bukan gambar. Lepaskan foto atau tangkapan layar QR tiket." });
      return;
    }
    if (images.length < list.length) {
      setCameraError(`${list.length - images.length} berkas bukan gambar dan dilewati.`);
    }
    for (const file of images) await fromPhoto(file);
  }

  const latest = log[0]?.result;

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <section
        onDragEnter={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
        }}
        onDragLeave={(e) => {
          // Hanya saat benar-benar keluar dari kartu, bukan saat melintasi anak elemennya.
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          lastRef.current = { code: "", at: 0 };
          void onDropFiles(e.dataTransfer.files);
        }}
        className={cn(
          "relative space-y-4 rounded-card border bg-surface p-4 transition-colors sm:p-5",
          dragging ? "border-brand bg-brand-soft/40" : "border-line",
        )}
      >
        {dragging ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-2 z-10 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand bg-surface/90 text-center"
          >
            <ImageUp className="size-10 text-brand" />
            <p className="text-base font-extrabold text-ink">Lepaskan gambar QR di sini</p>
            <p className="text-xs text-muted">Boleh beberapa gambar sekaligus</p>
          </div>
        ) : null}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="block text-sm font-semibold text-ink">
            Event yang sedang berlangsung
            <select
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
              className="mt-1.5 block min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none"
            >
              <option value="">Semua event</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.label}
                </option>
              ))}
            </select>
          </label>
          {scanning ? (
            <button
              type="button"
              onClick={stop}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-pill border border-line px-4 text-sm font-semibold text-ink-soft hover:border-brand/40 hover:text-brand"
            >
              <CameraOff className="size-4" aria-hidden />
              Matikan kamera
            </button>
          ) : null}
        </div>

        <div
          className={cn(
            "relative aspect-square w-full overflow-hidden rounded-2xl border-2 bg-ink transition-colors sm:aspect-[4/3]",
            flash === "ok" ? "border-pine" : flash === "warn" ? "border-sun" : flash === "bad" ? "border-brand" : "border-line",
          )}
        >
          <video ref={videoRef} playsInline muted className={cn("size-full object-cover", !scanning && "hidden")} />
          <div
            aria-hidden
            className={cn("pointer-events-none absolute inset-[10%] rounded-2xl sm:inset-[16%]", scanning && "shadow-[0_0_0_999px_rgba(0,0,0,0.4)]")}
          >
            <span className="absolute left-0 top-0 size-8 rounded-tl-2xl border-l-4 border-t-4 border-white/80" />
            <span className="absolute right-0 top-0 size-8 rounded-tr-2xl border-r-4 border-t-4 border-white/80" />
            <span className="absolute bottom-0 left-0 size-8 rounded-bl-2xl border-b-4 border-l-4 border-white/80" />
            <span className="absolute bottom-0 right-0 size-8 rounded-br-2xl border-b-4 border-r-4 border-white/80" />
          </div>

          {!scanning ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-white/10 text-white">
                {cameraOk ? <Camera className="size-6" aria-hidden /> : <CameraOff className="size-6" aria-hidden />}
              </span>
              {cameraOk ? (
                <>
                  <p className="max-w-xs text-sm text-white/80">Izinkan akses kamera untuk mulai memindai.</p>
                  <button
                    type="button"
                    onClick={start}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-pill bg-brand px-6 text-sm font-bold text-white transition hover:bg-brand-dark"
                  >
                    <Camera className="size-4" aria-hidden />
                    Buka kamera
                  </button>
                </>
              ) : (
                <>
                  <p className="max-w-sm text-sm text-white/80">
                    Kamera langsung hanya aktif di HTTPS (kelasbermain.id) atau localhost. Di alamat ini, foto atau seret gambar QR-nya saja.
                  </p>
                  <label className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-pill bg-brand px-6 text-sm font-bold text-white transition hover:bg-brand-dark focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-white">
                    <ImageUp className="size-4" aria-hidden />
                    Foto / unggah QR
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="sr-only"
                      onChange={(e) => {
                        void fromPhoto(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </>
              )}
            </div>
          ) : null}

          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-0 flex items-center justify-center text-white transition-opacity duration-300",
              flash ? "opacity-100" : "opacity-0",
              flash === "ok" ? "bg-pine/45" : flash === "warn" ? "bg-sun-dark/45" : "bg-brand/45",
            )}
          >
            {flash === "ok" ? <CheckCircle2 className="size-20" /> : flash === "warn" ? <ShieldAlert className="size-20" /> : <XCircle className="size-20" />}
          </div>
        </div>
        <canvas ref={canvasRef} className="hidden" />

        {cameraOk ? (
          <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-pill border border-line px-4 text-sm font-semibold text-ink-soft transition hover:border-brand/40 hover:text-brand focus-within:border-brand">
            <ImageUp className="size-4" aria-hidden />
            Atau foto / unggah gambar QR, atau seret gambarnya ke sini
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => {
                void fromPhoto(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        ) : null}
        {cameraError ? (
          <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-xs font-medium text-brand-ink">
            {cameraError}
          </p>
        ) : null}
      </section>

      <div className="space-y-5">
        {/* Hasil pemindaian terakhir, dibuat besar supaya terbaca dari jarak satu lengan. */}
        <ResultPanel result={latest} />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const value = manual.trim();
            if (!value) return;
            lastRef.current = { code: "", at: 0 };
            void handleCode(value.toUpperCase()).then(() => setManual(""));
          }}
          className="space-y-3 rounded-card border border-line bg-surface p-5"
        >
          <div>
            <h2 className="text-sm font-bold text-ink">Ketik nomor tiket</h2>
            <p className="mt-0.5 text-xs text-muted">Kalau QR tidak terbaca, masukkan nomor di bawah QR peserta.</p>
          </div>
          <input
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="KB-REG-2026-00001"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="block min-h-11 w-full rounded-xl border border-line bg-surface px-3 font-mono text-sm text-ink focus:border-brand focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-pill bg-brand px-5 text-sm font-bold text-white transition hover:bg-brand-dark"
          >
            <ScanLine className="size-4" aria-hidden />
            Check-in
          </button>
        </form>

        <section className="rounded-card border border-line bg-surface p-5">
          <h2 className="text-sm font-bold text-ink">Riwayat pemindaian</h2>
          {log.length ? (
            <ul aria-live="polite" className="mt-3 space-y-1.5">
              {log.map(({ id, result }) => (
                <li
                  key={id}
                  className={cn(
                    "flex items-start gap-2 rounded-xl border px-3 py-2 text-sm text-ink",
                    result.ok ? (result.kind === "already" ? "border-sun/40 bg-sun-soft/60" : "border-pine/30 bg-pine-soft/60") : "border-brand/30 bg-brand-soft",
                  )}
                >
                  {result.ok ? (
                    result.kind === "already" ? (
                      <ShieldAlert className="mt-0.5 size-4 shrink-0 text-sun-dark" aria-hidden />
                    ) : (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-pine" aria-hidden />
                    )
                  ) : (
                    <XCircle className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                  )}
                  <span className="min-w-0">
                    <span className="block font-semibold">
                      {result.ok ? result.childName : (result.childName ?? result.registrationNumber ?? "Tidak dikenali")}
                    </span>
                    <span className="block text-xs text-ink-soft">
                      {result.ok
                        ? result.kind === "already"
                          ? `Sudah check-in pukul ${timeOf(result.at)}`
                          : `Check-in berhasil · ${timeOf(result.at)}`
                        : result.message}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p aria-live="polite" className="mt-2 text-sm text-muted">
              Belum ada pemindaian. Hasil tiap scan muncul di sini.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function ResultPanel({ result }: { result: ScanResult | undefined }) {
  if (!result) {
    return (
      <section className="rounded-card border border-dashed border-line bg-surface p-6 text-center">
        <ScanLine className="mx-auto size-8 text-muted" aria-hidden />
        <p className="mt-2 text-sm font-semibold text-ink">Menunggu pemindaian</p>
        <p className="mt-1 text-xs text-muted">Arahkan kamera ke QR di HP atau cetakan tiket peserta.</p>
      </section>
    );
  }

  if (result.ok) {
    const already = result.kind === "already";
    return (
      <section
        role="status"
        className={cn("rounded-card border-2 p-5", already ? "border-sun bg-sun-soft/60" : "border-pine bg-pine-soft/60")}
      >
        <p className={cn("flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider", already ? "text-sun-dark" : "text-pine-dark")}>
          {already ? <ShieldAlert className="size-5" aria-hidden /> : <CheckCircle2 className="size-5" aria-hidden />}
          {already ? "Sudah check-in" : "Check-in berhasil"}
        </p>
        <p className="mt-2 text-2xl font-extrabold text-ink">{result.childName}</p>
        <p className="text-sm text-ink-soft">Pendamping: {result.companionName}</p>
        <p className="mt-1 text-sm text-ink-soft">{result.eventTitle}</p>
        <p className="mt-2 font-mono text-sm font-bold text-ink">{result.registrationNumber}</p>
        <p className="mt-1 text-xs text-muted">
          {already ? "Check-in pertama pukul " : "Tercatat pukul "}
          {timeOf(result.at)} WIB
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-3">
          <p className="text-sm font-bold text-ink">
            Hadir {result.present} dari {result.total} peserta
          </p>
          <Link
            href={`/admin/attendance?event=${encodeURIComponent(result.eventId)}`}
            className="inline-flex min-h-9 items-center text-xs font-bold text-brand hover:underline"
          >
            Lihat daftar kehadiran
          </Link>
        </div>
        {!already ? (
          <p className="mt-1 text-xs text-muted">Kehadiran sudah otomatis tercatat di admin.</p>
        ) : null}
      </section>
    );
  }

  return (
    <section role="alert" className="rounded-card border-2 border-brand bg-brand-soft p-5">
      <p className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-brand-ink">
        <XCircle className="size-5" aria-hidden />
        Tiket ditolak
      </p>
      {result.childName ? <p className="mt-2 text-2xl font-extrabold text-ink">{result.childName}</p> : null}
      <p className="mt-1 text-sm font-semibold text-brand-ink">{result.message}</p>
      {result.registrationNumber ? <p className="mt-2 font-mono text-sm font-bold text-ink">{result.registrationNumber}</p> : null}
    </section>
  );
}
