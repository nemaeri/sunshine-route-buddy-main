import { Link, useRouterState } from "@tanstack/react-router";
import { useAuth, type AppRole } from "@/hooks/useAuth";
import { SchoolLogo } from "@/components/SchoolLogo";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Bus,
  Settings,
  LogOut,
  LayoutGrid,
  CalendarDays,
  PlaneTakeoff,
  BookOpen,
  CalendarRange,
  Receipt,
  ClipboardList,
  CreditCard,
  FileSpreadsheet,
  PieChart,
  Banknote,
  BookUser,
  Library,
  BarChart3,
  
  Baby,
  Megaphone,
  Wallet,
  LineChart,
  ClipboardCheck,
  MoreHorizontal,
  ShieldCheck,
  UserCog,
  BriefcaseBusiness,
  UserRound,
  ShieldAlert,
  IdCard,
} from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type NavItem = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  roles?: AppRole[];
};

type NavSection = { title: string; items: NavItem[]; roles?: AppRole[] };

const ADMINISH: AppRole[] = ["super_admin", "admin", "head_teacher", "finance"];
const ACADEMIC_ROLES: AppRole[] = ["super_admin", "admin", "head_teacher", "teacher"];
const TRANSPORT_ROLES: AppRole[] = ["super_admin", "admin", "transport_manager", "driver"];
const HR_ROLES: AppRole[] = ["super_admin", "admin", "hr"];
const SECURITY_ROLES: AppRole[] = ["super_admin", "admin", "security_manager"];
const SUPPORT_ROLES: AppRole[] = ["subordinate_staff"];
const STUDENT_ROLES: AppRole[] = ["student"];
const STAFF_ROLES: AppRole[] = [
  "super_admin",
  "admin",
  "head_teacher",
  "finance",
  "teacher",
  "transport_manager",
  "driver",
  "hr",
  "security_manager",
  "subordinate_staff",
];

const PARENT_TABS: NavItem[] = [
  { to: "/my-children", label: "My Children", icon: Baby },
  { to: "/my-fees", label: "Fees", icon: Wallet },
  { to: "/my-performance", label: "Exams", icon: LineChart },
  { to: "/my-attendance", label: "Attendance", icon: ClipboardCheck },
];

const PARENT_MORE_ITEMS: NavItem[] = [
  { to: "/profile", label: "My Profile", icon: UserRound },
  { to: "/homework", label: "Homework", icon: ClipboardList },
  { to: "/bus", label: "Transport", icon: Bus },
  { to: "/announcements", label: "Announcements", icon: Megaphone },
];

