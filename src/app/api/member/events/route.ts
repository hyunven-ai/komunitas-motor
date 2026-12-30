import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isEventPast } from "@/lib/event-schedule";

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
    const adminSupabase = createAdminClient();

    // 1. The member with their own registrations and invoices
    const loadOwn = async () => {
      if (!user) return { memberId: null, registrations: [], invoices: [] };
      const { data: member } = await adminSupabase
        .from("members")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!member) return { memberId: null, registrations: [], invoices: [] };
      const [regs, invs] = await Promise.all([
        adminSupabase.from("event_registrations").select("*").eq("member_id", member.id),
        adminSupabase.from("event_invoices").select("*").eq("member_id", member.id),
      ]);
      return { memberId: member.id as string, registrations: regs.data || [], invoices: invs.data || [] };
    };

    // 2. All events and their registrations, read at the same time
    const [own, { data: events, error: eventErr }, { data: allRegs }] = await Promise.all([
      loadOwn(),
      adminSupabase.from("events").select("*").order("start_time", { ascending: true }),
      adminSupabase.from("event_registrations").select("event_id, member_id, status"),
    ]);
    const memberId = own.memberId;

    if (eventErr) {
      return NextResponse.json(
        { success: false, message: "Gagal memuat agenda event: " + eventErr.message },
        { status: 500 }
      );
    }

    const memberRegs: Record<string, any> = {};
    own.registrations.forEach((r) => {
      memberRegs[r.event_id] = r;
    });
    const memberInvoices: Record<string, any> = {};
    own.invoices.forEach((inv) => {
      memberInvoices[inv.event_id] = inv;
    });

    const now = new Date();

    // Drafts stay hidden; a cancelled event only matters to members who had registered
    const visibleEvents = (events || []).filter(
      (ev) =>
        ev.status === "published" ||
        ev.status === "completed" ||
        (ev.status === "cancelled" && memberRegs[ev.id] && memberRegs[ev.id].status !== "cancelled")
    );

    const formattedEvents = visibleEvents.map((ev) => {
      const evRegs = (allRegs || []).filter(
        (r) => r.event_id === ev.id && ["registered", "confirmed", "attended"].includes(r.status)
      );
      const registeredCount = evRegs.length;

      const userReg = memberRegs[ev.id];
      const userInv = memberInvoices[ev.id];

      const hasDeadline = !ev.description?.includes("<!--NO_REGISTRATION_DEADLINE:true-->");
      const deadline = hasDeadline && ev.registration_deadline ? new Date(ev.registration_deadline) : null;
      const isPastDeadline =
        ev.status !== "published" || isEventPast(ev, now) || (deadline ? now > deadline : false);
      const isFull = ev.capacity ? registeredCount >= ev.capacity : false;

      return {
        id: ev.id,
        title: ev.title,
        slug: ev.slug,
        status: ev.status,
        description: ev.description,
        coverImageUrl: ev.cover_image_url,
        locationName: ev.location_name,
        locationAddress: ev.location_address,
        mapLink: ev.map_link,
        startTime: ev.start_time,
        endTime: ev.end_time,
        hasRegistrationDeadline: hasDeadline,
        registrationDeadline: hasDeadline ? ev.registration_deadline : null,
        capacity: ev.capacity,
        fee: ev.fee || 0,
        registeredCount,
        isRegistered: !!userReg && userReg.status !== "cancelled",
        registrationId: userReg?.id,
        registrationStatus: userReg?.status,
        invoiceId: userInv?.id,
        invoiceNumber: userInv?.invoice_number,
        invoiceStatus: userInv?.status, // unpaid | submitted | paid | rejected
        invoiceAmount: userInv?.amount,
        isPastDeadline,
        isFull,
      };
    });

    return NextResponse.json({
      success: true,
      data: formattedEvents,
      memberId,
    });
  } catch (err: unknown) {
    console.error("GET /api/member/events catch:", err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Terjadi kesalahan sistem internal.",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await resolveUser(req);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Sesi login tidak ditemukan. Silakan login kembali." },
        { status: 401 }
      );
    }

    const adminSupabase = createAdminClient();

    // 1. Resolve Member
    const { data: member, error: memErr } = await adminSupabase
      .from("members")
      .select("id, member_number, status")
      .eq("user_id", user.id)
      .maybeSingle();

    if (memErr || !member) {
      return NextResponse.json(
        { success: false, message: "Akun Anda belum terdaftar sebagai anggota resmi komunitas." },
        { status: 403 }
      );
    }

    if (member.status === "inactive" || member.status === "suspended") {
      return NextResponse.json(
        {
          success: false,
          message: "Status keanggotaan Anda sedang tidak aktif. Hubungi pengurus untuk mendaftar event.",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { eventId, notes } = body;

    if (!eventId) {
      return NextResponse.json(
        { success: false, message: "Event ID wajib disertakan." },
        { status: 400 }
      );
    }

    // 2. Fetch event
    const { data: event, error: evtErr } = await adminSupabase
      .from("events")
      .select("*")
      .eq("id", eventId)
      .single();

    if (evtErr || !event) {
      return NextResponse.json(
        { success: false, message: "Event tidak ditemukan." },
        { status: 404 }
      );
    }

    if (event.status !== "published") {
      return NextResponse.json(
        { success: false, message: "Pendaftaran event ini belum dibuka untuk umum." },
        { status: 400 }
      );
    }

    const now = new Date();
    if (isEventPast(event, now)) {
      return NextResponse.json(
        { success: false, message: "Kegiatan ini sudah terlaksana." },
        { status: 400 }
      );
    }

    const hasDeadline = !event.description?.includes("<!--NO_REGISTRATION_DEADLINE:true-->");
    if (hasDeadline && event.registration_deadline && now > new Date(event.registration_deadline)) {
      return NextResponse.json(
        { success: false, message: "Batas waktu pendaftaran event ini telah berakhir." },
        { status: 400 }
      );
    }

    // 3. Check existing registration
    const { data: existingReg } = await adminSupabase
      .from("event_registrations")
      .select("id, status")
      .eq("event_id", eventId)
      .eq("member_id", member.id)
      .maybeSingle();

    if (existingReg && existingReg.status !== "cancelled") {
      return NextResponse.json(
        { success: false, message: "Anda sudah terdaftar dalam kegiatan event ini." },
        { status: 400 }
      );
    }

    // 4. Check capacity
    const { count } = await adminSupabase
      .from("event_registrations")
      .select("*", { count: "exact", head: true })
      .eq("event_id", eventId)
      .in("status", ["registered", "confirmed", "attended"]);

    if (event.capacity && (count || 0) >= event.capacity) {
      return NextResponse.json(
        { success: false, message: "Kuota peserta event ini telah penuh." },
        { status: 400 }
      );
    }

    // 5. Save the registration. A cancelled one is reopened: each member has one row per event.
    const registration = {
      status: event.fee > 0 ? "registered" : "confirmed",
      notes: notes || "Pendaftaran mandiri via Portal Member",
      registered_at: now.toISOString(),
    };
    const { data: newReg, error: regErr } = await (existingReg
      ? adminSupabase
          .from("event_registrations")
          .update(registration)
          .eq("id", existingReg.id)
          .select()
          .single()
      : adminSupabase
          .from("event_registrations")
          .insert({ ...registration, event_id: eventId, member_id: member.id })
          .select()
          .single());

    if (regErr || !newReg) {
      console.error("POST /api/member/events registration error:", regErr);
      return NextResponse.json(
        { success: false, message: "Pendaftaran belum tersimpan. Silakan coba lagi." },
        { status: 500 }
      );
    }

    // 6. If event has fee, make sure there is an open invoice
    let invoiceData = null;
    if (event.fee > 0) {
      const { data: oldInvoices } = await adminSupabase
        .from("event_invoices")
        .select("*")
        .eq("event_id", eventId)
        .eq("member_id", member.id)
        .order("created_at", { ascending: false })
        .limit(1);
      const oldInvoice = oldInvoices?.[0];

      const dueDate =
        hasDeadline && event.registration_deadline
          ? event.registration_deadline
          : new Date(Date.now() + 7 * 86400000).toISOString();
      const invNum = `INV-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${newReg.id.slice(0, 6).toUpperCase()}`;

      const { data: invoice, error: invErr } =
        oldInvoice && oldInvoice.status !== "cancelled"
          ? { data: oldInvoice, error: null }
          : oldInvoice
            ? await adminSupabase
                .from("event_invoices")
                .update({ status: "unpaid", amount: event.fee, due_date: dueDate })
                .eq("id", oldInvoice.id)
                .select()
                .single()
            : await adminSupabase
                .from("event_invoices")
                .insert({
                  invoice_number: invNum,
                  event_id: eventId,
                  member_id: member.id,
                  amount: event.fee,
                  status: "unpaid",
                  due_date: dueDate,
                })
                .select()
                .single();

      if (invErr || !invoice) {
        // Without an invoice the member could never pay, so give the slot back
        console.error("POST /api/member/events invoice error:", invErr);
        await adminSupabase
          .from("event_registrations")
          .update({ status: "cancelled" })
          .eq("id", newReg.id);
        return NextResponse.json(
          { success: false, message: "Tagihan belum bisa dibuat, jadi pendaftaran dibatalkan. Silakan coba lagi." },
          { status: 500 }
        );
      }
      invoiceData = invoice;
    }

    return NextResponse.json({
      success: true,
      message:
        event.fee > 0
          ? `Pendaftaran berhasil! Silakan lakukan pembayaran tagihan event sebesar ${new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(event.fee)}.`
          : "Pendaftaran berhasil! Anda resmi terdaftar dalam event ini.",
      data: {
        registrationId: newReg.id,
        invoice: invoiceData,
      },
    });
  } catch (err: unknown) {
    console.error("POST /api/member/events catch:", err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Terjadi kesalahan sistem internal.",
      },
      { status: 500 }
    );
  }
}
