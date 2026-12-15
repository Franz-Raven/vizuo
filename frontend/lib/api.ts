import { trackRequest } from "@/lib/server-status";

// Same-origin path; next.config.ts proxies /api/* to the backend (BACKEND_URL).
const API_BASE_URL = "/api";

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;

  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };

  if (!("Content-Type" in headers) && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const config: RequestInit = {
    ...options,
    headers,
    credentials: "include",
  };

  // Shows the "waking up the server" notice if this takes more than a few seconds
  const done = trackRequest();
  let res: Response;
  let data: unknown = null;

  try {
    res = await fetch(url, config);

    const contentType = res.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      data = await res.json().catch(() => null);
    } else {
      data = await res.text().catch(() => null);
    }
  } finally {
    done();
  }

  if (!res.ok) {
    const maybeObj =
      typeof data === "object" && data !== null
        ? (data as Record<string, unknown>)
        : undefined;

    const msgFromObj =
      maybeObj && typeof maybeObj.error === "string"
        ? maybeObj.error
        : maybeObj && typeof maybeObj.message === "string"
        ? maybeObj.message
        : undefined;

    const msg =
      msgFromObj ??
      (typeof data === "string" && data.trim().length > 0
        ? data
        : `Request failed with status ${res.status}`);

    throw new Error(msg);
  }

  return data as T;
}

export { API_BASE_URL };
