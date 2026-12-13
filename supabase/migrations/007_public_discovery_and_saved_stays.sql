-- ============================================================================
-- PGStay — Migration 007: Public Property Discovery & Live Vacancy Read Layer
-- ============================================================================
-- Dependencies:
--   Requires 003_properties_and_verifications.sql:
--     - public.properties (is_publicly_discoverable, publication_status,
--                          verification_status)
--   Requires 004_rooms_beds_and_integrity.sql:
--     - public.rooms (id, property_id, room_type, occupancy_type, monthly_rent,
--                     security_deposit, is_active)
--     - public.beds  (id, room_id, status)
--
-- Scope:
--   1. Performance partial indexes for active room-tier & Available-bed queries
--   2. public.public_property_room_tiers (security_barrier aggregated tier view)
--   3. public.public_discoverable_properties (security_barrier discovery view)
--   4. Read-only SECURITY DEFINER RPCs for filtered discovery & detail lookup
--   5. Least-privilege grants (no direct SELECT on properties, rooms, or beds
--      for anon or students; zero resident/bed/owner-private data exposed)
--
-- Note: Saved stays remain client-side in this migration.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Performance Indexes for Public Discovery & Vacancy Aggregation
-- ----------------------------------------------------------------------------
-- Migration 003 already provides idx_properties_discovery_ready on
-- (city, locality, property_type, gender_policy) WHERE is_publicly_discoverable = true.
-- Migration 004 already provides idx_rooms_property_active and idx_beds_property_status.
-- The two partial indexes below accelerate active room-tier grouping and
-- per-room Available bed counting without duplicating existing indexes.

CREATE INDEX IF NOT EXISTS idx_rooms_property_active_tier
  ON public.rooms (property_id, room_type, occupancy_type, monthly_rent, security_deposit)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_beds_room_available
  ON public.beds (room_id)
  WHERE status = 'Available';

-- ----------------------------------------------------------------------------
-- 2. Aggregated Public Room & Vacancy Tier View (security_barrier = true)
-- ----------------------------------------------------------------------------
-- Aggregates active rooms and live Available beds by (property_id, room_type,
-- occupancy_type) exclusively for Published + Verified properties.
-- Never exposes individual room IDs, bed IDs, active_admission_id, or
-- non-Available bed statuses.

CREATE OR REPLACE VIEW public.public_property_room_tiers
WITH (security_barrier = true)
AS
SELECT
  p.id AS property_id,
  p.hostel_code,
  r.room_type,
  r.occupancy_type,
  pg_catalog.min(r.monthly_rent) AS min_monthly_rent,
  pg_catalog.max(r.monthly_rent) AS max_monthly_rent,
  pg_catalog.min(r.security_deposit) AS min_security_deposit,
  pg_catalog.count(b.id)::integer AS total_active_beds,
  pg_catalog.count(b.id) FILTER (WHERE b.status = 'Available')::integer AS available_beds,
  (pg_catalog.count(b.id) FILTER (WHERE b.status = 'Available') > 0) AS has_vacancies
FROM public.properties p
JOIN public.rooms r
  ON r.property_id = p.id
 AND r.is_active = true
LEFT JOIN public.beds b
  ON b.room_id = r.id
WHERE p.is_publicly_discoverable = true
  AND p.publication_status = 'Published'
  AND p.verification_status = 'Verified'
GROUP BY
  p.id,
  p.hostel_code,
  r.room_type,
  r.occupancy_type;

COMMENT ON VIEW public.public_property_room_tiers IS
  'Public read-only view aggregating active room tiers, rent ranges, and genuinely Available bed counts for Published + Verified properties.';

-- ----------------------------------------------------------------------------
-- 3. Public Discoverable Properties View (security_barrier = true)
-- ----------------------------------------------------------------------------
-- Exposes only public listing metadata and aggregated room/vacancy summaries
-- for properties satisfying is_publicly_discoverable = true (Published + Verified).
-- Omits owner_id, contact_name, contact_phone, contact_email, caretaker_name,
-- caretaker_phone, is_system_demo, and all internal verification/resident data.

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
  COALESCE(ta.room_tiers, '[]'::jsonb) AS room_tiers
