"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/admin/finance", label: "Verifikasi pembayaran" },
  { href: "/admin/finance/transactions", label: "Buku kas" },
  { href: "/admin/finance/reports", label: "Laporan event" },
  { href: "/admin/finance/logs", label: "Riwayat aktivitas" },
];

export function FinanceTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Kas dan keuangan" className="flex gap-6 overflow-x-auto border-b border-white/15">
      {TABS.map((tab) => {
        const isActive = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center whitespace-nowrap border-b-2 text-sm font-medium transition-colors",
              isActive ? "border-red-600! text-white" : "border-transparent! text-neutral-400 hover:text-white"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Shown to staff who may read the cash data but not change it */
export function FinanceReadOnlyNote() {
  return (
    <p className="text-sm text-neutral-400">
      Anda hanya bisa melihat halaman ini. Akses untuk mengelola kas diberikan oleh Super Admin.
    </p>
  );
}
