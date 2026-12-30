import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { isEventPast } from "@/lib/event-schedule";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function resolveUser(req: NextRequest) {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) return user;

  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.replace("Bearer ", "").trim();
    const { data: tokenData } = await supabase.auth.getUser(token);
    if (tokenData?.user) return tokenData.user;
  }

  return null;
}

export async function GET(req: NextRequest) {
  try {
    const user = await resolveUser(req);
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Sesi login tidak ditemukan." },
        { status: 401 }
      );
    }

    const adminSupabase = createAdminClient();

    // 1. Resolve Member
    const { data: member } = await adminSupabase
      .from("members")
      .select("id, user_id, member_number, motorcycle_model, motorcycle_plate, status")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!member) {
      return NextResponse.json({
        success: true,
        data: {
          tickets: [],
          history: [],
          stats: { totalRegistered: 0, totalAttended: 0, attendanceRate: 100 },
        },
      });
    }

    // 2. Registrations, attendance, invoices and check-in tokens of this member
    const [registrationsRes, attendanceRes, invoicesRes, tokensRes] = await Promise.all([
      adminSupabase
        .from("event_registrations")
        .select(`
          id,
          event_id,
          status,
          registered_at,
          notes,
          event:events(
            id,
            title,
            slug,
            description,
            location_name,
            location_address,
            start_time,
            end_time,
            fee,
            status,
            cover_image_url
          )
        `)
        .eq("member_id", member.id)
        .order("registered_at", { ascending: false }),
      adminSupabase
        .from("attendance_records")
        .select("id, event_id, checked_in_at, method, notes")
        .eq("member_id", member.id),
      adminSupabase
        .from("event_invoices")
        .select("id, event_id, invoice_number, amount, status")
        .eq("member_id", member.id),
      adminSupabase
        .from("attendance_tokens")
        .select("event_id, token_hash")
        .eq("member_id", member.id)
        .eq("is_revoked", false),
    ]);
    const { data: registrations, error: regError } = registrationsRes;
    const { data: attendanceRecords, error: attError } = attendanceRes;
    const invoices = invoicesRes.data;
    if (tokensRes.error) throw tokensRes.error;
    const tokenByEvent = new Map((tokensRes.data || []).map((t) => [t.event_id as string, t.token_hash as string]));

    if (regError) {
      console.error("GET /api/member/attendance regError:", regError);
      return NextResponse.json(
        { success: false, message: "Gagal memuat data presensi: " + regError.message },
        { status: 500 }
      );
    }

    if (attError) {
      console.error("GET /api/member/attendance attError:", attError);
      return NextResponse.json(
        { success: false, message: "Gagal memuat riwayat presensi." },
        { status: 500 }
      );
    }

    const attendanceMap = new Map();
    (attendanceRecords || []).forEach((rec: any) => {
      attendanceMap.set(rec.event_id, rec);
    });

    const invoiceMap = new Map();
    (invoices || []).forEach((inv: any) => {
      invoiceMap.set(inv.event_id, inv);
    });

    // 3. Ensure attendance tokens exist for active registrations
    const tickets = [];
    const history = [];

    const now = new Date();

    for (const reg of registrations || []) {
      const event: any = reg.event;
      if (!event || reg.status === "cancelled") continue;

      const attendance = attendanceMap.get(event.id);
      const invoice = invoiceMap.get(event.id);
      const isAttended = reg.status === "attended" || !!attendance;
      const isOver =
        event.status === "completed" || event.status === "cancelled" || isEventPast(event, now);

      // Determine or create check-in token
      let tokenHash = tokenByEvent.get(event.id) ?? "";
      if (!tokenHash && !isOver) {
        // Generate new token
        const randomStr = crypto.randomBytes(6).toString("hex").toUpperCase();
        const cleanMemberNumber = member.member_number.replace(/[^a-zA-Z0-9]/g, "");
        tokenHash = `EVT-ATT-${event.id.slice(0, 6).toUpperCase()}-${cleanMemberNumber}-${randomStr}`;

        const expiryDate = new Date();
        expiryDate.setFullYear(expiryDate.getFullYear() + 1);

        const { error: tokenError } = await adminSupabase.from("attendance_tokens").insert({
          event_id: event.id,
          member_id: member.id,
          token_hash: tokenHash,
          expires_at: expiryDate.toISOString(),
        });
        if (tokenError) {
          // A QR code that is not stored could never be scanned successfully
          console.error("GET /api/member/attendance token error:", tokenError);
          tokenHash = "";
        }
      }

      const item = {
        registrationId: reg.id,
        eventId: event.id,
        eventTitle: event.title,
        locationName: event.location_name,
        locationAddress: event.location_address,
        startTime: event.start_time,
        endTime: event.end_time,
        eventFee: event.fee,
        eventStatus: event.status,
        registrationStatus: reg.status, // 'registered' | 'confirmed' | 'attended' | 'cancelled'
        registeredAt: reg.registered_at,
        tokenHash,
        isAttended,
        attendedAt: attendance?.checked_in_at || null,
        checkinMethod: attendance?.method || null,
        invoice: invoice
          ? {
              id: invoice.id,
              invoiceNumber: invoice.invoice_number,
              amount: invoice.amount,
              status: invoice.status,
            }
          : null,
      };

      if (isAttended || isOver) history.push(item);
      if (!isOver) tickets.push(item);
    }

    const totalRegistered = (registrations || []).filter((r) => r.status !== "cancelled").length;
    const totalAttended = history.filter((h) => h.isAttended).length;
    const attendanceRate = totalRegistered > 0 ? Math.round((totalAttended / totalRegistered) * 100) : 100;

    return NextResponse.json({
      success: true,
      data: {
        tickets,
        history,
        stats: {
          totalRegistered,
          totalAttended,
          attendanceRate,
        },
      },
    });
  } catch (err: unknown) {
    console.error("GET /api/member/attendance catch:", err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Terjadi kesalahan sistem internal.",
      },
      { status: 500 }
    );
  }
}
