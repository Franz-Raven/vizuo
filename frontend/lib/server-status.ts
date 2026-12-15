// Tracks API requests that are taking unusually long. On Render's free tier the backend
// sleeps after ~15 minutes idle and needs up to a minute to start again. Showing a
// "waking up" notice then is better than a spinner that looks frozen.

/** A request still pending after this long counts as slow. */
const SLOW_REQUEST_MS = 3000;

let slowCount = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeSlowRequests(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSlowRequestCount() {
  return slowCount;
}

/**
 * Call when a request starts. Call the returned function when it settles.
 * If it is still pending after SLOW_REQUEST_MS, it counts as slow until it settles.
 */
export function trackRequest(): () => void {
  let isSlow = false;
  const timer = setTimeout(() => {
    isSlow = true;
    slowCount += 1;
    emit();
  }, SLOW_REQUEST_MS);

  return () => {
    clearTimeout(timer);
    if (isSlow) {
      slowCount -= 1;
      emit();
    }
  };
}

let wakeSent = false;

/**
 * Fire-and-forget ping so a sleeping backend starts booting as soon as the site opens,
 * while the user is still reading the landing page or typing their password.
 * Sent at most once per page load.
 */
export function wakeBackend() {
  if (wakeSent || typeof window === "undefined") return;
  wakeSent = true;
  fetch("/api/health", { cache: "no-store" }).catch(() => {
    // Best-effort only: a failure here means the real request will show the notice
  });
}
