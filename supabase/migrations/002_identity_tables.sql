-- ============================================================================
-- PGStay — Migration 002: Identity Tables (profiles, students, owners)
-- ============================================================================
-- Dependencies:
--   Requires 001_extensions_and_code_helpers.sql:
--     - public.set_updated_at()
--     - public.generate_pgs_code(text, text, text)
--     - public.auth_role()
--
-- Scope:
--   1. public.profiles (1:1 with auth.users, single role, account_status)
--   2. public.students (composite role-guard FK + PGS-MRU-XXXXXX trigger)
--   3. public.owners (composite role-guard FK + PGS-OWN-XXXXXX trigger)
--   4. auth.users signup trigger (blocks admin self-registration)
--   5. RLS policies & column-level permissions
-- ============================================================================

-- 1. Central Account Profiles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  email text NOT NULL,
  full_name text NOT NULL,
  phone text,
  role text NOT NULL,
  account_status text NOT NULL DEFAULT 'Active',
  deleted_at timestamptz,
  anonymized_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT uq_profiles_email UNIQUE (email),
  CONSTRAINT uq_profiles_id_role UNIQUE (id, role),
  CONSTRAINT chk_profiles_email_normalized CHECK (email = pg_catalog.lower(pg_catalog.btrim(email))),
  CONSTRAINT chk_profiles_full_name_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(full_name)) > 0),
  CONSTRAINT chk_profiles_role CHECK (role IN ('student', 'owner', 'admin')),
  CONSTRAINT chk_profiles_account_status CHECK (account_status IN ('Active', 'Suspended', 'Deactivated', 'Anonymized'))
);

CREATE INDEX IF NOT EXISTS idx_profiles_role_status
  ON public.profiles (role, account_status);

DROP TRIGGER IF EXISTS trg_profiles_set_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Prevent authenticated users from escalating their own role or status
CREATE OR REPLACE FUNCTION public.guard_profile_immutable_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user = 'authenticated' THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Profile role cannot be modified by client.';
    END IF;
    IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
      RAISE EXCEPTION 'Account status cannot be modified directly by client.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_profile_immutable_fields() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_profiles_guard_immutable ON public.profiles;
CREATE TRIGGER trg_profiles_guard_immutable
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_immutable_fields();

-- 2. Student Identity Records
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  role_guard text GENERATED ALWAYS AS ('student') STORED,
  student_code text NOT NULL,
  university text NOT NULL DEFAULT 'Malla Reddy University (MRU)',
  avatar_type text NOT NULL DEFAULT 'initials',
  avatar_color text NOT NULL DEFAULT '#223D2F',
  member_since date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT uq_students_code UNIQUE (student_code),
  CONSTRAINT chk_students_code_format CHECK (student_code ~ '^PGS-MRU-[A-Z0-9]{6}$'),
  CONSTRAINT chk_students_university_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(university)) > 0),
  CONSTRAINT chk_students_avatar_type CHECK (avatar_type IN ('initials', 'art')),
  CONSTRAINT chk_students_avatar_color_hex CHECK (avatar_color ~ '^#[0-9A-Fa-f]{6}$'),
  CONSTRAINT fk_students_profile_role FOREIGN KEY (user_id, role_guard)
    REFERENCES public.profiles (id, role) ON DELETE RESTRICT
);

CREATE OR REPLACE FUNCTION public.assign_student_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.student_code := public.generate_pgs_code('PGS-MRU', 'students', 'student_code');
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_student_code() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_students_assign_code ON public.students;
CREATE TRIGGER trg_students_assign_code
  BEFORE INSERT ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_student_code();

DROP TRIGGER IF EXISTS trg_students_set_updated_at ON public.students;
CREATE TRIGGER trg_students_set_updated_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. Hostel Owner Identity Records
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.owners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  role_guard text GENERATED ALWAYS AS ('owner') STORED,
  owner_code text NOT NULL,
  verification_status text NOT NULL DEFAULT 'Unverified',
  is_system_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT uq_owners_code UNIQUE (owner_code),
  CONSTRAINT chk_owners_code_format CHECK (owner_code ~ '^PGS-OWN-[A-Z0-9]{6}$'),
  CONSTRAINT chk_owners_verification_status CHECK (
    verification_status IN (
      'Unverified',
      'Pending Review',
      'Additional Information Required',
      'Verified',
      'Rejected'
    )
  ),
  CONSTRAINT fk_owners_profile_role FOREIGN KEY (user_id, role_guard)
    REFERENCES public.profiles (id, role) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_owners_verification_status
  ON public.owners (verification_status);

