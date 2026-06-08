import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { SchoolLogo } from "@/components/SchoolLogo";
import { toast } from "sonner";
import pupilsHeroUrl from "@/assets/jec-pupils-auth-hero.png";
import { Download } from "lucide-react";

const androidAppUrl = "https://jms.jaydeneducationalcentre.sc.ke/jec-mobile-app.apk";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({ meta: [{ title: "Sign in — JEC" }] }),
});

async function landingPathForUser(userId: string): Promise<string> {
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  const roles = (data ?? []).map((r: any) => r.role as string);
  if (roles.includes("super_admin") || roles.includes("admin") || roles.includes("head_teacher") || roles.includes("finance")) return "/dashboard";
  if (roles.includes("teacher")) return "/teacher/dashboard";
  if (roles.includes("transport_manager") || roles.includes("driver")) return "/bus";
  if (roles.includes("hr")) return "/staff";
  if (roles.includes("security_manager")) return "/security";
  if (roles.includes("student")) return "/student-portal";
  if (roles.includes("subordinate_staff")) return "/my-leave";
  if (roles.includes("parent")) return "/my-children";
  return "/dashboard";
}

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [canCreateSuperAdmin, setCanCreateSuperAdmin] = useState(false);
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      landingPathForUser(user.id).then((to) => navigate({ to: to as any }));
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    supabase
      .rpc("can_create_first_super_admin" as any)
      .then(({ data }) => {
        const canCreate = Boolean(data);
        setCanCreateSuperAdmin(canCreate);
        setMode(canCreate ? "signup" : "signin");
      })
      .finally(() => setCheckingSetup(false));
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        if (!canCreateSuperAdmin) {
          throw new Error("Admin setup is already complete.");
        }
        const { error, data } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/dashboard`,
            data: { full_name: fullName },
          },
        });
        if (error) throw error;
        toast.success("Admin account created. You're signed in.");
        const to = data.user ? await landingPathForUser(data.user.id) : "/dashboard";
        navigate({ to: to as any });
      } else {
        const { error, data } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welcome back.");
        const to = data.user ? await landingPathForUser(data.user.id) : "/dashboard";
        navigate({ to: to as any });
      }
    } catch (err: any) {
      toast.error(err?.message ?? "Authentication failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-brand-navy text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <img
          src={pupilsHeroUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-brand-navy/45" />
        <Link to="/" className="relative z-10 flex items-center gap-3">
          <SchoolLogo className="size-12 shrink-0 rounded-lg border border-white/15 p-1" />
          <div>
            <h1 className="font-display font-bold">JEC Nairobi</h1>
            <p className="text-[10px] text-white/60 uppercase tracking-widest">Educational Centre</p>
          </div>
        </Link>
        <div className="relative z-10 max-w-md">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-gold mb-3">
            Nurturing All Round
          </p>
          <h2 className="font-display font-bold text-3xl leading-tight">
            Every Jayden learner supported. Every class moment connected.
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-6 text-white/85">
            Bringing academics, attendance, fees, communication and transport together so staff
            and families can focus on pupil progress.
          </p>
        </div>
        <p className="relative z-10 text-[11px] text-white/60">
          © Jayden Educational Centre · Chokaa Town, Nairobi
        </p>
      </div>

      {/* Form */}
      <div className="flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <h2 className="font-display font-bold text-2xl mb-1">
            {mode === "signin" ? "Sign in" : "Create Admin"}
          </h2>
          <p className="text-sm text-muted-foreground mb-6">
            {mode === "signin"
              ? "Use the email you registered with and password."
              : "Create the one-time Admin account."}
          </p>

          <form onSubmit={onSubmit} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Full name
                </label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Wanjiku Kamau"
                />
              </div>
            )}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="you@domain.com"
              />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-md bg-brand-navy text-white py-2.5 text-sm font-semibold hover:bg-brand-navy/90 disabled:opacity-50"
            >
              {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create Admin"}
            </button>
          </form>

          <div className="mt-6 rounded-lg border border-border bg-secondary/40 p-4">
            <p className="text-sm font-semibold text-foreground">Use JEC on your Android phone</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Parents, teachers and transport staff will use the same school-issued account on the
              mobile app and web portal.
            </p>
            <a
              href={androidAppUrl}
              download
              className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-brand-navy/30 bg-background px-3 py-2.5 text-sm font-semibold text-brand-navy transition-colors hover:bg-brand-navy hover:text-white"
            >
              <Download className="size-4" />
              Download Android app
            </a>
          </div>

          {!checkingSetup && canCreateSuperAdmin && (
            <p className="text-center text-xs text-muted-foreground mt-6">
              {mode === "signin" ? "Initial setup not done?" : "Already created Admin?"}{" "}
              <button
                onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
                className="font-semibold text-brand-navy hover:underline"
              >
                {mode === "signin" ? "Create Admin" : "Sign in"}
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
