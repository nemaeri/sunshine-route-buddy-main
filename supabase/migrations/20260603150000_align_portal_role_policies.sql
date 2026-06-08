-- Keep database permissions aligned with the roles exposed by the portal.
-- Super admins inherit admin access, while academic, finance, HR, and transport
-- roles remain limited to their own areas.

-- Academic setup
DROP POLICY IF EXISTS "Admins manage subjects" ON public.subjects;
CREATE POLICY "Admins manage subjects" ON public.subjects FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
);

DROP POLICY IF EXISTS "Admins see all students" ON public.students;
CREATE POLICY "Admins see all students" ON public.students FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
  OR public.has_role(auth.uid(), 'teacher'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
);

DROP POLICY IF EXISTS "Admins manage students" ON public.students;
CREATE POLICY "Admins manage students" ON public.students FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
);

DROP POLICY IF EXISTS "Parent sees own links" ON public.student_parents;
CREATE POLICY "Parent sees own links" ON public.student_parents FOR SELECT TO authenticated
USING (
  parent_id = auth.uid()
  OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
  OR public.has_role(auth.uid(), 'teacher'::public.app_role)
);

DROP POLICY IF EXISTS "Admins manage links" ON public.student_parents;
CREATE POLICY "Admins manage links" ON public.student_parents FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
);

DROP POLICY IF EXISTS "Admin/teacher read attendance" ON public.attendance;
CREATE POLICY "Admin/teacher read attendance" ON public.attendance FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
  OR public.has_role(auth.uid(), 'teacher'::public.app_role)
);

DROP POLICY IF EXISTS "Teachers/admin write attendance" ON public.attendance;
CREATE POLICY "Teachers/admin write attendance" ON public.attendance FOR INSERT TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
  OR public.has_role(auth.uid(), 'teacher'::public.app_role)
);

DROP POLICY IF EXISTS "Teachers/admin update attendance" ON public.attendance;
CREATE POLICY "Teachers/admin update attendance" ON public.attendance FOR UPDATE TO authenticated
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

DROP POLICY IF EXISTS "Admin delete attendance" ON public.attendance;
CREATE POLICY "Admin delete attendance" ON public.attendance FOR DELETE TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
);

DROP POLICY IF EXISTS "Assessments readable by staff/admin" ON public.assessments;
CREATE POLICY "Assessments readable by staff/admin" ON public.assessments FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
  OR public.has_role(auth.uid(), 'teacher'::public.app_role)
);

DROP POLICY IF EXISTS "Admin/teacher manage assessments" ON public.assessments;
CREATE POLICY "Admin/teacher manage assessments" ON public.assessments FOR ALL TO authenticated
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

DROP POLICY IF EXISTS "Staff read all scores" ON public.assessment_scores;
CREATE POLICY "Staff read all scores" ON public.assessment_scores FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
  OR public.has_role(auth.uid(), 'teacher'::public.app_role)
);

DROP POLICY IF EXISTS "Staff manage scores" ON public.assessment_scores;
CREATE POLICY "Staff manage scores" ON public.assessment_scores FOR ALL TO authenticated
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

DROP POLICY IF EXISTS "Admin/teacher manage timetable" ON public.timetable_slots;
CREATE POLICY "Admin/teacher manage timetable" ON public.timetable_slots FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
);

-- School communication and settings
DROP POLICY IF EXISTS "Admin/teacher write announcements" ON public.announcements;
CREATE POLICY "Admin/teacher write announcements" ON public.announcements FOR INSERT TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
  OR public.has_role(auth.uid(), 'teacher'::public.app_role)
);

DROP POLICY IF EXISTS "Admin manage announcements" ON public.announcements;
CREATE POLICY "Admin manage announcements" ON public.announcements FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
);

DROP POLICY IF EXISTS "Admins/head teachers manage school settings" ON public.school_settings;
CREATE POLICY "Admins/head teachers manage school settings" ON public.school_settings FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
);

DROP POLICY IF EXISTS "Admins/head teachers manage terms" ON public.terms;
DROP POLICY IF EXISTS "Admins manage terms" ON public.terms;
CREATE POLICY "Admins/head teachers manage terms" ON public.terms FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
);

-- Finance
DROP POLICY IF EXISTS "Fee items readable by staff" ON public.fee_items;
CREATE POLICY "Fee items readable by staff" ON public.fee_items FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
  OR public.has_role(auth.uid(), 'teacher'::public.app_role)
);

DROP POLICY IF EXISTS "Admin/finance manage fee items" ON public.fee_items;
CREATE POLICY "Admin/finance manage fee items" ON public.fee_items FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
);

DROP POLICY IF EXISTS "Staff read invoices" ON public.invoices;
CREATE POLICY "Staff read invoices" ON public.invoices FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
);

DROP POLICY IF EXISTS "Admin/finance manage invoices" ON public.invoices;
CREATE POLICY "Admin/finance manage invoices" ON public.invoices FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
);

DROP POLICY IF EXISTS "Staff read payments" ON public.payments;
CREATE POLICY "Staff read payments" ON public.payments FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'head_teacher'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
);

DROP POLICY IF EXISTS "Admin/finance write payments" ON public.payments;
CREATE POLICY "Admin/finance write payments" ON public.payments FOR INSERT TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
);

DROP POLICY IF EXISTS "Admin/finance update payments" ON public.payments;
CREATE POLICY "Admin/finance update payments" ON public.payments FOR UPDATE TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
);

DROP POLICY IF EXISTS "Admin delete payments" ON public.payments;
CREATE POLICY "Admin delete payments" ON public.payments FOR DELETE TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

DROP POLICY IF EXISTS "Finance read payroll runs" ON public.payroll_runs;
CREATE POLICY "Finance read payroll runs" ON public.payroll_runs FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
);

DROP POLICY IF EXISTS "Admin/finance manage payroll runs" ON public.payroll_runs;
CREATE POLICY "Admin/finance manage payroll runs" ON public.payroll_runs FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
);

DROP POLICY IF EXISTS "Finance read all payslips" ON public.payslips;
CREATE POLICY "Finance read all payslips" ON public.payslips FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
);

DROP POLICY IF EXISTS "Admin/finance manage payslips" ON public.payslips;
CREATE POLICY "Admin/finance manage payslips" ON public.payslips FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'finance'::public.app_role)
);

-- Transport links that depend on students, routes, and stops
DROP POLICY IF EXISTS "Admin read all assignments" ON public.route_assignments;
CREATE POLICY "Admin read all assignments" ON public.route_assignments FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'transport_manager'::public.app_role)
  OR driver_id = auth.uid()
);

DROP POLICY IF EXISTS "Admin manage assignments" ON public.route_assignments;
CREATE POLICY "Admin manage assignments" ON public.route_assignments FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'transport_manager'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'transport_manager'::public.app_role)
);

DROP POLICY IF EXISTS "Read student stop assignments" ON public.student_stop_assignments;
CREATE POLICY "Read student stop assignments" ON public.student_stop_assignments FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'transport_manager'::public.app_role)
  OR public.is_parent_of(auth.uid(), student_id)
);

DROP POLICY IF EXISTS "Admin manage student stop assignments" ON public.student_stop_assignments;
CREATE POLICY "Admin manage student stop assignments" ON public.student_stop_assignments FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'transport_manager'::public.app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'transport_manager'::public.app_role)
);
