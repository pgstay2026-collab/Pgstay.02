-- ============================================================================
-- PGStay — Migration 013: Supabase Storage Buckets, Media & Document RLS
-- ============================================================================
-- Dependencies:
--   Requires 001_extensions_and_code_helpers.sql (public.auth_role())
--   Requires 002_identity_tables.sql (public.owners)
--   Requires 003_properties_and_verifications.sql (public.properties,
--     public.owner_verification_submissions)
--   Requires 007_public_discovery_and_saved_stays.sql
--     (public.public_discoverable_properties)
--
-- Scope:
--   1. Add public.properties.images jsonb array column + column grants
--   2. Append p.images to public.public_discoverable_properties view
--   3. Create 'property-media' (public) and 'verification-documents' (private)
--      Supabase Storage buckets with MIME and file size restrictions
--   4. Enforce Storage RLS policies on storage.objects
-- ============================================================================

-- 1. Property Images Column & Grants
-- ----------------------------------------------------------------------------
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS images jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  ALTER TABLE public.properties
    ADD CONSTRAINT chk_properties_images_array
    CHECK (pg_catalog.jsonb_typeof(images) = 'array');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

GRANT INSERT (images), UPDATE (images) ON public.properties TO authenticated;

-- 2. Expose p.images in Public Discovery View (appended at end of SELECT list)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.public_discoverable_properties
WITH (security_barrier = true)
AS
WITH tier_agg AS (
  SELECT
    t.property_id,
    pg_catalog.min(t.min_monthly_rent) AS min_monthly_rent,
    pg_catalog.max(t.max_monthly_rent) AS max_monthly_rent,
    pg_catalog.min(t.min_security_deposit) AS min_security_deposit,
    pg_catalog.sum(t.total_active_beds)::integer AS total_active_beds,
    pg_catalog.sum(t.available_beds)::integer AS available_beds,
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'room_type', t.room_type,
        'occupancy_type', t.occupancy_type,
        'min_monthly_rent', t.min_monthly_rent,
        'max_monthly_rent', t.max_monthly_rent,
        'min_security_deposit', t.min_security_deposit,
        'total_active_beds', t.total_active_beds,
        'available_beds', t.available_beds,
        'has_vacancies', t.has_vacancies
      )
      ORDER BY t.min_monthly_rent ASC, t.room_type ASC, t.occupancy_type ASC
    ) AS room_tiers
  FROM public.public_property_room_tiers t
  GROUP BY t.property_id
)
SELECT
  p.id,
  p.hostel_code,
  p.name,
  p.slug,
  p.description,
  p.property_type,
  p.gender_policy,
  p.address_line1,
  p.address_line2,
  p.locality,
  p.landmark,
  p.city,
  p.state,
  p.postal_code,
  p.country,
  p.latitude,
  p.longitude,
  p.house_rules,
  p.dining_info,
  p.commute_info,
  p.amenities,
  p.security_facilities,
  p.facilities,
  p.published_at,
  p.verified_at,
  ta.min_monthly_rent,
  ta.max_monthly_rent,
  ta.min_security_deposit,
  COALESCE(ta.total_active_beds, 0)::integer AS total_active_beds,
  COALESCE(ta.available_beds, 0)::integer AS available_beds,
  (COALESCE(ta.available_beds, 0) > 0) AS has_vacancies,
  COALESCE(ta.room_tiers, '[]'::jsonb) AS room_tiers,
  COALESCE(p.images, '[]'::jsonb) AS images
FROM public.properties p
LEFT JOIN tier_agg ta
  ON ta.property_id = p.id
WHERE p.is_publicly_discoverable = true
  AND p.publication_status = 'Published'
  AND p.verification_status = 'Verified';

-- 3. Storage Buckets
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'property-media',
  'property-media',
  true,
  5242880, -- 5 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'verification-documents',
  'verification-documents',
  false,
  10485760, -- 10 MB
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 4. Storage RLS Policies (storage.objects)
-- ----------------------------------------------------------------------------
-- 4a. property-media: Public read
DROP POLICY IF EXISTS pgstay_property_media_select_public ON storage.objects;
CREATE POLICY pgstay_property_media_select_public
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'property-media');

