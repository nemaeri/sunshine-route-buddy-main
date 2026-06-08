-- Declare the relationships already implied by the app data model so Supabase
-- can expose joined reads consistently.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'invoices_student_id_fkey'
  ) THEN
    ALTER TABLE public.invoices
      ADD CONSTRAINT invoices_student_id_fkey
      FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'invoices_term_id_fkey'
  ) THEN
    ALTER TABLE public.invoices
      ADD CONSTRAINT invoices_term_id_fkey
      FOREIGN KEY (term_id) REFERENCES public.terms(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'payments_invoice_id_fkey'
  ) THEN
    ALTER TABLE public.payments
      ADD CONSTRAINT payments_invoice_id_fkey
      FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'payments_recorded_by_fkey'
  ) THEN
    ALTER TABLE public.payments
      ADD CONSTRAINT payments_recorded_by_fkey
      FOREIGN KEY (recorded_by) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fee_items_term_id_fkey'
  ) THEN
    ALTER TABLE public.fee_items
      ADD CONSTRAINT fee_items_term_id_fkey
      FOREIGN KEY (term_id) REFERENCES public.terms(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'assessments_class_id_fkey'
  ) THEN
    ALTER TABLE public.assessments
      ADD CONSTRAINT assessments_class_id_fkey
      FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'assessments_subject_id_fkey'
  ) THEN
    ALTER TABLE public.assessments
      ADD CONSTRAINT assessments_subject_id_fkey
      FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'assessments_term_id_fkey'
  ) THEN
    ALTER TABLE public.assessments
      ADD CONSTRAINT assessments_term_id_fkey
      FOREIGN KEY (term_id) REFERENCES public.terms(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'assessment_scores_assessment_id_fkey'
  ) THEN
    ALTER TABLE public.assessment_scores
      ADD CONSTRAINT assessment_scores_assessment_id_fkey
      FOREIGN KEY (assessment_id) REFERENCES public.assessments(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'assessment_scores_student_id_fkey'
  ) THEN
    ALTER TABLE public.assessment_scores
      ADD CONSTRAINT assessment_scores_student_id_fkey
      FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;
  END IF;
END $$;
