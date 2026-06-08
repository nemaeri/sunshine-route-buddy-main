import { supabase } from "@/integrations/supabase/client";

export function paymentReceiptUrl(paymentId: string) {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://jms.jaydeneducationalcentre.sc.ke";
  return `${origin}/receipt/${paymentId}`;
}

async function sendSystemEmail(body: Record<string, unknown>) {
  const { data } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error("You must be signed in to send email");

  const response = await fetch("/send-email.php", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);

  if (!response.ok || result?.error) {
    throw new Error(result?.error || "Email could not be sent");
  }
  return result;
}

export async function sendPaymentReceiptEmail(paymentId: string) {
  return sendSystemEmail({
    type: "payment_receipt",
    paymentId,
    receiptUrl: paymentReceiptUrl(paymentId),
  });
}

export function queuePaymentReceiptEmail(paymentId?: string | null) {
  if (!paymentId) return;

  sendPaymentReceiptEmail(paymentId).catch((error) => {
    console.warn("[email] Payment receipt email was not sent", error);
  });
}

export function queueAnnouncementEmail(announcementId?: string | null) {
  if (!announcementId) return;

  sendSystemEmail({ type: "announcement", announcementId })
    .catch((error) => {
      console.warn("[email] Announcement email was not sent", error);
    });
}