CREATE OR REPLACE FUNCTION public.assign_owner_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.owner_code := public.generate_pgs_code('PGS-OWN', 'owners', 'owner_code');
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_owner_code() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_owners_assign_code ON public.owners;
CREATE TRIGGER trg_owners_assign_code
  BEFORE INSERT ON public.owners
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_owner_code();

DROP TRIGGER IF EXISTS trg_owners_set_updated_at ON public.owners;
CREATE TRIGGER trg_owners_set_updated_at
  BEFORE UPDATE ON public.owners
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Auth Signup Provisioning Trigger
-- ----------------------------------------------------------------------------
-- Automatically provisions public.profiles + public.students or public.owners
-- upon Supabase Auth signup.
-- SECURITY: Public signup can NEVER assign 'admin'. Any requested role other
-- than 'owner' coerces safely to 'student'.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_email text;
  v_full_name text;
  v_phone text;
  v_requested_role text;
  v_safe_role text;
BEGIN
  v_email := pg_catalog.lower(pg_catalog.btrim(COALESCE(NEW.email, '')));
  IF v_email = '' THEN
    RAISE EXCEPTION 'Authenticated user must have a valid email address.';
  END IF;

  v_full_name := pg_catalog.btrim(
    COALESCE(
      NEW.raw_user_meta_data ->> 'full_name',
      NEW.raw_user_meta_data ->> 'name',
      pg_catalog.split_part(v_email, '@', 1)
    )
  );
  IF v_full_name = '' THEN
    v_full_name := 'PGStay User';
  END IF;

  v_phone := NULLIF(pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data ->> 'phone', '')), '');
  v_requested_role := pg_catalog.lower(pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data ->> 'role', '')));

  IF v_requested_role = 'owner' THEN
    v_safe_role := 'owner';
  ELSE
    -- Never trust client metadata for 'admin' or unknown values
    v_safe_role := 'student';
  END IF;

  INSERT INTO public.profiles (id, email, full_name, phone, role)
  VALUES (NEW.id, v_email, v_full_name, v_phone, v_safe_role)
  ON CONFLICT (id) DO NOTHING;

  IF v_safe_role = 'student' THEN
    INSERT INTO public.students (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
  ELSIF v_safe_role = 'owner' THEN
    INSERT INTO public.owners (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 5. Row Level Security & Column-Level Privileges
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owners ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.profiles, public.students, public.owners FROM PUBLIC, anon, authenticated;

-- profiles: authenticated users can read own profile and update only full_name/phone
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, phone) ON public.profiles TO authenticated;

DROP POLICY IF EXISTS profiles_select_own_or_admin ON public.profiles;
CREATE POLICY profiles_select_own_or_admin
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.auth_role() = 'admin');

DROP POLICY IF EXISTS profiles_update_own_active ON public.profiles;
CREATE POLICY profiles_update_own_active
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid() AND account_status = 'Active')
  WITH CHECK (id = auth.uid() AND account_status = 'Active');

-- students: authenticated students can read own record and update university/avatar
GRANT SELECT ON public.students TO authenticated;
GRANT UPDATE (university, avatar_type, avatar_color) ON public.students TO authenticated;

DROP POLICY IF EXISTS students_select_own_or_admin ON public.students;
CREATE POLICY students_select_own_or_admin
  ON public.students
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.auth_role() = 'admin');

DROP POLICY IF EXISTS students_update_own ON public.students;
CREATE POLICY students_update_own
  ON public.students
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() AND public.auth_role() = 'student')
  WITH CHECK (user_id = auth.uid() AND public.auth_role() = 'student');

-- owners: authenticated owners can read own record; verification_status is read-only to client
GRANT SELECT ON public.owners TO authenticated;

DROP POLICY IF EXISTS owners_select_own_or_admin ON public.owners;
CREATE POLICY owners_select_own_or_admin
  ON public.owners
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.auth_role() = 'admin');
