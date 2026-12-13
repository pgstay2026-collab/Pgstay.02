-- ============================================================================
-- PGStay — Migration 008: Support Reports, Admin Moderation & Preferences
-- ============================================================================
-- Dependencies:
--   Requires 001_extensions_and_code_helpers.sql:
--     - public.set_updated_at()
--     - public.auth_role()
--   Requires 002_identity_tables.sql:
--     - public.profiles (id, full_name, role, account_status)
--   Requires 003_properties_and_verifications.sql:
--     - public.properties (id, name, publication_status, verification_status,
--                          is_publicly_discoverable)
--
-- Scope:
--   1. public.platform_reports & admin-only view admin_platform_report_details
--   2. public.platform_report_events (immutable audit log)
--   3. public.admin_preferences (persistent admin console preferences)
--   4. public.admin_moderation_events (immutable property moderation audit log)
--   5. Row Level Security & least-privilege column/table grants
--   6. Hardened SECURITY DEFINER RPCs (report submission, admin review,
--      optional property unpublish, publication moderation, admin preferences)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Immutability Helper for Report & Moderation Audit Logs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_moderation_event_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'Report and moderation audit event records are immutable and cannot be modified or deleted.';
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_moderation_event_mutation() FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Platform Reports (public.platform_reports)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid REFERENCES public.properties(id) ON DELETE RESTRICT,
  property_name_snapshot text,
  reporter_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reporter_name text NOT NULL,
  reporter_contact text,
  category text NOT NULL,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'New',
  admin_notes text,
  action_taken text,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT chk_platform_reports_reporter_name_nonempty CHECK (
    pg_catalog.char_length(pg_catalog.btrim(reporter_name)) > 0
  ),
  CONSTRAINT chk_platform_reports_category CHECK (
    category IN (
      'Inaccurate property information',
      'Incorrect pricing or facilities',
      'Unavailable accommodation',
      'Misleading photographs',
      'Other concerns'
    )
  ),
  CONSTRAINT chk_platform_reports_description_nonempty CHECK (
    pg_catalog.char_length(pg_catalog.btrim(description)) > 0
  ),
  CONSTRAINT chk_platform_reports_status CHECK (
    status IN ('New', 'Under Review', 'Resolved', 'Dismissed')
  ),
  CONSTRAINT chk_platform_reports_resolved_at CHECK (
    (status IN ('Resolved', 'Dismissed') AND resolved_at IS NOT NULL)
    OR (status IN ('New', 'Under Review') AND resolved_at IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_platform_reports_status_created
  ON public.platform_reports (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_platform_reports_property_status
  ON public.platform_reports (property_id, status)
  WHERE property_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_platform_reports_reporter_created
  ON public.platform_reports (reporter_user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_platform_reports_set_updated_at ON public.platform_reports;
CREATE TRIGGER trg_platform_reports_set_updated_at
  BEFORE UPDATE ON public.platform_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Admin-only view exposing admin_notes & reviewed_by without granting them on base table
CREATE OR REPLACE VIEW public.admin_platform_report_details
WITH (security_barrier = true)
AS
SELECT
  r.id,
  r.property_id,
  r.property_name_snapshot,
  r.reporter_user_id,
  r.reporter_name,
  r.reporter_contact,
  r.category,
  r.description,
  r.status,
  r.admin_notes,
  r.action_taken,
  r.reviewed_by,
  r.resolved_at,
  r.created_at,
  r.updated_at
FROM public.platform_reports r
WHERE public.auth_role() = 'admin';

-- ----------------------------------------------------------------------------
-- 3. Immutable Report Audit Log (public.platform_report_events)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_report_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES public.platform_reports(id) ON DELETE RESTRICT,
  property_id uuid REFERENCES public.properties(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  actor_role text NOT NULL,
  event_type text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT chk_platform_report_events_actor_role CHECK (
    actor_role IN ('student', 'owner', 'admin', 'system')
  ),
  CONSTRAINT chk_platform_report_events_type CHECK (
    event_type IN (
      'Report Submitted',
      'Report Under Review',
      'Report Resolved',
      'Report Dismissed',
      'Admin Note Updated',
      'Property Unpublished'
    )
  ),
  CONSTRAINT chk_platform_report_events_metadata_object CHECK (
    pg_catalog.jsonb_typeof(metadata) = 'object'
  )
);

CREATE INDEX IF NOT EXISTS idx_platform_report_events_report_created
  ON public.platform_report_events (report_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_platform_report_events_immutable ON public.platform_report_events;
CREATE TRIGGER trg_platform_report_events_immutable
  BEFORE UPDATE OR DELETE ON public.platform_report_events
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_moderation_event_mutation();

-- ----------------------------------------------------------------------------
-- 4. Admin Preferences (public.admin_preferences)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_preferences (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE RESTRICT,
  admin_name text NOT NULL DEFAULT 'Platform Admin',
  role_title text NOT NULL DEFAULT 'University Accommodation Desk',
  contact_email text,
  compact_view boolean NOT NULL DEFAULT false,
  high_contrast_badges boolean NOT NULL DEFAULT false,
  auto_open_previews boolean NOT NULL DEFAULT true,
  alert_on_new_reports boolean NOT NULL DEFAULT true,
  campus_radius_threshold_km numeric(4, 1) NOT NULL DEFAULT 2.5,
  theme_accent text NOT NULL DEFAULT 'forest',
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT chk_admin_preferences_name_nonempty CHECK (
    pg_catalog.char_length(pg_catalog.btrim(admin_name)) > 0
  ),
  CONSTRAINT chk_admin_preferences_role_title_nonempty CHECK (
    pg_catalog.char_length(pg_catalog.btrim(role_title)) > 0
  ),
  CONSTRAINT chk_admin_preferences_radius_positive CHECK (
    campus_radius_threshold_km > 0
  ),
  CONSTRAINT chk_admin_preferences_theme_accent CHECK (
    theme_accent IN ('forest', 'deep-pine', 'sand')
  )
);

DROP TRIGGER IF EXISTS trg_admin_preferences_set_updated_at ON public.admin_preferences;
CREATE TRIGGER trg_admin_preferences_set_updated_at
  BEFORE UPDATE ON public.admin_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Immutable Admin Property Moderation Audit Log
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_moderation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action text NOT NULL,
  reason text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT chk_admin_moderation_action CHECK (
    action IN ('Published', 'Unpublished', 'Archived')
  ),
  CONSTRAINT chk_admin_moderation_reason_nonempty CHECK (
    pg_catalog.char_length(pg_catalog.btrim(reason)) > 0
  ),
  CONSTRAINT chk_admin_moderation_metadata_object CHECK (
    pg_catalog.jsonb_typeof(metadata) = 'object'
  )
);

CREATE INDEX IF NOT EXISTS idx_admin_moderation_events_property_created
  ON public.admin_moderation_events (property_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_admin_moderation_events_immutable ON public.admin_moderation_events;
CREATE TRIGGER trg_admin_moderation_events_immutable
  BEFORE UPDATE OR DELETE ON public.admin_moderation_events
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_moderation_event_mutation();

-- ----------------------------------------------------------------------------
-- 6. Row Level Security & Least-Privilege Grants
-- ----------------------------------------------------------------------------
ALTER TABLE public.platform_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_report_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_moderation_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
  public.platform_reports,
  public.admin_platform_report_details,
  public.platform_report_events,
  public.admin_preferences,
  public.admin_moderation_events
  FROM PUBLIC, anon, authenticated;

-- 6a. platform_reports (omit admin_notes & reviewed_by from base table SELECT)
GRANT SELECT (
  id, property_id, property_name_snapshot, reporter_user_id, reporter_name,
  reporter_contact, category, description, status, action_taken,
  resolved_at, created_at, updated_at
) ON public.platform_reports TO authenticated;

GRANT SELECT ON public.admin_platform_report_details TO authenticated;

DROP POLICY IF EXISTS platform_reports_select_own_or_admin ON public.platform_reports;
CREATE POLICY platform_reports_select_own_or_admin
  ON public.platform_reports
  FOR SELECT
  TO authenticated
  USING (
    public.auth_role() = 'admin'
    OR (
      public.auth_role() IS NOT NULL
      AND reporter_user_id = auth.uid()
    )
  );

-- 6b. platform_report_events (admin read-only)
GRANT SELECT ON public.platform_report_events TO authenticated;

DROP POLICY IF EXISTS platform_report_events_select_admin ON public.platform_report_events;
CREATE POLICY platform_report_events_select_admin
  ON public.platform_report_events
  FOR SELECT
  TO authenticated
  USING (public.auth_role() = 'admin');

-- 6c. admin_preferences (admin own-row read-only; writes via RPC)
GRANT SELECT ON public.admin_preferences TO authenticated;

DROP POLICY IF EXISTS admin_preferences_select_own ON public.admin_preferences;
CREATE POLICY admin_preferences_select_own
  ON public.admin_preferences
  FOR SELECT
  TO authenticated
  USING (
    public.auth_role() = 'admin'
    AND user_id = auth.uid()
  );

-- 6d. admin_moderation_events (admin read-only)
GRANT SELECT ON public.admin_moderation_events TO authenticated;

DROP POLICY IF EXISTS admin_moderation_events_select_admin ON public.admin_moderation_events;
CREATE POLICY admin_moderation_events_select_admin
  ON public.admin_moderation_events
  FOR SELECT
  TO authenticated
  USING (public.auth_role() = 'admin');

-- ----------------------------------------------------------------------------
-- 7. Hardened SECURITY DEFINER RPCs
-- ----------------------------------------------------------------------------

-- 7a. Authenticated Active User: Submit Platform Report
CREATE OR REPLACE FUNCTION public.submit_platform_report(
  p_category text,
  p_description text,
  p_property_id uuid DEFAULT NULL,
  p_reporter_contact text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.auth_role();
  v_profile public.profiles;
  v_property public.properties;
  v_description text := NULLIF(pg_catalog.btrim(COALESCE(p_description, '')), '');
  v_contact text := NULLIF(pg_catalog.btrim(COALESCE(p_reporter_contact, '')), '');
  v_created public.platform_reports;
BEGIN
  IF v_uid IS NULL OR v_role IS NULL THEN
    RAISE EXCEPTION 'Only active authenticated users may submit platform reports.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_profile
    FROM public.profiles p
   WHERE p.id = v_uid
     AND p.account_status = 'Active';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active user profile not found.'
      USING ERRCODE = '42501';
  END IF;

  IF p_category IS NULL OR p_category NOT IN (
    'Inaccurate property information',
    'Incorrect pricing or facilities',
    'Unavailable accommodation',
    'Misleading photographs',
    'Other concerns'
  ) THEN
    RAISE EXCEPTION 'Invalid report category: %', p_category;
  END IF;

  IF v_description IS NULL THEN
    RAISE EXCEPTION 'Report description is required.';
  END IF;

  IF p_property_id IS NOT NULL THEN
    SELECT * INTO v_property
      FROM public.properties p
     WHERE p.id = p_property_id
       AND p.is_publicly_discoverable = true
       AND p.publication_status = 'Published'
       AND p.verification_status = 'Verified';

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Reported property was not found or is not publicly listed.';
    END IF;
  END IF;

  INSERT INTO public.platform_reports (
    property_id, property_name_snapshot,
    reporter_user_id, reporter_name, reporter_contact,
    category, description, status
  ) VALUES (
    v_property.id, v_property.name,
    v_uid, v_profile.full_name, COALESCE(v_contact, v_profile.phone, v_profile.email),
    p_category, v_description, 'New'
  )
  RETURNING * INTO v_created;

  INSERT INTO public.platform_report_events (
    report_id, property_id, actor_id, actor_role, event_type, metadata
  ) VALUES (
    v_created.id, v_created.property_id, v_uid, v_role, 'Report Submitted',
    pg_catalog.jsonb_build_object('category', v_created.category)
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'report_id', v_created.id,
    'status', v_created.status,
    'created_at', v_created.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_platform_report(text, text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_platform_report(text, text, uuid, text) TO authenticated;

-- 7b. Admin Only: List Platform Reports
CREATE OR REPLACE FUNCTION public.admin_list_platform_reports(
  p_status text DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_limit integer DEFAULT 100,
  p_offset integer DEFAULT 0
)
RETURNS SETOF public.admin_platform_report_details
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only active Platform Admins may list platform reports.'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT r.*
    FROM public.admin_platform_report_details r
   WHERE (NULLIF(pg_catalog.btrim(p_status), '') IS NULL OR r.status = pg_catalog.btrim(p_status))
     AND (NULLIF(pg_catalog.btrim(p_category), '') IS NULL OR r.category = pg_catalog.btrim(p_category))
   ORDER BY
     CASE r.status
       WHEN 'New' THEN 1
       WHEN 'Under Review' THEN 2
       WHEN 'Resolved' THEN 3
       ELSE 4
     END,
     r.created_at DESC
   LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 100), 500))
   OFFSET GREATEST(0, COALESCE(p_offset, 0));
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_platform_reports(text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_platform_reports(text, text, integer, integer) TO authenticated;

-- 7c. Admin Only: Review / Resolve / Dismiss Report (+ Optional Property Unpublish)
CREATE OR REPLACE FUNCTION public.admin_review_platform_report(
  p_report_id uuid,
  p_status text,
  p_admin_notes text DEFAULT NULL,
  p_action_taken text DEFAULT NULL,
  p_unpublish_property boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_report public.platform_reports;
  v_property public.properties;
  v_notes text := NULLIF(pg_catalog.btrim(COALESCE(p_admin_notes, '')), '');
  v_action text := NULLIF(pg_catalog.btrim(COALESCE(p_action_taken, '')), '');
  v_now timestamptz := pg_catalog.now();
  v_resolved_at timestamptz;
  v_event_type text;
  v_unpublished boolean := false;
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only active Platform Admins may review platform reports.'
      USING ERRCODE = '42501';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('New', 'Under Review', 'Resolved', 'Dismissed') THEN
    RAISE EXCEPTION 'Invalid report status: %', p_status;
  END IF;

  IF p_status IN ('Resolved', 'Dismissed') AND v_notes IS NULL THEN
    RAISE EXCEPTION 'Admin notes are required when resolving or dismissing a report.';
  END IF;

  SELECT * INTO v_report
    FROM public.platform_reports r
   WHERE r.id = p_report_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Platform report not found.';
  END IF;

  IF p_status IN ('Resolved', 'Dismissed') THEN
    v_resolved_at := COALESCE(v_report.resolved_at, v_now);
  ELSE
    v_resolved_at := NULL;
  END IF;

  UPDATE public.platform_reports
     SET status = p_status,
         admin_notes = COALESCE(v_notes, admin_notes),
         action_taken = COALESCE(v_action, action_taken),
         reviewed_by = v_uid,
         resolved_at = v_resolved_at
   WHERE id = v_report.id
  RETURNING * INTO v_report;

  v_event_type := CASE p_status
    WHEN 'Under Review' THEN 'Report Under Review'
    WHEN 'Resolved' THEN 'Report Resolved'
    WHEN 'Dismissed' THEN 'Report Dismissed'
    ELSE 'Admin Note Updated'
  END;

  INSERT INTO public.platform_report_events (
    report_id, property_id, actor_id, actor_role, event_type, metadata
  ) VALUES (
    v_report.id, v_report.property_id, v_uid, 'admin', v_event_type,
    pg_catalog.jsonb_build_object(
      'status', v_report.status,
      'action_taken', v_report.action_taken
    )
  );

  IF COALESCE(p_unpublish_property, false) AND v_report.property_id IS NOT NULL THEN
    SELECT * INTO v_property
      FROM public.properties p
     WHERE p.id = v_report.property_id
       FOR UPDATE;

    IF FOUND AND v_property.publication_status IS DISTINCT FROM 'Unpublished' THEN
      UPDATE public.properties
         SET publication_status = 'Unpublished'
       WHERE id = v_property.id;

      v_unpublished := true;

      INSERT INTO public.platform_report_events (
        report_id, property_id, actor_id, actor_role, event_type, metadata
      ) VALUES (
        v_report.id, v_property.id, v_uid, 'admin', 'Property Unpublished',
        pg_catalog.jsonb_build_object('previous_publication_status', v_property.publication_status)
      );

      INSERT INTO public.admin_moderation_events (
        property_id, actor_id, action, reason, metadata
      ) VALUES (
        v_property.id, v_uid, 'Unpublished',
        COALESCE(v_notes, 'Unpublished following platform report review.'),
        pg_catalog.jsonb_build_object('report_id', v_report.id)
      );
    END IF;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'report_id', v_report.id,
    'status', v_report.status,
    'resolved_at', v_report.resolved_at,
    'property_unpublished', v_unpublished
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_platform_report(uuid, text, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_platform_report(uuid, text, text, text, boolean) TO authenticated;

-- 7d. Admin Only: Moderate Property Publication Status (Preserves Verification)
CREATE OR REPLACE FUNCTION public.admin_set_property_publication_status(
  p_property_id uuid,
  p_publication_status text,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_property public.properties;
  v_reason text := NULLIF(pg_catalog.btrim(COALESCE(p_reason, '')), '');
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only active Platform Admins may moderate property publication status.'
      USING ERRCODE = '42501';
  END IF;

  IF p_publication_status IS NULL OR p_publication_status NOT IN ('Published', 'Unpublished', 'Archived') THEN
    RAISE EXCEPTION 'Invalid target publication status: %', p_publication_status;
  END IF;

  IF v_reason IS NULL THEN
    RAISE EXCEPTION 'Moderation reason is required.';
  END IF;

  SELECT * INTO v_property
    FROM public.properties p
   WHERE p.id = p_property_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Property not found.';
  END IF;

  UPDATE public.properties
     SET publication_status = p_publication_status
   WHERE id = v_property.id
  RETURNING * INTO v_property;

  INSERT INTO public.admin_moderation_events (
    property_id, actor_id, action, reason, metadata
  ) VALUES (
    v_property.id, v_uid, p_publication_status, v_reason,
    pg_catalog.jsonb_build_object('verification_status', v_property.verification_status)
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'property_id', v_property.id,
    'publication_status', v_property.publication_status,
    'is_publicly_discoverable', v_property.is_publicly_discoverable
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_property_publication_status(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_property_publication_status(uuid, text, text) TO authenticated;

-- 7e. Admin Only: Upsert Persistent Admin Preferences
CREATE OR REPLACE FUNCTION public.admin_upsert_preferences(
  p_admin_name text DEFAULT NULL,
  p_role_title text DEFAULT NULL,
  p_contact_email text DEFAULT NULL,
  p_compact_view boolean DEFAULT NULL,
  p_high_contrast_badges boolean DEFAULT NULL,
  p_auto_open_previews boolean DEFAULT NULL,
  p_alert_on_new_reports boolean DEFAULT NULL,
  p_campus_radius_threshold_km numeric DEFAULT NULL,
  p_theme_accent text DEFAULT NULL
)
RETURNS public.admin_preferences
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_result public.admin_preferences;
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only active Platform Admins may update admin preferences.'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.admin_preferences (
    user_id,
    admin_name,
    role_title,
    contact_email,
    compact_view,
    high_contrast_badges,
    auto_open_previews,
    alert_on_new_reports,
    campus_radius_threshold_km,
    theme_accent
  ) VALUES (
    v_uid,
    COALESCE(NULLIF(pg_catalog.btrim(p_admin_name), ''), 'Platform Admin'),
    COALESCE(NULLIF(pg_catalog.btrim(p_role_title), ''), 'University Accommodation Desk'),
    NULLIF(pg_catalog.btrim(p_contact_email), ''),
    COALESCE(p_compact_view, false),
    COALESCE(p_high_contrast_badges, false),
    COALESCE(p_auto_open_previews, true),
    COALESCE(p_alert_on_new_reports, true),
    COALESCE(p_campus_radius_threshold_km, 2.5),
    COALESCE(NULLIF(pg_catalog.btrim(p_theme_accent), ''), 'forest')
  )
  ON CONFLICT (user_id) DO UPDATE
     SET admin_name = COALESCE(NULLIF(pg_catalog.btrim(p_admin_name), ''), public.admin_preferences.admin_name),
         role_title = COALESCE(NULLIF(pg_catalog.btrim(p_role_title), ''), public.admin_preferences.role_title),
         contact_email = COALESCE(NULLIF(pg_catalog.btrim(p_contact_email), ''), public.admin_preferences.contact_email),
         compact_view = COALESCE(p_compact_view, public.admin_preferences.compact_view),
         high_contrast_badges = COALESCE(p_high_contrast_badges, public.admin_preferences.high_contrast_badges),
         auto_open_previews = COALESCE(p_auto_open_previews, public.admin_preferences.auto_open_previews),
         alert_on_new_reports = COALESCE(p_alert_on_new_reports, public.admin_preferences.alert_on_new_reports),
         campus_radius_threshold_km = COALESCE(p_campus_radius_threshold_km, public.admin_preferences.campus_radius_threshold_km),
         theme_accent = COALESCE(NULLIF(pg_catalog.btrim(p_theme_accent), ''), public.admin_preferences.theme_accent)
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_preferences(text, text, text, boolean, boolean, boolean, boolean, numeric, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_upsert_preferences(text, text, text, boolean, boolean, boolean, boolean, numeric, text)
  TO authenticated;
