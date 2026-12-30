import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auditStaff } from "@/lib/audit";
import { UUID } from "@/lib/chat/server";
import { getChatSettings, MAX_SLOW_MODE_SECONDS } from "@/lib/chat/settings";
import { MAX_UPLOAD_MB } from "@/modules/community-chat/utils/chat-limits";
import { writeConfigRow } from "@/lib/config-row";
import { hasPermission } from "@/lib/permissions/matrix";
import { primaryRole } from "@/lib/permissions/primary-role";
import { staffWith, type StaffMember } from "@/lib/permissions/require-staff";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AppRole } from "@/types/database";

export const dynamic = "force-dynamic";

const fail = (message: string, status: number) =>
  NextResponse.json({ success: false, message }, { status });
const done = (message: string) => NextResponse.json({ success: true, message });

const NO_ACCESS = "Peran Anda tidak punya akses untuk mengatur community chat.";
const id = z.string().regex(UUID);

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("createRoom"),
    name: z.string().trim().min(3, "Nama channel minimal 3 karakter.").max(100),
    category: z.enum(["COMMUNITY", "RIDING & EVENTS", "CHAPTERS"]),
    description: z.string().trim().max(500).default(""),
    readOnly: z.boolean().default(false),
  }),
  z.object({ action: z.literal("lockRoom"), roomId: id, readOnly: z.boolean() }),
  z.object({ action: z.literal("deleteRoom"), roomId: id }),
  z.object({ action: z.literal("resolveReport"), reportId: id, mute: z.boolean() }),
  z.object({ action: z.literal("dismissReport"), reportId: id }),
  z.object({
    action: z.literal("mute"),
    userId: id,
    hours: z.number().int().min(1).max(24 * 30),
    reason: z.string().trim().min(3, "Tuliskan alasan minimal 3 karakter.").max(500),
  }),
  z.object({ action: z.literal("unmute"), userId: id }),
  z.object({
    action: z.literal("saveSettings"),
    maxUploadMb: z
      .number()
      .int()
      .min(1, "Batas lampiran minimal 1 MB.")
      .max(MAX_UPLOAD_MB, `Batas lampiran paling besar ${MAX_UPLOAD_MB} MB.`),
    slowModeSeconds: z
      .number()
      .int()
      .min(0, "Jeda pesan tidak boleh negatif.")
      .max(MAX_SLOW_MODE_SECONDS, "Jeda pesan paling lama 3.600 detik."),
  }),
]);

/** Actions on channels and limits; the others only need moderate_chat */
const ADMIN_ACTIONS = ["createRoom", "lockRoom", "deleteRoom", "saveSettings"];

type Db = ReturnType<typeof createAdminClient>;

const activeBan = () => `expires_at.is.null,expires_at.gt."${new Date().toISOString()}"`;

async function nameOf(db: Db, userId: string): Promise<string> {
  const { data } = await db.from("profiles").select("full_name").eq("id", userId).maybeSingle();
  return data?.full_name ?? "Anggota";
}

/** Why the staff member may not mute this person, or null when they may */
async function muteRefusal(db: Db, staff: StaffMember, userId: string): Promise<string | null> {
  if (userId === staff.id) return "Anda tidak bisa membisukan akun sendiri.";
  const { data, error } = await db.from("user_roles").select("role").eq("user_id", userId);
  if (error) throw error;
  const isStaffAccount = data.some((r) => r.role !== "member");
  return isStaffAccount && !staff.roles.includes("super_admin")
    ? "Akun pengurus hanya bisa dibisukan oleh Super Admin."
    : null;
}

async function mute(db: Db, staff: StaffMember, userId: string, hours: number, reason: string) {
  // One row per person, so that a new mute replaces the previous one
  const { error: clearError } = await db.from("chat_bans").delete().eq("user_id", userId).is("room_id", null);
  if (clearError) throw clearError;
  const { error } = await db.from("chat_bans").insert({
    user_id: userId,
    ban_type: "mute",
    reason,
    expires_at: new Date(Date.now() + hours * 3_600_000).toISOString(),
    banned_by: staff.id,
  });
  if (error) throw error;
  await auditStaff("MUTE_CHAT_MEMBER", "chat_bans", userId, `${await nameOf(db, userId)}, ${hours} jam: ${reason}`);
}

