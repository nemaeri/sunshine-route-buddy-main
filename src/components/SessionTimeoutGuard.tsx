import { useEffect, useMemo, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";

const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;
const WARNING_MS = 2 * 60 * 1000;
const CHECK_INTERVAL_MS = 15 * 1000;
const ACTIVITY_KEY = "jec:last-activity-at";

function formatRemaining(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes <= 0) return `${rest}s`;
  return `${minutes}m ${rest.toString().padStart(2, "0")}s`;
}

function now() {
  return Date.now();
}

function readLastActivity() {
  if (typeof window === "undefined") return now();
  const stored = Number(window.localStorage.getItem(ACTIVITY_KEY));
  return Number.isFinite(stored) && stored > 0 ? stored : now();
}

export function SessionTimeoutGuard() {
  const { session, signOut } = useAuth();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [remainingMs, setRemainingMs] = useState(INACTIVITY_LIMIT_MS);
  const lastWriteRef = useRef(0);
  const signingOutRef = useRef(false);
  const isAuthPage = pathname.startsWith("/auth");

  const warningVisible = useMemo(
    () => !!session && !isAuthPage && remainingMs <= WARNING_MS && remainingMs > 0,
    [session, isAuthPage, remainingMs],
  );

  useEffect(() => {
    if (!session || isAuthPage) return;

    const markActive = () => {
      const current = now();
      if (current - lastWriteRef.current < 1000) return;
      lastWriteRef.current = current;
      window.localStorage.setItem(ACTIVITY_KEY, String(current));
      setRemainingMs(INACTIVITY_LIMIT_MS);
    };

    const events = ["click", "keydown", "mousemove", "mousedown", "scroll", "touchstart", "focus"];
    events.forEach((event) => window.addEventListener(event, markActive, { passive: true }));
    markActive();

    return () => {
      events.forEach((event) => window.removeEventListener(event, markActive));
    };
  }, [session, isAuthPage]);

  useEffect(() => {
    if (!session || isAuthPage) return;

    const check = async () => {
      if (signingOutRef.current) return;

      const lastActivity = readLastActivity();
      const idleFor = now() - lastActivity;
      const nextRemaining = INACTIVITY_LIMIT_MS - idleFor;
      setRemainingMs(nextRemaining);

      const expiresAtMs = session.expires_at ? session.expires_at * 1000 : null;
      const sessionExpired = !!expiresAtMs && expiresAtMs <= now();
      if (nextRemaining <= 0 || sessionExpired) {
        signingOutRef.current = true;
        await signOut();
      }
    };

    check();
    const interval = window.setInterval(check, CHECK_INTERVAL_MS);
    const onStorage = (event: StorageEvent) => {
      if (event.key === ACTIVITY_KEY) check();
    };
    window.addEventListener("storage", onStorage);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("storage", onStorage);
    };
  }, [session, signOut, isAuthPage]);

  if (!warningVisible) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-[80] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl border border-amber-200 bg-white p-4 shadow-xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-foreground">Session timeout warning</p>
          <p className="text-xs text-muted-foreground">
            You will be signed out in {formatRemaining(remainingMs)} because the system is idle.
          </p>
        </div>
        <Button
          size="sm"
          className="min-h-11 shrink-0 active:scale-[0.98]"
          onClick={() => {
            const current = now();
            window.localStorage.setItem(ACTIVITY_KEY, String(current));
            setRemainingMs(INACTIVITY_LIMIT_MS);
          }}
        >
          Stay signed in
        </Button>
      </div>
    </div>
  );
}
