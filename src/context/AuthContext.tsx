"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { isAdminRole } from "@/config/site";
import {
  api,
  apiRequest,
  ApiError,
  clearTokens,
  getTokens,
  getUserEmail,
  setTokens,
  setUserEmail,
  refreshSession,
  type CustomerLoginResponse,
  type StaffLoginResponse,
} from "@/lib/api";

export interface Profile {
  id: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  has_pin: boolean;
  /** User-editable notification preferences (order updates, promotions…). */
  preferences: Record<string, boolean> | null;
  /** customer / owner / manager / supervisor / cashier / pharmacist / stock_officer */
  role: string | null;
}

interface AuthUser {
  id: string;
  email: string;
  type: "customer" | "staff";
}

/** Shape returned by `GET storefront/auth/me` for either audience. */
interface MeProfile {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  hasPin?: boolean;
  role?: string | null;
}

interface AuthResult {
  error: string | null;
  /** Which kind of session the API resolved, so the caller can route. */
  session?: "customer" | "staff";
}

interface AuthContextValue {
  user: AuthUser | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signInWithPin: (email: string, pin: string) => Promise<AuthResult>;
  signUp: (name: string, email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<AuthResult>;
  updateProfile: (data: Partial<Profile>) => Promise<AuthResult>;
  setPin: (pin: string, currentPassword: string) => Promise<AuthResult>;
  updatePreferences: (prefs: Record<string, boolean>) => Promise<AuthResult>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<AuthResult>;
  deleteAccount: () => Promise<AuthResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const PREFS_KEY = "jx_preferences";

function loadPreferences(userId: string): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, Record<string, boolean>>) : {};
    return map[userId] ?? {};
  } catch {
    return {};
  }
}

