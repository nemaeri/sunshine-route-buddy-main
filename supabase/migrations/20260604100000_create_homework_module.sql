CREATE TABLE IF NOT EXISTS public.homework (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  term_id uuid REFERENCES public.terms(id) ON DELETE SET NULL,
  title text NOT NULL,
  instructions text NOT NULL DEFAULT '',
  due_date date NOT NULL,
  attachment_url text,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'closed')),
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_homework_class_due ON public.homework(class_id, due_date DESC);
CREATE INDEX IF NOT EXISTS idx_homework_subject ON public.homework(subject_id);

ALTER TABLE public.homework ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff manage homework" ON public.homework;
CREATE POLICY "Staff manage homework" ON public.homework FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
  OR public.has_role(auth.uid(), 'teacher'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
  OR public.has_role(auth.uid(), 'teacher'::public.app_role)
);

DROP POLICY IF EXISTS "Parents read own children homework" ON public.homework;
CREATE POLICY "Parents read own children homework" ON public.homework FOR SELECT TO authenticated
USING (
  status = 'published'
  AND EXISTS (
    SELECT 1
    FROM public.students s
    JOIN public.student_parents sp ON sp.student_id = s.id
    WHERE sp.parent_id = auth.uid()
      AND s.class_id = homework.class_id
  )
);

DROP TRIGGER IF EXISTS homework_updated_at ON public.homework;
CREATE TRIGGER homework_updated_at
  BEFORE UPDATE ON public.homework
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
