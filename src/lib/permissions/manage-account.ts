import type { SupabaseClient } from "@supabase/supabase-js";
import type { StaffMember } from "./require-staff";

/**
 * Why this staff member may not change the password or email of an account, or null when they may.
 * Either change lets the person who makes it sign in as the account's owner.
 */
export async function accountChangeRefusal(
  supabase: SupabaseClient,
  staff: StaffMember,
  targetUserId: string
): Promise<string | null> {
  if (!staff.permissions.includes("manage_accounts")) {
    return "Akun Anda tidak punya akses untuk mengubah kata sandi atau email akun anggota.";
  }
  if (staff.roles.includes("super_admin")) return null;

  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", targetUserId)
    .eq("role", "super_admin");
  if (error) throw new Error(error.message);
  return data.length ? "Akun Super Admin hanya bisa diubah oleh Super Admin." : null;
}
