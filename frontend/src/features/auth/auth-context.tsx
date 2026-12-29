"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ApiError, apiRequest } from "@/lib/api";
import type { ApiSuccess, AuthUser } from "@/lib/types";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isAdmin: boolean;
  isTeacher: boolean;
  sessionExpired: boolean;
  clearSessionExpired: () => void;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<ApiSuccess<{ user: AuthUser }>>("/auth/me");
      setUser(res.data.user);
      setSessionExpired(false);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setUser((prev) => {
          if (prev) setSessionExpired(true);
          return null;
        });
      }
      // On transient network/offline error, keep current state instead of forcing logout
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<ApiSuccess<{ user: AuthUser }>>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, client: "web" }),
    });
    setUser(res.data.user);
    setSessionExpired(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest("/auth/logout", {
        method: "POST",
        body: JSON.stringify({}),
      });
    } finally {
      setUser(null);
      setSessionExpired(false);
    }
  }, []);

  const clearSessionExpired = useCallback(() => {
    setSessionExpired(false);
  }, []);

  const isAdmin = Boolean(user?.roles.includes("ADMIN"));
  const isTeacher = Boolean(user?.roles.includes("TEACHER"));

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        isTeacher,
        sessionExpired,
        clearSessionExpired,
        refreshUser,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
