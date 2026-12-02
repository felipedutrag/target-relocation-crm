"use client";

import { useEffect, useState, type ComponentType } from "react";
import { usePathname } from "next/navigation";

export function DeferredSiteTracker() {
  const pathname = usePathname();
  const [Tracker, setTracker] = useState<ComponentType | null>(null);
  const enabled = !/^\/(crm|login|oauth)(\/|$)/.test(pathname || "/");

  useEffect(() => {
    if (!enabled || Tracker) return;
    let cancelled = false;
    let idleId: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const loadTracker = () => {
      void import("./site-tracker").then(module => {
        if (!cancelled) setTracker(() => module.SiteTracker);
      }).catch(() => {});
    };
    const schedule = () => {
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(loadTracker, { timeout: 2000 });
      } else {
        timer = setTimeout(loadTracker, 500);
      }
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("load", schedule);
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
      clearTimeout(timer);
    };
  }, [enabled, Tracker]);

  return enabled && Tracker ? <Tracker /> : null;
}
