import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Email behind a username, or null. For use on the server only: telling a visitor the result
 * would reveal a member's email address.
 */
export async function emailForUsername(username: string): Promise<string | null> {
  const supabase = createAdminClient();
  const name = username.trim().toLowerCase();
  // "_", "%" and "*" are wildcards in an ilike filter, so they must match literally here
  const pattern = name.replace(/\*/g, "").replace(/[\\%_]/g, "\\$&");
  if (!pattern) return null;

  // Username first: two members may share a display name
  for (const column of ["username", "display_name"] as const) {
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("id")
      .ilike(column, pattern)
      .limit(1)
      .maybeSingle();
    // A database without the username column (42703) can still match on the other names
    if (error && error.code !== "42703") throw error;
    if (profile) {
      const { data } = await supabase.auth.admin.getUserById(profile.id);
      if (data.user?.email) return data.user.email;
    }
  }

  // Older accounts have their username in the account data only
  const { data, error } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const match = data.users.find((u) => String(u.user_metadata?.username ?? "").toLowerCase() === name);
  return match?.email ?? null;
}
