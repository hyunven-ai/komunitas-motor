"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/admin/ui";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BankAccount } from "@/features/settings/bank-accounts";

export function BankAccountsFields({
  value,
  savedIds,
  onChange,
}: {
  value: BankAccount[];
  /** Accounts that exist already. They can be hidden but not removed, because the cash book refers to them. */
  savedIds: string[];
  onChange: (accounts: BankAccount[]) => void;
}) {
  const update = (id: string, patch: Partial<BankAccount>) =>
    onChange(value.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  const add = () =>
    onChange([...value, { id: crypto.randomUUID(), bank: "", number: "", holder: "", active: true }]);

  return (
    <div>
      <ul className="divide-y divide-white/10 border-y border-white/10">
        {value.map((account, i) => {
          const title = account.bank || `Rekening ${i + 1}`;
          return (
            <li key={account.id} className="space-y-4 py-5">
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <p className="font-semibold text-white">{title}</p>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-neutral-300 md:min-h-9">
                  <input
                    type="checkbox"
                    checked={account.active}
                    onChange={(e) => update(account.id, { active: e.target.checked })}
                    className="h-5 w-5 shrink-0 accent-red-600"
                  />
                  Tampilkan ke anggota
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor={`bank-${account.id}`} className="text-xs text-neutral-400">Nama bank</Label>
                  <Input
                    id={`bank-${account.id}`}
                    value={account.bank}
                    onChange={(e) => update(account.id, { bank: e.target.value })}
                    placeholder="Contoh: BRI"
                    required
                    className="border-white/10 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`number-${account.id}`} className="text-xs text-neutral-400">Nomor rekening</Label>
                  <Input
                    id={`number-${account.id}`}
                    value={account.number}
                    onChange={(e) => update(account.id, { number: e.target.value })}
                    inputMode="numeric"
                    required={account.active}
                    className="border-white/10 text-sm tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`holder-${account.id}`} className="text-xs text-neutral-400">Atas nama</Label>
                  <Input
                    id={`holder-${account.id}`}
                    value={account.holder}
                    onChange={(e) => update(account.id, { holder: e.target.value })}
                    required={account.active}
                    className="border-white/10 text-sm"
                  />
                </div>
              </div>
              {!savedIds.includes(account.id) && (
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  aria-label={`Batal menambah ${title}`}
                  onClick={() => onChange(value.filter((a) => a.id !== account.id))}
                  className="-ml-3"
                >
                  Batal menambah
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <Button variant="outline" size="sm" type="button" onClick={add} disabled={value.length >= 10} className="mt-5">
        <Plus aria-hidden="true" className="h-4 w-4" />
        Tambah rekening
      </Button>
    </div>
  );
}
