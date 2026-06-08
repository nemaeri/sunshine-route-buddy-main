WITH ranked AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY lower(trim(email))
      ORDER BY (user_id IS NOT NULL) DESC, updated_at DESC NULLS LAST, created_at DESC NULLS LAST, id
    ) AS rn
  FROM public.staff
  WHERE nullif(trim(coalesce(email, '')), '') IS NOT NULL
)
UPDATE public.staff s
SET email = NULL
FROM ranked r
WHERE s.id = r.id
  AND r.rn > 1;

WITH ranked AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY regexp_replace(coalesce(phone, ''), '\D', '', 'g')
      ORDER BY (user_id IS NOT NULL) DESC, updated_at DESC NULLS LAST, created_at DESC NULLS LAST, id
    ) AS rn
  FROM public.staff
  WHERE nullif(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), '') IS NOT NULL
)
UPDATE public.staff s
SET phone = NULL
FROM ranked r
WHERE s.id = r.id
  AND r.rn > 1;

WITH ranked AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY lower(trim(kra_pin))
      ORDER BY (user_id IS NOT NULL) DESC, updated_at DESC NULLS LAST, created_at DESC NULLS LAST, id
    ) AS rn
  FROM public.staff
  WHERE nullif(trim(coalesce(kra_pin, '')), '') IS NOT NULL
)
UPDATE public.staff s
SET kra_pin = NULL
FROM ranked r
WHERE s.id = r.id
  AND r.rn > 1;

WITH ranked AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY regexp_replace(coalesce(phone, ''), '\D', '', 'g')
      ORDER BY updated_at DESC NULLS LAST, id
    ) AS rn
  FROM public.profiles
  WHERE nullif(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), '') IS NOT NULL
)
UPDATE public.profiles p
SET phone = NULL
FROM ranked r
WHERE p.id = r.id
  AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS staff_unique_email_lower_idx
  ON public.staff (lower(trim(email)))
  WHERE nullif(trim(coalesce(email, '')), '') IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS staff_unique_phone_digits_idx
  ON public.staff ((regexp_replace(coalesce(phone, ''), '\D', '', 'g')))
  WHERE nullif(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), '') IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS staff_unique_id_number_idx
  ON public.staff (lower(trim(kra_pin)))
  WHERE nullif(trim(coalesce(kra_pin, '')), '') IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_unique_phone_digits_idx
  ON public.profiles ((regexp_replace(coalesce(phone, ''), '\D', '', 'g')))
  WHERE nullif(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), '') IS NOT NULL;
