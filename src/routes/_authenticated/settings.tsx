import { createFileRoute } from "@tanstack/react-router";
import { createServerFn, useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, Card } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { SchoolLogo } from "@/components/SchoolLogo";
import { Upload, Save, Plus, Trash2, ShieldCheck } from "lucide-react";
import type { AppRole } from "@/hooks/useAuth";

export const Route = createFileRoute("/_authenticated/settings")({
  component: SettingsPage,
  head: () => ({ meta: [{ title: "Settings — JEC" }] }),
});

const LEAVE_TYPES = ["annual", "sick", "compassionate", "maternity", "paternity", "study", "unpaid"] as const;
const ROLE_OPTIONS: Array<{
  value: AppRole;
  label: string;
  group: string;
  description: string;
}> = [
  { value: "super_admin", label: "Admin", group: "System", description: "Full system access, including role governance." },
  { value: "admin", label: "Admin", group: "System", description: "Runs daily school administration and core setup." },
  { value: "head_teacher", label: "Head Teacher", group: "Academic", description: "Academic oversight, timetable, classes, and reports." },
  { value: "teacher", label: "Teacher", group: "Academic", description: "Teaching dashboard, subjects, classes, marks, and attendance." },
  { value: "student", label: "Student", group: "Academic", description: "Learner portal access for own academic information." },
  { value: "parent", label: "Parent", group: "Community", description: "Parent portal for children, fees, attendance, transport, and notices." },
  { value: "transport_manager", label: "Transport Manager", group: "Operations", description: "Manages routes, stops, vehicles, and transport operations." },
  { value: "driver", label: "Driver", group: "Operations", description: "Driver route assignment and live location broadcasting." },
  { value: "security_manager", label: "Security Manager", group: "Operations", description: "Security desk, gate operations, and incident oversight." },
  { value: "hr", label: "HR", group: "Staff", description: "Staff records, leave policies, leave requests, and payroll support." },
  { value: "finance", label: "Finance", group: "Staff", description: "Fees, payments, ledgers, payroll, and accounts." },
  { value: "subordinate_staff", label: "Subordinate Staff", group: "Staff", description: "Support staff access for assigned self-service workflows." },
];
const ALL_ROLES = ROLE_OPTIONS.map((role) => role.value);
const roleLabel = (role: string) => ROLE_OPTIONS.find((r) => r.value === role)?.label ?? role;
const roleDescription = (role: string) => ROLE_OPTIONS.find((r) => r.value === role)?.description ?? "";
const APP_LOGIN_URL = "https://jms.jaydeneducationalcentre.sc.ke/auth";

async function sendAccountInviteEmail(user: { fullName: string; email: string; password: string; roles: AppRole[] }) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("You must be signed in to send login email.");

  const roleNames = user.roles.map(roleLabel).join(", ");
  const text = [
    `Dear ${user.fullName},`,
    "",
    "Your Jayden Educational Centre portal account has been created.",
    "",
    `Login URL: ${APP_LOGIN_URL}`,
    `Email: ${user.email}`,
    `Temporary password: ${user.password}`,
    `Access role(s): ${roleNames}`,
    "",
    "Please sign in using the details above. Keep this password private.",
    "",
    "Jayden Educational Centre",
  ].join("\n");
  const html = `
    <div style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.5">
      <p>Dear ${user.fullName},</p>
      <p>Your <strong>Jayden Educational Centre</strong> portal account has been created.</p>
      <table style="border-collapse:collapse;margin:16px 0;min-width:300px">
        <tr><td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;color:#64748b">Email</td><td style="padding:6px 12px;border-bottom:1px solid #e5e7eb"><strong>${user.email}</strong></td></tr>
        <tr><td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;color:#64748b">Temporary password</td><td style="padding:6px 12px;border-bottom:1px solid #e5e7eb"><strong>${user.password}</strong></td></tr>
        <tr><td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;color:#64748b">Role(s)</td><td style="padding:6px 12px;border-bottom:1px solid #e5e7eb">${roleNames}</td></tr>
      </table>
      <p><a href="${APP_LOGIN_URL}" style="display:inline-block;background:#1e3a8a;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px">Open portal login</a></p>
      <p style="color:#64748b;font-size:13px">Please keep this password private.</p>
      <p>Jayden Educational Centre</p>
    </div>
  `;
  const response = await fetch("/send-email.php", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type: "notification",
      to: user.email,
      subject: "Jayden Educational Centre portal login details",
      text,
      html,
    }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.sent) {
    throw new Error(payload?.error || payload?.reason || "email service unavailable");
  }
}

