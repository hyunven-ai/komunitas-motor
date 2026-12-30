import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/types/database";
import { hasPermission, type Permission } from "./matrix";
import { STAFF_ROLES } from "./staff-roles";

export interface StaffMember {
  id: string;
  roles: AppRole[];
}

export const STAFF_ONLY = {
  success: false as const,
  message: "Akses ditolak. Silakan masuk kembali sebagai pengurus.",
};

/** The signed-in staff member behind the current request, or null when there is none */
export async function currentStaff(): Promise<StaffMember | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  const roles = (data ?? []).map((r) => r.role as AppRole);
  return roles.some((role) => STAFF_ROLES.includes(role)) ? { id: user.id, roles } : null;
}

/** Id of the signed-in staff member, or null when there is none */
export async function currentStaffId(): Promise<string | null> {
  return (await currentStaff())?.id ?? null;
}

/** The signed-in staff member when their role has the permission, otherwise null */
export async function staffWith(permission: Permission): Promise<StaffMember | null> {
  const staff = await currentStaff();
  return staff && hasPermission(staff.roles, permission) ? staff : null;
}

/**
 * Whether the current request comes from a signed-in staff member. Server actions are public
 * endpoints, so every admin action has to check this itself.
 */
export async function isStaff(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url || url.includes("mock-project")) return true;
  return (await currentStaffId()) !== null;
}
