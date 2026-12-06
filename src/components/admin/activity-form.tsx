"use client";

import Link from "next/link";
import { useState } from "react";
import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { ImageDropArea } from "@/components/admin/image-drop-area";
import { MediaPicker } from "@/components/admin/media-picker";
import { Card } from "@/components/admin/admin-ui";
import { AgendaInput, type AgendaDraft } from "@/components/admin/event-list-inputs";
import { Field, Select, TextArea, TextInput } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

export interface HighlightDraft {
  label: string;
  value: string;
}

export interface ActivityFormValues {
  id?: string;
  slug: string;
  title: string;
  category: string;
  summary: string;
  description: string;
  coverSrc: string;
  coverAlt: string;
  date: string;
  endDate: string;
  venue: string;
  city: string;
  address: string;
  participants: number;
  highlights: HighlightDraft[];
  timeline: AgendaDraft[];
  published: boolean;
}

let rowSeq = 0;
const rowKey = () => `hl-${Date.now().toString(36)}-${rowSeq++}`;

/**
 * Satu formulir untuk tambah dan ubah kegiatan. Sorotan dan linimasa berupa
 * baris input dengan tombol Tambah dan Hapus, jadi admin tidak perlu tahu
 * soal format apa pun.
 */
export function ActivityForm({
  initial,
  action,
  submitLabel,
  categories,
}: {
  initial: ActivityFormValues;
  action: (formData: FormData) => void | Promise<void>;
  submitLabel: string;
  /** Nama kategori sesuai urutan yang diatur admin (Event → Kategori). */
  categories: string[];
}) {
  const [cover, setCover] = useState({ src: initial.coverSrc, alt: initial.coverAlt });
  const [status, setStatus] = useState(initial.published ? "PUBLISHED" : "DRAFT");

  return (
    <form action={action} className="space-y-5">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="coverSrc" value={cover.src} />
      <input type="hidden" name="status" value={status} />

      <Card>
        <h2 className="text-base font-extrabold text-ink">Informasi dasar</h2>
        <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Judul" htmlFor="title" required className="sm:col-span-2">
            <TextInput id="title" name="title" defaultValue={initial.title} required />
          </Field>
          <Field
            label="Slug URL"
            htmlFor="slug"
            hint="Kosongkan untuk dibuat otomatis dari judul. Spasi dan simbol otomatis menjadi tanda hubung (-)."
          >
            <TextInput id="slug" name="slug" defaultValue={initial.slug} />
          </Field>
          <Field
            label="Kategori"
            htmlFor="category"
            required
            hint={
              <>
                Ada kategori baru?{" "}
                <Link href="/admin/events/kategori" className="font-semibold text-brand hover:underline">
                  Kelola kategori
                </Link>{" "}
                (simpan kegiatan ini dulu kalau ada perubahan).
              </>
            }
          >
            <Select id="category" name="category" defaultValue={initial.category}>
              {(categories.includes(initial.category) || !initial.category
                ? categories
                : [initial.category, ...categories]
              ).map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Ringkasan"
            htmlFor="summary"
            hint="Dua kalimat singkat. Tampil di kartu kegiatan."
            className="sm:col-span-2"
          >
            <TextArea id="summary" name="summary" rows={2} defaultValue={initial.summary} />
          </Field>
          <Field
            label="Cerita kegiatan"
            htmlFor="description"
            hint="Satu paragraf per baris. Tampil di bagian Tentang Kegiatan pada halaman detail."
            className="sm:col-span-2"
          >
            <TextArea id="description" name="description" rows={6} defaultValue={initial.description} />
          </Field>
        </div>
      </Card>

      <Card>
        <h2 className="text-base font-extrabold text-ink">Gambar sampul</h2>
        <p className="mt-1 text-sm text-muted">
          Seret gambar dari laptop ke kotak ini, atau pakai tombol Unggah.
        </p>
        <p className="mt-2 flex items-start gap-2 rounded-xl bg-pine-soft/60 px-3 py-2 text-sm text-pine-dark">
          <Eye className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            <strong className="font-extrabold">Tampil di:</strong> kartu kegiatan di beranda dan halaman
            Kegiatan, serta latar atas halaman detail. Paling pas foto landscape, sekitar 1600 × 1000 px.
          </span>
        </p>
        <ImageDropArea
          folder="kegiatan"
          className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[12rem_1fr]"
          onUploaded={(url, fileName) =>
            setCover((current) => ({ src: url, alt: current.alt || fileName }))
          }
        >
          <div className="space-y-2">
            <div className="aspect-[16/10] overflow-hidden rounded-xl border border-line bg-canvas-deep">
              {cover.src ? (
                // eslint-disable-next-line @next/next/no-img-element -- admin preview
                <img src={cover.src} alt="" className="size-full object-cover" />
              ) : (
                <span className="flex size-full items-center justify-center text-xs text-muted">
                  Belum ada gambar
                </span>
              )}
            </div>
            <MediaPicker
              folder="kegiatan"
              value={cover.src}
              onChange={(url, altText) =>
                setCover((current) => ({ src: url, alt: altText || current.alt }))
              }
              label={cover.src ? "Ganti gambar" : "Pilih gambar"}
            />
          </div>
          <Field label="Teks alternatif gambar" htmlFor="coverAlt" hint="Jelaskan isi foto untuk pembaca layar.">
            <TextInput
              id="coverAlt"
              name="coverAlt"
              value={cover.alt}
              onChange={(event) => setCover((current) => ({ ...current, alt: event.target.value }))}
            />
          </Field>
        </ImageDropArea>
      </Card>

      <Card>
        <h2 className="text-base font-extrabold text-ink">Waktu dan lokasi</h2>
        <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Tanggal" htmlFor="date" required>
            <TextInput id="date" name="date" type="date" defaultValue={initial.date} required />
          </Field>
          <Field label="Tanggal selesai" htmlFor="endDate" hint="Isi kalau kegiatannya lebih dari satu hari.">
            <TextInput id="endDate" name="endDate" type="date" defaultValue={initial.endDate} />
          </Field>
          <Field label="Nama lokasi" htmlFor="venue">
            <TextInput id="venue" name="venue" defaultValue={initial.venue} />
          </Field>
          <Field label="Kota" htmlFor="city">
            <TextInput id="city" name="city" defaultValue={initial.city} />
          </Field>
          <Field label="Alamat" htmlFor="address" className="sm:col-span-2">
            <TextInput id="address" name="address" defaultValue={initial.address} />
          </Field>
        </div>
      </Card>

      <Card>
        <h2 className="text-base font-extrabold text-ink">Hasil kegiatan</h2>
        <div className="mt-4 grid gap-5">
          <Field
            label="Jumlah peserta"
            htmlFor="participants"
            hint="Tampil di kartu dan dijumlahkan di bagian atas halaman Kegiatan."
          >
            <TextInput
              id="participants"
              name="participants"
              type="number"
              min={0}
              defaultValue={String(initial.participants)}
              className="sm:max-w-48"
            />
          </Field>
          <Field
            label="Sorotan"
            htmlFor="highlightLabel-0"
            hint="Angka pencapaian di kotak Sorotan pada halaman detail. Contoh: Anak terlibat, 42."
          >
            <HighlightsInput initial={initial.highlights} />
          </Field>
        </div>
      </Card>

      <Card>
        <h2 className="text-base font-extrabold text-ink">Linimasa kegiatan</h2>
        <p className="mt-1 text-sm text-muted">
          Urutan acara hari itu. Jam di kolom kiri, kegiatannya di kolom kanan.
        </p>
        <div className="mt-4">
          <AgendaInput
            initial={initial.timeline}
            itemLabel="linimasa"
            addLabel="Tambah linimasa"
            showPaste={false}
          />
        </div>
      </Card>

      <Card>
        <h2 className="text-base font-extrabold text-ink">Tampil di website</h2>
        <div role="radiogroup" aria-label="Tampil di website" className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {CHOICES.map((choice) => {
            const active = status === choice.value;
            const Icon = choice.icon;
            return (
              <label
                key={choice.value}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-card border-2 p-4 transition-colors",
                  active
                    ? choice.value === "PUBLISHED"
                      ? "border-pine bg-pine-soft/60"
                      : "border-sun bg-sun-soft"
                    : "border-line bg-surface hover:border-brand/40",
                )}
              >
                <input
                  type="radio"
                  name="status-choice"
                  value={choice.value}
                  checked={active}
                  onChange={() => setStatus(choice.value)}
                  className="mt-1 size-4"
                />
                <span>
                  <span className="flex items-center gap-1.5 text-sm font-extrabold text-ink">
                    <Icon className="size-4" aria-hidden />
                    {choice.title}
                  </span>
                  <span className="mt-0.5 block text-sm text-muted">{choice.text}</span>
                </span>
              </label>
            );
          })}
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

const CHOICES = [
  {
    value: "PUBLISHED",
    title: "Tampil di website",
    text: "Langsung muncul di beranda dan halaman Kegiatan.",
    icon: Eye,
  },
  {
    value: "DRAFT",
    title: "Disembunyikan (draft)",
    text: "Belum tampil di website. Hanya terlihat di halaman admin ini.",
    icon: EyeOff,
  },
] as const;

const addButtonClass =
  "flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line text-sm font-semibold text-ink-soft transition-colors hover:border-brand/40 hover:text-brand";

const removeButtonClass =
  "inline-flex size-12 shrink-0 items-center justify-center rounded-xl border border-line text-muted transition-colors hover:border-brand/40 hover:bg-brand-soft hover:text-brand";

/** Pasangan nama dan angka: kolom kiri judul sorotan, kolom kanan nilainya. */
function HighlightsInput({ initial }: { initial: HighlightDraft[] }) {
  const [rows, setRows] = useState(() =>
    (initial.length > 0 ? initial : [{ label: "", value: "" }]).map((item) => ({ key: rowKey(), ...item })),
  );

  function update(key: string, patch: Partial<HighlightDraft>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  return (
    <div className="space-y-2">
      <ol className="space-y-2">
        {rows.map((row, index) => (
          <li key={row.key} className="flex items-center gap-2">
            <TextInput
              id={`highlightLabel-${index}`}
              name="highlightLabel"
              aria-label={`Judul sorotan ${index + 1}`}
              value={row.label}
              placeholder="Anak terlibat"
              onChange={(event) => update(row.key, { label: event.target.value })}
            />
            <TextInput
              id={`highlightValue-${index}`}
              name="highlightValue"
              aria-label={`Nilai sorotan ${index + 1}`}
              value={row.value}
              placeholder="42"
              onChange={(event) => update(row.key, { value: event.target.value })}
              className="w-28 shrink-0 sm:w-36"
            />
            <button
              type="button"
              aria-label={`Hapus sorotan ${index + 1}`}
              onClick={() =>
                setRows((current) =>
                  current.length > 1
                    ? current.filter((item) => item.key !== row.key)
                    : [{ key: rowKey(), label: "", value: "" }],
                )
              }
              className={removeButtonClass}
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() => setRows((current) => [...current, { key: rowKey(), label: "", value: "" }])}
        className={addButtonClass}
      >
        <Plus className="size-4" aria-hidden />
        Tambah sorotan
      </button>
    </div>
  );
}
