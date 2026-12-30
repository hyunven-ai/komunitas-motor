import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { AppRole } from "@/types/database";
import type { ChatAttachment, ChatMessage, ChatReactionGroup } from "@/modules/community-chat/types/chat.types";
import { canSendMessageInRoom, isChatModerator } from "@/modules/community-chat/utils/chat-permissions";
import { getAccessibleRoom, getChatCaller, UUID } from "@/lib/chat/server";
import { getChatSettings } from "@/lib/chat/settings";
import { getR2PublicUrl } from "@/lib/storage/r2";
import { primaryRole } from "@/lib/permissions/primary-role";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 100;

const fail = (message: string, status: number) =>
  NextResponse.json({ success: false, message }, { status });

/** Only files that /api/chat/upload produced can be attached. */
function isUploadedFile(url: string): boolean {
  return url.startsWith("/uploads/chat/") || url.startsWith(getR2PublicUrl("chat-attachments/"));
}

const messageSchema = z.object({
  roomId: z.string().regex(UUID),
  content: z
    .string()
    .trim()
    .min(1, "Pesan tidak boleh kosong.")
    .max(4000, "Pesan terlalu panjang. Batasnya 4.000 karakter."),
  replyTo: z.string().regex(UUID).nullish(),
  attachments: z
    .array(
      z.object({
        file_name: z.string().min(1).max(255),
        file_url: z.string().max(2000).refine(isUploadedFile, "Lampiran tidak dikenali."),
        file_type: z.enum(["image", "document"]),
        file_size: z.number().int().nonnegative(),
        mime_type: z.string().max(100).optional(),
      })
    )
    .max(5)
    .default([]),
});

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

export async function GET(req: NextRequest) {
  try {
    const caller = await getChatCaller();
    if (!caller) return fail("Silakan login untuk membaca percakapan.", 401);

    const room = await getAccessibleRoom(caller, req.nextUrl.searchParams.get("roomId") ?? "");
    if (!room) return fail("Channel tidak ditemukan.", 404);

    const { data, error } = await caller.db
      .from("chat_messages")
      .select(
        "id, room_id, sender_id, content, reply_to, message_type, is_edited, is_pinned, is_deleted, created_at, updated_at, chat_attachments (id, message_id, file_name, file_url, file_type, file_size, mime_type), chat_reactions (emoji, user_id)"
      )
      .eq("room_id", room.id)
      .eq("is_deleted", false)
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE);
    if (error) throw error;

    const rows = ((data ?? []) as unknown as MessageRow[]).reverse();
    const parentIds = [...new Set(rows.flatMap((m) => (m.reply_to ? [m.reply_to] : [])))];
    const parentsRes = parentIds.length
      ? await caller.db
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
          caller.db.from("profiles").select("*").in("id", userIds),
          caller.db.from("user_roles").select("user_id, role").in("user_id", userIds),
          caller.db.from("members").select("user_id, member_number").in("user_id", userIds),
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

    const messages: ChatMessage[] = rows.map((m) => {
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
        reactions: groupReactions(chat_reactions, caller.id),
      };
    });

    return NextResponse.json({ success: true, data: messages });
  } catch (err) {
    console.error("GET /api/chat/messages:", err);
    return fail("Percakapan belum bisa dimuat.", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const caller = await getChatCaller();
    if (!caller) return fail("Silakan login untuk mengirim pesan.", 401);

    const parsed = messageSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Pesan tidak valid.", 400);
    }
    const { roomId, content, replyTo, attachments } = parsed.data;

    const room = await getAccessibleRoom(caller, roomId);
    if (!room) return fail("Channel tidak ditemukan.", 404);

    const { data: bans, error: banError } = await caller.db
      .from("chat_bans")
      .select("ban_type, room_id, expires_at")
      .eq("user_id", caller.id);
    if (banError) throw banError;
    const active = (bans ?? []).filter(
      (b) =>
        (!b.room_id || b.room_id === roomId) &&
        (!b.expires_at || new Date(b.expires_at) > new Date())
    );
    const permission = canSendMessageInRoom({
      roles: caller.role,
      isRoomReadOnly: room.is_read_only,
      isBanned: active.some((b) => b.ban_type === "ban"),
      isMuted: active.some((b) => b.ban_type === "mute"),
    });
    if (!permission.allowed) return fail(permission.reason ?? "Pesan tidak bisa dikirim.", 403);

    const { slowModeSeconds } = await getChatSettings();
    if (slowModeSeconds > 0 && !isChatModerator(caller.role)) {
      const { data: last, error: lastError } = await caller.db
        .from("chat_messages")
        .select("created_at")
        .eq("room_id", roomId)
        .eq("sender_id", caller.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (lastError) throw lastError;
      const wait = last
        ? Math.ceil((Date.parse(last.created_at) + slowModeSeconds * 1000 - Date.now()) / 1000)
        : 0;
      if (wait > 0) return fail(`Tunggu ${wait} detik sebelum mengirim pesan berikutnya.`, 429);
    }

    let parentId: string | null = null;
    if (replyTo) {
      const { data: parent } = await caller.db
        .from("chat_messages")
        .select("id")
        .eq("id", replyTo)
        .eq("room_id", roomId)
        .maybeSingle();
      parentId = parent?.id ?? null;
    }

    const { data: message, error } = await caller.db
      .from("chat_messages")
      .insert({
        room_id: roomId,
        sender_id: caller.id,
        content,
        reply_to: parentId,
        message_type: attachments.length ? "attachment" : "text",
      })
      .select("id, created_at")
      .single();
    if (error) throw error;

    let saved: ChatAttachment[] = [];
    if (attachments.length) {
      const { data, error: attachmentError } = await caller.db
        .from("chat_attachments")
        .insert(attachments.map((a) => ({ ...a, message_id: message.id })))
        .select("id, message_id, file_name, file_url, file_type, file_size, mime_type");
      if (attachmentError) {
        await caller.db.from("chat_messages").delete().eq("id", message.id);
        throw attachmentError;
      }
      saved = data as ChatAttachment[];
    }

    return NextResponse.json({
      success: true,
      data: { id: message.id, created_at: message.created_at, attachments: saved },
    });
  } catch (err) {
    console.error("POST /api/chat/messages:", err);
    return fail("Pesan belum terkirim. Silakan coba lagi.", 500);
  }
}
