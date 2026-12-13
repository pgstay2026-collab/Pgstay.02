-- ============================================================================
-- PGStay — Migration 004: Rooms, Beds & Inventory Integrity
-- ============================================================================
-- Dependencies:
--   Requires 001_extensions_and_code_helpers.sql:
--     - public.set_updated_at()
--     - public.generate_pgs_code(text, text, text)
--     - public.auth_role()
--   Requires 002_identity_tables.sql:
--     - public.owners
--   Requires 003_properties_and_verifications.sql:
--     - public.properties (with uq_properties_id_owner)
--
-- Scope:
--   1. public.rooms (PGS-RM-XXXXXX, composite FK to properties, synced capacity)
--   2. public.beds (PGS-BED-XXXXXX, composite FK to rooms, admission-ready invariants)
--   3. Code-generation triggers & updated_at triggers
--   4. SECURITY INVOKER integrity guards (rooms & beds)
--   5. SECURITY DEFINER room capacity synchronization from beds
--   6. Row Level Security & least-privilege column grants
-- ============================================================================

-- 1. Rooms Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL,
  owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,
  room_code text NOT NULL,
  floor text NOT NULL,
  room_number text NOT NULL,
  room_type text NOT NULL,
  occupancy_type text NOT NULL,
  monthly_rent numeric(10, 2) NOT NULL DEFAULT 0,
  security_deposit numeric(10, 2) NOT NULL DEFAULT 0,
  description text NOT NULL DEFAULT '',
  capacity integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,

  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT fk_rooms_property_owner FOREIGN KEY (property_id, owner_id)
    REFERENCES public.properties (id, owner_id) ON DELETE RESTRICT,
  CONSTRAINT uq_rooms_id_property_owner UNIQUE (id, property_id, owner_id),
  CONSTRAINT uq_rooms_property_room_number UNIQUE (property_id, room_number),
  CONSTRAINT uq_rooms_room_code UNIQUE (room_code),

  CONSTRAINT chk_rooms_room_code_format CHECK (room_code ~ '^PGS-RM-[A-Z0-9]{6}$'),
  CONSTRAINT chk_rooms_floor_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(floor)) > 0),
  CONSTRAINT chk_rooms_room_number_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(room_number)) > 0),
  CONSTRAINT chk_rooms_room_type_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(room_type)) > 0),
  CONSTRAINT chk_rooms_occupancy_type_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(occupancy_type)) > 0),
  CONSTRAINT chk_rooms_monthly_rent_nonnegative CHECK (monthly_rent >= 0),
  CONSTRAINT chk_rooms_security_deposit_nonnegative CHECK (security_deposit >= 0),
  CONSTRAINT chk_rooms_capacity_nonnegative CHECK (capacity >= 0)
);

CREATE INDEX IF NOT EXISTS idx_rooms_property_id
  ON public.rooms (property_id);

CREATE INDEX IF NOT EXISTS idx_rooms_owner_id
  ON public.rooms (owner_id);

CREATE INDEX IF NOT EXISTS idx_rooms_property_active
  ON public.rooms (property_id, is_active);

