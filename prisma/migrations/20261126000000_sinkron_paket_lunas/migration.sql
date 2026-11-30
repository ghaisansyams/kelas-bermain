-- Paket pendaftaran: semua pendaftaran dari satu kiriman formulir berbagi
-- package_id. Satu pembayaran menutup satu paket, tetapi tagihannya hanya
-- menempel di pendaftaran pertama, sehingga anak ke-2 dan seterusnya dulu tetap
-- "PENDING" setelah admin mengonfirmasi dan tidak bisa memperoleh tiket QR.
ALTER TABLE "registrations" ADD COLUMN "package_id" UUID;
CREATE INDEX "registrations_package_idx" ON "registrations"("package_id");

-- Data lama: pendaftaran di event yang sama yang dibuat berselisih <= 10 detik
-- dianggap satu kiriman formulir (transaksinya selesai dalam hitungan milidetik).
WITH ordered AS (
  SELECT id, event_id, registration_date,
         CASE
           WHEN LAG(registration_date) OVER w IS NULL
             OR registration_date - LAG(registration_date) OVER w > INTERVAL '10 seconds'
           THEN 1 ELSE 0
         END AS starts_group
  FROM registrations
  WINDOW w AS (PARTITION BY event_id ORDER BY registration_date, id)
),
grouped AS (
  SELECT id, event_id, SUM(starts_group) OVER (PARTITION BY event_id ORDER BY registration_date, id) AS g
  FROM ordered
)
UPDATE registrations r
SET package_id = md5(grouped.event_id || ':' || grouped.g::text)::uuid
FROM grouped
WHERE r.id = grouped.id;

-- Samakan status pembayaran anggota paket dengan pendaftaran yang ditagih.
UPDATE registrations AS s
SET payment_status = l.payment_status,
    status = CASE WHEN s.status = 'CANCELLED' THEN s.status ELSE 'CONFIRMED' END
FROM registrations AS l
JOIN payments AS p ON p.registration_id = l.id
WHERE l.payment_status = 'PAID'
  AND s.id <> l.id
  AND s.package_id = l.package_id
  AND s.status <> 'CANCELLED'
  AND s.payment_status IN ('PENDING', 'WAITING_VERIFICATION');
