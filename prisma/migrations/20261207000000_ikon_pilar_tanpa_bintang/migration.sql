-- Ikon bintang berkilau ("sparkles") pada kartu Pilar di beranda diganti ikon
-- gunung ("mountain"): ikon bintang tampak seperti ikon AI. Hanya koleksi
-- pilar yang disentuh, baik draf maupun yang sudah terbit.
UPDATE "cms_collections"
SET "draft" = jsonb_set("draft", '{icon}', '"mountain"')
WHERE "collection_key" = 'pillars' AND "draft"->>'icon' = 'sparkles';

UPDATE "cms_collections"
SET "published" = jsonb_set("published", '{icon}', '"mountain"')
WHERE "collection_key" = 'pillars' AND "published"->>'icon' = 'sparkles';
