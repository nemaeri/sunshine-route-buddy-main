UPDATE public.staff
SET staff_category = CASE
  WHEN lower(coalesce(designation, '')) LIKE '%teacher%'
    OR lower(coalesce(designation, '')) LIKE '%head%'
    THEN 'teaching'::public.staff_category
  WHEN lower(coalesce(designation, '')) IN (
    'cleaner', 'cook', 'security guard', 'groundskeeper', 'driver',
    'bus assistant', 'transport manager', 'nurse', 'receptionist', 'storekeeper'
  )
    THEN 'support'::public.staff_category
  ELSE 'non_teaching'::public.staff_category
END;

WITH ranked AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY leave_type, staff_category, employment_type
      ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST, id
    ) AS rn
  FROM public.leave_policies
)
DELETE FROM public.leave_policies p
USING ranked r
WHERE p.id = r.id
  AND r.rn > 1;

DELETE FROM public.leave_policies
WHERE leave_type NOT IN ('annual', 'sick', 'paternity', 'maternity', 'compassionate', 'unpaid');

INSERT INTO public.leave_policies (
  leave_type, staff_category, employment_type, default_days, carryover_pct, max_carryover_days
)
SELECT
  leave_type,
  staff_category::public.staff_category,
  employment_type::public.employment_type,
  default_days,
  0,
  0
FROM (VALUES
  ('annual', 'teaching', 'permanent', 21),
  ('sick', 'teaching', 'permanent', 14),
  ('paternity', 'teaching', 'permanent', 14),
  ('maternity', 'teaching', 'permanent', 30),
  ('compassionate', 'teaching', 'permanent', 5),
  ('unpaid', 'teaching', 'permanent', 30),
  ('annual', 'teaching', 'contract', 21),
  ('sick', 'teaching', 'contract', 14),
  ('paternity', 'teaching', 'contract', 14),
  ('maternity', 'teaching', 'contract', 30),
  ('compassionate', 'teaching', 'contract', 5),
  ('unpaid', 'teaching', 'contract', 30),
  ('annual', 'support', 'permanent', 15),
  ('sick', 'support', 'permanent', 14),
  ('paternity', 'support', 'permanent', 14),
  ('maternity', 'support', 'permanent', 30),
  ('compassionate', 'support', 'permanent', 5),
  ('unpaid', 'support', 'permanent', 30),
  ('annual', 'support', 'contract', 15),
  ('sick', 'support', 'contract', 14),
  ('paternity', 'support', 'contract', 14),
  ('maternity', 'support', 'contract', 30),
  ('compassionate', 'support', 'contract', 5),
  ('unpaid', 'support', 'contract', 30),
  ('annual', 'non_teaching', 'permanent', 15),
  ('sick', 'non_teaching', 'permanent', 14),
  ('paternity', 'non_teaching', 'permanent', 14),
  ('maternity', 'non_teaching', 'permanent', 30),
  ('compassionate', 'non_teaching', 'permanent', 5),
  ('unpaid', 'non_teaching', 'permanent', 30),
  ('annual', 'non_teaching', 'contract', 15),
  ('sick', 'non_teaching', 'contract', 14),
  ('paternity', 'non_teaching', 'contract', 14),
  ('maternity', 'non_teaching', 'contract', 30),
  ('compassionate', 'non_teaching', 'contract', 5),
  ('unpaid', 'non_teaching', 'contract', 30)
) AS v(leave_type, staff_category, employment_type, default_days)
ON CONFLICT (leave_type, staff_category, employment_type)
DO UPDATE SET
  default_days = EXCLUDED.default_days,
  carryover_pct = 0,
  max_carryover_days = 0,
  updated_at = now();

DROP INDEX IF EXISTS public.leave_policies_type_category_uniq;
CREATE UNIQUE INDEX IF NOT EXISTS leave_policies_type_cat_emp_uniq
  ON public.leave_policies (leave_type, staff_category, employment_type);

CREATE OR REPLACE VIEW public.leave_balances AS
WITH years AS (
  SELECT DISTINCT EXTRACT(YEAR FROM start_date)::int AS year FROM public.leave_requests
  UNION SELECT EXTRACT(YEAR FROM CURRENT_DATE)::int
),
matrix AS (
  SELECT
    s.id AS staff_id,
    p.leave_type,
    y.year,
    p.default_days AS policy_days
  FROM public.staff s
  JOIN public.leave_policies p
    ON p.staff_category = COALESCE(s.staff_category, 'non_teaching'::public.staff_category)
   AND p.employment_type = COALESCE(s.employment_type, 'permanent'::public.employment_type)
  CROSS JOIN years y
  WHERE s.active = true
),
used AS (
  SELECT
    staff_id,
    leave_type,
    EXTRACT(YEAR FROM start_date)::int AS year,
    COALESCE(SUM(days), 0) AS used_days
  FROM public.leave_requests
  WHERE status = 'approved'
  GROUP BY staff_id, leave_type, EXTRACT(YEAR FROM start_date)::int
)
SELECT
  m.staff_id,
  m.leave_type,
  m.year,
  COALESCE(e.entitled_days, m.policy_days) AS entitled_days,
  COALESCE(e.carried_over_days, 0) AS carried_over_days,
  COALESCE(u.used_days, 0) AS used_days,
  CASE
    WHEN COALESCE(e.entitled_days, m.policy_days) IS NULL THEN NULL
    ELSE COALESCE(e.entitled_days, m.policy_days) + COALESCE(e.carried_over_days, 0) - COALESCE(u.used_days, 0)
  END AS remaining_days
FROM matrix m
LEFT JOIN public.leave_entitlements e
  ON e.staff_id = m.staff_id
 AND e.leave_type = m.leave_type
 AND e.year = m.year
LEFT JOIN used u
  ON u.staff_id = m.staff_id
 AND u.leave_type = m.leave_type
 AND u.year = m.year;

ALTER VIEW public.leave_balances SET (security_invoker = true);
