import type { AppRole } from "@/types/database";

const ROLE_ORDER: AppRole[] = [
  "super_admin",
  "chairman",
  "admin",
  "moderator",
  "event_officer",
  "treasurer",
  "member",
];

/** The highest role of a user. One user can have several rows in user_roles. */
export function primaryRole(roles: AppRole[]): AppRole {
  return ROLE_ORDER.find((role) => roles.includes(role)) ?? "member";
}