const createManagedUser = createServerFn({ method: "POST" })
  .inputValidator((data: {
    accessToken: string;
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    roles: AppRole[];
    sourceType?: "staff" | "parent" | "manual";
    sourceId?: string;
  }) => data)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(data.accessToken);
    if (authError || !authData.user) throw new Error("You must be signed in to create users.");

    const { data: roleRows, error: roleError } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", authData.user.id);
    if (roleError) throw roleError;
    const requesterRoles = (roleRows ?? []).map((row: any) => row.role);
    if (!requesterRoles.includes("super_admin") && !requesterRoles.includes("admin")) {
      throw new Error("Only Admin can create users.");
    }

    const email = data.email.trim().toLowerCase();
    const fullName = data.fullName.trim();
    const phone = (data.phone ?? "").trim();
    const roles = [...new Set(data.roles)].filter(Boolean);
    if (!email || !fullName || data.password.length < 8 || roles.length === 0) {
      throw new Error("Name, email, password, and at least one role are required.");
    }
    if (phone) {
      const normalizedPhone = phone.replace(/\D/g, "");
      const { data: existingProfiles, error: profilePhoneError } = await supabaseAdmin
        .from("profiles")
        .select("id, phone");
      if (profilePhoneError) throw profilePhoneError;
      const phoneTaken = (existingProfiles ?? []).some((profile: any) =>
        String(profile.phone ?? "").replace(/\D/g, "") === normalizedPhone
      );
      if (phoneTaken) throw new Error("This phone number is already assigned to another user account.");
    }

    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: fullName, phone },
    });
    if (createError) throw createError;
    const userId = created.user?.id;
    if (!userId) throw new Error("User was not created.");

    await supabaseAdmin
      .from("profiles")
      .upsert({ id: userId, full_name: fullName, phone: phone || null });

    const roleRowsToInsert = roles.map((role) => ({ user_id: userId, role }));
    const { error: insertRolesError } = await supabaseAdmin
      .from("user_roles")
      .upsert(roleRowsToInsert as any, { onConflict: "user_id,role" });
    if (insertRolesError) throw insertRolesError;

    if (data.sourceType === "staff" && data.sourceId) {
      const { error: staffLinkError } = await supabaseAdmin
        .from("staff")
        .update({ user_id: userId })
        .eq("id", data.sourceId);
      if (staffLinkError) throw staffLinkError;
    }

    if (data.sourceType === "parent" && data.sourceId) {
      const { data: student, error: studentError } = await supabaseAdmin
        .from("students")
        .select("id, parent_name, parent_phone, parent_email")
        .eq("id", data.sourceId)
        .maybeSingle();
      if (studentError) throw studentError;
      if (student) {
        let query = supabaseAdmin.from("students").select("id");
        if (student.parent_email) query = query.eq("parent_email", student.parent_email);
        else if (student.parent_phone) query = query.eq("parent_phone", student.parent_phone);
        else query = query.eq("parent_name", student.parent_name);
        const { data: children, error: childrenError } = await query;
        if (childrenError) throw childrenError;
        const links = (children ?? []).map((child: any) => ({
          student_id: child.id,
          parent_id: userId,
          relationship: "parent",
          is_primary: true,
        }));
        if (links.length) {
          const { error: linkError } = await supabaseAdmin
            .from("student_parents")
            .upsert(links as any, { onConflict: "student_id,parent_id" });
          if (linkError) throw linkError;
        }
      }
    }

    return { id: userId };
  });

