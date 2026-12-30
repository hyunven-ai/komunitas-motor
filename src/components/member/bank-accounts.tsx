"use client";

import * as React from "react";
import { Section, textLink } from "@/components/member/page-parts";

export interface BankAccountInfo {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export interface BankAccountsData {
  bca: BankAccountInfo;
  mandiri: BankAccountInfo;
}

/** `accounts` stays null until the server sends them: never show a number from anywhere else. */
export function BankAccounts({ accounts, loading = false }: { accounts: BankAccountsData | null; loading?: boolean }) {
  const [copied, setCopied] = React.useState<{ bank: string; ok: boolean } | null>(null);

  const copy = async (account: BankAccountInfo) => {
    let ok = true;
    try {
      await navigator.clipboard.writeText(account.accountNumber.replace(/\D/g, ""));
    } catch {
      ok = false;
    }
    setCopied({ bank: account.bankName, ok });
    setTimeout(() => setCopied(null), 2500);
  };

  return (
    <Section title="Rekening komunitas">
      {accounts ? (
        <ul className="divide-y divide-white/10">
          {[accounts.bca, accounts.mandiri].map((account) => (
            <li key={account.bankName} className="py-4">
              <p className="text-sm text-neutral-400">{account.bankName}</p>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xl font-semibold tabular-nums text-white">{account.accountNumber}</p>
                <button
                  type="button"
                  onClick={() => copy(account)}
                  aria-label={`Salin nomor rekening ${account.bankName}`}
                  className={textLink}
                >
                  <span aria-live="polite">
                    {copied?.bank === account.bankName ? (copied.ok ? "Tersalin" : "Gagal menyalin") : "Salin"}
                  </span>
                </button>
              </div>
              <p className="text-sm text-neutral-300">a.n. {account.accountHolder}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-4 text-sm leading-relaxed text-neutral-400">
          {loading
            ? "Memuat nomor rekening..."
            : "Nomor rekening belum bisa ditampilkan. Jangan transfer sebelum nomor muncul di sini."}
        </p>
      )}
      <p className="border-t border-white/10 pt-4 text-sm leading-relaxed text-neutral-400">
        Transfer sesuai nominal tagihan, simpan buktinya, lalu unggah lewat halaman tagihan.
      </p>
    </Section>
  );
}
