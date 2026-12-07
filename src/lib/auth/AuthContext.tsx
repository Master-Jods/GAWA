"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import { ADMIN_PORTAL_URL, IS_ADMIN_PORTAL, MAIN_PORTAL_URL } from "@/lib/portal";

export type UserRole = "talent" | "business" | "admin";

export interface AccountProfile {
  id: string;
  display_name: string;
  bio?: string | null;
  avatar_path?: string | null;
  banner_path?: string | null;
  avatar_color?: string | null;
  location?: string | null;
  profile_visible: boolean;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: AccountProfile | null;
  role: UserRole;
  loading: boolean;
  mfaVerified: boolean;
  signIn: (
    email: string,
    password: string,
    expectedRole?: "talent" | "business" | "admin"
  ) => Promise<{ error?: string; role?: UserRole }>;
  signUp: (params: {
    email: string;
    password: string;
    displayName: string;
    role: "talent" | "business";
    businessName?: string;
  }) => Promise<{ error?: string; requiresEmailConfirmation?: boolean; role?: UserRole }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  signInWithGoogle: () => Promise<{ error?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [role, setRole] = useState<UserRole>("talent");
  const [loading, setLoading] = useState(true);
  const [mfaVerified, setMfaVerified] = useState(false);
  const signInInFlightRef = useRef(false);

  const fetchUserData = async (currentUser: User): Promise<UserRole> => {
    let resolvedRole: UserRole = "talent";
    try {
      // 1. Fetch role from account_roles
      const { data: roleData, error: roleError } = await supabase
        .from("account_roles")
        .select("role")
        .eq("user_id", currentUser.id)
        .order("created_at", { ascending: false });

      if (!roleError && roleData && roleData.length > 0) {
        // If user has admin role, give priority to admin
        const roles = roleData.map((r) => r.role as UserRole);
        if (roles.includes("admin")) {
          resolvedRole = "admin";
        } else if (roles.includes("business")) {
          resolvedRole = "business";
        } else {
          resolvedRole = "talent";
        }
      }
      setRole(resolvedRole);

      // 2. Fetch profile from account_profiles
      const { data: profileData } = await supabase
        .from("account_profiles")
        .select("id, display_name, bio, avatar_path, banner_path, avatar_color, location, profile_visible")
        .eq("id", currentUser.id)
        .single();

      if (profileData) {
        setProfile(profileData as AccountProfile);
      }
    } catch (err) {
      console.error("Error fetching user profile/roles:", err);
    }
    const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    setMfaVerified(!assuranceError && assurance?.currentLevel === "aal2");
    return resolvedRole;
  };

  const applyHardcodedAdminSession = (adminUser: {
    id: string;
    email: string;
    displayName: string;
  }) => {
    const syntheticUser = {
      id: adminUser.id,
      email: adminUser.email,
      aud: "authenticated",
      role: "authenticated",
      app_metadata: { provider: "admin-portal" },
      user_metadata: { display_name: adminUser.displayName, role: "admin" },
      created_at: new Date().toISOString(),
    } as unknown as User;

    setSession(null);
    setUser(syntheticUser);
    setProfile({
      id: adminUser.id,
      display_name: adminUser.displayName,
      avatar_color: "#162660",
      profile_visible: false,
    });
    setRole("admin");
    setMfaVerified(true);
  };

  useEffect(() => {
    let active = true;

    const initSession = async () => {
      if (IS_ADMIN_PORTAL) {
        try {
          const res = await fetch("/api/auth/admin-login", { cache: "no-store" });
          if (res.ok) {
            const data = await res.json();
            if (active && data?.authenticated && data?.user) {
              applyHardcodedAdminSession(data.user);
              setLoading(false);
              return;
            }
          }
        } catch {
          // fall through to Supabase session check
        }
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active) return;

      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchUserData(session.user)
          .then(async (resolvedRole) => {
            if (
              (IS_ADMIN_PORTAL && resolvedRole !== "admin") ||
              (!IS_ADMIN_PORTAL && resolvedRole === "admin")
            ) {
              await supabase.auth.signOut();
              setSession(null);
              setUser(null);
              setProfile(null);
              setRole(IS_ADMIN_PORTAL ? "admin" : "talent");
              setMfaVerified(false);
            }
          })
          .finally(() => {
            if (active) setLoading(false);
          });
      } else {
        setLoading(false);
      }
    };

    initSession();

    // Listen to auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      // Wait for signIn() to finish role/status checks before exposing the user session
      if (signInInFlightRef.current) {
        return;
      }
      // Keep hardcoded admin portal session intact when no Supabase session is active
      if (IS_ADMIN_PORTAL && !newSession) {
        return;
      }
      setSession(newSession);
      setUser(newSession?.user ?? null);
      if (newSession?.user) {
        setMfaVerified(false);
        // Avoid holding the Auth event lock while issuing more Auth requests.
        setTimeout(() => { fetchUserData(newSession.user).finally(() => setLoading(false)); }, 0);
        return;
      } else {
        setProfile(null);
        setRole("talent");
        setMfaVerified(false);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (
    email: string,
    password: string,
    expectedRole?: "talent" | "business" | "admin"
  ) => {
    signInInFlightRef.current = true;
    try {
      if (IS_ADMIN_PORTAL) {
        try {
          const adminRes = await fetch("/api/auth/admin-login", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-gawa-csrf": "1",
            },
            body: JSON.stringify({ email, password }),
          });
          if (adminRes.ok) {
            const adminData = await adminRes.json();
            if (adminData?.authenticated && adminData?.user) {
              applyHardcodedAdminSession(adminData.user);
              return { role: "admin" as UserRole };
            }
          }
        } catch {
          // fall through to Supabase Auth check
        }
      }

      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      if (!data.user) return { error: "Unable to establish your account identity." };
      const { data: status, error: statusError } = await supabase.from("account_statuses")
        .select("status").eq("user_id", data.user.id).single();
      if (statusError || status?.status !== "active") {
        await supabase.auth.signOut();
        return { error: "Your account is not active or could not be checked." };
      }
      const actualRole = await fetchUserData(data.user);
      if (IS_ADMIN_PORTAL && actualRole !== "admin") {
        await supabase.auth.signOut();
        return {
          error: `This portal is restricted to GAWA administrators. Please sign in at ${MAIN_PORTAL_URL}.`,
        };
      }
      if (!IS_ADMIN_PORTAL && actualRole === "admin") {
        await supabase.auth.signOut();
        return {
          error: `Admin accounts must sign in through the GAWA Admin Portal (${ADMIN_PORTAL_URL}).`,
        };
      }
      if (expectedRole && expectedRole !== actualRole) {
        await supabase.auth.signOut();
        return { error: `Please use the ${actualRole} login tab for this account.` };
      }
      setSession(data.session ?? null);
      setUser(data.user);
      // An AAL1 session can only proceed through the mandatory Authenticator gate.
      return { role: actualRole };
    } finally {
      signInInFlightRef.current = false;
    }
  };

  const signUp = async ({
    email,
    password,
    displayName,
    role: chosenRole,
    businessName,
  }: {
    email: string;
    password: string;
    displayName: string;
    role: "talent" | "business";
    businessName?: string;
  }) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: typeof window !== "undefined"
          ? new URL("/", window.location.origin).toString()
          : undefined,
        data: {
          display_name: displayName,
          role: chosenRole,
          business_name: chosenRole === "business" ? businessName || `${displayName}'s Business` : undefined,
        },
      },
    });

    if (error) {
      return { error: error.message };
    }

    if (data.session && data.user) {
      await supabase.auth.signOut();
      return { error: "Signup email confirmation must be enabled in Supabase before registration can continue." };
    }

    // Email confirmation required
    return { requiresEmailConfirmation: true, role: chosenRole };
  };

  const signOut = async () => {
    if (IS_ADMIN_PORTAL) {
      try {
        await fetch("/api/auth/admin-login", { method: "DELETE" });
      } catch {
        // ignore admin logout errors
      }
    }
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore logout API errors
    }
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
    setRole(IS_ADMIN_PORTAL ? "admin" : "talent");
    setMfaVerified(false);
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchUserData(user);
    }
  };

  const signInWithGoogle = async (): Promise<{ error?: string }> => {
    try {
      const res = await fetch("/api/auth/google");
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return { error: data.error || "Failed to initiate Google sign-in" };
      }
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
        return {};
      }
      return { error: "No redirect URL received" };
    } catch (err: any) {
      return { error: err?.message || "Network error" };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        role,
        loading,
        mfaVerified,
        signIn,
        signUp,
        signOut,
        refreshProfile,
        signInWithGoogle,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
