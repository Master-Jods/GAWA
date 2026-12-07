import { createHmac, timingSafeEqual } from "node:crypto";
import { createServerAdminClient } from "@/lib/supabase/server";

export const ADMIN_SESSION_COOKIE = "gawa-admin-session";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export const HARDCODED_ADMIN = {
  email: (process.env.ADMIN_HARDCODED_EMAIL || "admin@gawa.ph").trim().toLowerCase(),
  password: process.env.ADMIN_HARDCODED_PASSWORD || "GawaAdmin2026!",
  displayName: "GAWA Administrator",
};

export interface HardcodedAdminSession {
  id: string;
  email: string;
  displayName: string;
  exp: number;
}

function getSigningSecret(): string {
  const base =
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "gawa-local-admin-portal-secret";
  return createHmac("sha256", "gawa-admin-session-v1").update(base).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function verifyHardcodedAdminCredentials(
  email: string,
  password: string
): boolean {
  const normalizedEmail = email.trim().toLowerCase();
  return (
    safeEqual(normalizedEmail, HARDCODED_ADMIN.email) &&
    safeEqual(password, HARDCODED_ADMIN.password)
  );
}

export function signAdminSessionToken(
  payload: Omit<HardcodedAdminSession, "exp">
): string {
  const session: HardcodedAdminSession = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ADMIN_SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
  const sig = createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyAdminSessionToken(
  token: string | undefined | null
): HardcodedAdminSession | null {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as HardcodedAdminSession;
    if (
      !parsed?.id ||
      !parsed?.email ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Resolves a real database UUID for the hardcoded admin so audit logs and
 * foreign-key columns (reviewed_by, assigned_admin_id) remain valid.
 */
export async function resolveHardcodedAdminId(): Promise<string> {
  try {
    const supabase = createServerAdminClient();

    // 1. Check if an admin user already exists in account_roles
    const { data: existingAdmin } = await supabase
      .from("account_roles")
      .select("user_id")
      .eq("role", "admin")
      .limit(1)
      .maybeSingle();

    if (existingAdmin?.user_id) {
      return existingAdmin.user_id;
    }

    // 2. Otherwise provision the hardcoded admin in Supabase Auth + core tables
    const { data: created, error: createErr } =
      await supabase.auth.admin.createUser({
        email: HARDCODED_ADMIN.email,
        password: HARDCODED_ADMIN.password,
        email_confirm: true,
        user_metadata: {
          display_name: HARDCODED_ADMIN.displayName,
          role: "admin",
        },
      });

    let userId = created?.user?.id;

    if (createErr || !userId) {
      // User may already exist in auth.users without an admin role row
      const { data: listData } = await supabase.auth.admin.listUsers({
        page: 1,
        perPage: 100,
      });
      const match = listData?.users?.find(
        (u) => u.email?.toLowerCase() === HARDCODED_ADMIN.email
      );
      userId = match?.id;
    }

    if (userId) {
      await supabase.from("account_profiles").upsert(
        {
          id: userId,
          display_name: HARDCODED_ADMIN.displayName,
          profile_visible: false,
        },
        { onConflict: "id" }
      );
      await supabase.from("account_roles").upsert(
        { user_id: userId, role: "admin" },
        { onConflict: "user_id,role" }
      );
      await supabase.from("account_statuses").upsert(
        { user_id: userId, status: "active" },
        { onConflict: "user_id" }
      );
      return userId;
    }
  } catch (err) {
    console.error("[resolveHardcodedAdminId warning]:", err);
  }

  return "00000000-0000-0000-0000-000000000001";
}
