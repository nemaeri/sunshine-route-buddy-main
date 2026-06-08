import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, Card } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/_authenticated/my-leave")({
  component: MyLeavePage,
  head: () => ({ meta: [{ title: "My Leave — JEC" }] }),
});

const LEAVE_TYPES = ["annual", "sick", "maternity", "paternity", "compassionate", "unpaid"];

type StaffGender = "male" | "female" | null | undefined;

function allowedLeaveTypesForGender(gender: StaffGender) {
  return LEAVE_TYPES.filter((type) => {
    if (type === "maternity") return gender === "female";
    if (type === "paternity") return gender === "male";
    return true;
  });
}

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  approved: "bg-emerald-100 text-emerald-800 border-emerald-200",
  rejected: "bg-rose-100 text-rose-800 border-rose-200",
  cancelled: "bg-slate-100 text-slate-700 border-slate-200",
};

function daysBetween(a: string, b: string) {
  if (!a || !b) return 0;
  const ms = new Date(b).getTime() - new Date(a).getTime();
  return Math.max(0, Math.floor(ms / 86400000) + 1);
}

function addDays(date: string, days: number) {
  if (!date || days < 1) return "";
  const value = new Date(`${date}T00:00:00`);
  value.setDate(value.getDate() + days - 1);
  return value.toISOString().slice(0, 10);
}

function leaveLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

type Balance = {
  leave_type: string;
  entitled_days: number | null;
  carried_over_days: number;
  used_days: number;
  remaining_days: number | null;
};

