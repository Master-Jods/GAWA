export type PortalMode = "main" | "admin";

export const PORTAL_MODE: PortalMode =
  process.env.NEXT_PUBLIC_PORTAL === "admin" ? "admin" : "main";

export const IS_ADMIN_PORTAL = PORTAL_MODE === "admin";

export const MAIN_PORTAL_URL =
  process.env.NEXT_PUBLIC_MAIN_PORTAL_URL || "http://localhost:3000";

export const ADMIN_PORTAL_URL =
  process.env.NEXT_PUBLIC_ADMIN_PORTAL_URL || "http://localhost:3001";
