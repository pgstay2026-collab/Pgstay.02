-- ============================================================================
-- Migration 016: Manual Fee & Admission Payment Records
-- ============================================================================
-- Purpose:
--   Adds immutable manual fee/payment records linked to finalized admissions,
--   with strict owner/student/admin RLS and an owner-only SECURITY DEFINER RPC
--   (record_admission_payment) that derives student, property, and owner
--   identities from the verified admission and auth.uid().
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. public.admission_payments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admission_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admission_id uuid NOT NULL REFERENCES public.admissions(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE RESTRICT,

  amount numeric(10, 2) NOT NULL,
  payment_date date,
  payment_method text NOT NULL,
  category text NOT NULL DEFAULT 'Rent',
  period_label text,
  reference_number text,
  notes text,
  status text NOT NULL DEFAULT 'Paid',

  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT fk_admission_payments_admission_scope
    FOREIGN KEY (admission_id, student_id, property_id, owner_id)
    REFERENCES public.admissions (id, student_id, property_id, owner_id)
    ON DELETE RESTRICT,
  CONSTRAINT chk_admission_payments_amount_positive CHECK (amount > 0),
  CONSTRAINT chk_admission_payments_method CHECK (
    payment_method IN ('Cash', 'Bank transfer', 'UPI')
  ),
  CONSTRAINT chk_admission_payments_category CHECK (
    category IN ('Rent', 'Security Deposit', 'Other')
  ),
  CONSTRAINT chk_admission_payments_status CHECK (
    status IN ('Paid', 'Pending', 'Overdue')
  ),
  CONSTRAINT chk_admission_payments_paid_requires_date CHECK (
    (status = 'Paid' AND payment_date IS NOT NULL)
    OR status IN ('Pending', 'Overdue')
  )
);

CREATE INDEX IF NOT EXISTS idx_admission_payments_admission_created
  ON public.admission_payments (admission_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admission_payments_student_created
  ON public.admission_payments (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admission_payments_owner_property_created
  ON public.admission_payments (owner_id, property_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 2. RLS & Least-Privilege Grants (Immutable SELECT-only for clients)
-- ----------------------------------------------------------------------------
ALTER TABLE public.admission_payments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.admission_payments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.admission_payments TO authenticated;

DROP POLICY IF EXISTS admission_payments_select_scoped ON public.admission_payments;
CREATE POLICY admission_payments_select_scoped
  ON public.admission_payments
  FOR SELECT
  TO authenticated
  USING (
    public.auth_role() = 'admin'
    OR (
      public.auth_role() = 'student'
      AND EXISTS (
        SELECT 1
          FROM public.students s
         WHERE s.id = student_id
           AND s.user_id = auth.uid()
      )
    )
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

-- ----------------------------------------------------------------------------
-- 3. Owner RPC: record_admission_payment(...)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_admission_payment(
  p_admission_id uuid,
  p_amount numeric,
  p_payment_date date DEFAULT NULL,
  p_payment_method text DEFAULT 'Cash',
  p_category text DEFAULT 'Rent',
  p_period_label text DEFAULT NULL,
  p_reference_number text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_status text DEFAULT 'Paid'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner public.owners;
  v_admission public.admissions;
  v_method text := pg_catalog.btrim(COALESCE(p_payment_method, ''));
  v_category text := pg_catalog.btrim(COALESCE(p_category, ''));
  v_status text := pg_catalog.btrim(COALESCE(p_status, ''));
  v_period text := NULLIF(pg_catalog.btrim(COALESCE(p_period_label, '')), '');
  v_ref text := NULLIF(pg_catalog.btrim(COALESCE(p_reference_number, '')), '');
  v_notes text := NULLIF(pg_catalog.btrim(COALESCE(p_notes, '')), '');
  v_created public.admission_payments;
BEGIN
  IF v_uid IS NULL OR public.auth_role() IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Only active hostel owners may record admission payments.'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_owner
    FROM public.owners o
   WHERE o.user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Owner identity record not found.'
      USING ERRCODE = '42501';
  END IF;

  IF p_admission_id IS NULL THEN
    RAISE EXCEPTION 'Admission ID is required.';
  END IF;

  SELECT *
    INTO v_admission
    FROM public.admissions a
   WHERE a.id = p_admission_id
     AND a.owner_id = v_owner.id
     FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Admission not found or access denied.'
      USING ERRCODE = '42501';
  END IF;

  IF v_admission.status IS DISTINCT FROM 'Active' THEN
    RAISE EXCEPTION 'Payments can only be recorded for Active admissions.';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero.';
  END IF;

  IF v_method NOT IN ('Cash', 'Bank transfer', 'UPI') THEN
    RAISE EXCEPTION 'Payment method must be Cash, Bank transfer, or UPI.';
  END IF;

  IF v_category NOT IN ('Rent', 'Security Deposit', 'Other') THEN
    RAISE EXCEPTION 'Payment category must be Rent, Security Deposit, or Other.';
  END IF;

  IF v_status NOT IN ('Paid', 'Pending', 'Overdue') THEN
    RAISE EXCEPTION 'Payment status must be Paid, Pending, or Overdue.';
  END IF;

  IF v_status = 'Paid' AND p_payment_date IS NULL THEN
    RAISE EXCEPTION 'Payment date is required when recording a Paid entry.';
  END IF;

  INSERT INTO public.admission_payments (
    admission_id,
    student_id,
    owner_id,
    property_id,
    amount,
    payment_date,
    payment_method,
    category,
    period_label,
    reference_number,
    notes,
    status,
    created_by
  ) VALUES (
    v_admission.id,
    v_admission.student_id,
    v_admission.owner_id,
    v_admission.property_id,
    p_amount,
    p_payment_date,
    v_method,
    v_category,
    v_period,
    v_ref,
    v_notes,
    v_status,
    v_uid
  )
  RETURNING * INTO v_created;

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'id', v_created.id,
    'admission_id', v_created.admission_id,
    'amount', v_created.amount,
    'payment_date', v_created.payment_date,
    'payment_method', v_created.payment_method,
    'category', v_created.category,
    'period_label', v_created.period_label,
    'reference_number', v_created.reference_number,
    'status', v_created.status,
    'created_at', v_created.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_admission_payment(uuid, numeric, date, text, text, text, text, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_admission_payment(uuid, numeric, date, text, text, text, text, text, text)
  TO authenticated;