-- 2. Beds Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.beds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL,
  property_id uuid NOT NULL,
  owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,
  bed_code text NOT NULL,
  bed_number text NOT NULL,
  status text NOT NULL DEFAULT 'Available',
  -- FK to public.admissions(id) will be added in Migration 006
  active_admission_id uuid,

  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT fk_beds_room_property_owner FOREIGN KEY (room_id, property_id, owner_id)
    REFERENCES public.rooms (id, property_id, owner_id) ON DELETE RESTRICT,
  CONSTRAINT uq_beds_room_bed_number UNIQUE (room_id, bed_number),
  CONSTRAINT uq_beds_bed_code UNIQUE (bed_code),

  CONSTRAINT chk_beds_bed_code_format CHECK (bed_code ~ '^PGS-BED-[A-Z0-9]{6}$'),
  CONSTRAINT chk_beds_bed_number_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(bed_number)) > 0),
  CONSTRAINT chk_beds_status CHECK (status IN ('Available', 'Occupied', 'Reserved', 'Maintenance')),
  CONSTRAINT chk_beds_occupied_admission_invariant CHECK (
    (status = 'Occupied') = (active_admission_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_beds_active_admission_id
  ON public.beds (active_admission_id)
  WHERE active_admission_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_beds_room_id
  ON public.beds (room_id);

CREATE INDEX IF NOT EXISTS idx_beds_property_status
  ON public.beds (property_id, status);

CREATE INDEX IF NOT EXISTS idx_beds_owner_id
  ON public.beds (owner_id);

-- 3. Secure Code-Generation Triggers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assign_room_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.room_code := public.generate_pgs_code('PGS-RM', 'rooms', 'room_code');
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_room_code() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_rooms_assign_code ON public.rooms;
CREATE TRIGGER trg_rooms_assign_code
  BEFORE INSERT ON public.rooms
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_room_code();

CREATE OR REPLACE FUNCTION public.assign_bed_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.bed_code := public.generate_pgs_code('PGS-BED', 'beds', 'bed_code');
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_bed_code() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_beds_assign_code ON public.beds;
CREATE TRIGGER trg_beds_assign_code
  BEFORE INSERT ON public.beds
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_bed_code();

-- 4. Room Integrity Guard (SECURITY INVOKER)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_room_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_user IN ('authenticated', 'anon') THEN
      NEW.capacity := 0;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF current_user IN ('authenticated', 'anon') THEN
      IF NEW.property_id IS DISTINCT FROM OLD.property_id THEN
        RAISE EXCEPTION 'Room property_id cannot be reassigned.';
      END IF;
      IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
        RAISE EXCEPTION 'Room owner_id cannot be reassigned.';
      END IF;
      IF NEW.room_code IS DISTINCT FROM OLD.room_code THEN
        RAISE EXCEPTION 'Room room_code is immutable.';
      END IF;
      IF NEW.capacity IS DISTINCT FROM OLD.capacity THEN
        RAISE EXCEPTION 'Room capacity is automatically synchronized from bed inventory and cannot be modified directly.';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- TG_OP = 'DELETE'
  IF EXISTS (
    SELECT 1
      FROM public.beds b
     WHERE b.room_id = OLD.id
       AND (b.status = 'Occupied' OR b.active_admission_id IS NOT NULL)
  ) THEN
    RAISE EXCEPTION 'Cannot delete room % because it contains occupied or actively admitted beds.', OLD.id;
  END IF;

  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_room_changes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_rooms_guard_changes ON public.rooms;
CREATE TRIGGER trg_rooms_guard_changes
  BEFORE INSERT OR UPDATE OR DELETE ON public.rooms
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_room_changes();

-- 5. Bed Integrity Guard (SECURITY INVOKER)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_bed_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_user IN ('authenticated', 'anon') THEN
      IF NEW.status = 'Occupied' THEN
        RAISE EXCEPTION 'Clients cannot create a bed directly in Occupied status.';
      END IF;
      IF NEW.active_admission_id IS NOT NULL THEN
        RAISE EXCEPTION 'Clients cannot set active_admission_id directly.';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF current_user IN ('authenticated', 'anon') THEN
      IF NEW.room_id IS DISTINCT FROM OLD.room_id THEN
        RAISE EXCEPTION 'Bed room_id cannot be reassigned.';
      END IF;
      IF NEW.property_id IS DISTINCT FROM OLD.property_id THEN
        RAISE EXCEPTION 'Bed property_id cannot be reassigned.';
      END IF;
      IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
        RAISE EXCEPTION 'Bed owner_id cannot be reassigned.';
      END IF;
      IF NEW.bed_code IS DISTINCT FROM OLD.bed_code THEN
        RAISE EXCEPTION 'Bed bed_code is immutable.';
      END IF;
      IF NEW.active_admission_id IS DISTINCT FROM OLD.active_admission_id THEN
        RAISE EXCEPTION 'Bed active_admission_id can only be modified by trusted admission workflows.';
      END IF;
      IF (OLD.status = 'Occupied' OR NEW.status = 'Occupied')
         AND NEW.status IS DISTINCT FROM OLD.status THEN
        RAISE EXCEPTION 'Occupied bed status transitions can only be performed by trusted admission workflows.';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- TG_OP = 'DELETE'
  IF OLD.status = 'Occupied' OR OLD.active_admission_id IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot delete occupied or actively admitted bed %.', OLD.id;
  END IF;

  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_bed_changes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_beds_guard_changes ON public.beds;
CREATE TRIGGER trg_beds_guard_changes
  BEFORE INSERT OR UPDATE OR DELETE ON public.beds
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_bed_changes();

-- 6. Room Capacity Synchronization (SECURITY DEFINER)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_room_capacity_from_beds()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_room_id uuid;
  v_count integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_room_id := NEW.room_id;
  ELSE
    v_room_id := OLD.room_id;
  END IF;

  -- Serialize concurrent bed inventory mutations for the same room before counting.
  -- In READ COMMITTED mode, waiting for this lock ensures the subsequent COUNT(*)
  -- statement takes a fresh snapshot that includes the prior committed transaction.
  PERFORM 1
     FROM public.rooms r
    WHERE r.id = v_room_id
      FOR NO KEY UPDATE;

  SELECT pg_catalog.count(*)::integer
    INTO v_count
    FROM public.beds b
   WHERE b.room_id = v_room_id;

  UPDATE public.rooms r
     SET capacity = v_count
   WHERE r.id = v_room_id
     AND r.capacity IS DISTINCT FROM v_count;

  IF TG_OP = 'INSERT' THEN
    RETURN NEW;
  END IF;
  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_room_capacity_from_beds() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_beds_sync_room_capacity ON public.beds;
CREATE TRIGGER trg_beds_sync_room_capacity
  AFTER INSERT OR DELETE ON public.beds
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_room_capacity_from_beds();

-- 7. Updated-at Triggers (Reuse Migration 001 Helper)
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_rooms_set_updated_at ON public.rooms;
CREATE TRIGGER trg_rooms_set_updated_at
  BEFORE UPDATE ON public.rooms
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_beds_set_updated_at ON public.beds;
CREATE TRIGGER trg_beds_set_updated_at
  BEFORE UPDATE ON public.beds
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 8. Row Level Security & Least-Privilege Grants
-- ----------------------------------------------------------------------------
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beds ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.rooms, public.beds FROM PUBLIC, anon, authenticated;

-- 8a. rooms
GRANT SELECT, DELETE ON public.rooms TO authenticated;
GRANT INSERT (
  property_id, owner_id, floor, room_number, room_type,
  occupancy_type, monthly_rent, security_deposit, description, is_active
) ON public.rooms TO authenticated;
GRANT UPDATE (
  floor, room_number, room_type, occupancy_type,
  monthly_rent, security_deposit, description, is_active
) ON public.rooms TO authenticated;

DROP POLICY IF EXISTS rooms_select_own_or_admin ON public.rooms;
CREATE POLICY rooms_select_own_or_admin
  ON public.rooms
  FOR SELECT
  TO authenticated
  USING (
    public.auth_role() = 'admin'
    OR (
      public.auth_role() = 'owner'
      AND EXISTS (
        SELECT 1
          FROM public.owners o
         WHERE o.id = owner_id
           AND o.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS rooms_insert_own ON public.rooms;
CREATE POLICY rooms_insert_own
  ON public.rooms
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.auth_role() = 'owner'
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS rooms_update_own ON public.rooms;
CREATE POLICY rooms_update_own
  ON public.rooms
  FOR UPDATE
  TO authenticated
  USING (
    public.auth_role() = 'owner'
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.auth_role() = 'owner'
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS rooms_delete_own ON public.rooms;
CREATE POLICY rooms_delete_own
  ON public.rooms
  FOR DELETE
  TO authenticated
  USING (
    public.auth_role() = 'owner'
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  );

-- 8b. beds
GRANT SELECT, DELETE ON public.beds TO authenticated;
GRANT INSERT (
  room_id, property_id, owner_id, bed_number, status
) ON public.beds TO authenticated;
GRANT UPDATE (
  bed_number, status
) ON public.beds TO authenticated;

DROP POLICY IF EXISTS beds_select_own_or_admin ON public.beds;
CREATE POLICY beds_select_own_or_admin
  ON public.beds
  FOR SELECT
  TO authenticated
  USING (
    public.auth_role() = 'admin'
    OR (
      public.auth_role() = 'owner'
      AND EXISTS (
        SELECT 1
          FROM public.owners o
         WHERE o.id = owner_id
           AND o.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS beds_insert_own ON public.beds;
CREATE POLICY beds_insert_own
  ON public.beds
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.auth_role() = 'owner'
    AND status IN ('Available', 'Reserved', 'Maintenance')
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS beds_update_own ON public.beds;
CREATE POLICY beds_update_own
  ON public.beds
  FOR UPDATE
  TO authenticated
  USING (
    public.auth_role() = 'owner'
    AND status <> 'Occupied'
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.auth_role() = 'owner'
    AND status IN ('Available', 'Reserved', 'Maintenance')
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS beds_delete_own ON public.beds;
CREATE POLICY beds_delete_own
  ON public.beds
  FOR DELETE
  TO authenticated
  USING (
    public.auth_role() = 'owner'
    AND status <> 'Occupied'
    AND active_admission_id IS NULL
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  );
