"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/ToastContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export interface AuthUser {
  id: string;
  full_name: string;
  phone: string;
  whatsapp_phone: string;
  email: string | null;
  club_handle: string | null;
  is_profile_complete: boolean;
  is_verified: boolean;
  created_at?: string;
}

interface OpenAuthModalOptions {
  ctaLabel?: string;
  onSuccess?: (user: AuthUser, token: string) => void;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  isModalOpen: boolean;
  modalCtaLabel: string;
  openAuthModal: (options?: OpenAuthModalOptions) => void;
  closeAuthModal: () => void;
  notifyAuthSuccess: (user: AuthUser, token: string) => void;
  setAuthSession: (user: AuthUser, token?: string) => void;
  refreshUser: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalCtaLabel, setModalCtaLabel] = useState("Continue");
  const successCallbackRef = useRef<((user: AuthUser, token: string) => void) | null>(null);

  const setAuthSession = useCallback((nextUser: AuthUser, nextToken?: string) => {
    setUser(nextUser);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("porunai_user", JSON.stringify(nextUser));
      if (nextToken) {
        setToken(nextToken);
        window.localStorage.setItem("porunai_token", nextToken);
      }
    }
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const storedToken =
        typeof window !== "undefined" ? window.localStorage.getItem("porunai_token") : null;
      const storedUser =
        typeof window !== "undefined" ? window.localStorage.getItem("porunai_user") : null;
      if (!storedToken && !storedUser) {
        setUser(null);
        setToken(null);
        return null;
      }
      const headers: Record<string, string> = {};
      if (storedToken) {
        headers.Authorization = `Bearer ${storedToken}`;
      }
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        method: "GET",
        credentials: "include",
        headers,
      });
      if (!res.ok) {
        if (res.status === 401 && typeof window !== "undefined") {
          window.localStorage.removeItem("porunai_user");
          window.localStorage.removeItem("porunai_token");
          setUser(null);
          setToken(null);
        }
        return null;
      }
      const data = await res.json();
      if (data?.user) {
        setUser(data.user);
        if (storedToken) setToken(storedToken);
        if (typeof window !== "undefined") {
          window.localStorage.setItem("porunai_user", JSON.stringify(data.user));
        }
        return data.user as AuthUser;
      }
      return null;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const openAuthModal = useCallback((options?: OpenAuthModalOptions) => {
    setModalCtaLabel(options?.ctaLabel || "Continue");
    successCallbackRef.current = options?.onSuccess ?? null;
    setIsModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsModalOpen(false);
    successCallbackRef.current = null;
  }, []);

  const notifyAuthSuccess = useCallback(
    (verifiedUser: AuthUser, verifiedToken: string) => {
      setAuthSession(verifiedUser, verifiedToken);
      const cb = successCallbackRef.current;
      successCallbackRef.current = null;
      setIsModalOpen(false);
      showToast(`Signed in as ${verifiedUser.full_name}`, "success");
      if (cb) {
        cb(verifiedUser, verifiedToken);
      }
    },
    [setAuthSession, showToast]
  );

  const logout = useCallback(async () => {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // ignore network errors on logout
    } finally {
      setUser(null);
      setToken(null);
      if (typeof window !== "undefined") {
        window.localStorage.removeItem("porunai_user");
        window.localStorage.removeItem("porunai_token");
      }
      showToast("Logged out successfully.", "info");
    }
  }, [showToast]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isModalOpen,
        modalCtaLabel,
        openAuthModal,
        closeAuthModal,
        notifyAuthSuccess,
        setAuthSession,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
