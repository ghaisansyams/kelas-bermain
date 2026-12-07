"use client";

import { useRef, useState } from "react";
import { ImageIcon, Loader2, Upload, Video, X } from "lucide-react";
import { ImageDropArea } from "@/components/admin/image-drop-area";
import { MAX_VIDEO_BYTES, formatFileSize } from "@/lib/admin/media";
import { uploadMediaFile } from "@/lib/admin/upload";
import { classifyVideo, getYoutubeThumbnail } from "@/lib/utils/youtube";
import { MediaPicker } from "@/components/admin/media-picker";
import { RichTextInput } from "@/components/admin/cms/richtext-input";
import type { FieldDef } from "@/lib/cms/schema";

const inputClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3 text-[0.9375rem] font-medium text-ink";

/**
 * Renders one CMS field from its definition. Every field posts a plain form
 * value under its own name, so the save action never needs to know which
 * section it came from.
 */
export function FieldInput({
  field,
  value,
  namePrefix = "",
}: {
  field: FieldDef;
  value: unknown;
  namePrefix?: string;
}) {
  const name = `${namePrefix}${field.key}`;
  const initial = value == null ? "" : String(value);

  const children = (
    <>
      {field.label}
      <FieldControl field={field} name={name} initial={initial} value={value} />
      {field.hint && field.type !== "richtext" ? (
        <span className="text-xs font-medium text-muted">{field.hint}</span>
      ) : null}
    </>
  );
  const className = "flex flex-col gap-1.5 text-sm font-semibold text-ink";

  // Isian video berisi beberapa tombol (unggah, hapus). Di dalam <label>, klik di
  // area kosong akan menekan tombol pertama, yaitu "Hapus video". Jadi pembungkus biasa.
  if (field.type === "video") {
    return (
      <div role="group" aria-label={field.label} className={className}>
        {children}
      </div>
    );
  }
  return <label className={className}>{children}</label>;
}

function FieldControl({
  field,
  name,
  initial,
  value,
}: {
  field: FieldDef;
  name: string;
  initial: string;
  value: unknown;
}) {
  switch (field.type) {
    case "textarea":
      return (
        <textarea
          name={name}
          defaultValue={initial}
          rows={4}
          placeholder={field.placeholder}
          className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-[0.9375rem] leading-relaxed font-medium text-ink"
        />
      );

    case "boolean":
      return (
        <span className="flex items-center gap-2 pt-1">
          {/* The hidden input makes an unchecked box post "false" rather than nothing. */}
          <input type="hidden" name={name} value="false" />
          <input
            type="checkbox"
            name={name}
            value="true"
            defaultChecked={value === true}
            className="size-5 rounded border-line accent-brand"
          />
          <span className="text-sm font-medium text-ink-soft">Aktif</span>
        </span>
      );

    case "select":
      return (
        <select name={name} defaultValue={initial} className={inputClass}>
          <option value="">— pilih —</option>
          {(field.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      );

    case "number":
      return (
        <input
          type="number"
          name={name}
          defaultValue={initial}
          min={0}
          placeholder={field.placeholder}
          className={inputClass}
        />
      );

    case "richtext":
      return <RichTextInput name={name} initial={initial} hint={field.hint} />;

    case "color":
      return <ColorField name={name} initial={initial} />;

    case "image":
      return <ImageField name={name} initial={initial} />;

    case "video":
      return <VideoField name={name} initial={initial} />;

    default:
      return (
        <input
          name={name}
          defaultValue={initial}
          placeholder={field.placeholder}
          className={inputClass}
        />
      );
  }
}

/** Colour swatch plus the raw value, so a brand hex can be pasted exactly. */
function ColorField({ name, initial }: { name: string; initial: string }) {
  const [value, setValue] = useState(initial);
  const isHex = /^#[0-9a-fA-F]{3,8}$/.test(value);

  return (
    <span className="flex items-center gap-2">
      <input
        type="color"
        value={isHex ? value : "#ffffff"}
        onChange={(event) => setValue(event.target.value)}
        aria-label="Pilih warna"
        className="size-11 shrink-0 cursor-pointer rounded-xl border border-line bg-surface p-1"
      />
      <input
        name={name}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Kosongkan untuk warna bawaan"
        className={inputClass}
      />
      {value ? (
        <button
          type="button"
          onClick={() => setValue("")}
          aria-label="Kosongkan warna"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line text-muted hover:text-brand"
        >
          <X className="size-4" aria-hidden />
        </button>
      ) : null}
    </span>
  );
}

/** Pick from the Media Library, or paste a URL for an image hosted elsewhere. */
function ImageField({ name, initial }: { name: string; initial: string }) {
  const [value, setValue] = useState(initial);

  return (
    // Gambar dari laptop bisa diseret langsung ke kolom ini.
    <ImageDropArea folder="general" onUploaded={(url) => setValue(url)} className="flex flex-col gap-2 rounded-xl">
      <span className="flex items-center gap-2">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt=""
            className="size-11 shrink-0 rounded-xl border border-line object-cover"
          />
        ) : (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-dashed border-line text-muted">
            <ImageIcon className="size-4" aria-hidden />
          </span>
        )}
        <input
          name={name}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Pilih dari Media Library atau tempel tautan gambar"
          className={inputClass}
        />
      </span>
      <MediaPicker value={value} onChange={(url) => setValue(url)} folder="general" />
    </ImageDropArea>
  );
}

