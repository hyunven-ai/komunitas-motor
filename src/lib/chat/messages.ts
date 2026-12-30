import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppRole } from "@/types/database";
import type { ChatAttachment, ChatMessage, ChatReactionGroup } from "@/modules/community-chat/types/chat.types";
import { primaryRole } from "@/lib/permissions/primary-role";

const PAGE_SIZE = 100;

interface MessageRow {
  id: string;
  room_id: string;
  sender_id: string;
  content: string;
  reply_to: string | null;
  message_type: ChatMessage["message_type"];
  is_edited: boolean;
  is_pinned: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  chat_attachments: ChatAttachment[] | null;
  chat_reactions: { emoji: string; user_id: string }[] | null;
}

function groupReactions(rows: MessageRow["chat_reactions"], userId: string): ChatReactionGroup[] {
  const groups = new Map<string, ChatReactionGroup>();
  for (const { emoji, user_id } of rows ?? []) {
    const group = groups.get(emoji) ?? { emoji, count: 0, user_ids: [], has_reacted: false };
    group.count += 1;
    group.user_ids.push(user_id);
    group.has_reacted ||= user_id === userId;
    groups.set(emoji, group);
  }
  return [...groups.values()];
}

/**
 * The newest messages of a room, oldest first. Does not check access: return the result only
 * when getAccessibleRoom gives the room to the same user.
 */
export async function loadRoomMessages(
  db: SupabaseClient,
  roomId: string,
  viewerId: string
): Promise<ChatMessage[]> {
  const { data, error } = await db
    .from("chat_messages")
    .select(
      "id, room_id, sender_id, content, reply_to, message_type, is_edited, is_pinned, is_deleted, created_at, updated_at, chat_attachments (id, message_id, file_name, file_url, file_type, file_size, mime_type), chat_reactions (emoji, user_id)"
    )
    .eq("room_id", roomId)
    .eq("is_deleted", false)
    .order("created_at", { ascending: false })
    .limit(PAGE_SIZE);
  if (error) throw error;

  const rows = ((data ?? []) as unknown as MessageRow[]).reverse();
  const parentIds = [...new Set(rows.flatMap((m) => (m.reply_to ? [m.reply_to] : [])))];
  const parentsRes = parentIds.length
    ? await db
        .from("chat_messages")
        .select("id, sender_id, content")
        .in("id", parentIds)
        .eq("is_deleted", false)
    : { data: [], error: null };
  if (parentsRes.error) throw parentsRes.error;
  const parents = parentsRes.data ?? [];

  const userIds = [...new Set([...rows, ...parents].map((m) => m.sender_id as string))];
  const [profiles, roles, members] = userIds.length
    ? await Promise.all([
        db.from("profiles").select("*").in("id", userIds),
        db.from("user_roles").select("user_id, role").in("user_id", userIds),
        db.from("members").select("user_id, member_number").in("user_id", userIds),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  const profileById = new Map((profiles.data ?? []).map((p) => [p.id as string, p]));
  const numberById = new Map(
    (members.data ?? []).map((m) => [m.user_id as string, m.member_number as string])
  );
  const rolesById = new Map<string, AppRole[]>();
  for (const r of roles.data ?? []) {
    rolesById.set(r.user_id, [...(rolesById.get(r.user_id) ?? []), r.role]);
  }
  const nameOf = (id: string) => {
    const profile = profileById.get(id);
    return profile?.display_name || profile?.full_name || "Anggota";
  };
  const parentById = new Map(parents.map((p) => [p.id as string, p]));

  return rows.map((m) => {
    const { chat_attachments, chat_reactions, ...message } = m;
    const profile = profileById.get(m.sender_id);
    const parent = m.reply_to ? parentById.get(m.reply_to) : undefined;
    return {
      ...message,
      reply_message: parent
        ? { id: parent.id, sender_name: nameOf(parent.sender_id), content: parent.content }
        : null,
      sender: {
        id: m.sender_id,
        full_name: profile?.full_name || "Anggota",
        display_name: nameOf(m.sender_id),
        username: profile?.username || null,
        avatar_url: profile?.avatar_url || null,
        member_number: numberById.get(m.sender_id) ?? null,
        role: primaryRole(rolesById.get(m.sender_id) ?? []),
      },
      attachments: chat_attachments ?? [],
      reactions: groupReactions(chat_reactions, viewerId),
    };
  });
}
