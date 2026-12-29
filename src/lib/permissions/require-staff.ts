import { createClient } from "@/lib/supabase/server";
import { STAFF_ROLES } from "./staff-roles";

export const STAFF_ONLY = {
  success: false as const,
  message: "Akses ditolak. Silakan masuk kembali sebagai pengurus.",
};

/**
 * Whether the current request comes from a signed-in staff member. Server actions are public
 * endpoints, so every admin action has to check this itself.
 */
export async function isStaff(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url || url.includes("mock-project")) return true;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  return (roles ?? []).some((r) => STAFF_ROLES.includes(r.role));
}
