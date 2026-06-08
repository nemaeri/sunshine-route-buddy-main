import { useEffect } from "react";
import { toast } from "sonner";

const VERSION_KEY = "jec-app-version";
const CHECK_INTERVAL_MS = 30_000;

export function AppVersionRefresher() {
  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;

    const checkVersion = async () => {
      try {
        const res = await fetch(`/app-version.json?t=${Date.now()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const payload = (await res.json()) as { version?: string };
        if (!payload.version || cancelled) return;

        const current = localStorage.getItem(VERSION_KEY);
        if (!current) {
          localStorage.setItem(VERSION_KEY, payload.version);
          return;
        }
        if (current !== payload.version) {
          localStorage.setItem(VERSION_KEY, payload.version);
          toast.info("A newer version of JEC is ready. Refreshing...", {
            duration: 2500,
          });
          window.setTimeout(() => window.location.reload(), 1500);
        }
      } catch {
        // Keep the app quiet if the version check is unavailable.
      }
    };

    checkVersion();
    timer = window.setInterval(checkVersion, CHECK_INTERVAL_MS);

    return () => {
      cancelled = true;
      if (timer) window.clearInterval(timer);
    };
  }, []);

  return null;
}
