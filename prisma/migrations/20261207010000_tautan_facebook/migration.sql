-- Tautan halaman Facebook Kelas Bermain di Identitas Website (CMS). Hanya diisi
-- kalau masih kosong, supaya tautan yang sudah diubah admin tidak tertimpa.
UPDATE "cms_sections"
SET "draft" = jsonb_set(COALESCE("draft", '{}'::jsonb), '{facebookUrl}', '"https://www.facebook.com/p/Kelas-Bermain-61592316987903/"')
WHERE "page_key" = 'global' AND "section_key" = 'identity'
  AND COALESCE("draft"->>'facebookUrl', '') = '';

UPDATE "cms_sections"
SET "published" = jsonb_set("published", '{facebookUrl}', '"https://www.facebook.com/p/Kelas-Bermain-61592316987903/"')
WHERE "page_key" = 'global' AND "section_key" = 'identity'
  AND "published" IS NOT NULL
  AND COALESCE("published"->>'facebookUrl', '') = '';
