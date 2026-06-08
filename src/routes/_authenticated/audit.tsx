import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { PageHeader, Card } from "@/components/PageHeader";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/_authenticated/audit")({
  component: AuditPage,
  head: () => ({ meta: [{ title: "Audit Trail - JEC" }] }),
});

type AuditRow = {
  id: string;
  table_name: string;
  record_id: string | null;
  action: "insert" | "update" | "delete";
  changed_by: string | null;
  old_data: Record<string, any> | null;
  new_data: Record<string, any> | null;
  created_at: string;
};

function AuditPage() {
  const { roles } = useAuth();
  const canView = roles.includes("super_admin") || roles.includes("admin") || roles.includes("finance");

  const auditQ = useQuery({
    enabled: canView,
    queryKey: ["audit-logs", "fee-items"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs" as any)
        .select("id, table_name, record_id, action, changed_by, old_data, new_data, created_at")
        .eq("table_name", "fee_items")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as unknown as AuditRow[];
    },
  });

  if (!canView) {
    return (
      <Card className="p-8 text-sm text-muted-foreground">
        Audit trail is available to Admin and Finance accounts only.
      </Card>
    );
  }

  return (
    <>
      <PageHeader title="Audit Trail" description="Fee structure changes and accountability records" />

      <Card>
        <div className="flex items-center gap-3 border-b border-border px-5 py-4">
          <span className="flex size-10 items-center justify-center rounded-lg bg-brand-navy/10 text-brand-navy">
            <ShieldCheck className="size-5" />
          </span>
          <div>
            <h2 className="font-display font-bold">Fee item audit</h2>
            <p className="text-xs text-muted-foreground">Latest 100 fee structure changes</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-secondary/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Item</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Charge type</th>
                <th className="px-5 py-3">Changed by</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {auditQ.isLoading && (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-muted-foreground">Loading audit records...</td></tr>
              )}
              {!auditQ.isLoading && (auditQ.data ?? []).length === 0 && (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-muted-foreground">No audit records yet.</td></tr>
              )}
              {(auditQ.data ?? []).map((row) => {
                const before = row.old_data ?? {};
                const after = row.new_data ?? {};
                const current = row.action === "delete" ? before : after;
                return (
                  <tr key={row.id} className="hover:bg-secondary/30">
                    <td className="whitespace-nowrap px-5 py-4 text-muted-foreground">
                      {new Date(row.created_at).toLocaleString()}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`rounded-md px-2 py-1 text-[11px] font-bold uppercase ${actionClass(row.action)}`}>
                        {row.action}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-medium text-foreground">
                      {current.item_name ?? "Fee item"}
                      {row.action === "update" && before.item_name !== after.item_name && (
                        <div className="mt-1 text-xs text-muted-foreground">Was: {before.item_name}</div>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {formatAmount(current.amount)}
                      {row.action === "update" && before.amount !== after.amount && (
                        <div className="mt-1 text-xs text-muted-foreground">Was: {formatAmount(before.amount)}</div>
                      )}
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">
                      {current.applies_to ?? "-"}
                      {current.grade_from && <div className="text-xs">{current.grade_from} to {current.grade_to}</div>}
                    </td>
                    <td className="max-w-[180px] truncate px-5 py-4 font-mono text-xs text-muted-foreground">
                      {row.changed_by ?? "system"}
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

function actionClass(action: AuditRow["action"]) {
  if (action === "insert") return "bg-emerald-50 text-emerald-700";
  if (action === "update") return "bg-amber-50 text-amber-700";
  return "bg-rose-50 text-rose-700";
}

function formatAmount(value: unknown) {
  const amount = Number(value ?? 0);
  return `KSh ${Math.round(amount).toLocaleString()}`;
}