-- 4b. property-media: Owner-scoped INSERT
DROP POLICY IF EXISTS pgstay_property_media_insert_own ON storage.objects;
CREATE POLICY pgstay_property_media_insert_own
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'property-media'
    AND public.auth_role() = 'owner'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND EXISTS (
      SELECT 1
        FROM public.properties p
        JOIN public.owners o ON o.id = p.owner_id
       WHERE p.id::text = (storage.foldername(name))[2]
         AND o.user_id = auth.uid()
    )
  );

-- 4c. property-media: Owner-scoped UPDATE
DROP POLICY IF EXISTS pgstay_property_media_update_own ON storage.objects;
CREATE POLICY pgstay_property_media_update_own
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'property-media'
    AND public.auth_role() = 'owner'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND EXISTS (
      SELECT 1
        FROM public.properties p
        JOIN public.owners o ON o.id = p.owner_id
       WHERE p.id::text = (storage.foldername(name))[2]
         AND o.user_id = auth.uid()
    )
  )
  WITH CHECK (
    bucket_id = 'property-media'
    AND public.auth_role() = 'owner'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND EXISTS (
      SELECT 1
        FROM public.properties p
        JOIN public.owners o ON o.id = p.owner_id
       WHERE p.id::text = (storage.foldername(name))[2]
         AND o.user_id = auth.uid()
    )
  );

-- 4d. property-media: Owner or Admin DELETE
DROP POLICY IF EXISTS pgstay_property_media_delete_own_or_admin ON storage.objects;
CREATE POLICY pgstay_property_media_delete_own_or_admin
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'property-media'
    AND (
      public.auth_role() = 'admin'
      OR (
        public.auth_role() = 'owner'
        AND (storage.foldername(name))[1] = auth.uid()::text
        AND EXISTS (
          SELECT 1
            FROM public.properties p
            JOIN public.owners o ON o.id = p.owner_id
           WHERE p.id::text = (storage.foldername(name))[2]
             AND o.user_id = auth.uid()
        )
      )
    )
  );

-- 4e. verification-documents: Private SELECT (owning Owner or Admin only)
DROP POLICY IF EXISTS pgstay_verif_docs_select_own_or_admin ON storage.objects;
CREATE POLICY pgstay_verif_docs_select_own_or_admin
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'verification-documents'
    AND (
      public.auth_role() = 'admin'
      OR (
        public.auth_role() = 'owner'
        AND (storage.foldername(name))[1] = auth.uid()::text
      )
    )
  );

-- 4f. verification-documents: Owner-scoped INSERT (unlocked submissions only)
DROP POLICY IF EXISTS pgstay_verif_docs_insert_own ON storage.objects;
CREATE POLICY pgstay_verif_docs_insert_own
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'verification-documents'
    AND public.auth_role() = 'owner'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND NOT EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.user_id = auth.uid()
         AND o.verification_status = 'Verified'
    )
    AND NOT EXISTS (
      SELECT 1
        FROM public.owner_verification_submissions s
        JOIN public.owners o ON o.id = s.owner_id
       WHERE o.user_id = auth.uid()
         AND s.status = 'Pending Review'
    )
  );

-- 4g. verification-documents: Owner-scoped DELETE (unlocked submissions only)
DROP POLICY IF EXISTS pgstay_verif_docs_delete_own ON storage.objects;
CREATE POLICY pgstay_verif_docs_delete_own
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'verification-documents'
    AND public.auth_role() = 'owner'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND NOT EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.user_id = auth.uid()
         AND o.verification_status = 'Verified'
    )
    AND NOT EXISTS (
      SELECT 1
        FROM public.owner_verification_submissions s
        JOIN public.owners o ON o.id = s.owner_id
       WHERE o.user_id = auth.uid()
         AND s.status = 'Pending Review'
    )
  );
