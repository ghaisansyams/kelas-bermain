-- Badge angka di menu Registrasi (sidebar admin): jumlah pendaftaran yang masuk
-- sejak admin ini terakhir membuka menu itu. Disimpan per admin, supaya satu admin
-- yang sudah mengecek tidak menghilangkan angka milik admin lain.
-- Admin yang sudah ada dimulai dari sekarang, jadi pendaftaran lama tidak
-- tiba-tiba muncul sebagai "baru".
ALTER TABLE "admin_users"
  ADD COLUMN IF NOT EXISTS "registrations_seen_at" TIMESTAMPTZ NOT NULL DEFAULT now();
