"use client";

import * as React from "react";
import { Section, textLink } from "@/components/member/page-parts";

export interface BankAccountInfo {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

/** `accounts` stays null until the server sends them: never show a number from anywhere else. */
export function BankAccounts({ accounts, loading = false }: { accounts: BankAccountInfo[] | null; loading?: boolean }) {
  const [copied, setCopied] = React.useState<{ id: string; ok: boolean } | null>(null);

  const copy = async (account: BankAccountInfo) => {
    let ok = true;
    try {
      await navigator.clipboard.writeText(account.accountNumber.replace(/\D/g, ""));
    } catch {
      ok = false;
    }
    setCopied({ id: account.id, ok });
    setTimeout(() => setCopied(null), 2500);
  };

  return (
    <Section title="Rekening komunitas">
      {accounts?.length ? (
        <ul className="divide-y divide-white/10">
          {accounts.map((account) => (
            <li key={account.id} className="py-4">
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
                    {copied?.id === account.id ? (copied.ok ? "Tersalin" : "Gagal menyalin") : "Salin"}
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
            : accounts
              ? "Belum ada rekening yang aktif. Tanyakan dulu ke Bendahara sebelum transfer."
              : "Nomor rekening belum bisa ditampilkan. Jangan transfer sebelum nomor muncul di sini."}
        </p>
      )}
      <p className="border-t border-white/10 pt-4 text-sm leading-relaxed text-neutral-400">
        Transfer sesuai nominal tagihan, simpan buktinya, lalu unggah lewat halaman tagihan.
      </p>
    </Section>
  );
}
