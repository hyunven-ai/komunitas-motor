import { SupabaseClient } from "@supabase/supabase-js";
import { bankAccountsOf, type BankAccount } from "@/features/settings/bank-accounts";
import { getSystemSettings } from "@/features/settings/queries";

export interface EnrichedFinanceAccount {
  id: string;
  name: string;
  account_number?: string | null;
  accountHolder?: string;
  /** False when the account is hidden: it keeps its history but takes no new entries */
  is_active: boolean;
  created_at?: string;
}

type Row = Omit<EnrichedFinanceAccount, "accountHolder">;

/** Fixed, so that two requests creating the same account at once end up with one row */
const NEW_IDS = {
  bca: "b0a7c0de-0000-4000-8000-000000000001",
  mandiri: "b0a7c0de-0000-4000-8000-000000000002",
  cash: "b0a7c0de-0000-4000-8000-000000000003",
};

/** The first two accounts of the site are linked by name, later ones by id */
function rowOf(account: BankAccount, rows: Row[], bankIds: string[]): Row | undefined {
  return account.id === "bca" || account.id === "mandiri"
    ? rows.find((r) => !bankIds.includes(r.id) && r.name.toLowerCase().includes(account.id))
    : rows.find((r) => r.id === account.id);
}

/**
 * The cash accounts: every bank account from Pengaturan Portal, then the others such as cash.
 * Missing ones are created. Hidden accounts come last.
 */
export async function syncFinanceAccountsWithSettings(
  supabase: SupabaseClient
): Promise<EnrichedFinanceAccount[]> {
  const [settings, { data, error }] = await Promise.all([
    getSystemSettings(),
    supabase.from("finance_accounts").select("*").order("created_at", { ascending: true }),
  ]);
  if (error) throw new Error("Gagal memuat rekening kas: " + error.message);

  const banks = bankAccountsOf(settings);
  const bankIds = banks.map((b) => b.id as string);
  let rows = (data ?? []) as Row[];

  const missing = banks
    .filter((b) => b.number && !rowOf(b, rows, bankIds))
    .map((b) => ({
      id: b.id === "bca" || b.id === "mandiri" ? NEW_IDS[b.id] : b.id,
      name: b.id === "bca" || b.id === "mandiri" ? b.id.toUpperCase() : b.bank,
      account_number: b.number,
      is_active: true,
    }));
  if (rows.length === 0) {
    missing.push({ id: NEW_IDS.cash, name: "Kas Tunai / Bendahara Cash", account_number: "CASH-HQ", is_active: true });
  }
  if (missing.length) {
    const { data: created, error: createError } = await supabase
      .from("finance_accounts")
      .upsert(missing, { onConflict: "id" })
      .select("*");
    if (createError) throw new Error("Gagal membuat rekening kas: " + createError.message);
    rows = [...rows, ...((created ?? []) as Row[])];
  }

  const linked = banks.flatMap((bank) => {
    const row = rowOf(bank, rows, bankIds);
    return row ? [{ bank, row }] : [];
  });
  await Promise.all(
    linked
      .filter(({ bank, row }) => bank.number && row.account_number !== bank.number)
      .map(async ({ bank, row }) => {
        const { error: updateError } = await supabase
          .from("finance_accounts")
          .update({ account_number: bank.number })
          .eq("id", row.id);
        if (updateError) console.error("Cash account number not updated:", updateError);
      })
  );

  const accounts: EnrichedFinanceAccount[] = [
    ...linked.map(({ bank, row }) => ({
      ...row,
      name: bank.bank,
      account_number: bank.number || null,
      accountHolder: bank.holder,
      is_active: bank.active,
    })),
    ...rows
      .filter((row) => !linked.some((l) => l.row.id === row.id))
      .map((row) => ({ ...row, accountHolder: "Bendahara Umum" })),
  ];
  return accounts.sort((a, b) => Number(b.is_active) - Number(a.is_active));
}
