import type { SupabaseClient } from "@supabase/supabase-js";

export interface LedgerRow {
  id: string;
  payment_id: string | null;
  account_id: string;
  type: "income" | "expense";
  amount: number | string;
  [column: string]: unknown;
}

/** Message for a change that would break the link with a verified payment, or null when allowed */
export function paymentLinkViolation(
  existing: LedgerRow,
  change: { type: string; amount: number }
): string | null {
  if (!existing.payment_id) return null;
  if (existing.type === change.type && Number(existing.amount) === change.amount) return null;
  return "Transaksi ini berasal dari pembayaran peserta, jadi jenis dan nominalnya tidak bisa diubah. Hapus transaksinya untuk mengulang verifikasi pembayaran.";
}

/**
 * Delete a ledger row. When it came from a verified payment, the payment, its invoice and the
 * registration go back to waiting for verification, so the books and the event stay consistent.
 */
export async function deleteLedgerRow(supabase: SupabaseClient, row: LedgerRow): Promise<void> {
  const { error } = await supabase.from("finance_transactions").delete().eq("id", row.id);
  if (error) throw new Error("Gagal menghapus transaksi: " + error.message);
  if (!row.payment_id) return;

  const { data: payment, error: paymentError } = await supabase
    .from("payments")
    .update({ status: "pending", reviewed_by: null, reviewed_at: null })
    .eq("id", row.payment_id)
    .select("invoice_id, member_id")
    .single();
  if (paymentError) throw new Error("Transaksi terhapus, tetapi status pembayaran gagal diubah: " + paymentError.message);

  const { data: invoice, error: invoiceError } = await supabase
    .from("event_invoices")
    .update({ status: "submitted", updated_at: new Date().toISOString() })
    .eq("id", payment.invoice_id)
    .select("event_id")
    .single();
  if (invoiceError) throw new Error("Transaksi terhapus, tetapi status tagihan gagal diubah: " + invoiceError.message);

  const { error: registrationError } = await supabase
    .from("event_registrations")
    .update({ status: "registered" })
    .eq("event_id", invoice.event_id)
    .eq("member_id", payment.member_id)
    .eq("status", "confirmed");
  if (registrationError) throw new Error("Transaksi terhapus, tetapi status peserta gagal diubah: " + registrationError.message);
}
