import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/types/database";
import { readConfigRow } from "@/lib/config-row";
import { permissionsOf, type RoleAccess } from "./access-areas";
import type { Permission } from "./matrix";
import { STAFF_ROLES } from "./staff-roles";

export interface StaffMember {
  id: string;
  roles: AppRole[];
  /** What this person may do, with the changes the Super Admin made */
  permissions: Permission[];
}

export const STAFF_ONLY = {
  success: false as const,
  message: "Akses ditolak. Silakan masuk kembali sebagai pengurus.",
};

export const NO_ACCESS = {
  success: false as const,
  message: "Akun Anda tidak punya akses untuk ini. Super Admin bisa memberikannya di menu Hak Akses.",
};

const isMock = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return !url || url.includes("mock-project");
};

async function signedInStaff(): Promise<Omit<StaffMember, "permissions"> | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  const roles = (data ?? []).map((r) => r.role as AppRole);
  return roles.some((role) => STAFF_ROLES.includes(role)) ? { id: user.id, roles } : null;
}

async function savedRoleAccess(): Promise<RoleAccess | null> {
  try {
    return (await readConfigRow<RoleAccess>("__ROLE_ACCESS__")) ?? {};
  } catch (err) {
    console.error("Role access could not be read:", err);
    return null;
  }
}

/** The signed-in staff member behind the current request, or null when there is none */
export async function currentStaff(): Promise<StaffMember | null> {
  const [staff, saved] = await Promise.all([signedInStaff(), savedRoleAccess()]);
  return staff && { ...staff, permissions: permissionsOf(staff.roles, saved) };
}

/** Id of the signed-in staff member, or null when there is none */
export async function currentStaffId(): Promise<string | null> {
  return (await signedInStaff())?.id ?? null;
}

type Access = { staff: StaffMember } | { refusal: typeof STAFF_ONLY | typeof NO_ACCESS; status: 401 | 403 };

/**
 * The signed-in staff member when they have at least one of the permissions, otherwise why not.
 * Endpoints and server actions are public, so each of them has to call this itself.
 */
export async function checkAccess(...anyOf: Permission[]): Promise<Access> {
  if (isMock()) return { staff: { id: "mock", roles: ["super_admin"], permissions: permissionsOf(["super_admin"], {}) } };
  const staff = await currentStaff();
  if (!staff) return { refusal: STAFF_ONLY, status: 401 };
  return anyOf.some((p) => staff.permissions.includes(p)) ? { staff } : { refusal: NO_ACCESS, status: 403 };
}

/** Whether the current request comes from a signed-in staff member, whatever their access */
export async function isStaff(): Promise<boolean> {
  if (isMock()) return true;
  return (await currentStaffId()) !== null;
}
