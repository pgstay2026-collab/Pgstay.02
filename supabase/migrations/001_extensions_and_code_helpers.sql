-- ============================================================================
-- PGStay — Migration 001: Extensions & Core Helper Functions
-- ============================================================================
-- Scope:
--   1. Ensure `pgcrypto` is installed (preferring the `extensions` schema).
--   2. Provide reusable `public.set_updated_at()` trigger function.
--   3. Provide `public.generate_pgs_code()` for collision-resistant PGS-* codes.
--   4. Provide `public.auth_role()` helper for RLS and trusted RPCs.
--
-- Note: UUID primary keys are used for all internal foreign keys and joins.
--       PGS-*-XXXXXX codes are public human-readable reference identifiers only
--       and must never be used as authentication or authorization credentials.
-- ============================================================================

-- 1. Extensions Schema & pgcrypto
-- ----------------------------------------------------------------------------
-- Ensures `extensions` exists and installs `pgcrypto` there if not yet
-- installed. If Supabase or PostgreSQL already installed `pgcrypto` in another
-- schema, we leave it untouched and discover its actual schema dynamically in
-- `public.generate_pgs_code()`.
CREATE SCHEMA IF NOT EXISTS extensions;

CREATE EXTENSION IF NOT EXISTS pgcrypto
  WITH SCHEMA extensions;

-- 2. Reusable updated_at Trigger Function
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC;

-- 3. Collision-Resistant Human-Readable Reference Code Generator
-- ----------------------------------------------------------------------------
-- Generates 6-character codes using cryptographically secure random bytes
-- from pgcrypto. Alphabet length is 32 (256 % 32 == 0, zero modulo bias).
--
-- PERMISSION MODEL FOR FUTURE MIGRATIONS:
-- `generate_pgs_code()` is intentionally revoked from PUBLIC, anon, and
-- authenticated so clients cannot probe or abuse it directly.
-- In migrations 002+, `BEFORE INSERT` trigger functions (and trusted RPCs)
-- that assign PGS-* codes will be declared `SECURITY DEFINER` with
-- `SET search_path = ''` and `REVOKE ALL ... FROM PUBLIC`, allowing the
-- trigger owner to invoke `public.generate_pgs_code(...)` safely without
-- granting `authenticated` users direct EXECUTE access.
CREATE OR REPLACE FUNCTION public.generate_pgs_code(
  p_prefix text,
  p_table_name text,
  p_column_name text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_alphabet_len constant integer := 32;
  v_max_attempts constant integer := 25;
  v_pgcrypto_schema text;
  v_bytes bytea;
  v_suffix text;
  v_candidate text;
  v_exists boolean;
  v_attempt integer;
  v_idx integer;
  v_allowed boolean := false;
BEGIN
  -- Strict allowlist of approved (prefix, table, column) combinations
  v_allowed := (
    (p_prefix = 'PGS-MRU'  AND p_table_name = 'students'                        AND p_column_name = 'student_code') OR
    (p_prefix = 'PGS-OWN'  AND p_table_name = 'owners'                          AND p_column_name = 'owner_code') OR
    (p_prefix = 'PGS-HST'  AND p_table_name = 'properties'                      AND p_column_name = 'hostel_code') OR
    (p_prefix = 'PGS-OVF'  AND p_table_name = 'owner_verification_submissions'  AND p_column_name = 'verification_code') OR
    (p_prefix = 'PGS-PVF'  AND p_table_name = 'property_verification_submissions' AND p_column_name = 'verification_code') OR
    (p_prefix = 'PGS-RM'   AND p_table_name = 'rooms'                           AND p_column_name = 'room_code') OR
    (p_prefix = 'PGS-BED'  AND p_table_name = 'beds'                            AND p_column_name = 'bed_code') OR
    (p_prefix = 'PGS-ENQ'  AND p_table_name = 'enquiries'                       AND p_column_name = 'enquiry_code') OR
    (p_prefix = 'PGS-APP'  AND p_table_name = 'student_applications'            AND p_column_name = 'application_code') OR
    (p_prefix = 'PGS-ADM'  AND p_table_name = 'admission_onboarding_proposals'  AND p_column_name = 'reference_code') OR
    (p_prefix = 'PGS-RES'  AND p_table_name = 'admissions'                      AND p_column_name = 'admission_code')
  );

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Unapproved code generation target: prefix=%, table=%, column=%',
      p_prefix, p_table_name, p_column_name;
  END IF;

  -- Resolve the actual schema where pgcrypto is installed
  SELECT n.nspname
    INTO v_pgcrypto_schema
    FROM pg_catalog.pg_extension e
    JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
   WHERE e.extname = 'pgcrypto';

  IF v_pgcrypto_schema IS NULL THEN
    RAISE EXCEPTION 'Required extension pgcrypto is not installed.';
  END IF;

  FOR v_attempt IN 1..v_max_attempts LOOP
    EXECUTE pg_catalog.format('SELECT %I.gen_random_bytes(6)', v_pgcrypto_schema)
       INTO v_bytes;

    v_suffix := '';
    FOR v_idx IN 0..5 LOOP
      v_suffix := v_suffix || pg_catalog.substr(
        v_alphabet,
        (pg_catalog.get_byte(v_bytes, v_idx) % v_alphabet_len) + 1,
        1
      );
    END LOOP;

    v_candidate := p_prefix || '-' || v_suffix;

    EXECUTE pg_catalog.format(
      'SELECT EXISTS (SELECT 1 FROM public.%I WHERE %I = $1)',
      p_table_name,
      p_column_name
    )
    INTO v_exists
    USING v_candidate;

    IF NOT v_exists THEN
      RETURN v_candidate;
    END IF;
  END LOOP;

  RAISE EXCEPTION 'Failed to generate unique code for %.% after % attempts',
    p_table_name, p_column_name, v_max_attempts;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_pgs_code(text, text, text)
  FROM PUBLIC, anon, authenticated;

-- 4. Authenticated Role Lookup Helper
-- ----------------------------------------------------------------------------
-- Uses PL/pgSQL so public.profiles resolution is deferred until execution
-- (public.profiles is created in migration 002_identity_tables.sql).
CREATE OR REPLACE FUNCTION public.auth_role()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_role text;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT p.role
    INTO v_role
    FROM public.profiles p
   WHERE p.id = v_uid
     AND p.account_status = 'Active';

  RETURN v_role;
END;
$$;

REVOKE ALL ON FUNCTION public.auth_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auth_role() TO authenticated;
