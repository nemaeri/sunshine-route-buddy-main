import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { Card, PageHeader } from "@/components/PageHeader";
import { SchoolLogo } from "@/components/SchoolLogo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/receipt/$paymentId")({
  component: ReceiptPage,
  head: () => ({ meta: [{ title: "Receipt - JEC" }] }),
});

const fmt = (n: number) => `KES ${Math.round(n || 0).toLocaleString()}`;

function receiptNo(payment: { id: string; paid_on: string; created_at?: string }) {
  const year = new Date(payment.paid_on || payment.created_at || Date.now()).getFullYear();
  const tail = payment.id.replace(/-/g, "").slice(-6);
  const n = (parseInt(tail, 16) % 999999).toString().padStart(6, "0");
  return `RCT-${year}-${n}`;
}

function ReceiptPage() {
  const { paymentId } = Route.useParams();

  const receiptQ = useQuery({
    queryKey: ["receipt-page", paymentId],
    queryFn: async () => {
      const paymentRes = await supabase
        .from("payments")
        .select("id, amount, method, reference, paid_on, created_at, invoice_id")
        .eq("id", paymentId)
        .maybeSingle();
      if (paymentRes.error) throw paymentRes.error;
      if (!paymentRes.data) throw new Error("Receipt not found");

      const invoiceRes = await supabase
        .from("invoices")
        .select("id, student_id, balance, total_amount, notes")
        .eq("id", paymentRes.data.invoice_id)
        .maybeSingle();
      if (invoiceRes.error) throw invoiceRes.error;
      if (!invoiceRes.data) throw new Error("Invoice not found");

      const [studentRes, schoolRes] = await Promise.all([
        supabase
          .from("students")
          .select("first_name, last_name, admission_no, classes:class_id(name)")
          .eq("id", invoiceRes.data.student_id)
          .maybeSingle(),
        supabase.from("school_settings").select("*").maybeSingle(),
      ]);
      if (studentRes.error) throw studentRes.error;
      if (schoolRes.error) throw schoolRes.error;

      return {
        payment: paymentRes.data,
        invoice: invoiceRes.data,
        student: studentRes.data,
        school: schoolRes.data,
      };
    },
  });

  const data = receiptQ.data;
  const payment = data?.payment;
  const school = data?.school;
  const student: any = data?.student;

  return (
    <>
      <PageHeader
        title="Payment Receipt"
        description={payment ? receiptNo(payment) : "Official receipt"}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link to="/my-fees">Back to fees</Link>
            </Button>
            <Button onClick={() => window.print()} disabled={!payment}>
              <Printer className="mr-2 size-4" /> Print
            </Button>
          </div>
        }
      />

      {receiptQ.isLoading && <Card className="p-6 text-sm text-muted-foreground">Loading receipt...</Card>}
      {receiptQ.isError && (
        <Card className="p-6 text-sm text-muted-foreground">
          {receiptQ.error instanceof Error ? receiptQ.error.message : "Unable to load receipt."}
        </Card>
      )}

      {data && payment && (
        <Card className="mx-auto max-w-xl bg-white p-6 print:border-0 print:shadow-none">
          <div className="text-center">
            <SchoolLogo src={school?.logo_url} className="mx-auto mb-2 size-20 rounded p-1" />
            <h2 className="font-display text-xl font-bold">{school?.name ?? "Jayden Educational Centre"}</h2>
            {(school?.p_o_box || school?.town) && (
              <p className="text-xs text-muted-foreground">
                {school?.p_o_box ? `P.O. BOX ${school.p_o_box}` : ""}
                {school?.town ? ` - ${String(school.town).toUpperCase()}` : ""}
              </p>
            )}
            {school?.phone && <p className="text-xs text-muted-foreground">Tel: {school.phone}</p>}
            <div className="mt-3 rounded-full bg-secondary px-4 py-1 text-[11px] font-bold uppercase tracking-widest">
              Official Receipt
            </div>
          </div>

          <dl className="mt-6 space-y-2 text-sm">
            <ReceiptRow label="Receipt No" value={receiptNo(payment)} strong />
            <ReceiptRow
              label="Date"
              value={new Date(payment.paid_on).toLocaleDateString("en-GB", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
              strong
            />
            <ReceiptRow
              label="Student"
              value={student ? `${student.first_name} ${student.last_name}` : "-"}
              strong
            />
            <ReceiptRow label="Adm No." value={student?.admission_no ?? "-"} strong />
            <ReceiptRow label="Class" value={student?.classes?.name ?? "-"} />
            <ReceiptRow
              label="Method"
              value={`${String(payment.method).replace("mpesa", "M-Pesa")}${payment.reference ? ` - ${payment.reference}` : ""}`}
            />
          </dl>

          <div className="mt-5 rounded-lg bg-brand-navy px-4 py-3 text-white">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-widest">Amount Paid</span>
              <span className="font-bold">{fmt(Number(payment.amount))}</span>
            </div>
          </div>
          <div className="mt-2 rounded-lg bg-emerald-50 px-4 py-3 text-emerald-950">
            <div className="flex items-center justify-between">
              <span className="text-xs">Balance after payment</span>
              <span className="font-semibold">{fmt(Number(data.invoice.balance))}</span>
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            Thank you - {school?.name ?? "Jayden Educational Centre"}
          </p>
        </Card>
      )}
    </>
  );
}

function ReceiptRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between border-b border-dashed py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={strong ? "font-semibold" : ""}>{value}</dd>
    </div>
  );
}
