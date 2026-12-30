import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkAccess } from "@/lib/permissions/require-staff";
import { writeAudit } from "@/lib/audit";
import { formatRupiah } from "@/lib/utils";
import { syncFinanceAccountsWithSettings } from "@/features/finance/sync-accounts";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const access = await checkAccess("view_financial_reports");
    if ("refusal" in access) return NextResponse.json(access.refusal, { status: access.status });
    const supabase = createAdminClient();

    // 1. Accounts, payments and ledger rows do not depend on each other
    const [accounts, { data: payments, error: payErr }, { data: transactions, error: txErr }] = await Promise.all([
      syncFinanceAccountsWithSettings(supabase),
      supabase
        .from("payments")
        .select(
          "id, invoice_id, member_id, amount, bank_name, account_name, proof_url, status, rejection_reason, submitted_at"
        )
        .order("submitted_at", { ascending: false }),
      supabase.from("finance_transactions").select("id, account_id, type, amount"),
    ]);

    if (payErr) {
      console.error("GET /api/admin/finance payments err:", payErr);
      return NextResponse.json(
        { success: false, message: "Gagal mengambil data pembayaran: " + payErr.message },
        { status: 500 }
      );
    }

    if (txErr) throw new Error("Gagal menghitung saldo kas: " + txErr.message);

    // 2. Invoices with their event, members with their profile
    const invoiceIds = [...new Set((payments || []).map((p) => p.invoice_id).filter(Boolean))];
    const memberIds = [...new Set((payments || []).map((p) => p.member_id).filter(Boolean))];

    const loadInvoices = async () => {
      if (invoiceIds.length === 0) return { invoices: [], events: [] };
      const { data: invoices } = await supabase
        .from("event_invoices")
        .select("id, invoice_number, event_id, amount")
        .in("id", invoiceIds);
      const eventIds = [...new Set((invoices || []).map((i) => i.event_id).filter(Boolean))];
      const { data: events } = eventIds.length
        ? await supabase.from("events").select("id, title").in("id", eventIds)
        : { data: [] };
      return { invoices: invoices || [], events: events || [] };
    };
    const loadMembers = async () => {
      if (memberIds.length === 0) return { members: [], profiles: [] };
      const { data: members } = await supabase
        .from("members")
        .select("id, user_id, member_number")
        .in("id", memberIds);
      const userIds = (members || []).map((m) => m.user_id).filter(Boolean);
      const { data: profiles } = userIds.length
        ? await supabase.from("profiles").select("id, full_name").in("id", userIds)
        : { data: [] };
      return { members: members || [], profiles: profiles || [] };
    };
    const [{ invoices, events }, { members, profiles }] = await Promise.all([loadInvoices(), loadMembers()]);

    const invoiceMap = new Map(invoices.map((i) => [i.id, i]));
    const eventMap = new Map(events.map((e) => [e.id, e.title]));
    const profileMap = new Map(profiles.map((p) => [p.id, p.full_name]));
    const memberMap = new Map(
      members.map((m) => [
        m.id,
        { memberNumber: m.member_number, memberName: profileMap.get(m.user_id) || "Anggota Brotherhood" },
      ])
    );

    // Combine data
    const formattedPayments = (payments || []).map((p) => {
      const inv = invoiceMap.get(p.invoice_id);
      const mem = memberMap.get(p.member_id) || {
        memberNumber: "BMC-MEMBER",
        memberName: p.account_name || "Anggota Brotherhood",
      };
      const eventName = inv?.event_id ? eventMap.get(inv.event_id) || "Agenda Kegiatan Touring" : "Agenda Kegiatan Touring";

      const dateObj = new Date(p.submitted_at);
      const formattedDate = !isNaN(dateObj.getTime())
        ? dateObj.toLocaleDateString("id-ID", {
            timeZone: "Asia/Jakarta",
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }) + " WIB"
        : p.submitted_at;

      return {
        id: p.id,
        invoiceId: p.invoice_id,
        invoiceNumber: inv?.invoice_number || `INV-${p.id.slice(0, 8)}`,
        memberId: p.member_id,
        memberName: mem.memberName,
        memberNumber: mem.memberNumber,
        eventName: eventName,
        amount: Number(p.amount) || 0,
        invoiceAmount: inv ? Number(inv.amount) : null,
        bankName: p.bank_name || "-",
        accountName: p.account_name || "-",
        proofUrl: p.proof_url || "",
        submittedAt: formattedDate,
        status: p.status,
        rejectionReason: p.rejection_reason || undefined,
      };
    });

    // 3. Ledger balance, income and expense

    let totalIncome = 0;
    let totalExpense = 0;
    const accountBalanceMap = new Map<string, number>();

    (transactions || []).forEach((t) => {
      const amt = Number(t.amount) || 0;
      const current = accountBalanceMap.get(t.account_id) || 0;
      if (t.type === "income") {
        totalIncome += amt;
        accountBalanceMap.set(t.account_id, current + amt);
      } else if (t.type === "expense") {
        totalExpense += amt;
        accountBalanceMap.set(t.account_id, current - amt);
      }
    });

    const netBalance = totalIncome - totalExpense;

    const enrichedAccounts = (accounts || []).map((acc) => ({
      ...acc,
      balance: accountBalanceMap.get(acc.id) || 0,
    }));

    const pendingCount = formattedPayments.filter((p) => p.status === "pending").length;
    const approvedCount = formattedPayments.filter((p) => p.status === "approved").length;
    const rejectedCount = formattedPayments.filter((p) => p.status === "rejected").length;

    return NextResponse.json({
      success: true,
      data: {
        canManage: access.staff.permissions.includes("manage_finance"),
        payments: formattedPayments,
        accounts: enrichedAccounts,
        stats: {
          pendingCount,
          approvedCount,
          rejectedCount,
          total: formattedPayments.length,
          totalIncome,
          totalExpense,
          netBalance,
        },
      },
    });
  } catch (err: unknown) {
    console.error("GET /api/admin/finance catch:", err);
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan internal: " + (err instanceof Error ? err.message : String(err)) },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const access = await checkAccess("manage_finance");
    if ("refusal" in access) return NextResponse.json(access.refusal, { status: access.status });
    const staffId = access.staff.id;

    const body = await req.json();
    const { action, paymentId, accountId, reason } = body;

    const supabase = createAdminClient();


    if (action === "approve") {
      if (!paymentId || !accountId) {
        return NextResponse.json(
          { success: false, message: "Payment ID dan Akun Kas harus disertakan." },
          { status: 400 }
        );
      }

      // Check if payment exists
      const { data: payment, error: pErr } = await supabase
        .from("payments")
        .select("id, invoice_id, member_id, amount, status")
        .eq("id", paymentId)
        .single();

      if (pErr || !payment) {
        return NextResponse.json(
          { success: false, message: "Data pembayaran tidak ditemukan di database." },
          { status: 404 }
        );
      }

      if (payment.status === "approved") {
        return NextResponse.json({
          success: true,
          message: "Pembayaran ini sudah disetujui sebelumnya.",
        });
      }

      if (payment.status !== "pending") {
        return NextResponse.json(
          { success: false, message: "Pembayaran ini sudah ditolak. Tunggu anggota mengunggah bukti baru." },
          { status: 409 }
        );
      }

      const { data: invoice, error: invoiceError } = await supabase
        .from("event_invoices")
        .select("event_id, amount, status")
        .eq("id", payment.invoice_id)
        .single();
      if (invoiceError) throw new Error(invoiceError.message);
      if (invoice.status === "paid") {
        return NextResponse.json(
          { success: false, message: "Tagihan ini sudah lunas lewat bukti lain. Tolak bukti ini agar uangnya tidak tercatat dua kali." },
          { status: 409 }
        );
      }
      if (Number(payment.amount) < Number(invoice.amount)) {
        return NextResponse.json(
          {
            success: false,
            message: `Transfer ${formatRupiah(Number(payment.amount))} kurang dari tagihan ${formatRupiah(Number(invoice.amount))}. Tolak bukti ini dan minta anggota melunasi kekurangannya.`,
          },
          { status: 409 }
        );
      }

      // The database function marks the participant as confirmed; attendance that was already
      // recorded, or a cancelled registration, has to survive that
      const { data: registration, error: registrationError } = await supabase
        .from("event_registrations")
        .select("id, status")
        .eq("event_id", invoice.event_id)
        .eq("member_id", payment.member_id)
        .maybeSingle();
      if (registrationError) throw new Error(registrationError.message);

      // One database transaction: payment, invoice, registration and ledger change together
      const { error: rpcError } = await supabase.rpc("approve_event_payment_atomic", {
        p_payment_id: paymentId,
        p_reviewer_id: staffId,
        p_account_id: accountId,
      });

      if (rpcError) {
        console.error("approve_event_payment_atomic failed:", rpcError);
        return NextResponse.json(
          { success: false, message: "Pembayaran belum disetujui, tidak ada data yang berubah: " + rpcError.message },
          { status: 500 }
        );
      }

      if (registration && ["attended", "cancelled"].includes(registration.status)) {
        const { error } = await supabase
          .from("event_registrations")
          .update({ status: registration.status })
          .eq("id", registration.id);
        if (error) console.error("Registration status after payment approval:", error);
      }

      // Record audit log for approval
      await writeAudit(supabase, {
        userId: staffId,
        action: "APPROVE_PAYMENT",
        entityType: "payments",
        entityId: paymentId,
        newData: {
          amount: payment.amount,
          account_id: accountId,
          invoice_id: payment.invoice_id,
          member_id: payment.member_id,
        },
      });

      return NextResponse.json({
        success: true,
        message: "Pembayaran berhasil diverifikasi dan otomatis dibukukan ke buku kas!",
      });
    } else if (action === "reject") {
      if (!paymentId || !reason || reason.trim().length < 5) {
        return NextResponse.json(
          { success: false, message: "Alasan penolakan minimal 5 karakter harus disertakan." },
          { status: 400 }
        );
      }

      // Only a payment that still waits for review can be rejected
      const { data: payment, error: updateErr } = await supabase
        .from("payments")
        .update({
          status: "rejected",
          rejection_reason: reason.trim(),
          reviewed_by: staffId,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", paymentId)
        .eq("status", "pending")
        .select("invoice_id, amount, member_id")
        .maybeSingle();

      if (updateErr) {
        return NextResponse.json(
          { success: false, message: "Gagal menolak pembayaran: " + updateErr.message },
          { status: 500 }
        );
      }

      if (!payment) {
        return NextResponse.json(
          { success: false, message: "Pembayaran ini sudah diproses sebelumnya. Muat ulang halaman." },
          { status: 409 }
        );
      }

      const { error: invoiceErr } = await supabase
        .from("event_invoices")
        // The member pages show "rejected" with the reason and ask for a new proof
        .update({ status: "rejected", updated_at: new Date().toISOString() })
        .eq("id", payment.invoice_id)
        .eq("status", "submitted");
      if (invoiceErr) {
        return NextResponse.json(
          { success: false, message: "Pembayaran ditolak, tetapi status tagihan gagal diubah: " + invoiceErr.message },
          { status: 500 }
        );
      }

      // Record audit log for rejection
      await writeAudit(supabase, {
        userId: staffId,
        action: "REJECT_PAYMENT",
        entityType: "payments",
        entityId: paymentId,
        newData: {
          reason: reason,
          invoice_id: payment.invoice_id,
          member_id: payment.member_id,
          amount: payment.amount,
        },
      });

      return NextResponse.json({
        success: true,
        message: "Pembayaran telah ditolak dengan catatan alasan tersimpan.",
      });
    }

    return NextResponse.json(
      { success: false, message: "Aksi tidak dikenali." },
      { status: 400 }
    );
  } catch (err: unknown) {
    console.error("POST /api/admin/finance catch:", err);
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan internal: " + (err instanceof Error ? err.message : String(err)) },
      { status: 500 }
    );
  }
}
