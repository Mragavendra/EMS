"use client";

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch, errorMessage, PASSWORD_CHANGE_EVENT, SESSION_EXPIRED_EVENT } from "./api";
import type { Role, User } from "@/types";

export type { Role };
export type AuthUser = User;

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  authError: string | null;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  /** Replaces the cached user after a profile change. */
  setUser: (user: User) => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const router = useRouter();

  const refresh = useCallback(async () => {
    try {
      setUserState(await apiFetch<User>("/api/auth/me"));
      setAuthError(null);
    } catch (error) {
      setUserState(null);
      if (!(error instanceof ApiError && error.status === 401)) {
        setAuthError(`Unable to verify your session: ${errorMessage(error)}`);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(refresh).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [refresh]);

  useEffect(() => {
    function onExpired() {
      setUserState((current) => {
        if (current) setAuthError("Your session expired. Please sign in again.");
        return null;
      });
    }
    function onPasswordChange() {
      setUserState((current) => (current ? { ...current, mustChangePassword: true } : current));
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    window.addEventListener(PASSWORD_CHANGE_EVENT, onPasswordChange);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      window.removeEventListener(PASSWORD_CHANGE_EVENT, onPasswordChange);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiFetch<{ user: User }>("/api/auth/login", { method: "POST", body: { email, password } });
    setAuthError(null);
    setUserState(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUserState(null);
      router.push("/login");
    }
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, loading, authError, login, logout, setUser: setUserState, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
