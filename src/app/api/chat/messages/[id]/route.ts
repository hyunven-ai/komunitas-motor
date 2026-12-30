import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auditStaff } from "@/lib/audit";
import { canDeleteMessage } from "@/modules/community-chat/utils/chat-permissions";
import { getAccessibleRoom, getChatCaller, UUID, type ChatCaller } from "@/lib/chat/server";
import { checkAccess } from "@/lib/permissions/require-staff";

export const dynamic = "force-dynamic";

const fail = (message: string, status: number) =>
  NextResponse.json({ success: false, message }, { status });

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("react"), emoji: z.string().min(1).max(32) }),
  z.object({
    action: z.literal("report"),
    reason: z.string().trim().min(3, "Tuliskan alasan laporan minimal 3 karakter.").max(1000),
  }),
]);

/** The message, or null when it is gone or in a room that the caller cannot open. */
async function findMessage(caller: ChatCaller, id: string) {
  if (!UUID.test(id)) return null;
  const { data, error } = await caller.db
    .from("chat_messages")
    .select("id, room_id, sender_id")
    .eq("id", id)
    .eq("is_deleted", false)
    .maybeSingle();
  if (error) throw error;
  if (!data || !(await getAccessibleRoom(caller, data.room_id))) return null;
  return data;
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await getChatCaller();
    if (!caller) return fail("Silakan login terlebih dahulu.", 401);

    const parsed = actionSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Permintaan tidak valid.", 400);
    }
    const message = await findMessage(caller, (await params).id);
    if (!message) return fail("Pesan tidak ditemukan atau sudah dihapus.", 404);

    if (parsed.data.action === "report") {
      const { error } = await caller.db.from("chat_reports").insert({
        message_id: message.id,
        reporter_id: caller.id,
        reason: parsed.data.reason,
        status: "pending",
      });
      if (error) throw error;
      return NextResponse.json({ success: true, message: "Laporan sudah dikirim ke pengurus." });
    }

    const reaction = { message_id: message.id, user_id: caller.id, emoji: parsed.data.emoji };
    const { data: removed, error: removeError } = await caller.db
      .from("chat_reactions")
      .delete()
      .match(reaction)
      .select("id");
    if (removeError) throw removeError;
    if (removed.length === 0) {
      const { error } = await caller.db.from("chat_reactions").insert(reaction);
      if (error) throw error;
    }
    return NextResponse.json({ success: true, data: { reacted: removed.length === 0 } });
  } catch (err) {
    console.error("POST /api/chat/messages/[id]:", err);
    return fail("Permintaan belum tersimpan. Silakan coba lagi.", 500);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await getChatCaller();
    if (!caller) return fail("Silakan login terlebih dahulu.", 401);

    const message = await findMessage(caller, (await params).id);
    if (!message) return fail("Pesan tidak ditemukan atau sudah dihapus.", 404);
    if (!canDeleteMessage(caller.id, message.sender_id, caller.role)) {
      return fail("Anda hanya bisa menghapus pesan sendiri.", 403);
    }

    if (message.sender_id !== caller.id) {
      const access = await checkAccess("moderate_chat");
      if ("refusal" in access) return fail(access.refusal.message, access.status);
    }

    const { error } = await caller.db
      .from("chat_messages")
      .update({ is_deleted: true, content: "[Pesan telah dihapus]" })
      .eq("id", message.id);
    if (error) throw error;
    if (message.sender_id !== caller.id) {
      await auditStaff("DELETE_CHAT_MESSAGE", "chat_messages", message.id, "Pesan community chat");
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/chat/messages/[id]:", err);
    return fail("Pesan belum terhapus. Silakan coba lagi.", 500);
  }
}
