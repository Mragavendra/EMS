export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

export interface ApiOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  query?: Query;
}

/** Fired when the session is gone, so the auth layer can send the user to sign in. */
export const SESSION_EXPIRED_EVENT = "EMS:session-expired";
/** Fired when the server requires a password change before anything else. */
export const PASSWORD_CHANGE_EVENT = "EMS:password-change-required";

export function buildUrl(path: string, query?: Query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

/**
 * Calls the API on this origin (proxied to the backend). Authentication uses
 * the httpOnly session cookie; the X-Requested-With header is the CSRF check.
 */
export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { body, query, headers, ...rest } = options;
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;

  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), {
      credentials: "same-origin",
      ...rest,
      headers: {
        "X-Requested-With": "EMS",
        ...(body !== undefined && !isForm ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const error = new ApiError(data.message || `Request failed (${res.status})`, res.status, data.code);
    if (typeof window !== "undefined") {
      if (res.status === 401 && !path.startsWith("/api/auth/login")) {
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      } else if (data.code === "PASSWORD_CHANGE_REQUIRED") {
        window.dispatchEvent(new Event(PASSWORD_CHANGE_EVENT));
      }
    }
    throw error;
  }
  return data as T;
}

export function errorMessage(error: unknown, fallback = "Something went wrong") {
  return error instanceof ApiError ? error.message : error instanceof Error ? error.message : fallback;
}