const SECTIONS: NavSection[] = [
  // Parent portal — only parents see this
  {
    title: "Menu",
    roles: ["parent"],
    items: [
      { to: "/my-children", label: "My Children", icon: Baby, roles: ["parent"] },
      { to: "/my-fees", label: "Fees & Payments", icon: Wallet, roles: ["parent"] },
      { to: "/my-performance", label: "Exams & Results", icon: LineChart, roles: ["parent"] },
      { to: "/my-attendance", label: "Attendance", icon: ClipboardCheck, roles: ["parent"] },
      { to: "/homework", label: "Homework", icon: ClipboardList, roles: ["parent"] },
      { to: "/bus", label: "Transport", icon: Bus, roles: ["parent"] },
      { to: "/announcements", label: "Announcements", icon: Megaphone, roles: ["parent"] },
      { to: "/profile", label: "My Profile", icon: UserRound, roles: ["parent"] },
    ],
  },
  {
    title: "Main",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ADMINISH },
      { to: "/students", label: "Students", icon: GraduationCap, roles: ADMINISH },
      { to: "/classes", label: "Classes & Streams", icon: Users, roles: ACADEMIC_ROLES },
      { to: "/staff-dashboard", label: "Staff dashboard", icon: LayoutGrid, roles: HR_ROLES },
      { to: "/leave-requests", label: "Leave requests", icon: CalendarDays, roles: HR_ROLES },
      { to: "/my-leave", label: "My leave", icon: PlaneTakeoff, roles: [...HR_ROLES, ...SUPPORT_ROLES] },
    ],
  },
  {
    title: "Administration",
    items: [
      { to: "/settings", label: "Settings & Roles", icon: Settings, roles: ["super_admin", "admin"] },
      { to: "/staff", label: "Staff Registry", icon: UserCog, roles: HR_ROLES },
      { to: "/security", label: "Security Desk", icon: ShieldAlert, roles: SECURITY_ROLES },
    ],
  },
  {
    title: "Academic",
    items: [
      { to: "/subjects", label: "Subjects", icon: BookOpen, roles: ACADEMIC_ROLES },
      { to: "/timetable", label: "Timetable", icon: CalendarRange, roles: ACADEMIC_ROLES },
      { to: "/exams", label: "Exams", icon: LineChart, roles: ACADEMIC_ROLES },
      { to: "/homework", label: "Homework", icon: ClipboardList, roles: ACADEMIC_ROLES },
      { to: "/fee-structure", label: "Fee Structure", icon: Receipt, roles: ADMINISH },
    ],
  },
  {
    title: "Finance",
    items: [
      { to: "/all-payments", label: "All payments", icon: CreditCard, roles: ADMINISH },
      { to: "/financial-statement", label: "Financial statement", icon: FileSpreadsheet, roles: ADMINISH },
      { to: "/finance-overview", label: "Finance Overview", icon: PieChart, roles: ADMINISH },
      { to: "/payroll", label: "Payroll", icon: Banknote, roles: ADMINISH },
      { to: "/student-ledger", label: "Student Ledger", icon: BookUser, roles: ADMINISH },
      { to: "/accounts", label: "Accounts", icon: Library, roles: ADMINISH },
    ],
  },
  {
    title: "Operations",
    items: [
      { to: "/bus", label: "Transport", icon: Bus, roles: TRANSPORT_ROLES },
      { to: "/transport-manager", label: "Transport Manager", icon: BriefcaseBusiness, roles: ["super_admin", "admin", "transport_manager"] },
      { to: "/student-portal", label: "Student Portal", icon: UserRound, roles: STUDENT_ROLES },
      { to: "/support-staff", label: "Subordinate Staff", icon: IdCard, roles: SUPPORT_ROLES },
    ],
  },
  {
    title: "Insights",
    items: [
      { to: "/reports", label: "Reports", icon: BarChart3, roles: ["super_admin", "admin", "head_teacher", "finance", "hr"] },
      { to: "/audit", label: "Audit Trail", icon: ShieldCheck, roles: ["super_admin", "admin", "finance"] },
    ],
  },
  {
    title: "Account",
    items: [
      { to: "/profile", label: "My Profile", icon: UserRound },
    ],
  },
];


