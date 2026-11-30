-- Tiga pengaturan "Tampilkan di Halaman Depan / halaman Event / Yang Sudah Kami
-- Jalankan" dan "Tampilkan sebagai unggulan" dihapus dari admin. Semua event
-- sekarang selalu berstatus tampil di ketiga tempat, jadi nilai lama disamakan
-- dan event baru otomatis ikut (featured sebelumnya bawaannya false).
ALTER TABLE "events" ALTER COLUMN "featured" SET DEFAULT true;

UPDATE "events"
SET "featured" = true, "show_on_event_page" = true, "show_in_history" = true
WHERE "featured" IS DISTINCT FROM true
   OR "show_on_event_page" IS DISTINCT FROM true
   OR "show_in_history" IS DISTINCT FROM true;
