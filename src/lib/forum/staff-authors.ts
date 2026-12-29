import type { SupabaseClient } from "@supabase/supabase-js";
import { STAFF_ROLES } from "@/lib/permissions/staff-roles";

/** Ids among `userIds` that belong to staff, for the "Pengurus Pusat" label in the forum. */
export async function findStaffAuthors(
  adminSupabase: SupabaseClient,
  userIds: string[]
): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  const { data } = await adminSupabase
    .from("user_roles")
    .select("user_id")
    .in("user_id", userIds)
    .in("role", STAFF_ROLES);
  return new Set((data || []).map((r: { user_id: string }) => r.user_id));
}
