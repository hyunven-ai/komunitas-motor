import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { ChatAttachment } from "@/modules/community-chat/types/chat.types";
import { canSendMessageInRoom, isChatModerator } from "@/modules/community-chat/utils/chat-permissions";
import { getAccessibleRoom, getChatCaller, UUID } from "@/lib/chat/server";
import { loadRoomMessages } from "@/lib/chat/messages";
import { getChatSettings } from "@/lib/chat/settings";
import { getR2PublicUrl } from "@/lib/storage/r2";

export const dynamic = "force-dynamic";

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

export async function GET(req: NextRequest) {
  try {
    const caller = await getChatCaller();
    if (!caller) return fail("Silakan login untuk membaca percakapan.", 401);

    const roomId = req.nextUrl.searchParams.get("roomId") ?? "";
    if (!UUID.test(roomId)) return fail("Channel tidak ditemukan.", 404);
    // Read together to save a round trip; the messages leave only when the room is accessible
    const [room, messages] = await Promise.all([
      getAccessibleRoom(caller, roomId),
      loadRoomMessages(caller.db, roomId, caller.id),
    ]);
    if (!room) return fail("Channel tidak ditemukan.", 404);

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
