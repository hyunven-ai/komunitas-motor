import { AppRole } from "@/types/database";

export type Permission =
  | "view_admin_dashboard"
  | "manage_members"
  | "manage_accounts"
  | "approve_applications"
  | "assign_roles"
  | "manage_positions"
  | "manage_events"
  | "checkin_attendance"
  | "manage_finance"
  | "manage_bank_accounts"
  | "manage_sponsors"
  | "manage_settings"
  | "approve_payments"
  | "view_financial_reports"
  | "moderate_forum"
  | "publish_news"
  | "manage_gallery"
  | "view_audit_logs"
  | "access_member_portal"
  | "post_in_forum"
  | "access_chat"
  | "moderate_chat"
  | "manage_chat";

/** Access of each role until the Super Admin changes it on /admin/access. See access-areas.ts. */
export const ROLE_PERMISSIONS: Record<AppRole, Permission[]> = {
  super_admin: [
    "view_admin_dashboard",
    "manage_bank_accounts",
    "manage_sponsors",
    "manage_settings",
    "manage_members",
    "manage_accounts",
    "approve_applications",
    "assign_roles",
    "manage_positions",
    "manage_events",
    "checkin_attendance",
    "manage_finance",
    "approve_payments",
    "view_financial_reports",
    "moderate_forum",
    "publish_news",
    "manage_gallery",
    "view_audit_logs",
    "access_member_portal",
    "post_in_forum",
    "access_chat",
    "moderate_chat",
    "manage_chat",
  ],
  chairman: [
    "view_admin_dashboard",
    "manage_bank_accounts",
    "manage_sponsors",
    "manage_settings",
    "manage_members",
    "manage_accounts",
    "approve_applications",
    "manage_positions",
    "manage_events",
    "manage_finance",
    "approve_payments",
    "view_financial_reports",
    "moderate_forum",
    "publish_news",
    "manage_gallery",
    "view_audit_logs",
    "access_member_portal",
    "post_in_forum",
    "access_chat",
    "moderate_chat",
    "manage_chat",
  ],
  admin: [
    "view_admin_dashboard",
    "manage_sponsors",
    "manage_settings",
    "view_financial_reports",
    "manage_members",
    "approve_applications",
    "manage_events",
    "checkin_attendance",
    "moderate_forum",
    "publish_news",
    "manage_gallery",
    "access_member_portal",
    "post_in_forum",
    "access_chat",
    "moderate_chat",
    "manage_chat",
  ],
  treasurer: [
    "view_admin_dashboard",
    "manage_bank_accounts",
    "manage_finance",
    "approve_payments",
    "view_financial_reports",
    "access_member_portal",
    "post_in_forum",
    "access_chat",
  ],
  event_officer: [
    "view_admin_dashboard",
    "view_financial_reports",
    "manage_events",
    "checkin_attendance",
    "access_member_portal",
    "post_in_forum",
    "access_chat",
    "moderate_chat",
  ],
  moderator: [
    "view_admin_dashboard",
    "view_financial_reports",
    "moderate_forum",
    "access_member_portal",
    "post_in_forum",
    "access_chat",
    "moderate_chat",
  ],
  member: [
    "access_member_portal",
    "post_in_forum",
    "access_chat",
  ],
};

export function hasPermission(roles: AppRole[], permission: Permission): boolean {
  if (roles.includes("super_admin")) return true;
  return roles.some((role) => ROLE_PERMISSIONS[role]?.includes(permission));
}

export function canAccessAdmin(roles: AppRole[]): boolean {
  return hasPermission(roles, "view_admin_dashboard");
}
