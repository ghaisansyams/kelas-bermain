-- Menu "Kegiatan" disembunyikan dari header (permintaan klien). Bukan dihapus:
-- admin bisa menampilkannya lagi di CMS Website, tab Website, Menu (centang
-- "Tampilkan"). Halaman /kegiatan sendiri tetap bisa dibuka.

-- Kalau tabel menu masih kosong, website memakai daftar bawaan di kode dan admin
-- tidak punya baris untuk dicentang. Isi dulu dengan daftar yang sama.
INSERT INTO "navigation_items" ("label", "href", "sort_order", "is_visible")
SELECT v.label, v.href, v.sort_order, true
FROM (VALUES
  ('Home', '/', 1),
  ('Event', '/event', 2),
  ('Update', '/update', 3),
  ('Kegiatan', '/kegiatan', 4),
  ('Galeri', '/galeri', 5)
) AS v(label, href, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM "navigation_items");

UPDATE "navigation_items" SET "is_visible" = false, "updated_at" = now() WHERE "href" = '/kegiatan';