function SettingsPage() {
  const { roles } = useAuth();
  // Auth is temporarily bypassed in _authenticated.tsx — treat as admin so tabs are fully usable.
  const isAdminSettings = roles.length === 0 || roles.includes("super_admin") || roles.includes("admin");
  const canEdit = isAdminSettings;
  const canEditUsers = isAdminSettings;

  if (!isAdminSettings) {
    return (
      <>
        <PageHeader title="Admin settings" description="School-wide configuration and account creation" />
        <Card className="p-6 text-sm text-muted-foreground">
          Settings are available to Admin accounts only.
        </Card>
      </>
    );
  }


  return (
    <>
      <PageHeader title="Settings" description="School profile, leave policies, users and academic terms" />
      {!canEdit && (
        <Card className="p-4 mb-4 text-sm text-muted-foreground">
          You have read-only access. Admin can edit these settings.
        </Card>
      )}
      <Tabs defaultValue="school">
        <TabsList className="mb-4">
          <TabsTrigger value="school">School profile</TabsTrigger>
          <TabsTrigger value="leave">Leave policies</TabsTrigger>
          <TabsTrigger value="users">Users &amp; roles</TabsTrigger>
          <TabsTrigger value="terms">Academic terms</TabsTrigger>
        </TabsList>
        <TabsContent value="school"><SchoolProfileTab canEdit={canEdit} /></TabsContent>
        <TabsContent value="leave"><LeavePoliciesTab canEdit={canEdit} /></TabsContent>
        <TabsContent value="users"><UsersRolesTab canEdit={canEditUsers} /></TabsContent>
        <TabsContent value="terms"><TermsTab canEdit={canEdit} /></TabsContent>
      </Tabs>
    </>
  );
}

