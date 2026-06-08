ALTER TABLE public.classes
  DROP CONSTRAINT IF EXISTS classes_class_teacher_id_fkey;

UPDATE public.classes AS c
SET class_teacher_id = s.id
FROM public.staff AS s
WHERE c.class_teacher_id = s.user_id;

UPDATE public.classes AS c
SET class_teacher_id = NULL
WHERE class_teacher_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.staff AS s
    WHERE s.id = c.class_teacher_id
  );

ALTER TABLE public.classes
  ADD CONSTRAINT classes_class_teacher_id_fkey
  FOREIGN KEY (class_teacher_id)
  REFERENCES public.staff(id)
  ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.teaches_student(_user UUID, _student UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.students AS st
    JOIN public.classes AS c ON c.id = st.class_id
    JOIN public.staff AS sf ON sf.id = c.class_teacher_id
    WHERE st.id = _student
      AND sf.user_id = _user
  );
$$;
