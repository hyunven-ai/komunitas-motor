import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** The two numbers next to the admin menu. Access is checked in the middleware. */
export async function GET() {
  try {
    const db = createAdminClient();
    const [applications, payments] = await Promise.all([
      db
        .from("membership_applications")
        .select("id", { count: "exact", head: true })
        .in("status", ["pending", "revision_requested"]),
      db.from("payments").select("id", { count: "exact", head: true }).eq("status", "pending"),
    ]);
    const error = applications.error || payments.error;
    if (error) throw error;

    return NextResponse.json(
      { success: true, data: { applications: applications.count ?? 0, payments: payments.count ?? 0 } },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/admin/pending-counts:", err);
    return NextResponse.json({ success: false, message: "Jumlah antrean belum bisa dimuat." }, { status: 500 });
  }
}
