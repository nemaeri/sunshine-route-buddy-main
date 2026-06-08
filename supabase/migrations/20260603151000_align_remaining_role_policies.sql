-- Complete the role alignment for operational areas not covered by the
-- academic workflow migration.

-- Accounts
DROP POLICY IF EXISTS "Finance read coa" ON public.chart_of_accounts;
CREATE POLICY "Finance read coa" ON public.chart_of_accounts FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'finance'));
DROP POLICY IF EXISTS "Finance manage coa" ON public.chart_of_accounts;
CREATE POLICY "Finance manage coa" ON public.chart_of_accounts FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'finance'))
WITH CHECK (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'finance'));

DROP POLICY IF EXISTS "Finance read je" ON public.journal_entries;
CREATE POLICY "Finance read je" ON public.journal_entries FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'finance'));
DROP POLICY IF EXISTS "Finance manage je" ON public.journal_entries;
CREATE POLICY "Finance manage je" ON public.journal_entries FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'finance'))
WITH CHECK (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'finance'));

DROP POLICY IF EXISTS "Finance read jl" ON public.journal_lines;
CREATE POLICY "Finance read jl" ON public.journal_lines FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'finance'));
DROP POLICY IF EXISTS "Finance manage jl" ON public.journal_lines;
CREATE POLICY "Finance manage jl" ON public.journal_lines FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'finance'))
WITH CHECK (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'finance'));

-- HR and leave management
DROP POLICY IF EXISTS "Admins manage leave requests" ON public.leave_requests;
CREATE POLICY "Admins manage leave requests" ON public.leave_requests FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr'))
WITH CHECK (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr'));

DROP POLICY IF EXISTS "Staff read own leave" ON public.leave_requests;
CREATE POLICY "Staff read own leave" ON public.leave_requests FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'hr')
  OR EXISTS (SELECT 1 FROM public.staff s WHERE s.id = leave_requests.staff_id AND s.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Admins/head teachers manage leave policies" ON public.leave_policies;
CREATE POLICY "Admins/head teachers manage leave policies" ON public.leave_policies FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'head_teacher') OR public.has_role(auth.uid(), 'hr'))
WITH CHECK (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'head_teacher') OR public.has_role(auth.uid(), 'hr'));

DROP POLICY IF EXISTS "Admins/head teachers manage entitlements" ON public.leave_entitlements;
CREATE POLICY "Admins/head teachers manage entitlements" ON public.leave_entitlements FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'head_teacher') OR public.has_role(auth.uid(), 'hr'))
WITH CHECK (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'head_teacher') OR public.has_role(auth.uid(), 'hr'));

DROP POLICY IF EXISTS "Staff read own entitlements" ON public.leave_entitlements;
CREATE POLICY "Staff read own entitlements" ON public.leave_entitlements FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'hr')
  OR EXISTS (SELECT 1 FROM public.staff s WHERE s.id = leave_entitlements.staff_id AND s.user_id = auth.uid())
);

-- Transport tracking reads
DROP POLICY IF EXISTS "Read positions for own route" ON public.bus_positions;
CREATE POLICY "Read positions for own route" ON public.bus_positions FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'transport_manager')
  OR EXISTS (
    SELECT 1 FROM public.route_assignments ra
    WHERE ra.id = assignment_id AND (
      ra.driver_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.student_stop_assignments ssa
        JOIN public.stops s ON s.id = ssa.stop_id
        JOIN public.student_parents sp ON sp.student_id = ssa.student_id
        WHERE sp.parent_id = auth.uid() AND s.route_id = ra.route_id
      )
    )
  )
);

DROP POLICY IF EXISTS "Read stop events for own route" ON public.stop_events;
CREATE POLICY "Read stop events for own route" ON public.stop_events FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'transport_manager')
  OR EXISTS (
    SELECT 1 FROM public.route_assignments ra
    WHERE ra.id = assignment_id AND (
      ra.driver_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.student_stop_assignments ssa
        JOIN public.stops s ON s.id = ssa.stop_id
        JOIN public.student_parents sp ON sp.student_id = ssa.student_id
        WHERE sp.parent_id = auth.uid() AND s.route_id = ra.route_id
      )
    )
  )
);

-- School asset uploads
DROP POLICY IF EXISTS "school-assets admin write" ON storage.objects;
CREATE POLICY "school-assets admin write" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'school-assets' AND (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'head_teacher')));
DROP POLICY IF EXISTS "school-assets admin update" ON storage.objects;
CREATE POLICY "school-assets admin update" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'school-assets' AND (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'head_teacher')))
WITH CHECK (bucket_id = 'school-assets' AND (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'head_teacher')));
DROP POLICY IF EXISTS "school-assets admin delete" ON storage.objects;
CREATE POLICY "school-assets admin delete" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'school-assets' AND (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'head_teacher')));
