-- Email pendamping: tujuan konfirmasi pendaftaran dan pembayaran. Nullable
-- karena pelanggan lama mendaftar sebelum kolom ini ada.
ALTER TABLE "customers" ADD COLUMN "email" VARCHAR(255);