function savePreferences(userId: string, prefs: Record<string, boolean>) {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, Record<string, boolean>>) : {};
    map[userId] = prefs;
    localStorage.setItem(PREFS_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

function buildFullName(firstName: string, lastName: string | null) {
  return `${firstName ?? ""} ${lastName ?? ""}`.trim() || null;
}

function splitName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? "";
  const lastName = parts.slice(1).join(" ");
  return { firstName, lastName };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const applyCustomer = useCallback((res: CustomerLoginResponse) => {
    const { customer, accessToken, refreshToken } = res;
    setTokens(accessToken, refreshToken, "customer");
    setUserEmail(customer.email ?? "");
    setUser({
      id: customer.id,
      email: customer.email ?? "",
      type: "customer",
    });
    setProfile({
      id: customer.id,
      full_name: buildFullName(customer.firstName, customer.lastName),
      phone: customer.phone,
      avatar_url: customer.avatarUrl,
      has_pin: customer.hasPin === true,
      preferences: loadPreferences(customer.id),
      role: customer.role ?? "customer",
    });
  }, []);

  const applyStaff = useCallback((res: StaffLoginResponse, email: string) => {
    const { staff, accessToken, refreshToken } = res;
    setTokens(accessToken, refreshToken, "staff");
    setUserEmail(email);
    setUser({
      id: staff.id,
      email,
      type: "staff",
    });
    setProfile({
      id: staff.id,
      full_name: buildFullName(staff.firstName, staff.lastName),
      phone: staff.phone,
      avatar_url: staff.avatarUrl,
      has_pin: !staff.requiresPinChange,
      preferences: loadPreferences(staff.id),
      role: staff.role,
    });
  }, []);

  // One resolved sign-in: the API decides whether this email is a staff member
  // or a customer (staff first) and answers with the matching session shape.
  // The form never retries against the other endpoint, so a wrong password is
  // reported as a wrong password instead of being masked by a second attempt.
  const applySession = useCallback(
    (res: CustomerLoginResponse | StaffLoginResponse, email: string) => {
      if ("staff" in res) {
        applyStaff(res, email);
        return "staff" as const;
      }
      applyCustomer(res);
      return "customer" as const;
    },
    [applyCustomer, applyStaff],
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      try {
        const res = await apiRequest<CustomerLoginResponse | StaffLoginResponse>(
          "POST",
          "storefront/auth/login",
          { email: email.trim().toLowerCase(), password },
          { skipAuth: true },
        );
        const session = applySession(res, email.trim().toLowerCase());
        return { error: null, session };
      } catch (e) {
        return { error: (e as Error).message ?? "Invalid email or password." };
      }
    },
    [applySession],
  );

  const signInWithPin = useCallback(
    async (email: string, pin: string) => {
      try {
        const res = await apiRequest<CustomerLoginResponse | StaffLoginResponse>(
          "POST",
          "storefront/auth/pin-login",
          { email: email.trim().toLowerCase(), pin },
          { skipAuth: true },
        );
        const session = applySession(res, email.trim().toLowerCase());
        return { error: null, session };
      } catch (e) {
        return { error: (e as Error).message ?? "Invalid PIN." };
      }
    },
    [applySession],
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      const { firstName, lastName } = splitName(name);
      try {
        const res = await apiRequest<CustomerLoginResponse>(
          "POST",
          "storefront/auth/register",
          { firstName, lastName: lastName || firstName, email, password },
          { skipAuth: true },
        );
        applyCustomer(res);
        return { error: null };
      } catch (e) {
        return { error: (e as Error).message ?? "Could not create account." };
      }
    },
    [applyCustomer],
  );

  const signOut = useCallback(async () => {
    const stored = getTokens();
    if (stored) {
      const endpoint = stored.type === "customer" ? "storefront/auth/logout" : "auth/logout";
      try {
        await apiRequest("POST", endpoint, { refreshToken: stored.refreshToken }, { skipAuth: true });
      } catch {
        /* ignore network/logout errors */
      }
    }
    clearTokens();
    setUser(null);
    setProfile(null);
  }, []);

  const resetPassword = useCallback(async (_email: string) => {
    return { error: "Password reset is not available for customer accounts yet." };
  }, []);

  const updateProfile = useCallback(
    async (data: Partial<Profile>) => {
      if (!user || !profile) return { error: "Not signed in." };
      if (user.type === "staff") {
        return { error: "Staff profiles are managed in the POS app." };
      }
      const { firstName, lastName } = splitName(data.full_name ?? profile.full_name ?? "");
      const payload = {
        firstName,
        lastName,
        phone: data.phone,
        avatarUrl: data.avatar_url,
      };

      try {
        const res = await api.put<CustomerLoginResponse["customer"]>("storefront/auth/me", payload);
        setProfile({
          ...profile,
          full_name: buildFullName(res.firstName, res.lastName),
          phone: res.phone ?? data.phone ?? profile.phone,
          avatar_url: res.avatarUrl ?? data.avatar_url ?? profile.avatar_url,
        });
        return { error: null };
      } catch (e) {
        return { error: (e as Error).message ?? "Could not update profile." };
      }
    },
    [user, profile],
  );

  const setPin = useCallback(
    async (pin: string, currentPassword: string) => {
      if (!user) return { error: "Not signed in." };
      if (user.type === "staff") {
        // Staff PINs live on staff_profile and are managed in the POS app.
        return { error: "Staff PINs are managed in the POS app." };
      }
      try {
        await api.put("storefront/auth/me/pin", { pin, currentPassword });
        setProfile((p) => (p ? { ...p, has_pin: true } : p));
        return { error: null };
      } catch (e) {
        return { error: (e as Error).message ?? "Could not save PIN." };
      }
    },
    [user],
  );

  const updatePreferences = useCallback(
    async (prefs: Record<string, boolean>) => {
      if (!user) return { error: "Not signed in." };
      const next = { ...profile?.preferences, ...prefs };
      savePreferences(user.id, next);
      setProfile((p) => (p ? { ...p, preferences: next } : p));
      return { error: null };
    },
    [user, profile],
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!user) return { error: "Not signed in." };
      try {
        await api.put("storefront/auth/me/password", { currentPassword, newPassword });
        return { error: null };
      } catch (e) {
        return { error: (e as Error).message ?? "Could not change password." };
      }
    },
    [user],
  );

  const deleteAccount = useCallback(async () => {
    return { error: "Account deletion is not available through the API." };
  }, []);

  // Used when another tab performed the rotation: this tab adopts the stored
  // tokens and re-reads the profile instead of rotating a second time (the
  // API reads a second presentation of the old token as theft).
  const applyProfile = useCallback((me: MeProfile, type: "customer" | "staff") => {
    const email = me.email ?? getUserEmail() ?? "";
    setUserEmail(email);
    setUser({ id: me.id, email, type });
    setProfile({
      id: me.id,
      full_name: buildFullName(me.firstName, me.lastName),
      phone: me.phone,
      avatar_url: me.avatarUrl,
      has_pin: me.hasPin === true,
      preferences: loadPreferences(me.id),
      role: me.role ?? (type === "customer" ? "customer" : null),
    });
  }, []);

  // One renewal path for startup and the 10-minute timer. Only a 401/403 from
  // the refresh endpoint ends the session: a dead network, a 5xx or a slow
  // response used to sign the user out (the 10-second race made even a slow
  // but successful renewal a logout), which is what shoppers on flaky data
  // and staff on shop Wi-Fi were hitting.
  const restoreSession = useCallback(async () => {
    const stored = getTokens();
    if (!stored) {
      setUser(null);
      setProfile(null);
      return;
    }
    try {
      const res = await refreshSession(stored.refreshToken, stored.type);
      if (res) {
        applySession(res, getUserEmail() ?? "");
        return;
      }
      const me = await api.get<MeProfile>("storefront/auth/me");
      applyProfile(me, stored.type);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
        clearTokens();
        setUser(null);
        setProfile(null);
      }
      // Anything else: keep the tokens, the next request or tick retries.
    }
  }, [applySession, applyProfile]);

  useEffect(() => {
    if (getTokens()) {
      void restoreSession().finally(() => setLoading(false));
    } else {
      setLoading(false);
    }

    const interval = setInterval(() => {
      // lib/api single-flights the rotation, so a slow renewal cannot overlap
      // the next tick, and a second tab cannot rotate the same token twice.
      if (getTokens()) void restoreSession();
    }, 10 * 60 * 1000);

    return () => clearInterval(interval);
  }, [restoreSession]);

  // A 401/403 from the refresh endpoint inside apiRequest clears the tokens
  // and fires this event; bring this tab's UI back to the signed-out state.
  useEffect(() => {
    const onSessionEnded = () => {
      setUser(null);
      setProfile(null);
    };
    window.addEventListener("jx:session-ended", onSessionEnded);
    return () => window.removeEventListener("jx:session-ended", onSessionEnded);
  }, []);

  const value: AuthContextValue = {
    user,
    profile,
    loading,
    signIn,
    signInWithPin,
    signUp,
    signOut,
    resetPassword,
    updateProfile,
    setPin,
    updatePreferences,
    changePassword,
    deleteAccount,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Convenience selector for admin-gated UI. */
export function useAdmin() {
  const { user, profile, loading } = useAuth();
  return {
    user,
    role: profile?.role ?? null,
    isAdmin: isAdminRole(profile?.role),
    loading,
  };
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