export async function GET() {
  try {
    const staff = await staffWith("moderate_chat");
    if (!staff) return fail(NO_ACCESS, 403);
    const db = createAdminClient();

    const dayAgo = new Date(Date.now() - 24 * 3_600_000).toISOString();
    const [rooms, reports, bans, members, roles, recent, settings] = await Promise.all([
      db.from("chat_rooms").select("id, name, slug, description, category, is_private, is_read_only").order("position"),
      db
        .from("chat_reports")
        .select("id, message_id, reporter_id, reason, status, action_taken, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      db.from("chat_bans").select("user_id, reason, expires_at").is("room_id", null).or(activeBan()),
      db.from("members").select("user_id, member_number").order("member_number"),
      db.from("user_roles").select("user_id, role"),
      db
        .from("chat_messages")
        .select("id", { count: "exact", head: true })
        .eq("is_deleted", false)
        .gte("created_at", dayAgo),
      getChatSettings(),
    ]);
    const error =
      rooms.error || reports.error || bans.error || members.error || roles.error || recent.error;
    if (error) throw error;

    const messageIds = [...new Set(reports.data!.map((r) => r.message_id))];
    const messages = messageIds.length
      ? await db.from("chat_messages").select("id, room_id, sender_id, content").in("id", messageIds)
      : { data: [], error: null };
    if (messages.error) throw messages.error;

    const userIds = [
      ...new Set([
        ...members.data!.map((m) => m.user_id),
        ...reports.data!.map((r) => r.reporter_id),
        ...messages.data.map((m) => m.sender_id),
      ]),
    ];
    const profiles = userIds.length
      ? await db.from("profiles").select("id, full_name, username").in("id", userIds)
      : { data: [], error: null };
    if (profiles.error) throw profiles.error;

    const profileOf = new Map(profiles.data.map((p) => [p.id, p]));
    const messageOf = new Map(messages.data.map((m) => [m.id, m]));
    const roomOf = new Map(rooms.data!.map((r) => [r.id, r.name]));
    const banOf = new Map(bans.data!.map((b) => [b.user_id, b]));
    const name = (userId?: string) => (userId && profileOf.get(userId)?.full_name) || "Anggota";

    return NextResponse.json({
      success: true,
      data: {
        canManage: hasPermission(staff.roles, "manage_chat"),
        messagesToday: recent.count ?? 0,
        settings,
        rooms: rooms.data,
        reports: reports.data!.map((r) => {
          const message = messageOf.get(r.message_id);
          return {
            id: r.id,
            reason: r.reason,
            status: r.status,
            actionTaken: r.action_taken,
            createdAt: r.created_at,
            reporterName: name(r.reporter_id),
            senderName: name(message?.sender_id),
            roomName: (message && roomOf.get(message.room_id)) || "-",
            content: message?.content ?? "",
          };
        }),
        members: members.data!.map((m) => ({
          userId: m.user_id,
          memberNumber: m.member_number,
          fullName: name(m.user_id),
          username: profileOf.get(m.user_id)?.username ?? null,
          role: primaryRole(roles.data!.filter((r) => r.user_id === m.user_id).map((r) => r.role as AppRole)),
          mute: banOf.has(m.user_id)
            ? { reason: banOf.get(m.user_id)!.reason, expiresAt: banOf.get(m.user_id)!.expires_at }
            : null,
        })),
      },
    });
  } catch (err) {
    console.error("GET /api/admin/chat:", err);
    return fail("Gagal memuat data community chat.", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = actionSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Permintaan tidak valid.", 400);
    const input = parsed.data;

    const staff = await staffWith(ADMIN_ACTIONS.includes(input.action) ? "manage_chat" : "moderate_chat");
    if (!staff) return fail(NO_ACCESS, 403);
    const db = createAdminClient();

    switch (input.action) {
      case "createRoom": {
        const slug = input.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        if (!slug) return fail("Nama channel harus berisi huruf atau angka.", 400);
        const { data: last, error: lastError } = await db
          .from("chat_rooms")
          .select("position")
          .eq("category", input.category)
          .order("position", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (lastError) throw lastError;
        const { data: room, error } = await db
          .from("chat_rooms")
          .insert({
            name: slug,
            slug,
            description: input.description || null,
            category: input.category,
            is_read_only: input.readOnly,
            position: (last?.position ?? 0) + 1,
            created_by: staff.id,
          })
          .select("id")
          .single();
        if (error?.code === "23505") return fail("Channel dengan nama ini sudah ada.", 409);
        if (error) throw error;
        await auditStaff("CREATE_CHAT_ROOM", "chat_rooms", room.id, `#${slug}`);
        return done(`Channel #${slug} sudah dibuat.`);
      }

      case "lockRoom": {
        const { data, error } = await db
          .from("chat_rooms")
          .update({ is_read_only: input.readOnly, updated_at: new Date().toISOString() })
          .eq("id", input.roomId)
          .select("name");
        if (error) throw error;
        if (!data.length) return fail("Channel tidak ditemukan.", 404);
        await auditStaff(input.readOnly ? "LOCK_CHAT_ROOM" : "UNLOCK_CHAT_ROOM", "chat_rooms", input.roomId, `#${data[0].name}`);
        return done(
          input.readOnly
            ? `Channel #${data[0].name} dikunci. Hanya pengurus yang bisa mengirim pesan.`
            : `Channel #${data[0].name} dibuka untuk semua anggota.`
        );
      }

      case "deleteRoom": {
        const { count, error: countError } = await db
          .from("chat_rooms")
          .select("id", { count: "exact", head: true });
        if (countError) throw countError;
        if ((count ?? 0) <= 1) return fail("Channel terakhir tidak bisa dihapus.", 409);
        const { data, error } = await db.from("chat_rooms").delete().eq("id", input.roomId).select("name");
        if (error) throw error;
        if (!data.length) return fail("Channel tidak ditemukan.", 404);
        await auditStaff("DELETE_CHAT_ROOM", "chat_rooms", input.roomId, `#${data[0].name}`);
        return done(`Channel #${data[0].name} dan semua pesannya sudah dihapus.`);
      }

      case "resolveReport":
      case "dismissReport": {
        const { data: report, error: reportError } = await db
          .from("chat_reports")
          .select("id, message_id, reason, status")
          .eq("id", input.reportId)
          .maybeSingle();
        if (reportError) throw reportError;
        if (!report) return fail("Laporan tidak ditemukan.", 404);
        if (report.status !== "pending") return fail("Laporan ini sudah ditangani.", 409);

        const { data: message, error: messageError } = await db
          .from("chat_messages")
          .select("id, sender_id")
          .eq("id", report.message_id)
          .maybeSingle();
        if (messageError) throw messageError;

        const remove = input.action === "resolveReport";
        const withMute = remove && input.mute;
        if (withMute && message) {
          const refusal = await muteRefusal(db, staff, message.sender_id);
          if (refusal) return fail(refusal, 403);
        }
        if (remove && message) {
          const { error } = await db
            .from("chat_messages")
            .update({ is_deleted: true, content: "[Pesan telah dihapus]" })
            .eq("id", message.id);
          if (error) throw error;
          if (withMute) await mute(db, staff, message.sender_id, 24, `Laporan pesan: ${report.reason}`.slice(0, 500));
        }

        const actionTaken = !remove
          ? "Laporan ditolak"
          : withMute
            ? "Pesan dihapus dan pengirim dibisukan 24 jam"
            : "Pesan dihapus";
        // Several members can report the same message; removing it settles all of those reports
        const update = db
          .from("chat_reports")
          .update({
            status: remove ? "resolved" : "dismissed",
            action_taken: actionTaken,
            resolved_by: staff.id,
            resolved_at: new Date().toISOString(),
          })
          .eq("status", "pending");
        const { error } = await (remove
          ? update.eq("message_id", report.message_id)
          : update.eq("id", report.id));
        if (error) throw error;
        await auditStaff(remove ? "RESOLVE_CHAT_REPORT" : "DISMISS_CHAT_REPORT", "chat_reports", report.id, `${actionTaken}: ${report.reason}`);
        return done(`${actionTaken}.`);
      }

      case "mute": {
        const refusal = await muteRefusal(db, staff, input.userId);
        if (refusal) return fail(refusal, 403);
        await mute(db, staff, input.userId, input.hours, input.reason);
        return done("Anggota dibisukan. Ia masih bisa membaca chat.");
      }

      case "unmute": {
        const { error } = await db.from("chat_bans").delete().eq("user_id", input.userId).is("room_id", null);
        if (error) throw error;
        await auditStaff("UNMUTE_CHAT_MEMBER", "chat_bans", input.userId, await nameOf(db, input.userId));
        return done("Anggota bisa mengirim pesan lagi.");
      }

      case "saveSettings": {
        await writeConfigRow("__CHAT_SETTINGS__", {
          maxUploadMb: input.maxUploadMb,
          slowModeSeconds: input.slowModeSeconds,
        });
        return done("Pengaturan chat berhasil disimpan.");
      }
    }
  } catch (err) {
    console.error("POST /api/admin/chat:", err);
    return fail("Perubahan belum tersimpan. Silakan coba lagi.", 500);
  }
}
