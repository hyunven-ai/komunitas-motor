import { NextResponse } from "next/server";
import { describeAction, describeEntity } from "@/features/audit/labels";
import { getRoleBadgeConfig } from "@/modules/community-chat/utils/chat-permissions";
import { primaryRole } from "@/lib/permissions/primary-role";
import { staffWith } from "@/lib/permissions/require-staff";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AppRole } from "@/types/database";

export const dynamic = "force-dynamic";

const LIMIT = 500;

export async function GET() {
  try {
    if (!(await staffWith("view_audit_logs"))) {
      return NextResponse.json(
        { success: false, message: "Audit log hanya bisa dibuka oleh Super Admin dan Ketua." },
        { status: 403 }
      );
    }

    const supabase = createAdminClient();
    const { data: logs, error } = await supabase
      .from("audit_logs")
      .select("id, user_id, action, old_data, new_data, ip_address, created_at")
      .order("created_at", { ascending: false })
      .limit(LIMIT);
    if (error) throw error;

    const userIds = [...new Set(logs.map((l) => l.user_id).filter(Boolean))];
    const [profiles, roles] = await Promise.all([
      supabase.from("profiles").select("id, full_name, display_name").in("id", userIds),
      supabase.from("user_roles").select("user_id, role").in("user_id", userIds),
    ]);
    if (profiles.error) throw profiles.error;
    if (roles.error) throw roles.error;

    const names = new Map(profiles.data.map((p) => [p.id, p.full_name || p.display_name]));
    const roleOf = (id: string) =>
      primaryRole(roles.data.filter((r) => r.user_id === id).map((r) => r.role as AppRole));

    return NextResponse.json({
      success: true,
      limit: LIMIT,
      data: logs.map((log) => {
        const { category, label } = describeAction(log.action);
        return {
          id: log.id,
          action: label,
          category,
          entity: describeEntity(log.new_data, log.old_data),
          // The account is unlinked from its entries when it is deleted
          performedBy: log.user_id ? names.get(log.user_id) || "Tanpa nama" : "Akun sudah dihapus",
          operatorRole: log.user_id ? getRoleBadgeConfig(roleOf(log.user_id)).label : "-",
          timestamp:
            new Date(log.created_at).toLocaleString("id-ID", {
              timeZone: "Asia/Jakarta",
              dateStyle: "medium",
              timeStyle: "short",
            }) + " WIB",
          ip: log.ip_address || "-",
        };
      }),
    });
  } catch (err) {
    console.error("GET /api/admin/audit-logs:", err);
    return NextResponse.json({ success: false, message: "Gagal memuat audit log." }, { status: 500 });
  }
}
