import { NextResponse } from "next/server";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { toMemberAnnouncement } from "@/lib/announcements";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Sesi login tidak ditemukan. Silakan login kembali." },
        { status: 401 }
      );
    }

    const adminSupabase = createAdminClient();

    const { data: rows, error } = await adminSupabase
      .from("announcements")
      .select("id, title, content, priority, created_at")
      .not("title", "like", "\\_\\_%")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("GET /api/member/announcements error:", error);
      return NextResponse.json(
        { success: false, message: "Gagal memuat pengumuman: " + error.message },
        { status: 500 }
      );
    }

    const announcements = (rows || []).map(toMemberAnnouncement);

    const response = NextResponse.json({
      success: true,
      data: announcements,
    });

    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    return response;
  } catch (err: unknown) {
    console.error("GET /api/member/announcements catch:", err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Terjadi kesalahan internal.",
      },
      { status: 500 }
    );
  }
}
