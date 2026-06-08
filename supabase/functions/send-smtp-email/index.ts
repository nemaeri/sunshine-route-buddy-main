import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type EmailRequest =
  | {
      type: "payment_receipt";
      paymentId: string;
      receiptUrl?: string;
    }
  | {
      type: "notification";
      to: string | string[];
      subject: string;
      text: string;
      html?: string;
    }
  | {
      type: "announcement";
      announcementId: string;
    };

const money = (value: number) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(value || 0);

function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing SMTP secret: ${name}`);
  return value;
}

async function assertSenderAllowed(req: Request, allowedRoles: string[]) {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) throw new Error("Missing authorization");

  const supabaseUrl = requiredEnv("SUPABASE_URL");
  const serviceRoleKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const token = authHeader.replace(/^Bearer\s+/i, "");
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData.user) throw new Error("Invalid authorization");

  const { data: roles, error: roleError } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userData.user.id);
  if (roleError) throw roleError;

  const allowed = new Set(allowedRoles);
  if (!(roles || []).some((item) => allowed.has(item.role))) {
    throw new Error("You are not allowed to send system email");
  }
}

function receiptNo(payment: { id: string; paid_on: string; created_at?: string }) {
  const year = new Date(payment.paid_on || payment.created_at || Date.now()).getFullYear();
  const tail = payment.id.replace(/-/g, "").slice(-6);
  const n = (parseInt(tail, 16) % 999999).toString().padStart(6, "0");
  return `RCT-${year}-${n}`;
}

async function buildPaymentReceiptEmail(body: Extract<EmailRequest, { type: "payment_receipt" }>) {
  const supabaseUrl = requiredEnv("SUPABASE_URL");
  const serviceRoleKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
  const appUrl = Deno.env.get("APP_PUBLIC_URL") || "https://jms.jaydeneducationalcentre.sc.ke";

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: payment, error: paymentError } = await admin
    .from("payments")
    .select("id, amount, method, reference, paid_on, created_at, invoice_id")
    .eq("id", body.paymentId)
    .single();
  if (paymentError) throw paymentError;

  const { data: invoice, error: invoiceError } = await admin
    .from("invoices")
    .select("id, student_id, term_id, balance, total_amount, notes")
    .eq("id", payment.invoice_id)
    .single();
  if (invoiceError) throw invoiceError;

  const { data: student, error: studentError } = await admin
    .from("students")
    .select("first_name, last_name, admission_no, parent_name, parent_email")
    .eq("id", invoice.student_id)
    .single();
  if (studentError) throw studentError;

  if (!student.parent_email) {
    return null;
  }

  const { data: school } = await admin.from("school_settings").select("name, email, phone").maybeSingle();
  const schoolName = school?.name || "Jayden Educational Centre";
  const studentName = `${student.first_name} ${student.last_name}`;
  const receipt = receiptNo(payment);
  const receiptUrl = body.receiptUrl || `${appUrl}/receipt/${payment.id}`;
  const method = String(payment.method || "payment").replace("mpesa", "M-Pesa");
  const subject = `${schoolName} fee receipt ${receipt}`;

  const text = [
    `Dear ${student.parent_name || "Parent"},`,
    "",
    `A fee payment has been recorded for ${studentName} (${student.admission_no}).`,
    `Receipt: ${receipt}`,
    `Amount paid: ${money(Number(payment.amount))}`,
    `Method: ${method}${payment.reference ? ` (${payment.reference})` : ""}`,
    `Balance after payment: ${money(Number(invoice.balance))}`,
    "",
    `Open receipt: ${receiptUrl}`,
    "",
    `Thank you,`,
    schoolName,
  ].join("\n");

  const html = `
    <div style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.5">
      <p>Dear ${student.parent_name || "Parent"},</p>
      <p>A fee payment has been recorded for <strong>${studentName}</strong> (${student.admission_no}).</p>
      <table style="border-collapse:collapse;margin:16px 0;min-width:280px">
        <tr><td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;color:#64748b">Receipt</td><td style="padding:6px 12px;border-bottom:1px solid #e5e7eb"><strong>${receipt}</strong></td></tr>
        <tr><td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;color:#64748b">Amount paid</td><td style="padding:6px 12px;border-bottom:1px solid #e5e7eb"><strong>${money(Number(payment.amount))}</strong></td></tr>
        <tr><td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;color:#64748b">Method</td><td style="padding:6px 12px;border-bottom:1px solid #e5e7eb">${method}${payment.reference ? ` (${payment.reference})` : ""}</td></tr>
        <tr><td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;color:#64748b">Balance after</td><td style="padding:6px 12px;border-bottom:1px solid #e5e7eb">${money(Number(invoice.balance))}</td></tr>
      </table>
      <p><a href="${receiptUrl}" style="display:inline-block;background:#1e3a8a;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px">Open receipt</a></p>
      <p>Thank you,<br>${schoolName}</p>
    </div>
  `;

  return {
    to: student.parent_email,
    subject,
    text,
    html,
    replyTo: school?.email || undefined,
  };
}

async function buildAnnouncementEmail(body: Extract<EmailRequest, { type: "announcement" }>) {
  const supabaseUrl = requiredEnv("SUPABASE_URL");
  const serviceRoleKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
  const appUrl = Deno.env.get("APP_PUBLIC_URL") || "https://jms.jaydeneducationalcentre.sc.ke";
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: announcement, error } = await admin
    .from("announcements")
    .select("id, title, body, audience, target_class_id")
    .eq("id", body.announcementId)
    .single();
  if (error) throw error;

  const recipients = new Set<string>();
  const addEmails = (rows: Array<{ email?: string | null; parent_email?: string | null }> | null) => {
    for (const row of rows || []) {
      const email = (row.email || row.parent_email || "").trim().toLowerCase();
      if (email) recipients.add(email);
    }
  };

  if (announcement.audience === "parents" || announcement.audience === "all" || announcement.audience === "class") {
    let studentsQuery = admin.from("students").select("parent_email").eq("active", true);
    if (announcement.audience === "class" && announcement.target_class_id) {
      studentsQuery = studentsQuery.eq("class_id", announcement.target_class_id);
    }
    const { data: students, error: studentsError } = await studentsQuery;
    if (studentsError) throw studentsError;
    addEmails(students);
  }

  if (announcement.audience === "staff" || announcement.audience === "all") {
    const { data: staff, error: staffError } = await admin.from("staff").select("email").eq("active", true);
    if (staffError) throw staffError;
    addEmails(staff);
  }

  if (announcement.audience === "all") {
    const { data: users, error: usersError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (usersError) throw usersError;
    addEmails(users.users.map((user) => ({ email: user.email })));
  }

  if (recipients.size === 0) return null;

  const { data: school } = await admin.from("school_settings").select("name, email").maybeSingle();
  const schoolName = school?.name || "Jayden Educational Centre";
  const announcementUrl = `${appUrl}/announcements`;
  const subject = `${schoolName}: ${announcement.title}`;
  const text = `${announcement.body}\n\nOpen announcements: ${announcementUrl}\n\n${schoolName}`;
  const html = `
    <div style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.5">
      <h2>${announcement.title}</h2>
      <p style="white-space:pre-line">${announcement.body}</p>
      <p><a href="${announcementUrl}" style="display:inline-block;background:#1e3a8a;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px">Open announcements</a></p>
      <p>${schoolName}</p>
    </div>
  `;

  return {
    bcc: Array.from(recipients),
    subject,
    text,
    html,
    replyTo: school?.email || undefined,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as EmailRequest;
    const allowedRoles =
      body.type === "payment_receipt"
        ? ["super_admin", "admin", "finance"]
        : body.type === "announcement"
          ? ["super_admin", "admin", "head_teacher", "teacher"]
          : ["super_admin", "admin"];
    await assertSenderAllowed(req, allowedRoles);

    let message:
      | {
          to?: string | string[];
          bcc?: string[];
          subject: string;
          text: string;
          html?: string;
          replyTo?: string;
        }
      | null;

    if (body.type === "payment_receipt") {
      message = await buildPaymentReceiptEmail(body);
    } else if (body.type === "announcement") {
      message = await buildAnnouncementEmail(body);
    } else {
      message = {
        to: body.to,
        subject: body.subject,
        text: body.text,
        html: body.html,
      };
    }

    if (!message) {
      return Response.json({ sent: false, reason: "No recipient email address" }, { headers: corsHeaders });
    }

    const transporter = nodemailer.createTransport({
      host: requiredEnv("SMTP_HOST"),
      port: Number(Deno.env.get("SMTP_PORT") || 587),
      secure: (Deno.env.get("SMTP_SECURE") || "false") === "true",
      auth: {
        user: requiredEnv("SMTP_USER"),
        pass: requiredEnv("SMTP_PASS"),
      },
    });

    const from =
      Deno.env.get("SMTP_FROM") ||
      "Jayden Educational Centre <no-reply@jaydeneducationalcentre.sc.ke>";
    const result = await transporter.sendMail({
      from,
      to: message.to || from,
      bcc: message.bcc,
      subject: message.subject,
      text: message.text,
      html: message.html,
      replyTo: message.replyTo,
    });

    return Response.json({ sent: true, messageId: result.messageId }, { headers: corsHeaders });
  } catch (error) {
    return Response.json(
      { sent: false, error: error instanceof Error ? error.message : "Email failed" },
      { status: 500, headers: corsHeaders },
    );
  }
});