/**
 * Video dari tautan YouTube atau dari file. Satu nilai saja yang disimpan:
 * tautan YouTube, atau alamat /uploads/... untuk video yang diunggah. Berkas
 * bisa diseret ke kotak ini atau dipilih lewat tombol.
 */
function VideoField({ name, initial }: { name: string; initial: string }) {
  const [value, setValue] = useState(initial);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const kind = classifyVideo(value);
  const youtubeThumb = kind === "youtube" ? getYoutubeThumbnail(value) : null;

  async function upload(file: File) {
    setError("");
    if (file.type !== "video/mp4" && file.type !== "video/webm") {
      setError("Hanya video MP4 atau WEBM yang bisa diunggah. Video dari iPhone (MOV) perlu diubah ke MP4 dulu.");
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setError(
        `"${file.name}" terlalu besar (${formatFileSize(file.size)}). Maksimal ${formatFileSize(MAX_VIDEO_BYTES)}. Pendekkan videonya, atau unggah ke YouTube lalu tempel tautannya.`,
      );
      return;
    }
    setUploading(true);
    const form = new FormData();
    form.set("file", file);
    form.set("folder", "kegiatan");
    try {
      const result = await uploadMediaFile(form);
      if (result.ok) setValue(result.url);
      else setError(result.error);
    } catch {
      setError("Video gagal diunggah. Cek koneksi dan ukuran berkas, lalu coba lagi.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <ImageDropArea
      kind="video"
      folder="kegiatan"
      onUploaded={(url) => setValue(url)}
      className="flex flex-col gap-2 rounded-xl"
    >
      {/* Satu-satunya nilai yang dikirim ke server. */}
      <input type="hidden" name={name} value={value} />

      {kind === "file" ? (
        <span className="flex flex-col gap-2 rounded-xl border border-line bg-canvas-deep/40 p-2.5">
          <video
            src={`${value}#t=0.5`}
            controls
            preload="metadata"
            playsInline
            className="aspect-video w-full rounded-lg bg-ink"
          />
          <span className="flex items-center justify-between gap-2 text-xs font-medium text-ink-soft">
            <span className="min-w-0 truncate">Video diunggah: {value.split("/").pop()}</span>
            <button
              type="button"
              onClick={() => setValue("")}
              className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-pill px-2.5 font-semibold text-brand-ink hover:bg-brand-soft"
            >
              <X className="size-3.5" aria-hidden />
              Hapus video
            </button>
          </span>
        </span>
      ) : (
        <>
          <span className="flex items-center gap-2">
            {youtubeThumb ? (
              // eslint-disable-next-line @next/next/no-img-element -- pratinjau kecil di admin
              <img src={youtubeThumb} alt="" className="h-11 w-[4.75rem] shrink-0 rounded-xl border border-line object-cover" />
            ) : (
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-dashed border-line text-muted">
                <Video className="size-4" aria-hidden />
              </span>
            )}
            <input
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setError("");
              }}
              placeholder="Tempel tautan YouTube"
              inputMode="url"
              autoComplete="off"
              className={inputClass}
            />
            {value ? (
              <button
                type="button"
                onClick={() => setValue("")}
                aria-label="Kosongkan video"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line text-muted hover:text-brand"
              >
                <X className="size-4" aria-hidden />
              </button>
            ) : null}
          </span>
          {value && !kind ? (
            <span role="alert" className="text-xs font-medium text-brand-ink">
              Tautan ini bukan tautan YouTube yang dikenal. Contoh: https://www.youtube.com/watch?v=...
            </span>
          ) : null}

          <span className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line bg-canvas-deep/30 px-3 py-4 text-center">
            <input
              ref={fileRef}
              type="file"
              accept="video/mp4,video/webm"
              className="sr-only"
              tabIndex={-1}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file);
              }}
            />
            <span className="text-xs font-medium text-muted">
              Atau seret video ke sini (MP4 atau WEBM, maksimal {Math.round(MAX_VIDEO_BYTES / 1024 / 1024)} MB)
            </span>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="inline-flex min-h-10 items-center gap-2 rounded-pill bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
            >
              {uploading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
              {uploading ? "Mengunggah…" : "Unggah video dari file"}
            </button>
          </span>
        </>
      )}

      {error ? (
        <span role="alert" className="text-xs font-medium text-brand-ink">
          {error}
        </span>
      ) : null}
    </ImageDropArea>
  );
}
