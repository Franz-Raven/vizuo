"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getSlowRequestCount, subscribeSlowRequests, wakeBackend } from "@/lib/server-status";

/**
 * Mounted once in the root layout:
 * - pings the backend on first load so it starts waking up early
 * - shows a small notice while any API request is slow (e.g. the server is starting)
 */
export default function ServerWakeNotice() {
  const slowCount = useSyncExternalStore(
    subscribeSlowRequests,
    getSlowRequestCount,
    () => 0
  );

  useEffect(() => {
    wakeBackend();
  }, []);

  if (slowCount === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-[100] -translate-x-1/2 flex items-center gap-3 rounded-full border border-border bg-card/95 px-4 py-2 text-sm text-foreground shadow-lg"
    >
      <span className="h-4 w-4 shrink-0 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
      <span>Waking up the server, this can take up to a minute…</span>
    </div>
  );
}
