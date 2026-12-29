import type { AppRole } from "@/types/database";

/** Roles allowed into /admin and its data endpoints */
export const STAFF_ROLES: AppRole[] = [
  "super_admin",
  "chairman",
  "admin",
  "treasurer",
  "event_officer",
  "moderator",
];

export type AdminApiAccess = "staff" | "signed-in" | null;

/** Access an API path needs, or null when the path is not an admin endpoint */
export function adminApiAccess(pathname: string): AdminApiAccess {
  if (pathname !== "/api/admin" && !pathname.startsWith("/api/admin/")) return null;
  // Members upload payment proofs through this endpoint
  if (pathname === "/api/admin/upload") return "signed-in";
  return "staff";
}
