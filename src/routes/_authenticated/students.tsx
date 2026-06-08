import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, Card } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { toast } from "sonner";
import { Plus, Search, CreditCard, Pencil, Save, Upload, Download } from "lucide-react";

export const Route = createFileRoute("/_authenticated/students")({
  component: StudentsPage,
  head: () => ({ meta: [{ title: "Students — Milimani Hillcrest" }] }),
});

type StudentRow = {
  id: string;
  admission_no: string;
  first_name: string;
  last_name: string;
  class_id: string | null;
  boarding: boolean;
  lunch: boolean;
  parent_name: string | null;
  parent_phone: string | null;
  status: string;
  classes: { id: string; name: string; grade_level: string; stream: string | null } | null;
  invoices: { balance: number | null; status: string | null }[];
};

function StudentsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("active");
  const [streamFilter, setStreamFilter] = useState<string>("all");

  const classesQ = useQuery({
    queryKey: ["classes-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("classes")
        .select("id, name, grade_level, stream")
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const studentsQ = useQuery({
    queryKey: ["students-full"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select(
          "id, admission_no, first_name, last_name, class_id, boarding, lunch, parent_name, parent_phone, status, classes(id,name,grade_level,stream), invoices(balance,status)"
        )
        .order("admission_no");
      if (error) throw error;
      return (data ?? []) as unknown as StudentRow[];
    },
  });

  const filtered = useMemo(() => {
    const s = search.toLowerCase().trim();
    return (studentsQ.data ?? []).filter((st) => {
      if (statusFilter !== "all" && (st.status ?? "active") !== statusFilter) return false;
      if (streamFilter !== "all" && st.class_id !== streamFilter) return false;
      if (!s) return true;
      return (
        st.admission_no.toLowerCase().includes(s) ||
        `${st.first_name} ${st.last_name}`.toLowerCase().includes(s) ||
        (st.parent_name ?? "").toLowerCase().includes(s)
      );
    });
  }, [studentsQ.data, search, statusFilter, streamFilter]);

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("students")
        .update({ status, active: status === "active" })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Updated");
      qc.invalidateQueries({ queryKey: ["students-full"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const exportCsv = () => {
    const rows = filtered.map((s) => {
      const totalBalance = (s.invoices ?? []).reduce((sum, i) => sum + Number(i.balance ?? 0), 0);
      return [
        s.admission_no,
        s.first_name,
        s.last_name,
        s.classes?.grade_level ?? "",
        s.classes?.name ?? "",
        s.boarding ? "Boarding" : "Day",
        s.lunch ? "School lunch" : "No lunch",
        s.parent_name ?? "",
        s.parent_phone ?? "",
        s.status ?? "active",
        totalBalance,
      ];
    });
    const csv = buildCsv([
      ["Admission No", "First Name", "Last Name", "Grade", "Class / Stream", "Boarding", "Lunch", "Parent / Guardian", "Parent Phone", "Status", "Fee Balance"],
      ...rows,
    ]);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `students-${statusFilter}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader
        title="Students"
        description={`${filtered.length} pupils · filtered results update as you search`}
        actions={
          <>
            <div className="relative">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9 w-64"
                placeholder="Search pupils…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <ImportStudentsDialog
              classes={classesQ.data ?? []}
              onImported={() => qc.invalidateQueries({ queryKey: ["students-full"] })}
            />
            <Button variant="outline" onClick={exportCsv}>
              <Download className="size-4 mr-1" /> Export CSV
            </Button>
            <EnrollStudentDialog
              classes={classesQ.data ?? []}
              onCreated={() => qc.invalidateQueries({ queryKey: ["students-full"] })}
            />
          </>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-border">
          <h2 className="font-semibold text-foreground">All Students</h2>
          <div className="flex items-center gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
                <SelectItem value="transferred">Transferred</SelectItem>
                <SelectItem value="withdrawn">Withdrawn</SelectItem>
              </SelectContent>
            </Select>
            <Select value={streamFilter} onValueChange={setStreamFilter}>
              <SelectTrigger className="w-40"><SelectValue placeholder="All streams" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All streams</SelectItem>
                {classesQ.data?.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
              <tr>
                <th className="px-6 py-3">Student</th>
                <th className="px-6 py-3">Adm No.</th>
                <th className="px-6 py-3">Class</th>
                <th className="px-6 py-3">Fees</th>
                <th className="px-6 py-3">Parent/Guardian</th>
                <th className="px-6 py-3">Fee Balance</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {studentsQ.isLoading && (
                <tr><td colSpan={8} className="px-6 py-8 text-center text-muted-foreground">Loading…</td></tr>
              )}
              {!studentsQ.isLoading && filtered.length === 0 && (
                <tr><td colSpan={8} className="px-6 py-8 text-center text-muted-foreground">No students found.</td></tr>
              )}
              {filtered.map((s) => {
                const initials = `${s.first_name[0] ?? ""}${s.last_name[0] ?? ""}`.toUpperCase();
                const feeProgramme = `${s.boarding ? "Boarding" : "Day"} · ${s.lunch ? "Lunch" : "No lunch"}`;
                const totalBalance = (s.invoices ?? []).reduce((sum, i) => sum + Number(i.balance ?? 0), 0);
                const hasInvoice = (s.invoices ?? []).length > 0;
                const status = s.status ?? "active";
                return (
                  <tr key={s.id} className="hover:bg-secondary/30">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="size-8 rounded-md bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">
                          {initials}
                        </div>
                        <span className="font-medium text-foreground">{s.first_name} {s.last_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-muted-foreground">{s.admission_no}</td>
                    <td className="px-6 py-4 text-muted-foreground">{s.classes?.name ?? "—"}</td>
                    <td className="px-6 py-4 text-muted-foreground">{feeProgramme}</td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {s.parent_name ? (
                        <span>
                          {s.parent_name}
                          {s.parent_phone && <span className="text-foreground/60"> · {s.parent_phone}</span>}
                        </span>
                      ) : "—"}
                    </td>
                    <td className="px-6 py-4">
                      {!hasInvoice ? (
                        <span className="text-muted-foreground text-xs">No invoice</span>
                      ) : totalBalance <= 0 ? (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-600">Paid</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-600">
                          KSh {totalBalance.toLocaleString()}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={status} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1">
                        <Button size="icon" variant="outline" className="size-8" title="Fees">
                          <CreditCard className="size-4" />
                        </Button>
                        <EditStudentDialog
                          student={s}
                          classes={classesQ.data ?? []}
                          onSaved={() => qc.invalidateQueries({ queryKey: ["students-full"] })}
                        />
                        {status !== "active" ? (
                          <Button size="sm" variant="outline"
                            onClick={() => setStatus.mutate({ id: s.id, status: "active" })}>
                            Reactivate
                          </Button>
                        ) : (
                          <>
                            <Button size="sm" variant="outline"
                              onClick={() => setStatus.mutate({ id: s.id, status: "suspended" })}>
                              Suspend
                            </Button>
                            <Button size="sm" variant="outline"
                              onClick={() => {
                                if (confirm(`Mark ${s.first_name} ${s.last_name} as transferred? Their historical records will be kept.`)) {
                                  setStatus.mutate({ id: s.id, status: "transferred" });
                                }
                              }}>
                              Transfer out
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-600",
    suspended: "bg-amber-50 text-amber-600",
    transferred: "bg-sky-50 text-sky-700",
    withdrawn: "bg-secondary text-muted-foreground",
  };
  const label = status[0].toUpperCase() + status.slice(1);
  return (
    <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${styles[status] ?? styles.withdrawn}`}>
      {label}
    </span>
  );
}

type ClassRow = { id: string; name: string; grade_level: string; stream: string | null };

type StudentForm = {
  first_name: string;
  last_name: string;
  date_of_birth: string;
  admission_year: string;
  gender: string;
  boarding: boolean;
  lunch: boolean;
  grade_level: string;
  class_id: string;
  parent_name: string;
  parent_phone: string;
  parent_email: string;
  home_address: string;
};

const emptyForm: StudentForm = {
  first_name: "", last_name: "", date_of_birth: "", admission_year: "", gender: "",
  boarding: false, lunch: false,
  grade_level: "", class_id: "",
  parent_name: "", parent_phone: "", parent_email: "", home_address: "",
};

function admissionNo(year: number, seq: number) {
  return `JEC/${year}/${String(seq).padStart(3, "0")}`;
}

function normaliseAdmissionYear(value?: string) {
  const year = Number.parseInt(String(value || ""), 10);
  if (Number.isFinite(year) && year >= 2000 && year <= 2100) return year;
  return new Date().getFullYear();
}

function admissionYearForGrade(gradeLevel?: string, fallback?: string) {
  const grade = String(gradeLevel || "").trim().toLowerCase().replace(/[\s_-]+/g, " ");
  if (
    grade === "pg" ||
    grade.includes("play group") ||
    grade.includes("playgroup") ||
    grade.includes("pp1") ||
    grade.includes("pp 1") ||
    grade.includes("pp2") ||
    grade.includes("pp 2") ||
    grade.includes("pre primary") ||
    grade.includes("pre-primary")
  ) {
    return 2026;
  }
  const gradeNo = Number.parseInt(grade.match(/\d+/)?.[0] ?? "", 10);
  if (Number.isFinite(gradeNo)) {
    if (gradeNo >= 5 && gradeNo <= 8) return 2023;
    if (gradeNo >= 3 && gradeNo <= 4) return 2024;
    if (gradeNo >= 1 && gradeNo <= 2) return 2025;
  }
  return normaliseAdmissionYear(fallback);
}

async function nextAdmissionSequence(year = new Date().getFullYear()) {
  const prefix = `JEC/${year}/`;
  const { data, error } = await supabase
    .from("students")
    .select("admission_no")
    .like("admission_no", `${prefix}%`);
  if (error) throw error;
  const max = (data ?? []).reduce((highest, row: any) => {
    const tail = String(row.admission_no ?? "").slice(prefix.length);
    const n = Number.parseInt(tail, 10);
    return Number.isFinite(n) ? Math.max(highest, n) : highest;
  }, 0);
  return max + 1;
}

function StudentFormFields({ form, setForm, classes }: {
  form: StudentForm;
  setForm: (f: StudentForm) => void;
  classes: ClassRow[];
}) {
  const grades = useMemo(
    () => Array.from(new Set(classes.map((c) => c.grade_level))).sort(),
    [classes]
  );
  const streamsForGrade = useMemo(
    () => classes.filter((c) => c.grade_level === form.grade_level),
    [classes, form.grade_level]
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div><Label>First Name</Label><Input placeholder="e.g. John" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></div>
        <div><Label>Last Name</Label><Input placeholder="e.g. Mwangi" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Date of Birth</Label>
          <Input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} />
        </div>
        <div>
          <Label>Admission Year Override</Label>
          <Input
            type="number"
            inputMode="numeric"
            min="2000"
            max="2100"
            value={form.admission_year}
            onChange={(e) => setForm({ ...form, admission_year: e.target.value })}
            placeholder="Auto by grade"
          />
          <p className="text-[11px] text-muted-foreground mt-1">Leave blank to use the JEC grade-year rule.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Gender</Label>
          <Select value={form.gender} onValueChange={(v) => setForm({ ...form, gender: v })}>
            <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <Label>Fee programme</Label>
        <ToggleGroup
          type="multiple"
          variant="outline"
          className="justify-start mt-1"
          value={[form.boarding ? "boarding" : "", form.lunch ? "lunch" : ""].filter(Boolean)}
          onValueChange={(values) => setForm({ ...form, boarding: values.includes("boarding"), lunch: values.includes("lunch") })}
        >
          <ToggleGroupItem value="boarding">Boarding</ToggleGroupItem>
          <ToggleGroupItem value="lunch">School lunch</ToggleGroupItem>
        </ToggleGroup>
        <p className="text-xs text-muted-foreground mt-1">Used with fee structure (day vs boarding vs optional lunch).</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Grade</Label>
          <Select value={form.grade_level} onValueChange={(v) => setForm({ ...form, grade_level: v, class_id: "" })}>
            <SelectTrigger><SelectValue placeholder="Select Grade" /></SelectTrigger>
            <SelectContent>
              {grades.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Stream / Class</Label>
          <Select value={form.class_id} onValueChange={(v) => setForm({ ...form, class_id: v })} disabled={!form.grade_level}>
            <SelectTrigger><SelectValue placeholder={form.grade_level ? "Select stream" : "Select grade first"} /></SelectTrigger>
            <SelectContent>
              {streamsForGrade.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div><Label>Parent/Guardian Name</Label><Input placeholder="Full name" value={form.parent_name} onChange={(e) => setForm({ ...form, parent_name: e.target.value })} /></div>
        <div><Label>Parent Phone</Label><Input placeholder="07XX XXX XXX" value={form.parent_phone} onChange={(e) => setForm({ ...form, parent_phone: e.target.value })} /></div>
      </div>

      <div>
        <Label>Parent Email (optional)</Label>
        <Input type="email" placeholder="parent@email.com" value={form.parent_email} onChange={(e) => setForm({ ...form, parent_email: e.target.value })} />
      </div>

      <div>
        <Label>Home Address</Label>
        <Input placeholder="Area / Town" value={form.home_address} onChange={(e) => setForm({ ...form, home_address: e.target.value })} />
      </div>
    </div>
  );
}

function EnrollStudentDialog({ classes, onCreated }: { classes: ClassRow[]; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<StudentForm>(emptyForm);

  const m = useMutation({
    mutationFn: async () => {
      const year = admissionYearForGrade(form.grade_level, form.admission_year);
      const admission_no = admissionNo(year, await nextAdmissionSequence(year));
      const { error } = await supabase.from("students").insert({
        admission_no,
        first_name: form.first_name,
        last_name: form.last_name,
        date_of_birth: form.date_of_birth || null,
        gender: (form.gender || null) as never,
        class_id: form.class_id || null,
        boarding: form.boarding,
        lunch: form.lunch,
        parent_name: form.parent_name || null,
        parent_phone: form.parent_phone || null,
        parent_email: form.parent_email || null,
        home_address: form.home_address || null,
        status: "active",
        active: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Student enrolled");
      setOpen(false);
      setForm(emptyForm);
      onCreated();
    },
    onError: (e: Error) => toast.error(e.message ?? "Failed to enroll"),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="size-4 mr-1" /> Enroll Student</Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Enroll New Student</DialogTitle></DialogHeader>
        <StudentFormFields form={form} setForm={setForm} classes={classes} />
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={() => m.mutate()} disabled={!form.first_name || !form.last_name || m.isPending}>
            <Save className="size-4 mr-1" />
            {m.isPending ? "Saving…" : "Enroll Student"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditStudentDialog({ student, classes, onSaved }: {
  student: StudentRow;
  classes: ClassRow[];
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<StudentForm>(() => ({
    first_name: student.first_name,
    last_name: student.last_name,
    date_of_birth: "",
    admission_year: String(new Date().getFullYear()),
    gender: "",
    boarding: student.boarding,
    lunch: student.lunch,
    grade_level: student.classes?.grade_level ?? "",
    class_id: student.class_id ?? "",
    parent_name: student.parent_name ?? "",
    parent_phone: student.parent_phone ?? "",
    parent_email: "",
    home_address: "",
  }));

  const m = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("students").update({
        first_name: form.first_name,
        last_name: form.last_name,
        date_of_birth: form.date_of_birth || null,
        gender: (form.gender || null) as never,
        class_id: form.class_id || null,
        boarding: form.boarding,
        lunch: form.lunch,
        parent_name: form.parent_name || null,
        parent_phone: form.parent_phone || null,
        parent_email: form.parent_email || null,
        home_address: form.home_address || null,
      }).eq("id", student.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Saved");
      setOpen(false);
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="icon" variant="outline" className="size-8" title="Edit">
          <Pencil className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Edit Student</DialogTitle></DialogHeader>
        <StudentFormFields form={form} setForm={setForm} classes={classes} />
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={() => m.mutate()} disabled={m.isPending}>
            <Save className="size-4 mr-1" />
            {m.isPending ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const TEMPLATE_HEADERS = [
  "admission_no",
  "full_name",
  "first_name",
  "last_name",
  "date_of_birth",
  "admission_year",
  "gender",
  "grade_level",
  "stream",
  "boarding",
  "lunch",
  "parent_name",
  "parent_phone",
  "parent_email",
  "home_address",
  "opening_balance",
];

const TEMPLATE_SAMPLES = [
  ["", "John Mwangi", "John", "Mwangi", "2015-04-12", "", "male", "Grade 4", "Blue", "false", "true", "Jane Mwangi", "0712345678", "jane@example.com", "Nakuru", "12500"],
  ["JEC/2024/001", "Aisha Otieno", "Aisha", "Otieno", "2016-09-03", "", "female", "Grade 3", "Red", "false", "false", "", "", "", "", "0"],
  ["", "Liam Kamau", "", "", "2018-01-22", "", "male", "PP2", "", "false", "true", "", "", "", "", "3200"],
];

function buildCsv(rows: string[][]) {
  const esc = (v: string) => {
    if (v == null) return "";
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(esc).join(",")).join("\n");
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let cell = "";
  let inQ = false;
  const t = text.replace(/\r\n?/g, "\n");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inQ) {
      if (c === '"') {
        if (t[i + 1] === '"') { cell += '"'; i++; } else { inQ = false; }
      } else cell += c;
    } else {
      if (c === '"') inQ = true;
      else if (c === ",") { cur.push(cell); cell = ""; }
      else if (c === "\n") { cur.push(cell); rows.push(cur); cur = []; cell = ""; }
      else cell += c;
    }
  }
  if (cell.length > 0 || cur.length > 0) { cur.push(cell); rows.push(cur); }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

function toBool(v: string) {
  const s = (v ?? "").trim().toLowerCase();
  return s === "true" || s === "yes" || s === "y" || s === "1";
}

function studentNames(row: Record<string, string>) {
  const first = (row.first_name ?? "").trim();
  const last = (row.last_name ?? "").trim();
  if (first || last) return { first_name: first, last_name: last || "-" };
  const parts = (row.full_name || row.name || row.student_name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first_name: "", last_name: "" };
  if (parts.length === 1) return { first_name: parts[0], last_name: "-" };
  return { first_name: parts[0], last_name: parts.slice(1).join(" ") };
}

function moneyValue(value?: string) {
  const cleaned = String(value || "").replace(/[^\d.-]/g, "");
  const amount = Number(cleaned);
  return Number.isFinite(amount) ? Math.max(0, amount) : 0;
}

function hasValue(row: Record<string, string>, key: string) {
  return Object.prototype.hasOwnProperty.call(row, key) && String(row[key] ?? "").trim() !== "";
}

function hasColumn(row: Record<string, string>, key: string) {
  return Object.prototype.hasOwnProperty.call(row, key);
}

function ImportStudentsDialog({ classes, onImported }: { classes: ClassRow[]; onImported: () => void }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Record<string, string>[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [admissionPreview, setAdmissionPreview] = useState("");

  const downloadTemplate = () => {
    const csv = buildCsv([TEMPLATE_HEADERS, ...TEMPLATE_SAMPLES]);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "students_import_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFile = async (f: File) => {
    setFile(f);
    setErrors([]);
    const text = await f.text();
    const rows = parseCsv(text);
    if (rows.length < 2) { setErrors(["File appears empty."]); setPreview([]); return; }
    const headers = rows[0].map((h) => h.trim().toLowerCase());
    const objs = rows.slice(1).map((r) => {
      const o: Record<string, string> = {};
      headers.forEach((h, i) => { o[h] = (r[i] ?? "").trim(); });
      return o;
    });
    setPreview(objs);
    const countsByYear = objs.reduce((map, row) => {
      if ((row.admission_no ?? "").trim()) return map;
      const names = studentNames(row);
      if (!names.first_name || !names.last_name) return map;
      const year = admissionYearForGrade(row.grade_level, row.admission_year);
      map.set(year, (map.get(year) ?? 0) + 1);
      return map;
    }, new Map<number, number>());
    if (countsByYear.size > 0) {
      try {
        const ranges = await Promise.all([...countsByYear.entries()].map(async ([year, count]) => {
          const start = await nextAdmissionSequence(year);
          const end = start + count - 1;
          return `${admissionNo(year, start)} to ${admissionNo(year, end)}`;
        }));
        setAdmissionPreview(ranges.join(" · "));
      } catch {
        setAdmissionPreview("");
      }
    } else {
      setAdmissionPreview("");
    }
  };

  const m = useMutation({
    mutationFn: async () => {
      const providedAdmissions = preview
        .map((row) => (row.admission_no ?? "").trim())
        .filter(Boolean);
      const existingRes = providedAdmissions.length
        ? await supabase
          .from("students")
          .select("id, admission_no")
          .in("admission_no", providedAdmissions)
        : { data: [] as any[], error: null };
      if (existingRes.error) throw existingRes.error;
      const existingByAdmission = new Map((existingRes.data ?? []).map((row: any) => [row.admission_no, row.id]));
      const years = Array.from(new Set(
        preview
          .filter((row) => !existingByAdmission.has((row.admission_no ?? "").trim()))
          .map((row) => admissionYearForGrade(row.grade_level, row.admission_year))
      ));
      const seqByYear = new Map<number, number>();
      await Promise.all(years.map(async (year) => {
        seqByYear.set(year, (await nextAdmissionSequence(year)) - 1);
      }));
      const errs: string[] = [];
      const sourceRows: Array<Record<string, string> & { admission_no: string; opening_balance: number }> = [];
      const updates: Array<{ id: string; payload: Record<string, unknown> }> = [];
      const inserts = preview.map((row, idx) => {
        const names = studentNames(row);
        if (!names.first_name || !names.last_name) {
          errs.push(`Row ${idx + 2}: full_name or first_name required`);
          return null;
        }
        let class_id: string | null = null;
        if (row.grade_level) {
          const matches = classes.filter((c) => c.grade_level.toLowerCase() === row.grade_level.toLowerCase());
          const found = row.stream
            ? matches.find((c) => (c.stream ?? "").toLowerCase() === row.stream.toLowerCase()) ?? matches[0]
            : matches[0];
          if (!found) {
            errs.push(`Row ${idx + 2}: no class found for "${row.grade_level}${row.stream ? " / " + row.stream : ""}"`);
            return null;
          }
          class_id = found.id;
        }
        const year = admissionYearForGrade(row.grade_level, row.admission_year);
        const providedAdmission = (row.admission_no ?? "").trim();
        const existingId = existingByAdmission.get(providedAdmission);
        const seq = existingId ? 0 : (seqByYear.get(year) ?? 0) + 1;
        if (!existingId) seqByYear.set(year, seq);
        const admission_no = existingId ? providedAdmission : admissionNo(year, seq);
        const opening_balance = moneyValue(row.opening_balance || row.balance || row.fee_balance || row.total_balance);
        const gender = ["male", "female", "other"].includes((row.gender ?? "").toLowerCase())
          ? row.gender.toLowerCase()
          : null;
        sourceRows.push({ ...row, admission_no, opening_balance });
        if (existingId) {
          const payload: Record<string, unknown> = {
            first_name: names.first_name,
            last_name: names.last_name,
          };
          if (hasValue(row, "date_of_birth")) payload.date_of_birth = row.date_of_birth;
          if (gender) payload.gender = gender as never;
          if (hasValue(row, "grade_level")) payload.class_id = class_id;
          if (hasColumn(row, "boarding") && row.boarding.trim() !== "") payload.boarding = toBool(row.boarding);
          if (hasColumn(row, "lunch") && row.lunch.trim() !== "") payload.lunch = toBool(row.lunch);
          if (hasValue(row, "parent_name")) payload.parent_name = row.parent_name;
          if (hasValue(row, "parent_phone")) payload.parent_phone = row.parent_phone;
          if (hasValue(row, "parent_email")) payload.parent_email = row.parent_email;
          if (hasValue(row, "home_address")) payload.home_address = row.home_address;
          updates.push({ id: existingId, payload });
          return null;
        }
        const payload = {
          first_name: names.first_name,
          last_name: names.last_name,
          date_of_birth: row.date_of_birth || null,
          gender: gender as never,
          class_id,
          boarding: toBool(row.boarding),
          lunch: toBool(row.lunch),
          parent_name: row.parent_name || null,
          parent_phone: row.parent_phone || null,
          parent_email: row.parent_email || null,
          home_address: row.home_address || null,
          status: "active",
          active: true,
        };
        return {
          admission_no,
          ...payload,
        };
      }).filter(Boolean) as Array<Record<string, unknown>>;

      if (errs.length) setErrors(errs);
      if (inserts.length === 0 && updates.length === 0) throw new Error("No valid rows to import or update");

      const inserted: Array<{ id: string; admission_no: string }> = [];
      if (inserts.length > 0) {
        const insertRes = await supabase
          .from("students")
          .insert(inserts as never)
          .select("id, admission_no");
        if (insertRes.error) throw insertRes.error;
        inserted.push(...(insertRes.data ?? []));
      }
      for (const update of updates) {
        const updateRes = await supabase
          .from("students")
          .update(update.payload)
          .eq("id", update.id);
        if (updateRes.error) throw updateRes.error;
      }
      const balanceRows = sourceRows.filter((row) => row.opening_balance > 0);
      if (balanceRows.length > 0) {
        const termRes = await supabase
          .from("terms")
          .select("id")
          .eq("is_current", true)
          .maybeSingle();
        if (termRes.error) throw termRes.error;
        if (!termRes.data?.id) throw new Error("Set a current academic term before importing opening balances.");
        const idByAdmission = new Map([
          ...(inserted ?? []).map((row: any) => [row.admission_no, row.id] as const),
          ...[...existingByAdmission.entries()].map(([admissionNo, id]) => [admissionNo, id] as const),
        ]);
        const invoiceInputs = balanceRows
          .map((row) => {
            const studentId = idByAdmission.get(row.admission_no);
            if (!studentId) return null;
            return {
              student_id: studentId,
              term_id: termRes.data.id,
              total_amount: row.opening_balance,
              balance: row.opening_balance,
              status: "pending",
              notes: "Opening balance / brought forward",
            };
          })
          .filter(Boolean);
        if (invoiceInputs.length > 0) {
          const studentIds = invoiceInputs.map((i: any) => i.student_id);
          const existingInvoices = await supabase
            .from("invoices")
            .select("id, student_id")
            .eq("term_id", termRes.data.id)
            .eq("notes", "Opening balance / brought forward")
            .in("student_id", studentIds);
          if (existingInvoices.error) throw existingInvoices.error;
          const invoiceByStudent = new Map((existingInvoices.data ?? []).map((i: any) => [i.student_id, i.id]));
          const newInvoices = [];
          for (const invoice of invoiceInputs as any[]) {
            const invoiceId = invoiceByStudent.get(invoice.student_id);
            if (invoiceId) {
              const updateRes = await supabase
                .from("invoices")
                .update({
                  total_amount: invoice.total_amount,
                  balance: invoice.balance,
                  status: invoice.status,
                })
                .eq("id", invoiceId);
              if (updateRes.error) throw updateRes.error;
            } else {
              newInvoices.push(invoice);
            }
          }
          if (newInvoices.length > 0) {
            const invoiceRes = await supabase.from("invoices").insert(newInvoices as never);
            if (invoiceRes.error) throw invoiceRes.error;
          }
        }
      }
      return { inserted: inserts.length, updated: updates.length };
    },
    onSuccess: (result) => {
      toast.success(`Imported ${result.inserted} and updated ${result.updated} student${result.updated === 1 ? "" : "s"}`);
      setOpen(false);
      setFile(null);
      setPreview([]);
      setErrors([]);
      setAdmissionPreview("");
      onImported();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline"><Upload className="size-4 mr-1" /> Import CSV</Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Bulk import students</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="rounded-md border border-border p-4 bg-secondary/30">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-medium text-sm">Step 1 — Download the template</p>
                <p className="text-xs text-muted-foreground">CSV with required columns and 3 example rows.</p>
              </div>
              <Button variant="outline" size="sm" onClick={downloadTemplate}>
                <Download className="size-4 mr-1" /> Template
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">
              Columns: {TEMPLATE_HEADERS.join(", ")}. <br />
              <strong>full_name</strong> can be used when first and last names are not separated.
              <strong> admission_year</strong> is optional; leave it blank to use the JEC rule:
              Grade 5-8 = 2023, Grade 3-4 = 2024, Grade 1-2 = 2025, PG/PP1/PP2 = 2026.
              <strong> opening_balance</strong> creates one brought-forward invoice.
              <strong>grade_level</strong> must match a class grade (e.g. "Grade 4", "PP2", "Play Group").
              <strong> stream</strong> is optional — first match in the grade is used when blank.
              <strong> boarding/lunch</strong>: true/false. Admission numbers are auto-generated.
            </p>
          </div>

          <div>
            <Label>Step 2 — Upload completed CSV</Label>
            <Input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
            />
          </div>

          {preview.length > 0 && (
            <div className="rounded-md border border-border">
              <div className="px-3 py-2 border-b border-border text-xs font-medium">
                Preview — {preview.length} row{preview.length === 1 ? "" : "s"}
              </div>
              {admissionPreview && (
                <div className="px-3 py-2 border-b border-border bg-primary/5 text-xs text-primary">
                  New students will receive admission numbers: {admissionPreview}
                </div>
              )}
              <div className="max-h-64 overflow-auto">
                <table className="w-full text-xs">
                  <thead className="bg-secondary/40 text-[10px] uppercase">
                    <tr>
                      <th className="px-2 py-1 text-left">Adm No.</th>
                      <th className="px-2 py-1 text-left">Name</th>
                      <th className="px-2 py-1 text-left">Grade/Stream</th>
                      <th className="px-2 py-1 text-left">Opening Balance</th>
                      <th className="px-2 py-1 text-left">Parent</th>
                      <th className="px-2 py-1 text-left">Phone</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.slice(0, 50).map((r, i) => {
                      const names = studentNames(r);
                      const openingBalance = moneyValue(r.opening_balance || r.balance || r.fee_balance || r.total_balance);
                      return (
                        <tr key={i} className="border-t border-border">
                          <td className="px-2 py-1 font-mono text-muted-foreground">{r.admission_no || "Auto"}</td>
                          <td className="px-2 py-1">{names.first_name} {names.last_name}</td>
                          <td className="px-2 py-1 text-muted-foreground">{r.grade_level}{r.stream ? ` / ${r.stream}` : ""}</td>
                          <td className="px-2 py-1 text-muted-foreground">{openingBalance ? `KSh ${openingBalance.toLocaleString()}` : "-"}</td>
                          <td className="px-2 py-1 text-muted-foreground">{r.parent_name}</td>
                          <td className="px-2 py-1 text-muted-foreground">{r.parent_phone}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {errors.length > 0 && (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive space-y-1 max-h-32 overflow-auto">
              {errors.map((e, i) => <div key={i}>• {e}</div>)}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={() => m.mutate()} disabled={preview.length === 0 || m.isPending}>
            <Upload className="size-4 mr-1" />
            {m.isPending ? "Importing…" : `Import ${preview.length || ""}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
