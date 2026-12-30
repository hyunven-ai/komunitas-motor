"use client";

import * as React from "react";
import Link from "next/link";
import { LoadError } from "@/components/ui/notice";
import { BankAccounts, type BankAccountsData } from "@/components/member/bank-accounts";
import {
  ListPlaceholder,
  PageHeader,
  Section,
  StatusText,
  primaryButton,
  secondaryButton,
  type Tone,
} from "@/components/member/page-parts";
import { formatDate, formatRupiah } from "@/lib/utils";

interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  eventName: string;
  amount: number;
  status: "unpaid" | "submitted" | "paid" | "rejected" | "cancelled";
  dueDate: string;
}

const STATUS: Record<InvoiceItem["status"], { tone: Tone; text: string }> = {
  unpaid: { tone: "attention", text: "Belum dibayar" },
  rejected: { tone: "bad", text: "Bukti ditolak, kirim ulang" },
  submitted: { tone: "attention", text: "Sedang diperiksa bendahara" },
  paid: { tone: "good", text: "Lunas" },
  cancelled: { tone: "neutral", text: "Dibatalkan" },
};

export default function MemberPaymentsPage() {
  const [invoices, setInvoices] = React.useState<InvoiceItem[]>([]);
  const [bankAccounts, setBankAccounts] = React.useState<BankAccountsData | null>(null);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [loading, setLoading] = React.useState<boolean>(true);

  const fetchInvoices = React.useCallback(async () => {
    try {
      const res = await fetch("/api/member/invoices", { cache: "no-store" });
      const json = await res.json();
      if (json.success && json.data) {
        setInvoices(json.data.invoices || []);
        if (json.data.bankAccounts) setBankAccounts(json.data.bankAccounts);
        setLoadFailed(false);
      } else {
        setLoadFailed(true);
      }
    } catch (err) {
      console.error("Gagal memuat invoice:", err);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  return (
    <div className="space-y-10 text-neutral-200">
      <PageHeader
        title="Tagihan iuran"
        description="Tidak ada iuran bulanan wajib. Tagihan hanya muncul saat Anda mendaftar touring berbayar."
      />

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-5 lg:gap-14">
        <div className="lg:col-span-3">
          <Section title="Tagihan Anda">
            {loading ? (
              <ListPlaceholder label="Memuat tagihan" rows={2} />
            ) : loadFailed ? (
              <div className="pt-5">
                <LoadError what="daftar tagihan" onRetry={fetchInvoices} />
              </div>
            ) : invoices.length === 0 ? (
              <div className="py-6">
                <p className="text-lg font-semibold text-white">Tidak ada tagihan.</p>
                <Link href="/member/events" className={`${secondaryButton} mt-5`}>
                  Lihat jadwal touring
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-white/10">
                {invoices.map((inv) => {
                  const status = STATUS[inv.status] ?? STATUS.unpaid;
                  const mustPay = inv.status === "unpaid" || inv.status === "rejected";
                  return (
                    <li key={inv.id} className="py-6">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                        <h4 className="font-semibold leading-snug text-white">{inv.eventName}</h4>
                        <p className="shrink-0 text-xl font-semibold tabular-nums text-white">
                          {formatRupiah(inv.amount)}
                        </p>
                      </div>
                      <p className="mt-1">
                        <StatusText tone={status.tone}>{status.text}</StatusText>
                      </p>
                      <p className="mt-1 break-words text-sm text-neutral-400">
                        {mustPay && inv.dueDate !== "-" && `Jatuh tempo ${formatDate(inv.dueDate)}, `}
                        {inv.invoiceNumber}
                      </p>
                      {mustPay && (
                        <Link href={`/member/payments/${inv.id}`} className={`${primaryButton} mt-4`}>
                          {inv.status === "rejected" ? "Kirim ulang bukti" : "Bayar tagihan"}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>
        </div>
        <div className="lg:col-span-2">
          <BankAccounts accounts={bankAccounts} loading={loading} />
        </div>
      </div>
    </div>
  );
}
