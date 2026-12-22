"use client";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1").replace(/\/$/, "");

if (process.env.NODE_ENV === "production" && API_BASE.includes("localhost")) {
  console.error(
    "[CONFIG] NEXT_PUBLIC_API_URL is not set — the shop will fail to reach the API in production.",
  );
}

// No request may hang the shop forever — matches the API's own 30s request timeout
const DEFAULT_TIMEOUT_MS = 30_000;
const AI_TIMEOUT_MS = 60_000;

const TOKEN_KEY = "jx_access_token";
const REFRESH_KEY = "jx_refresh_token";
const TYPE_KEY = "jx_auth_type";
const USER_EMAIL_KEY = "jx_user_email";

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
  type: "customer" | "staff";
}

export function getTokens(): StoredTokens | null {
  if (typeof window === "undefined") return null;
  const accessToken = localStorage.getItem(TOKEN_KEY);
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  const type = localStorage.getItem(TYPE_KEY) as "customer" | "staff" | null;
  if (!accessToken || !refreshToken || !type) return null;
  return { accessToken, refreshToken, type };
}

export function setTokens(accessToken: string, refreshToken: string, type: "customer" | "staff") {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_KEY, refreshToken);
  localStorage.setItem(TYPE_KEY, type);
}

export function clearTokens() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(TYPE_KEY);
  localStorage.removeItem(USER_EMAIL_KEY);
}

export function getUserEmail(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(USER_EMAIL_KEY);
}

export function setUserEmail(email: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(USER_EMAIL_KEY, email);
}

function base64UrlDecode(input: string) {
  let output = input.replace(/-/g, "+").replace(/_/g, "/");
  switch (output.length % 4) {
    case 0:
      break;
    case 2:
      output += "==";
      break;
    case 3:
      output += "=";
      break;
    default:
      throw new Error("Invalid base64url token");
  }
  return atob(output);
}

export interface JwtPayload {
  sub: string;
  role: string;
  type?: "customer" | "staff";
  storeId?: string;
  exp?: number;
  iat?: number;
}

