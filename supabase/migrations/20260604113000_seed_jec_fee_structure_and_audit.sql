-- Official Jayden Educational Centre fee structure and fee item audit trail.

ALTER TABLE public.fee_items
  DROP CONSTRAINT IF EXISTS fee_items_applies_to_check;

ALTER TABLE public.fee_items
  ADD CONSTRAINT fee_items_applies_to_check CHECK (
    applies_to IN (
      'all',
      'day',
      'boarding',
      'lunch',
      'transport_local',
      'transport_neighboring',
      'once',
      'yearly',
      'activity',
      'uniform',
      'swimming'
    )
  );

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name text NOT NULL,
  record_id uuid,
  action text NOT NULL CHECK (action IN ('insert', 'update', 'delete')),
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins and finance read audit logs" ON public.audit_logs;
CREATE POLICY "Admins and finance read audit logs" ON public.audit_logs FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
);

DROP POLICY IF EXISTS "Service role writes audit logs" ON public.audit_logs;
CREATE POLICY "Service role writes audit logs" ON public.audit_logs FOR INSERT TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
);

CREATE OR REPLACE FUNCTION public.log_fee_item_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs(table_name, record_id, action, changed_by, old_data, new_data)
    VALUES (TG_TABLE_NAME, NEW.id, 'insert', auth.uid(), NULL, to_jsonb(NEW));
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO public.audit_logs(table_name, record_id, action, changed_by, old_data, new_data)
    VALUES (TG_TABLE_NAME, NEW.id, 'update', auth.uid(), to_jsonb(OLD), to_jsonb(NEW));
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_logs(table_name, record_id, action, changed_by, old_data, new_data)
    VALUES (TG_TABLE_NAME, OLD.id, 'delete', auth.uid(), to_jsonb(OLD), NULL);
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS fee_items_audit_trigger ON public.fee_items;
CREATE TRIGGER fee_items_audit_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.fee_items
FOR EACH ROW EXECUTE FUNCTION public.log_fee_item_change();

WITH fee_lines(item_name, amount, kind, grade_from, grade_to, applies_to) AS (
  VALUES
    ('Tuition Fees', 6500, 'band', 'Play Group', 'Play Group', 'all'),
    ('Tuition Fees', 6600, 'band', 'PP1', 'PP1', 'all'),
    ('Tuition Fees', 7100, 'band', 'PP2', 'PP2', 'all'),
    ('Tuition Fees', 7300, 'band', 'Grade 1', 'Grade 1', 'all'),
    ('Tuition Fees', 7600, 'band', 'Grade 2', 'Grade 2', 'all'),
    ('Tuition Fees', 7800, 'band', 'Grade 3', 'Grade 3', 'all'),
    ('Tuition Fees', 8800, 'band', 'Grade 4', 'Grade 5', 'all'),
    ('Tuition Fees', 9300, 'band', 'Grade 6', 'Grade 6', 'all'),
    ('Tuition Fees', 9700, 'band', 'Grade 7', 'Grade 7', 'all'),
    ('Tuition Fees', 9300, 'band', 'Grade 8', 'Grade 8', 'all'),
    ('Exam Fee', 400, 'band', 'PP1', 'Grade 8', 'all'),
    ('Breakfast & Lunch', 3000, 'band', 'Play Group', 'PP2', 'lunch'),
    ('Breakfast & Lunch', 3200, 'band', 'Grade 1', 'Grade 3', 'lunch'),
    ('Breakfast & Lunch', 3500, 'band', 'Grade 4', 'Grade 8', 'lunch'),
    ('Transport - Chokaa / Hurugum (<2km)', 3500, 'band', 'PP1', 'Grade 8', 'transport_local'),
    ('Transport - Neighboring estates (>2km)', 4500, 'band', 'Play Group', 'Grade 8', 'transport_neighboring'),
    ('Admission Fee Once', 500, 'common', NULL, NULL, 'once'),
    ('Diary (per year)', 200, 'common', NULL, NULL, 'yearly'),
    ('Interview Once', 500, 'common', NULL, NULL, 'once'),
    ('Assessment Book (per year)', 300, 'common', NULL, NULL, 'yearly'),
    ('Activity Fee (per term)', 400, 'common', NULL, NULL, 'all'),
    ('Ream Paper (per year)', 500, 'common', NULL, NULL, 'yearly'),
    ('Uniform Full Set - Pre-school / Lower Primary / Upper Primary', 4800, 'common', NULL, NULL, 'uniform'),
    ('Uniform Full Set - Upper Primary', 5200, 'band', 'Grade 4', 'Grade 8', 'uniform'),
    ('Swimming (optional per session)', 200, 'common', NULL, NULL, 'swimming')
)
INSERT INTO public.fee_items(term_id, item_name, amount, kind, grade_from, grade_to, grade_level, applies_to)
SELECT t.id, f.item_name, f.amount, f.kind, f.grade_from, f.grade_to, f.grade_from, f.applies_to
FROM public.terms t
CROSS JOIN fee_lines f
WHERE t.academic_year = 2026
  AND NOT EXISTS (
    SELECT 1
    FROM public.fee_items existing
    WHERE existing.term_id = t.id
      AND existing.item_name = f.item_name
      AND existing.amount = f.amount
      AND existing.kind = f.kind
      AND COALESCE(existing.grade_from, '') = COALESCE(f.grade_from, '')
      AND COALESCE(existing.grade_to, '') = COALESCE(f.grade_to, '')
      AND existing.applies_to = f.applies_to
  );
