import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTeacherStaff } from "@/hooks/useTeacherStaff";
import { Card } from "@/components/PageHeader";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Send, RefreshCw } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/teacher/leave")({
  component: TeacherLeavePage,
  head: () => ({ meta: [{ title: "Leave - Teacher" }] }),
});

type Balance = {
  leave_type: string;
  entitled_days: number | null;
  carried_over_days: number;
  used_days: number;
  remaining_days: number | null;
};

const ALLOWED_LEAVE_TYPES = ["annual", "sick", "maternity", "paternity", "compassionate", "unpaid"];

type StaffGender = "male" | "female" | null | undefined;

function allowedLeaveTypesForGender(gender: StaffGender) {
  return ALLOWED_LEAVE_TYPES.filter((type) => {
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

function TeacherLeavePage() {
  const qc = useQueryClient();
  const { data: staff } = useTeacherStaff();
  const staffId = staff?.id;
  const [leaveType, setLeaveType] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const year = new Date().getFullYear();
  const days = useMemo(() => daysBetween(start, end), [start, end]);
  const allowedLeaveTypes = useMemo(() => allowedLeaveTypesForGender(staff?.gender), [staff?.gender]);

  const requestsQ = useQuery({
    enabled: !!staffId,
    queryKey: ["t-leave-requests", staffId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leave_requests")
        .select("*")
        .eq("staff_id", staffId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const balancesQ = useQuery({
    enabled: !!staffId,
    queryKey: ["t-leave-balances", staffId, year],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("leave_balances")
        .select("*")
        .eq("staff_id", staffId!)
        .eq("year", year)
        .order("leave_type");
      if (error) throw error;
      return (data ?? []) as Balance[];
    },
  });

  const balances = (balancesQ.data ?? [])
    .filter((balance) => allowedLeaveTypes.includes(balance.leave_type))
    .sort((a, b) => allowedLeaveTypes.indexOf(a.leave_type) - allowedLeaveTypes.indexOf(b.leave_type));
  const currentBalance = useMemo(
    () => balances.find((balance) => balance.leave_type === leaveType),
    [balances, leaveType],
  );
  const maxEndDate = useMemo(() => {
    if (!start || !currentBalance || currentBalance.remaining_days === null) return "";
    return addDays(start, currentBalance.remaining_days);
  }, [start, currentBalance]);
  const overBalance =
    currentBalance?.remaining_days !== null &&
    currentBalance?.remaining_days !== undefined &&
    days > currentBalance.remaining_days;

  useEffect(() => {
    if (!leaveType && balances.length > 0) setLeaveType(balances[0].leave_type);
  }, [balances, leaveType]);

  useEffect(() => {
    if (leaveType && !allowedLeaveTypes.includes(leaveType)) {
      setLeaveType(balances[0]?.leave_type ?? "");
      setEnd("");
    }
  }, [allowedLeaveTypes, balances, leaveType]);

  useEffect(() => {
    if (end && maxEndDate && end > maxEndDate) setEnd(maxEndDate);
  }, [end, maxEndDate]);

  const approvedDays = (requestsQ.data ?? [])
    .filter((r: any) => r.status === "approved" && new Date(r.start_date).getFullYear() === year)
    .reduce((sum: number, r: any) => sum + (r.days ?? 0), 0);

  const submit = useMutation({
    mutationFn: async () => {
      if (!staffId) throw new Error("No staff record");
      if (!leaveType) throw new Error("Select a leave type");
      if (!start || !end) throw new Error("Pick start and end");
      if (days < 1) throw new Error("End date must be on or after start");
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
        start_date: start,
        end_date: end,
        days,
        reason: reason || null,
        status: "pending",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Submitted");
      setStart("");
      setEnd("");
      setReason("");
      qc.invalidateQueries({ queryKey: ["t-leave-requests"] });
      qc.invalidateQueries({ queryKey: ["t-leave-balances"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl">Leave</h1>
        <p className="text-sm text-muted-foreground">Submit requests - View status</p>
      </div>

      <Card className="p-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Approved leave this year</p>
        <p className="font-display font-bold text-xl">{approvedDays} days</p>
      </Card>

      <Card className="p-4">
        <div className="mb-3">
          <h2 className="font-display font-bold text-lg">My leave entitlements</h2>
          <p className="text-xs text-muted-foreground">Remaining days by leave type for {year}</p>
          {!staff?.gender ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Set gender on the staff profile to enable maternity or paternity leave.
            </p>
          ) : null}
        </div>
        {balancesQ.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading leave balances...</p>
        ) : balances.length === 0 ? (
          <p className="text-sm text-muted-foreground">No leave entitlement has been set for your staff profile yet.</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-2">
            {balances.map((balance) => {
              const active = balance.leave_type === leaveType;
              return (
                <button
                  key={balance.leave_type}
                  onClick={() => setLeaveType(balance.leave_type)}
                  className={`min-h-24 rounded-lg border p-3 text-left transition-colors active:scale-[0.98] ${
                    active ? "border-[#11314a] bg-[#11314a]/5" : "border-border hover:bg-secondary/60"
                  }`}
                >
                  <div className="text-xs text-muted-foreground">{leaveLabel(balance.leave_type)}</div>
                  <div className="mt-1 text-xl font-bold">
                    {balance.remaining_days === null ? "Unlimited" : balance.remaining_days}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="font-display font-bold text-lg mb-3">New request</h2>
          <div className="space-y-3">
            <div>
              <Label>Leave type</Label>
              <select
                value={leaveType}
                onChange={(e) => {
                  setLeaveType(e.target.value);
                  setEnd("");
                }}
                className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Select leave type</option>
                {balances.map((balance) => (
                  <option
                    key={balance.leave_type}
                    value={balance.leave_type}
                    disabled={balance.remaining_days !== null && balance.remaining_days <= 0}
                  >
                    {leaveLabel(balance.leave_type)}
                    {balance.remaining_days === null ? " (unlimited)" : ` (${balance.remaining_days} day(s) available)`}
                  </option>
                ))}
              </select>
              {currentBalance ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {currentBalance.remaining_days === null
                    ? "This leave type has no day limit."
                    : `${currentBalance.remaining_days} day(s) available. Dates beyond the available days are disabled.`}
                </p>
              ) : null}
            </div>
            <div>
              <Label>From</Label>
              <Input
                type="date"
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  setEnd("");
                }}
                className="mt-1 min-h-11"
              />
            </div>
            <div>
              <Label>To</Label>
              <Input
                type="date"
                value={end}
                min={start || undefined}
                max={maxEndDate || undefined}
                disabled={
                  !leaveType ||
                  !start ||
                  (currentBalance?.remaining_days !== null &&
                    currentBalance?.remaining_days !== undefined &&
                    currentBalance.remaining_days <= 0)
                }
                onChange={(e) => setEnd(e.target.value)}
                className="mt-1 min-h-11 disabled:bg-muted disabled:text-muted-foreground"
              />
              {maxEndDate ? <p className="mt-1 text-xs text-muted-foreground">Latest selectable date: {maxEndDate}</p> : null}
            </div>
            <div
              className={`rounded-md border px-3 py-2 text-xs ${
                overBalance ? "border-rose-200 bg-rose-50 text-rose-700" : "border-border bg-secondary/40 text-muted-foreground"
              }`}
            >
              Duration: <span className="font-semibold">{days}</span> day{days === 1 ? "" : "s"}
              {overBalance ? ` | exceeds available ${leaveLabel(leaveType)} leave` : ""}
            </div>
            <div>
              <Label>Reason</Label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1 w-full min-h-[100px] rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <button
              onClick={() => submit.mutate()}
              disabled={submit.isPending || !leaveType || !start || !end || days < 1 || overBalance}
              className="w-full min-h-11 bg-[#11314a] text-white rounded-md py-2.5 flex items-center justify-center gap-2 text-sm font-semibold hover:bg-[#1d4d72] disabled:opacity-50 active:scale-[0.98]"
            >
              <Send className="size-4" /> {submit.isPending ? "Submitting..." : "Submit"}
            </button>
          </div>
        </Card>

        <Card className="p-5 overflow-x-auto">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-bold text-lg">My requests</h2>
            <button
              onClick={() => qc.invalidateQueries({ queryKey: ["t-leave-requests"] })}
              className="min-h-11 text-sm rounded-md border border-border px-3 py-1.5 hover:bg-secondary inline-flex items-center gap-1.5 active:scale-[0.98]"
            >
              <RefreshCw className="size-3.5" /> Refresh
            </button>
          </div>
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left font-semibold py-2">Dates</th>
                <th className="text-left font-semibold py-2">Type</th>
                <th className="text-left font-semibold py-2">Days</th>
                <th className="text-left font-semibold py-2">Status</th>
                <th className="text-left font-semibold py-2">Submitted</th>
              </tr>
            </thead>
            <tbody>
              {requestsQ.isLoading ? (
                <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">Loading...</td></tr>
              ) : (requestsQ.data ?? []).length === 0 ? (
                <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">No requests yet.</td></tr>
              ) : (
                (requestsQ.data ?? []).map((r: any) => (
                  <tr key={r.id} className="border-t border-border">
                    <td className="py-2 whitespace-nowrap">{r.start_date} to {r.end_date}</td>
                    <td className="py-2">{leaveLabel(r.leave_type)}</td>
                    <td className="py-2">{r.days}</td>
                    <td className="py-2">
                      <span className={`inline-block px-2 py-0.5 rounded border text-xs ${STATUS_BADGE[r.status] ?? ""}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2 text-muted-foreground">
                      {new Date(r.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}