export function decodeJwt(token: string): JwtPayload | null {
  try {
    const [, payload] = token.split(".");
    if (!payload) return null;
    return JSON.parse(base64UrlDecode(payload)) as JwtPayload;
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function parseError(res: Response): Promise<ApiError> {
  let message = `Request failed with ${res.status}`;
  try {
    const body = (await res.json()) as { message?: string | string[]; error?: string };
    if (Array.isArray(body.message)) message = body.message.join(". ");
    else if (typeof body.message === "string") message = body.message;
    else if (typeof body.error === "string") message = body.error;
  } catch {
    /* ignore */
  }
  return new ApiError(message, res.status);
}

type LoginResponse = CustomerLoginResponse | StaffLoginResponse;

// One rotation at a time, shared by every caller in the tab AND by other tabs
// on the same origin. The API rotates the refresh token on each call, so two
// tabs presenting the same token looks like theft — a staff session only
// survives that because of the server's 60s grace. The lock plus the re-read
// inside it lets the second tab adopt the first tab's tokens instead.
let refreshPromise: Promise<LoginResponse | null> | null = null;

async function rotateTokens(expectedRefreshToken: string): Promise<LoginResponse | null> {
  const doRotate = async (): Promise<LoginResponse | null> => {
    const current = getTokens();
    if (!current) throw new ApiError("You have been signed out.", 401);
    // Another tab rotated while we waited for the lock: nothing to do, the
    // new tokens are already in storage. Null tells the caller to re-read.
    if (current.refreshToken !== expectedRefreshToken) return null;

    const endpoint = current.type === "customer" ? "storefront/auth/refresh" : "auth/refresh";
    const res = await apiRequest<LoginResponse>(
      "POST",
      endpoint,
      { refreshToken: current.refreshToken },
      { skipAuth: true },
    );
    setTokens(res.accessToken, res.refreshToken, current.type);
    return res;
  };

  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request("jx-auth-refresh", doRotate);
  }
  return doRotate();
}

/** Concurrent 401s (and the 10-minute renewal) share a single rotation. */
function rotateTokensOnce(expectedRefreshToken: string): Promise<LoginResponse | null> {
  if (!refreshPromise) {
    refreshPromise = rotateTokens(expectedRefreshToken).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

/** Only an explicit 401/403 from the refresh endpoint ends the session. */
function endSession() {
  clearTokens();
  if (typeof window !== "undefined") {
    // The storage event does not fire in this tab — tell the AuthContext.
    window.dispatchEvent(new Event("jx:session-ended"));
  }
}

export async function apiRequest<T>(
  method: string,
  path: string,
  body?: unknown,
  { skipAuth, isRetry }: { skipAuth?: boolean; isRetry?: boolean } = {},
): Promise<T> {
  const url = path.startsWith("http") ? path : `${API_BASE}/${path.replace(/^\//, "")}`;
  const headers: Record<string, string> = {};

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (!skipAuth) {
    const stored = getTokens();
    if (stored?.accessToken) {
      headers["Authorization"] = `Bearer ${stored.accessToken}`;
    }
  }

  let res: Response;
  try {
    const timeoutMs = path.startsWith("ai/") || path.startsWith("/ai/") ? AI_TIMEOUT_MS : DEFAULT_TIMEOUT_MS;
    res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new ApiError("Request timed out — please try again.", 0);
    }
    throw new ApiError("Network error: Could not connect to the server.", 0);
  }

  if (!res.ok) {
    // If 401 Unauthorized and not already retrying or skipping auth, attempt token refresh
    if (res.status === 401 && !skipAuth && !isRetry) {
      const stored = getTokens();
      if (stored?.refreshToken) {
        try {
          await rotateTokensOnce(stored.refreshToken);
          // Retry original request with new token
          return apiRequest<T>(method, path, body, { skipAuth: false, isRetry: true });
        } catch (error) {
          // Offline, a 5xx or a timeout says nothing about the token's
          // validity — keep the session and let the next request retry.
          if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
            endSession();
          }
        }
      }
    }
    throw await parseError(res);
  }

  if (res.status === 204 || res.headers.get("content-length") === "0") {
    return undefined as T;
  }

  const json = (await res.json()) as { data?: T } | T;
  if (json && typeof json === "object" && "data" in json) {
    return (json as { data: T }).data;
  }
  return json as T;
}

export const api = {
  get: <T>(path: string) => apiRequest<T>("GET", path),
  post: <T>(path: string, body?: unknown) => apiRequest<T>("POST", path, body),
  put: <T>(path: string, body?: unknown) => apiRequest<T>("PUT", path, body),
  patch: <T>(path: string, body?: unknown) => apiRequest<T>("PATCH", path, body),
  delete: <T>(path: string) => apiRequest<T>("DELETE", path),
};

export interface CustomerLoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
  customer: {
    id: string;
    firstName: string;
    lastName: string | null;
    phone: string | null;
    email: string | null;
    avatarUrl: string | null;
    /** True once the customer has set a sign-in PIN from their profile. */
    hasPin: boolean;
    role: string;
  };
}

export interface StaffLoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
  staff: {
    id: string;
    firstName: string;
    lastName: string | null;
    email: string | null;
    phone: string | null;
    role: string;
    storeId: string;
    avatarUrl: string | null;
    requiresPinChange: boolean;
    requiresPasswordChange: boolean;
  };
}

/**
 * Renews the stored session, sharing one rotation across callers and tabs.
 * Returns the login response when THIS caller performed the rotation, or null
 * when another tab already did it — the caller then adopts the stored tokens
 * and re-reads the profile instead of rotating a second time.
 */
export async function refreshSession(
  refreshToken: string,
  type: "customer" | "staff",
): Promise<LoginResponse | null> {
  const stored = getTokens();
  // A different session kind since the caller read it (another sign-in):
  // adopt what is stored rather than rotating a token for the old account.
  if (stored && stored.type !== type) return null;
  return rotateTokensOnce(refreshToken);
}