function termLabel() {
  const m = new Date().getMonth() + 1;
  if (m <= 4) return "Term 1";
  if (m <= 8) return "Term 2";
  return "Term 3";
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, roles, signOut } = useAuth();
  const location = useRouterState({ select: (s) => s.location.pathname });

  // Parent portal is exclusive ONLY when parent is the user's sole role.
  // Staff roles (admin, finance, teacher, head_teacher) — including
  // accountants — always get their full staff navigation even if they
  // also happen to be linked as a parent.
  const displayRoles: AppRole[] = roles.length === 0 ? ["super_admin"] : roles;
  const hasStaffRole = displayRoles.some((r) => STAFF_ROLES.includes(r));
  const isParentOnly = displayRoles.includes("parent") && !hasStaffRole;
  const effectiveRoles: AppRole[] = hasStaffRole
    ? displayRoles.filter((r) => r !== "parent")
    : displayRoles;
  const visibleSections = SECTIONS.map((s) => ({
    ...s,
    items: s.items.filter((n) => !n.roles || n.roles.some((r) => effectiveRoles.includes(r))),
  })).filter((s) => s.items.length > 0);
  const primaryRole = displayRoles[0] === "super_admin" ? "admin" : displayRoles[0] ?? "user";

  return (
    <div className="min-h-screen bg-background flex font-sans text-foreground">
      {/* Sidebar */}
      <aside className={`w-64 bg-sidebar text-sidebar-foreground flex-col shrink-0 sticky top-0 h-screen ${isParentOnly ? "hidden lg:flex" : "flex"}`}>
        <div className="p-6">
          <Link to="/dashboard" className="flex items-center gap-3">
            <SchoolLogo className="size-12 shrink-0 rounded-lg border border-white/15 p-1" />
            <div className="leading-tight">
              <h1 className="font-display font-bold text-lg tracking-tight">JEC Nairobi</h1>
              <p className="text-[10px] text-white/60 uppercase tracking-widest">Educational Centre</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 px-4 py-2 overflow-y-auto">
          {visibleSections.map((section) => (
            <div key={section.title} className="mb-4">
              <p className="px-3 mb-1 text-[10px] font-bold uppercase tracking-widest text-white/40">
                {section.title}
              </p>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const active = location === item.to || location.startsWith(item.to + "/");
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`min-h-11 px-3 py-2 rounded-md flex items-center gap-3 text-sm transition-colors active:scale-[0.98] ${
                        active
                          ? "bg-white/10 text-white font-medium"
                          : "text-white/70 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      {active ? (
                        <span className="size-2 rounded-full bg-brand-gold" />
                      ) : (
                        <Icon className="size-4 opacity-70" />
                      )}
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="bg-brand-emerald/20 p-3 rounded-lg border border-brand-emerald/30">
            <p className="text-[11px] text-brand-emerald font-bold uppercase mb-1">Term Status</p>
            <p className="text-xs text-white/90">{termLabel()} • {new Date().getFullYear()}</p>
          </div>
          <button
            onClick={signOut}
            className="min-h-11 w-full flex items-center gap-2 text-xs text-white/70 hover:text-white transition-colors active:scale-[0.98]"
          >
            <LogOut className="size-3.5" /> Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col min-h-screen">
        <header className="min-h-16 border-b border-border bg-card flex items-center justify-between gap-3 px-4 py-3 lg:px-8 sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <h2 className="font-display font-bold text-lg lg:text-xl text-foreground">Jayden Educational Centre</h2>
            <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-full bg-secondary text-muted-foreground text-xs font-medium capitalize">
              {termLabel()}, {new Date().getFullYear()}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:block text-right">
              <p className="text-sm font-semibold leading-tight">
                {user?.user_metadata?.full_name || user?.email}
              </p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-tighter capitalize">
                {primaryRole}
              </p>
            </div>
            <div className="size-10 rounded-full bg-secondary border border-border flex items-center justify-center text-sm font-semibold text-muted-foreground">
              {(user?.email?.[0] ?? "?").toUpperCase()}
            </div>
          </div>
        </header>

        <div className={`flex-1 p-4 lg:p-8 ${isParentOnly ? "pb-24 lg:pb-8" : ""}`}>{children}</div>
        <footer className={`border-t border-border bg-card py-4 text-center text-xs text-muted-foreground ${isParentOnly ? "mb-20 lg:mb-0" : ""}`}>
          Powered by{" "}
          <a
            href="https://nemitechsolutions.co.ke"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-foreground hover:text-brand-navy"
          >
            Nemitech Solutions
          </a>
        </footer>
      </main>

      {isParentOnly && (
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgb(15_23_42_/_0.06)] lg:hidden">
          <div className="grid grid-cols-5">
            {PARENT_TABS.map((item) => {
              const active = location === item.to || location.startsWith(item.to + "/");
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`relative flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] font-semibold transition-colors active:scale-[0.98] ${
                    active ? "text-brand-navy" : "text-muted-foreground"
                  }`}
                >
                  {active && <span className="absolute top-0 h-1 w-8 rounded-b-full bg-brand-gold" />}
                  <Icon className="size-5" />
                  <span className="leading-tight">{item.label}</span>
                </Link>
              );
            })}

            <Sheet>
              <SheetTrigger asChild>
                <button
                  className={`relative flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] font-semibold transition-colors active:scale-[0.98] ${
                    PARENT_MORE_ITEMS.some((item) => location === item.to || location.startsWith(item.to + "/"))
                      ? "text-brand-navy"
                      : "text-muted-foreground"
                  }`}
                >
                  {PARENT_MORE_ITEMS.some((item) => location === item.to || location.startsWith(item.to + "/")) && (
                    <span className="absolute top-0 h-1 w-8 rounded-b-full bg-brand-gold" />
                  )}
                  <MoreHorizontal className="size-5" />
                  <span className="leading-tight">More</span>
                </button>
              </SheetTrigger>
              <SheetContent side="bottom" className="rounded-t-2xl px-4 pb-8 pt-5">
                <SheetHeader className="text-left">
                  <SheetTitle>More</SheetTitle>
                </SheetHeader>
                <div className="mt-4 space-y-2">
                  {PARENT_MORE_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <SheetClose asChild key={item.to}>
                        <Link
                          to={item.to}
                          className="flex min-h-12 items-center gap-3 rounded-lg border border-border px-4 py-3 text-sm font-semibold text-foreground hover:bg-secondary active:scale-[0.98]"
                        >
                          <Icon className="size-5 text-brand-navy" />
                          {item.label}
                        </Link>
                      </SheetClose>
                    );
                  })}
                  <button
                    onClick={signOut}
                    className="flex min-h-12 w-full items-center gap-3 rounded-lg border border-border px-4 py-3 text-sm font-semibold text-foreground hover:bg-secondary active:scale-[0.98]"
                  >
                    <LogOut className="size-5 text-brand-navy" />
                    Sign Out
                  </button>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </nav>
      )}
    </div>
  );
}
