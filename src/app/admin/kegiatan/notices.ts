/** Pesan di atas formulir kegiatan, dipilih lewat ?status= setelah simpan. */
export const FORM_NOTICES: Record<string, { tone: "success" | "error"; text: string }> = {
  saved: { tone: "success", text: "Perubahan tersimpan. Website publik sudah disegarkan." },
  "saved-draft": { tone: "success", text: "Perubahan tersimpan. Kegiatan ini masih draft, jadi belum tampil di website." },
  "created-live": { tone: "success", text: "Kegiatan dibuat dan sudah tampil di website." },
  "created-draft": { tone: "success", text: "Kegiatan disimpan sebagai draft. Belum tampil di website; tekan Tayangkan di website kalau sudah siap." },
  "now-live": { tone: "success", text: "Selesai. Kegiatan ini sekarang tampil di website." },
  "now-hidden": { tone: "success", text: "Kegiatan disembunyikan dari website. Datanya tetap tersimpan." },
  invalid: { tone: "error", text: "Judul dan kategori wajib diisi." },
  "invalid-date": { tone: "error", text: "Tanggal belum benar. Tanggal selesai tidak boleh sebelum tanggal mulai." },
  "no-cover": { tone: "error", text: "Gambar sampul wajib ada, karena dipakai di kartu dan halaman detail." },
  "bad-category": { tone: "error", text: "Kategori tidak dikenal. Pilih salah satu kategori dari daftar." },
  "slug-taken": { tone: "error", text: "Slug URL sudah dipakai kegiatan lain. Ganti slug atau judulnya." },
  error: { tone: "error", text: "Kegiatan gagal disimpan. Coba lagi." },
};