function MyLeavePage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [staffId, setStaffId] = useState<string>("");
  const [leaveType, setLeaveType] = useState("annual");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");

  const staffQ = useQuery({
    queryKey: ["staff-light"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("staff").select("id, first_name, last_name, designation, gender").eq("active", true);
      if (error) throw error;
      return data ?? [];
    },
  });

  const selectedStaff = useMemo(
    () => (staffQ.data ?? []).find((staff: any) => staff.id === staffId),
    [staffQ.data, staffId],
  );
  const allowedLeaveTypes = useMemo(
    () => allowedLeaveTypesForGender(selectedStaff?.gender),
    [selectedStaff?.gender],
  );

  const leaveQ = useQuery({
    queryKey: ["my-leave", staffId],
    queryFn: async () => {
      let query = supabase.from("leave_requests").select("*").order("created_at", { ascending: false });
      if (staffId) query = query.eq("staff_id", staffId);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
  });

  const currentYear = new Date().getFullYear();
  const balancesQ = useQuery({
    queryKey: ["leave-balances", staffId, currentYear],
    enabled: !!staffId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("leave_balances")
        .select("*")
        .eq("staff_id", staffId)
        .eq("year", currentYear);
      if (error) throw error;
      return (data ?? []) as Balance[];
    },
  });

  const currentBalance = useMemo(
    () => (balancesQ.data ?? []).find((b) => b.leave_type === leaveType),
    [balancesQ.data, leaveType],
  );
  const balances = useMemo(
    () =>
      (balancesQ.data ?? [])
        .filter((balance) => allowedLeaveTypes.includes(balance.leave_type))
        .sort((a, b) => allowedLeaveTypes.indexOf(a.leave_type) - allowedLeaveTypes.indexOf(b.leave_type)),
    [allowedLeaveTypes, balancesQ.data],
  );

  const days = useMemo(() => daysBetween(startDate, endDate), [startDate, endDate]);
  const maxEndDate = useMemo(() => {
    if (!startDate || !currentBalance || currentBalance.remaining_days === null) return "";
    return addDays(startDate, currentBalance.remaining_days);
  }, [startDate, currentBalance]);
  const overBalance =
    currentBalance?.remaining_days !== null &&
    currentBalance?.remaining_days !== undefined &&
    days > currentBalance.remaining_days;

  useEffect(() => {
    if (endDate && maxEndDate && endDate > maxEndDate) setEndDate(maxEndDate);
  }, [endDate, maxEndDate]);

  useEffect(() => {
    if (leaveType && !allowedLeaveTypes.includes(leaveType)) {
      setLeaveType(allowedLeaveTypes[0] ?? "annual");
      setEndDate("");
    }
  }, [allowedLeaveTypes, leaveType]);

  const submitM = useMutation({
    mutationFn: async () => {
      if (!staffId) throw new Error("Pick a staff member");
      if (!startDate || !endDate) throw new Error("Pick start and end dates");
      if (days < 1) throw new Error("End date must be on or after start date");
      if (
        currentBalance?.remaining_days !== null &&
        currentBalance?.remaining_days !== undefined &&
        days > currentBalance.remaining_days
      ) {
        throw new Error(`Only ${currentBalance.remaining_days} ${leaveLabel(leaveType)} leave day(s) available`);
      }
      const { error } = await supabase.from("leave_requests").insert({
        staff_id: staffId,
        leave_type: leaveType,
        start_date: startDate,
        end_date: endDate,
        days,
        reason: reason || null,
        status: "pending",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Leave request submitted");
      qc.invalidateQueries({ queryKey: ["my-leave"] });
      qc.invalidateQueries({ queryKey: ["leave-requests"] });
      qc.invalidateQueries({ queryKey: ["leave-balances"] });
      setOpen(false);
      setStartDate(""); setEndDate(""); setReason(""); setLeaveType("annual");
    },
    onError: (e: any) => toast.error(e.message ?? "Failed to submit"),
  });

  const cancelM = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("leave_requests").update({ status: "cancelled" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Request cancelled");
      qc.invalidateQueries({ queryKey: ["my-leave"] });
      qc.invalidateQueries({ queryKey: ["leave-requests"] });
      qc.invalidateQueries({ queryKey: ["leave-balances"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  return (
    <div className="p-6 max-w-[1200px] mx-auto">
      <PageHeader
        title="My leave"
        description="Apply for time off and track your requests"
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/leave-requests"><ShieldCheck className="size-4 mr-2" />Approvals</Link>
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="size-4 mr-2" />New request</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>New leave request</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div>
                    <Label>Staff member</Label>
                    <select
                      value={staffId}
                      onChange={(e) => setStaffId(e.target.value)}
                      className="mt-1 w-full h-9 rounded-md border border-input bg-background px-2 text-sm"
                    >
                      <option value="">Select…</option>
                      {(staffQ.data ?? []).map((s: any) => (
                        <option key={s.id} value={s.id}>
                          {s.first_name} {s.last_name}{s.designation ? ` · ${s.designation}` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label>Leave type</Label>
                    <select
                      value={leaveType}
                      onChange={(e) => {
                        setLeaveType(e.target.value);
                        setEndDate("");
                      }}
                      className="mt-1 w-full h-9 rounded-md border border-input bg-background px-2 text-sm capitalize"
                    >
                      {(balances.length > 0 ? balances.map((b) => b.leave_type) : allowedLeaveTypes).map((t) => (
                        <option
                          key={t}
                          value={t}
                          className="capitalize"
                          disabled={balances.some((b) => b.leave_type === t && b.remaining_days !== null && b.remaining_days <= 0)}
                        >
                          {leaveLabel(t)}
                        </option>
                      ))}
                    </select>
                    {staffId && currentBalance ? (
                      <div className="text-xs text-muted-foreground mt-1">
                        {currentBalance.remaining_days === null
                          ? "Remaining this year: unlimited"
                          : <>Remaining this year: <span className="font-medium text-foreground">{currentBalance.remaining_days}</span> day(s)</>}
                      </div>
                    ) : !staffId ? (
                      <div className="text-xs text-muted-foreground mt-1">Select a staff member to see balance</div>
                    ) : !selectedStaff?.gender ? (
                      <div className="text-xs text-muted-foreground mt-1">Set staff gender to enable maternity or paternity leave.</div>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Start</Label>
                      <Input
                        type="date"
                        value={startDate}
                        onChange={(e) => {
                          setStartDate(e.target.value);
                          setEndDate("");
                        }}
                        className="min-h-11"
                      />
                    </div>
                    <div>
                      <Label>End</Label>
                      <Input
                        type="date"
                        value={endDate}
                        min={startDate || undefined}
                        max={maxEndDate || undefined}
                        disabled={!startDate || (currentBalance?.remaining_days !== null && currentBalance?.remaining_days !== undefined && currentBalance.remaining_days <= 0)}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="min-h-11 disabled:bg-muted disabled:text-muted-foreground"
                      />
                    </div>
                  </div>
                  <div className={`rounded-md border px-3 py-2 text-xs ${overBalance ? "border-rose-200 bg-rose-50 text-rose-700" : "border-border bg-secondary/40 text-muted-foreground"}`}>
                    Duration: <span className="font-medium text-foreground">{days} day{days === 1 ? "" : "s"}</span>
                    {maxEndDate ? <span> · latest selectable date: {maxEndDate}</span> : null}
                    {overBalance ? <span> · exceeds available {leaveLabel(leaveType)} leave</span> : null}
                  </div>
                  <div>
                    <Label>Reason</Label>
                    <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. family event" />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button onClick={() => submitM.mutate()} disabled={submitM.isPending || !startDate || !endDate || days < 1 || overBalance}>
                    {submitM.isPending ? "Submitting…" : "Submit"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
        }
      />

      <Card className="p-4 mb-4">
        <div className="flex items-end gap-3">
          <div className="flex flex-col gap-1 min-w-[280px]">
            <Label className="text-xs text-muted-foreground">View staff member</Label>
            <select
              value={staffId}
              onChange={(e) => setStaffId(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value="">All staff</option>
              {(staffQ.data ?? []).map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.first_name} {s.last_name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {staffId && balances.length > 0 ? (
        <Card className="p-4 mb-4">
          <div className="text-sm font-medium mb-3">Leave balances — {currentYear}</div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {balances.map((b) => (
              <div key={b.leave_type} className="rounded-md border border-border p-2">
                <div className="text-xs text-muted-foreground">{leaveLabel(b.leave_type)}</div>
                <div className="text-lg font-semibold">
                  {b.remaining_days === null ? "∞" : b.remaining_days}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-muted-foreground">
            <tr>
              <th className="text-left font-medium px-4 py-3">Type</th>
              <th className="text-left font-medium px-4 py-3">Dates</th>
              <th className="text-left font-medium px-4 py-3">Days</th>
              <th className="text-left font-medium px-4 py-3">Reason</th>
              <th className="text-left font-medium px-4 py-3">Status</th>
              <th className="text-right font-medium px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {leaveQ.isLoading ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Loading…</td></tr>
            ) : (leaveQ.data ?? []).length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No leave requests yet.</td></tr>
            ) : (leaveQ.data ?? []).map((r: any) => (
              <tr key={r.id} className="border-t border-border hover:bg-muted/20">
                <td className="px-4 py-3 capitalize">{r.leave_type}</td>
                <td className="px-4 py-3 whitespace-nowrap">{r.start_date} – {r.end_date}</td>
                <td className="px-4 py-3">{r.days}</td>
                <td className="px-4 py-3 max-w-[260px] truncate" title={r.reason ?? ""}>{r.reason ?? "—"}</td>
                <td className="px-4 py-3">
                  <span className={`inline-block px-2 py-0.5 rounded border text-xs ${STATUS_BADGE[r.status] ?? ""}`}>
                    {r.status}
                  </span>
                  {r.decision_note ? <div className="text-xs text-muted-foreground mt-1">{r.decision_note}</div> : null}
                </td>
                <td className="px-4 py-3 text-right">
                  {r.status === "pending" ? (
                    <Button size="sm" variant="outline" onClick={() => cancelM.mutate(r.id)}>Cancel</Button>
                  ) : <span className="text-xs text-muted-foreground">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