/* =========================== SCHOOL PROFILE =========================== */
function SchoolProfileTab({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<any>({});
  const [uploading, setUploading] = useState(false);

  const settingsQ = useQuery({
    queryKey: ["school-settings"],
    queryFn: async () => (await supabase.from("school_settings").select("*").limit(1).maybeSingle()).data,
  });

  const termsQ = useQuery({
    queryKey: ["terms-list"],
    queryFn: async () =>
      (await supabase.from("terms").select("id, academic_year, term_number").order("academic_year", { ascending: false }).order("term_number")).data ?? [],
  });

  useEffect(() => {
    if (settingsQ.data) setForm(settingsQ.data);
  }, [settingsQ.data]);

  const save = useMutation({
    mutationFn: async () => {
      const { id, created_at, updated_at, ...patch } = form;
      const { error } = await supabase.from("school_settings").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("School settings saved");
      qc.invalidateQueries({ queryKey: ["school-settings"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Failed to save"),
  });

  const onUpload = async (file: File) => {
    if (file.size > 2 * 1024 * 1024) return toast.error("Max 2 MB");
    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `logos/logo-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("school-assets").upload(path, file, { upsert: true });
      if (error) throw error;
      const { data: pub } = supabase.storage.from("school-assets").getPublicUrl(path);
      setForm({ ...form, logo_url: pub.publicUrl });
      toast.success("Logo uploaded — remember to save");
    } catch (e: any) {
      toast.error(e.message ?? "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  if (settingsQ.isLoading) return <Card className="p-6">Loading…</Card>;

  const disabled = !canEdit;

  return (
    <Card className="p-6">
      <h3 className="font-display font-bold mb-1">Branding &amp; contact</h3>
      <p className="text-sm text-muted-foreground mb-5">Logo, name, and contact show on login, sidebars, and receipts.</p>

      <div className="flex items-center gap-4 mb-5">
        <SchoolLogo src={form.logo_url} className="h-20 w-20 rounded border border-border p-1" />
        <div className="flex-1">
          <Label>School logo (PNG, JPG, WebP · max 2 MB)</Label>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={disabled || uploading}
            onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0])}
            className="block w-full text-sm file:mr-3 file:py-2 file:px-3 file:rounded-md file:border-0 file:bg-muted file:text-foreground file:text-sm"
          />
          {uploading && <p className="text-xs text-muted-foreground mt-1">Uploading…</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="School name" full><Input disabled={disabled} value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Tagline"><Input disabled={disabled} value={form.tagline ?? ""} onChange={(e) => setForm({ ...form, tagline: e.target.value })} /></Field>
        <Field label="Motto"><Input disabled={disabled} value={form.motto ?? ""} onChange={(e) => setForm({ ...form, motto: e.target.value })} /></Field>
        <Field label="P.O. Box"><Input disabled={disabled} value={form.p_o_box ?? ""} onChange={(e) => setForm({ ...form, p_o_box: e.target.value })} /></Field>
        <Field label="Town / location"><Input disabled={disabled} value={form.town ?? ""} onChange={(e) => setForm({ ...form, town: e.target.value })} /></Field>
        <Field label="Phone"><Input disabled={disabled} value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        <Field label="Email"><Input disabled={disabled} type="email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="M-Pesa paybill (display only)" full><Input disabled={disabled} value={form.paybill ?? ""} onChange={(e) => setForm({ ...form, paybill: e.target.value })} /></Field>
        <Field label="Bank details" full><Textarea disabled={disabled} rows={3} value={form.bank_details ?? ""} onChange={(e) => setForm({ ...form, bank_details: e.target.value })} /></Field>
        <Field label="Theme colour (hex)"><Input disabled={disabled} value={form.theme_color ?? ""} onChange={(e) => setForm({ ...form, theme_color: e.target.value })} placeholder="#0d5c3d" /></Field>
        <Field label="Current term (for reports & fees)">
          <Select disabled={disabled} value={form.current_term_id ?? ""} onValueChange={(v) => setForm({ ...form, current_term_id: v })}>
            <SelectTrigger><SelectValue placeholder="Select term" /></SelectTrigger>
            <SelectContent>
              {termsQ.data?.map((t: any) => (
                <SelectItem key={t.id} value={t.id}>Term {t.term_number} · {t.academic_year}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Footer text" full><Input disabled={disabled} value={form.footer_text ?? ""} onChange={(e) => setForm({ ...form, footer_text: e.target.value })} /></Field>
      </div>

      <div className="mt-6 flex justify-end">
        <Button onClick={() => save.mutate()} disabled={disabled || save.isPending}>
          <Save className="h-4 w-4 mr-2" /> {save.isPending ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </Card>
  );
}

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={full ? "md:col-span-2" : ""}>
      <Label className="mb-1.5 block">{label}</Label>
      {children}
    </div>
  );
}

/* =========================== LEAVE POLICIES =========================== */
function LeavePoliciesTab({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient();

  const policiesQ = useQuery({
    queryKey: ["leave-policies"],
    queryFn: async () =>
      (await supabase.from("leave_policies").select("*").order("staff_category").order("leave_type")).data ?? [],
  });

  const save = useMutation({
    mutationFn: async (row: any) => {
      const { error } = await supabase
        .from("leave_policies")
        .update({ default_days: row.default_days, carryover_pct: row.carryover_pct, max_carryover_days: row.max_carryover_days })
        .eq("id", row.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Policy updated"); qc.invalidateQueries({ queryKey: ["leave-policies"] }); },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  const grouped = useMemo(() => {
    // map[category][employment_type] = rows
    const map: Record<string, Record<string, any[]>> = {
      teaching:     { permanent: [], contract: [] },
      non_teaching: { permanent: [], contract: [] },
      support:      { permanent: [], contract: [] },
    };
    (policiesQ.data ?? []).forEach((p: any) => {
      const cat = map[p.staff_category];
      if (cat && cat[p.employment_type]) cat[p.employment_type].push(p);
    });
    return map;
  }, [policiesQ.data]);

  return (
    <Card className="p-6">
      <h3 className="font-display font-bold mb-1">Leave entitlements by staff category &amp; employment type</h3>
      <p className="text-sm text-muted-foreground mb-5">
        Defaults per staff per year. Entitlements differ across Teaching, Non-teaching and Support staff,
        and between Permanent and Contract employment. Unused days carry over at the percentage set.
        Leave the days field blank for unlimited (e.g. unpaid leave).
      </p>

      <Tabs defaultValue="teaching">
        <TabsList className="mb-4">
          {STAFF_CATEGORIES.map((c) => (
            <TabsTrigger key={c.key} value={c.key}>{c.label}</TabsTrigger>
          ))}
        </TabsList>
        {STAFF_CATEGORIES.map((c) => (
          <TabsContent key={c.key} value={c.key}>
            <Tabs defaultValue="permanent">
              <TabsList className="mb-3">
                {EMPLOYMENT_TYPES.map((e) => (
                  <TabsTrigger key={e.key} value={e.key}>{e.label}</TabsTrigger>
                ))}
              </TabsList>
              {EMPLOYMENT_TYPES.map((e) => (
                <TabsContent key={e.key} value={e.key}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
                        <tr>
                          <th className="text-left p-3 font-semibold">Leave type</th>
                          <th className="text-left p-3 font-semibold">Default days / year</th>
                          <th className="text-left p-3 font-semibold">Carryover %</th>
                          <th className="text-left p-3 font-semibold">Max carryover days</th>
                          <th className="text-right p-3 font-semibold">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {grouped[c.key][e.key].map((p: any) => (
                          <PolicyRow key={p.id} row={p} canEdit={canEdit} onSave={(r) => save.mutate(r)} />
                        ))}
                        {grouped[c.key][e.key].length === 0 && (
                          <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No policies yet for this combination</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          </TabsContent>
        ))}
      </Tabs>
    </Card>
  );
}

const STAFF_CATEGORIES = [
  { key: "teaching", label: "Teaching Staff" },
  { key: "non_teaching", label: "Non-Teaching Staff" },
  { key: "support", label: "Support Staff" },
] as const;

const EMPLOYMENT_TYPES = [
  { key: "permanent", label: "Permanent" },
  { key: "contract", label: "Contract" },
] as const;


function PolicyRow({ row, canEdit, onSave }: { row: any; canEdit: boolean; onSave: (r: any) => void }) {
  const [local, setLocal] = useState(row);
  useEffect(() => setLocal(row), [row]);
  const dirty = JSON.stringify(local) !== JSON.stringify(row);
  return (
    <tr>
      <td className="p-3 capitalize font-medium">{row.leave_type}</td>
      <td className="p-3">
        <Input className="h-9 w-28" type="number" disabled={!canEdit} value={local.default_days ?? ""} onChange={(e) => setLocal({ ...local, default_days: e.target.value === "" ? null : Number(e.target.value) })} placeholder="∞" />
      </td>
      <td className="p-3">
        <Input className="h-9 w-24" type="number" disabled={!canEdit} value={local.carryover_pct ?? 0} onChange={(e) => setLocal({ ...local, carryover_pct: Number(e.target.value) })} />
      </td>
      <td className="p-3">
        <Input className="h-9 w-24" type="number" disabled={!canEdit} value={local.max_carryover_days ?? ""} onChange={(e) => setLocal({ ...local, max_carryover_days: e.target.value === "" ? null : Number(e.target.value) })} placeholder="—" />
      </td>
      <td className="p-3 text-right">
        <Button size="sm" variant="outline" disabled={!canEdit || !dirty} onClick={() => onSave(local)}>Save</Button>
      </td>
    </tr>
  );
}

/* =========================== USERS & ROLES =========================== */
type AccountSource = {
  key: string;
  sourceType: "staff" | "parent";
  sourceId: string;
  label: string;
  detail: string;
  fullName: string;
  email: string;
  phone: string;
  roles: AppRole[];
};

function staffRoleToAppRoles(staff: any, roleLabels: string[] = []): AppRole[] {
  const labels = [staff.designation, staff.staff_category, ...roleLabels].filter(Boolean).join(" ").toLowerCase();
  const roles = new Set<AppRole>();
  if (labels.includes("teacher")) roles.add("teacher");
  if (labels.includes("head")) roles.add("head_teacher");
  if (labels.includes("account") || labels.includes("finance")) roles.add("finance");
  if (labels.includes("transport")) roles.add("transport_manager");
  if (labels.includes("driver")) roles.add("driver");
  if (labels.includes("security")) roles.add("security_manager");
  if (labels.includes("hr")) roles.add("hr");
  if (labels.includes("clean") || labels.includes("cook") || labels.includes("ground") || labels.includes("store") || labels.includes("support")) {
    roles.add("subordinate_staff");
  }
  if (roles.size === 0) roles.add("subordinate_staff");
  return [...roles];
}

function UsersRolesTab({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient();
  const { session } = useAuth();
  const createUser = useServerFn(createManagedUser);
  const [search, setSearch] = useState("");
  const [newUser, setNewUser] = useState({
    sourceKey: "",
    sourceType: "manual" as "staff" | "parent" | "manual",
    sourceId: "",
    fullName: "",
    email: "",
    phone: "",
    password: "",
    roles: ["parent"] as AppRole[],
  });

  const usersQ = useQuery({
    queryKey: ["users-with-roles"],
    queryFn: async () => {
      const [{ data: profiles }, { data: rolesRows }] = await Promise.all([
        supabase.from("profiles").select("id, full_name, phone").order("full_name"),
        supabase.from("user_roles").select("user_id, role"),
      ]);
      const byUser: Record<string, string[]> = {};
      (rolesRows ?? []).forEach((r: any) => {
        byUser[r.user_id] = [...(byUser[r.user_id] ?? []), r.role];
      });
      return (profiles ?? []).map((p: any) => ({ ...p, roles: byUser[p.id] ?? [] }));
    },
  });

  const accountSourcesQ = useQuery({
    queryKey: ["account-sources"],
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const [{ data: staff }, { data: staffRoles }, { data: students }] = await Promise.all([
        supabase.from("staff").select("id, first_name, last_name, email, phone, designation, staff_category, user_id").eq("active", true).order("first_name"),
        supabase.from("staff_roles").select("staff_id, role_label"),
        supabase
          .from("students")
          .select("id, first_name, last_name, admission_no, parent_name, parent_phone, parent_email")
          .eq("active", true)
          .order("parent_name"),
      ]);
      const rolesByStaff: Record<string, string[]> = {};
      (staffRoles ?? []).forEach((row: any) => {
        rolesByStaff[row.staff_id] = [...(rolesByStaff[row.staff_id] ?? []), row.role_label];
      });
      const staffSources: AccountSource[] = (staff ?? [])
        .filter((s: any) => !s.user_id)
        .map((s: any) => {
          const fullName = `${s.first_name ?? ""} ${s.last_name ?? ""}`.trim();
          return {
            key: `staff:${s.id}`,
            sourceType: "staff",
            sourceId: s.id,
            label: fullName || s.email || "Unnamed staff",
            detail: `Staff · ${s.designation ?? "Staff"}${s.email ? ` · ${s.email}` : ""}`,
            fullName,
            email: s.email ?? "",
            phone: s.phone ?? "",
            roles: staffRoleToAppRoles(s, rolesByStaff[s.id]),
          };
        });

      const parentMap = new Map<string, AccountSource>();
      (students ?? []).forEach((st: any) => {
        if (!st.parent_name && !st.parent_phone && !st.parent_email) return;
        const dedupe = st.parent_email || st.parent_phone || st.parent_name;
        const key = `parent:${dedupe}`;
        const childName = `${st.first_name ?? ""} ${st.last_name ?? ""}`.trim();
        const existing = parentMap.get(key);
        if (existing) {
          existing.detail = `${existing.detail}, ${childName}`;
          return;
        }
        parentMap.set(key, {
          key,
          sourceType: "parent",
          sourceId: st.id,
          label: st.parent_name || st.parent_email || st.parent_phone || "Unnamed parent",
          detail: `Parent · child: ${childName}${st.parent_email ? ` · ${st.parent_email}` : ""}`,
          fullName: st.parent_name ?? "",
          email: st.parent_email ?? "",
          phone: st.parent_phone ?? "",
          roles: ["parent"],
        });
      });
      return [...staffSources, ...parentMap.values()].sort((a, b) => a.label.localeCompare(b.label));
    },
  });

  const addRole = useMutation({
    mutationFn: async ({ user_id, role }: { user_id: string; role: string }) => {
      const { error } = await supabase.from("user_roles").insert({ user_id, role: role as any });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Role added"); qc.invalidateQueries({ queryKey: ["users-with-roles"] }); },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  const removeRole = useMutation({
    mutationFn: async ({ user_id, role }: { user_id: string; role: string }) => {
      const { error } = await supabase.from("user_roles").delete().eq("user_id", user_id).eq("role", role as any);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Role removed"); qc.invalidateQueries({ queryKey: ["users-with-roles"] }); },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  const createUserMutation = useMutation({
    mutationFn: async () => {
      await createUser({
        data: {
          accessToken: session?.access_token ?? "",
          email: newUser.email,
          password: newUser.password,
          fullName: newUser.fullName,
          phone: newUser.phone,
          roles: newUser.roles,
          sourceType: newUser.sourceType,
          sourceId: newUser.sourceId,
        },
      });
    },
    onSuccess: async () => {
      const invite = {
        fullName: newUser.fullName,
        email: newUser.email,
        password: newUser.password,
        roles: newUser.roles,
      };
      try {
        await sendAccountInviteEmail(invite);
        toast.success("User account created and login email sent");
      } catch (error: any) {
        toast.warning(`User account created, but email was not sent: ${error?.message ?? "email service unavailable"}`);
      }
      setNewUser({ sourceKey: "", sourceType: "manual", sourceId: "", fullName: "", email: "", phone: "", password: "", roles: ["parent"] });
      qc.invalidateQueries({ queryKey: ["users-with-roles"] });
      qc.invalidateQueries({ queryKey: ["account-sources"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Failed to create user"),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return usersQ.data ?? [];
    return (usersQ.data ?? []).filter((u: any) =>
      (u.full_name ?? "").toLowerCase().includes(q) || (u.phone ?? "").toLowerCase().includes(q),
    );
  }, [usersQ.data, search]);

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <div>
          <h3 className="font-display font-bold">User &amp; role management</h3>
          <p className="text-sm text-muted-foreground">
            Assign clear access levels for leadership, academics, parents, learners, operations, HR, finance, security, and support staff.
          </p>
        </div>
        <Input placeholder="Search by name or phone…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-xs" />
      </div>

      {!canEdit && (
        <div className="mb-3 text-xs text-muted-foreground flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5" /> Read-only — only the Admin role can edit user roles.
        </div>
      )}

      {canEdit && (
        <div className="mb-5 rounded-xl border border-border bg-secondary/30 p-4">
          <div className="mb-4">
            <h4 className="font-display font-bold">Create user account</h4>
            <p className="text-xs text-muted-foreground">
              Select an existing staff member or parent. Details are filled from the registry; add only the password and confirm the login email.
              The system emails the login URL and temporary password to the selected email address.
            </p>
          </div>
          <div className="mb-3">
            <Field label="Select existing person">
              <Select
                value={newUser.sourceKey}
                onValueChange={(value) => {
                  const source = accountSourcesQ.data?.find((item) => item.key === value);
                  if (!source) return;
                  setNewUser({
                    ...newUser,
                    sourceKey: source.key,
                    sourceType: source.sourceType,
                    sourceId: source.sourceId,
                    fullName: source.fullName,
                    email: source.email,
                    phone: source.phone,
                    roles: source.roles,
                  });
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder={accountSourcesQ.isLoading ? "Loading people..." : "Choose staff member or parent"} />
                </SelectTrigger>
                <SelectContent>
                  {(accountSourcesQ.data ?? []).map((source) => (
                    <SelectItem key={source.key} value={source.key}>
                      {source.label} - {source.detail}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {newUser.sourceKey && (
              <p className="mt-1 text-[11px] text-muted-foreground">
                The account will be linked to this {newUser.sourceType === "staff" ? "staff record" : "parent's child records"} after creation.
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <Field label="Full name">
              <Input value={newUser.fullName} readOnly placeholder="Auto-filled after selection" />
            </Field>
            <Field label="Email">
              <Input type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} placeholder="Add email if missing" />
            </Field>
            <Field label="Phone">
              <Input value={newUser.phone} readOnly placeholder="Auto-filled after selection" />
            </Field>
            <Field label="Temporary password">
              <Input type="password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} placeholder="Minimum 8 characters" />
            </Field>
          </div>
          <div className="mt-4">
            <Label className="mb-2 block">Assign roles</Label>
            <div className="flex flex-wrap gap-2">
              {ROLE_OPTIONS.map((role) => {
                const active = newUser.roles.includes(role.value);
                return (
                  <button
                    key={role.value}
                    type="button"
                    onClick={() => setNewUser({
                      ...newUser,
                      roles: active
                        ? newUser.roles.filter((r) => r !== role.value)
                        : [...newUser.roles, role.value],
                    })}
                    className={`min-h-11 rounded-md border px-3 py-2 text-sm font-semibold transition-colors active:scale-[0.98] ${
                      active
                        ? "border-brand-navy bg-brand-navy text-white"
                        : "border-border bg-card text-foreground hover:bg-secondary"
                    }`}
                  >
                    {role.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              onClick={() => createUserMutation.mutate()}
              disabled={!newUser.sourceKey || !newUser.fullName || !newUser.email || newUser.password.length < 8 || newUser.roles.length === 0 || createUserMutation.isPending}
            >
              <Plus className="h-4 w-4 mr-2" /> {createUserMutation.isPending ? "Creating…" : "Create user"}
            </Button>
          </div>
        </div>
      )}

      <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {ROLE_OPTIONS.map((role) => (
          <div key={role.value} className="rounded-lg border border-border bg-secondary/30 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">{role.label}</p>
              <span className="rounded-full bg-card px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                {role.group}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{role.description}</p>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="text-left p-3 font-semibold">Name</th>
              <th className="text-left p-3 font-semibold">Phone</th>
              <th className="text-left p-3 font-semibold">Roles</th>
              <th className="text-right p-3 font-semibold">Add role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((u: any) => {
              const available = ALL_ROLES.filter((r) => !u.roles.includes(r));
              return (
                <tr key={u.id}>
                  <td className="p-3 font-medium">{u.full_name || <span className="text-muted-foreground italic">No name</span>}</td>
                  <td className="p-3 text-muted-foreground">{u.phone || "—"}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1.5">
                      {u.roles.length === 0 && <span className="text-xs text-muted-foreground">No roles</span>}
                      {u.roles.map((r: string) => (
                        <Badge key={r} variant="secondary" className="gap-1">
                          <span title={roleDescription(r)}>{roleLabel(r)}</span>
                          {canEdit && (
                            <button onClick={() => removeRole.mutate({ user_id: u.id, role: r })} className="hover:text-destructive" title="Remove">
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="p-3 text-right">
                    {canEdit && available.length > 0 && (
                      <Select onValueChange={(v) => addRole.mutate({ user_id: u.id, role: v })}>
                        <SelectTrigger className="h-8 w-36 inline-flex"><SelectValue placeholder="+ Add role" /></SelectTrigger>
                        <SelectContent>
                          {available.map((r) => <SelectItem key={r} value={r}>{roleLabel(r)}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No users found</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/* =========================== ACADEMIC TERMS =========================== */
function TermsTab({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    academic_year: new Date().getFullYear(),
    term_number: 1,
    start_date: "",
    end_date: "",
  });

  const termsQ = useQuery({
    queryKey: ["terms-list"],
    queryFn: async () =>
      (await supabase.from("terms").select("*").order("academic_year", { ascending: false }).order("term_number")).data ?? [],
  });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("terms").insert(form);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Term added"); qc.invalidateQueries({ queryKey: ["terms-list"] }); setForm({ ...form, start_date: "", end_date: "" }); },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  const setCurrent = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("terms").update({ is_current: false }).neq("id", "00000000-0000-0000-0000-000000000000");
      const { error } = await supabase.from("terms").update({ is_current: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Current term updated"); qc.invalidateQueries({ queryKey: ["terms-list"] }); },
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("terms").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Term removed"); qc.invalidateQueries({ queryKey: ["terms-list"] }); },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  return (
    <Card className="p-6">
      <h3 className="font-display font-bold mb-1">Academic terms</h3>
      <p className="text-sm text-muted-foreground mb-5">Define each term's dates and mark the current one for reports and fees.</p>

      {canEdit && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mb-5 items-end p-4 rounded-lg bg-muted/30 border border-border">
          <div><Label className="mb-1.5 block">Year</Label><Input type="number" value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: Number(e.target.value) })} /></div>
          <div>
            <Label className="mb-1.5 block">Term</Label>
            <Select value={String(form.term_number)} onValueChange={(v) => setForm({ ...form, term_number: Number(v) })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Term 1</SelectItem>
                <SelectItem value="2">Term 2</SelectItem>
                <SelectItem value="3">Term 3</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label className="mb-1.5 block">Start date</Label><Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
          <div><Label className="mb-1.5 block">End date</Label><Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
          <Button onClick={() => add.mutate()} disabled={!form.start_date || !form.end_date || add.isPending}>
            <Plus className="h-4 w-4 mr-1.5" /> Add term
          </Button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="text-left p-3 font-semibold">Term</th>
              <th className="text-left p-3 font-semibold">Dates</th>
              <th className="text-left p-3 font-semibold">Status</th>
              <th className="text-right p-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {termsQ.data?.map((t: any) => (
              <tr key={t.id}>
                <td className="p-3 font-medium">Term {t.term_number} · {t.academic_year}</td>
                <td className="p-3 text-muted-foreground">{t.start_date} → {t.end_date}</td>
                <td className="p-3">
                  {t.is_current ? <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Current</Badge> : <span className="text-xs text-muted-foreground">—</span>}
                </td>
                <td className="p-3 text-right space-x-2">
                  {canEdit && !t.is_current && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => setCurrent.mutate(t.id)}>Set current</Button>
                      <Button size="sm" variant="ghost" onClick={() => { if (confirm("Remove this term?")) del.mutate(t.id); }}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {(termsQ.data ?? []).length === 0 && (
              <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No terms yet</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