FROM public.properties p
LEFT JOIN tier_agg ta
  ON ta.property_id = p.id
WHERE p.is_publicly_discoverable = true
  AND p.publication_status = 'Published'
  AND p.verification_status = 'Verified';

COMMENT ON VIEW public.public_discoverable_properties IS
  'Public read-only discovery view for Published + Verified properties with aggregated room-tier pricing and live Available bed counts.';

-- ----------------------------------------------------------------------------
-- 4. Read-Only SECURITY DEFINER Discovery RPCs
-- ----------------------------------------------------------------------------
-- Provide parameterized, search_path-hardened access for Explore, Map, and
-- Property Detail views without exposing underlying private tables.

CREATE OR REPLACE FUNCTION public.get_public_property_discovery(
  p_city text DEFAULT NULL,
  p_locality text DEFAULT NULL,
  p_property_type text DEFAULT NULL,
  p_gender_policy text DEFAULT NULL,
  p_only_with_vacancies boolean DEFAULT false
)
RETURNS SETOF public.public_discoverable_properties
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT d.*
    FROM public.public_discoverable_properties d
   WHERE (
     NULLIF(pg_catalog.btrim(p_city), '') IS NULL
     OR pg_catalog.lower(d.city) = pg_catalog.lower(pg_catalog.btrim(p_city))
   )
     AND (
     NULLIF(pg_catalog.btrim(p_locality), '') IS NULL
     OR pg_catalog.lower(d.locality) = pg_catalog.lower(pg_catalog.btrim(p_locality))
   )
     AND (
     NULLIF(pg_catalog.btrim(p_property_type), '') IS NULL
     OR d.property_type = pg_catalog.btrim(p_property_type)
   )
     AND (
     NULLIF(pg_catalog.btrim(p_gender_policy), '') IS NULL
     OR d.gender_policy = pg_catalog.btrim(p_gender_policy)
   )
     AND (
     NOT COALESCE(p_only_with_vacancies, false)
     OR d.has_vacancies = true
   )
   ORDER BY d.has_vacancies DESC, d.min_monthly_rent ASC NULLS LAST, d.name ASC;
$$;

COMMENT ON FUNCTION public.get_public_property_discovery(text, text, text, text, boolean) IS
  'Returns Published + Verified properties with aggregated room tiers and live Available bed counts, with optional location/type/gender/vacancy filters.';

CREATE OR REPLACE FUNCTION public.get_public_property_detail(
  p_property_id uuid DEFAULT NULL,
  p_slug text DEFAULT NULL
)
RETURNS SETOF public.public_discoverable_properties
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_slug text := NULLIF(pg_catalog.btrim(p_slug), '');
BEGIN
  IF p_property_id IS NULL AND v_slug IS NULL THEN
    RAISE EXCEPTION 'Provide either p_property_id or p_slug.';
  END IF;

  RETURN QUERY
  SELECT d.*
    FROM public.public_discoverable_properties d
   WHERE (p_property_id IS NULL OR d.id = p_property_id)
     AND (v_slug IS NULL OR d.slug = v_slug)
   LIMIT 1;
END;
$$;

COMMENT ON FUNCTION public.get_public_property_detail(uuid, text) IS
  'Returns a single Published + Verified property summary by UUID or slug, including aggregated active room tiers and live Available bed counts.';

-- ----------------------------------------------------------------------------
-- 5. Least-Privilege Grants (Views & RPCs Only)
-- ----------------------------------------------------------------------------
REVOKE ALL ON public.public_property_room_tiers FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_property_room_tiers TO anon, authenticated;

REVOKE ALL ON public.public_discoverable_properties FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_discoverable_properties TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_public_property_discovery(text, text, text, text, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_property_discovery(text, text, text, text, boolean)
  TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_public_property_detail(uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_property_detail(uuid, text)
  TO anon, authenticated;
