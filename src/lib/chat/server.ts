import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppRole } from "@/types/database";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { primaryRole } from "@/lib/permissions/primary-role";
import { isChatAdmin } from "@/modules/community-chat/utils/chat-permissions";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ChatCaller {
  id: string;
  role: AppRole;
  db: SupabaseClient;
}

/** The signed-in user of a chat request, with the admin client that serves it. */
export async function getChatCaller(): Promise<ChatCaller | null> {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const db = createAdminClient() as unknown as SupabaseClient;
  const { data, error } = await db.from("user_roles").select("role").eq("user_id", user.id);
  if (error) throw error;
  return { id: user.id, role: primaryRole((data ?? []).map((r) => r.role as AppRole)), db };
}

export interface ChatRoomAccess {
  id: string;
  is_private: boolean;
  is_read_only: boolean;
}

/** The room, or null when it does not exist or is private and the caller is not in it. */
export async function getAccessibleRoom(
  caller: ChatCaller,
  roomId: string
): Promise<ChatRoomAccess | null> {
  if (!UUID.test(roomId)) return null;
  const { data: room, error } = await caller.db
    .from("chat_rooms")
    .select("id, is_private, is_read_only")
    .eq("id", roomId)
    .maybeSingle();
  if (error) throw error;
  if (!room) return null;

  if (room.is_private && !isChatAdmin(caller.role)) {
    const { data: membership, error: memberError } = await caller.db
      .from("chat_room_members")
      .select("id")
      .eq("room_id", roomId)
      .eq("user_id", caller.id)
      .maybeSingle();
    if (memberError) throw memberError;
    if (!membership) return null;
  }
  return room;
}
