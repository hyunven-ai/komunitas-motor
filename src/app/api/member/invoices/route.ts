import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { accountsForTransfer } from "@/features/settings/bank-accounts";
import { getSystemSettings } from "@/features/settings/queries";
import { isStaff } from "@/lib/permissions/require-staff";
import { paymentSubmissionSchema } from "@/features/finance/schemas";
import { formatRupiah } from "@/lib/utils";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    const adminSupabase = createAdminClient();

    // 1. The member, and the settings that hold the bank accounts
    const [user, settings] = await Promise.all([resolveUser(req), getSystemSettings()]);
    const transferAccounts = accountsForTransfer(settings);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Sesi login tidak ditemukan. Silakan login kembali." },
        { status: 401 }
      );
    }

    // 2. Resolve Member ID
    const { data: member } = await adminSupabase
      .from("members")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    // An account without a member record has nothing to pay, so only staff see the accounts there
    if (!member) {
      return NextResponse.json({
        success: true,
        data: {
          invoices: [],
          transferAccounts: (await isStaff()) ? transferAccounts : null,
        },
      });
    }

    // 3. Fetch invoices
    const invoiceQueryId = req.nextUrl.searchParams.get("id");

    let query = adminSupabase
      .from("event_invoices")
      .select(`
        id,
        invoice_number,
        event_id,
        amount,
        status,
        due_date,
        created_at,
        event:events(id, title, location_name, start_time),
        payments(id, amount, bank_name, account_name, proof_url, status, submitted_at, reviewed_at, rejection_reason)
      `)
      .order("created_at", { ascending: false });

    query = query.eq("member_id", member.id);
    if (invoiceQueryId) {
      query = UUID.test(invoiceQueryId)
        ? query.eq("id", invoiceQueryId)
        : query.eq("invoice_number", invoiceQueryId);
    }

    const { data: invoices, error: invErr } = await query;

    if (invErr) {
      console.error("Fetch member invoices error:", invErr);
      return NextResponse.json(
        { success: false, message: "Gagal memuat invoice: " + invErr.message },
        { status: 500 }
      );
    }

    const newestFirst = (a: any, b: any) =>
      new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime();

    const formattedInvoices = (invoices || []).map((inv: any) => ({
      id: inv.id,
      invoiceNumber: inv.invoice_number,
      eventId: inv.event_id,
      eventName: inv.event?.title || "Event Brotherhood",
      eventLocation: inv.event?.location_name || "-",
      eventStartTime: inv.event?.start_time || null,
      amount: inv.amount,
      status: inv.status, // unpaid | submitted | paid | rejected
      dueDate: inv.due_date ? inv.due_date.slice(0, 10) : "-",
      createdAt: inv.created_at,
      payments: inv.payments || [],
      latestPayment: [...(inv.payments || [])].sort(newestFirst)[0] ?? null,
    }));

    return NextResponse.json({
      success: true,
      data: {
        invoices: formattedInvoices,
        transferAccounts,
      },
    });
  } catch (err: unknown) {
    console.error("GET /api/member/invoices catch:", err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Terjadi kesalahan internal.",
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

    // Resolve member
    const { data: member } = await adminSupabase
      .from("members")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!member) {
      return NextResponse.json(
        { success: false, message: "Data anggota tidak ditemukan." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = paymentSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || "Data bukti pembayaran belum lengkap." },
        { status: 400 }
      );
    }
    const { invoiceId, bankName, accountName, amount, proofUrl } = parsed.data;

    const { data: invoice } = UUID.test(invoiceId)
      ? await adminSupabase
          .from("event_invoices")
          .select("id, status, amount, event:events(status)")
          .eq("id", invoiceId)
          .eq("member_id", member.id)
          .maybeSingle()
      : { data: null };

    if (!invoice) {
      return NextResponse.json(
        { success: false, message: "Tagihan tidak ditemukan." },
        { status: 404 }
      );
    }
    if (invoice.status !== "unpaid" && invoice.status !== "rejected") {
      return NextResponse.json(
        {
          success: false,
          message:
            invoice.status === "paid"
              ? "Tagihan ini sudah lunas."
              : invoice.status === "submitted"
                ? "Bukti pembayaran untuk tagihan ini sedang diperiksa Bendahara."
                : "Tagihan ini sudah dibatalkan.",
        },
        { status: 409 }
      );
    }

    const event = invoice.event as unknown as { status: string } | null;
    if (event?.status === "cancelled") {
      return NextResponse.json(
        { success: false, message: "Event ini dibatalkan, jadi tagihannya tidak perlu dibayar. Hubungi pengurus bila Anda sudah transfer." },
        { status: 409 }
      );
    }
    if (amount < Number(invoice.amount)) {
      return NextResponse.json(
        {
          success: false,
          message: `Jumlah transfer kurang dari tagihan ${formatRupiah(Number(invoice.amount))}. Lunasi dulu kekurangannya, lalu isi jumlah totalnya.`,
        },
        { status: 400 }
      );
    }

    // Claim the invoice before saving the proof, so two clicks at once cannot leave two payments
    const { data: claimed, error: claimError } = await adminSupabase
      .from("event_invoices")
      .update({ status: "submitted", updated_at: new Date().toISOString() })
      .eq("id", invoiceId)
      .in("status", ["unpaid", "rejected"])
      .select("id");
    if (claimError) throw new Error(claimError.message);
    if (!claimed.length) {
      return NextResponse.json(
        { success: false, message: "Bukti pembayaran untuk tagihan ini sudah terkirim." },
        { status: 409 }
      );
    }

    // Insert payment record
    const { data: payRecord, error: payError } = await adminSupabase
      .from("payments")
      .insert({
        invoice_id: invoiceId,
        member_id: member.id,
        amount,
        bank_name: bankName,
        account_name: accountName,
        proof_url: proofUrl,
        status: "pending",
      })
      .select()
      .single();

    if (payError) {
      console.error("POST /api/member/invoices payment error:", payError);
      const { error: releaseError } = await adminSupabase
        .from("event_invoices")
        .update({ status: invoice.status, updated_at: new Date().toISOString() })
        .eq("id", invoiceId);
      if (releaseError) console.error("POST /api/member/invoices release error:", releaseError);
      return NextResponse.json(
        { success: false, message: "Bukti pembayaran belum tersimpan. Silakan coba lagi." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Bukti transfer berhasil dikirim. Menunggu verifikasi Bendahara.",
      data: payRecord,
    });
  } catch (err: unknown) {
    console.error("POST /api/member/invoices catch:", err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Terjadi kesalahan internal.",
      },
      { status: 500 }
    );
  }
}
