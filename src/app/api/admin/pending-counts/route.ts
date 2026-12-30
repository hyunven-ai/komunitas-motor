import { NextResponse } from "next/server";
import type { Permission } from "@/lib/permissions/matrix";
import { checkAccess } from "@/lib/permissions/require-staff";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** What the admin menu needs: the access of this person, and the numbers next to two entries */
export async function GET() {
  try {
    const access = await checkAccess("view_admin_dashboard");
    if ("refusal" in access) return NextResponse.json(access.refusal, { status: access.status });
    const { permissions } = access.staff;

    const db = createAdminClient();
    const count = async (permission: Permission, table: string, statuses: string[]) => {
      if (!permissions.includes(permission)) return 0;
      const { count: rows, error } = await db
        .from(table)
        .select("id", { count: "exact", head: true })
        .in("status", statuses);
      if (!error) return rows ?? 0;
      console.error(`GET /api/admin/pending-counts ${table}:`, error);
      return 0;
    };
    const [applications, payments] = await Promise.all([
      count("approve_applications", "membership_applications", ["pending", "revision_requested"]),
      count("view_financial_reports", "payments", ["pending"]),
    ]);

    return NextResponse.json(
      { success: true, data: { applications, payments, permissions } },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/admin/pending-counts:", err);
    return NextResponse.json({ success: false, message: "Menu belum bisa dimuat." }, { status: 500 });
  }
}
