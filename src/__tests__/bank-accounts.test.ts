import { beforeEach, describe, expect, it, vi } from "vitest";
import { accountsForTransfer, bankAccountsOf, bankAccountsSchema } from "@/features/settings/bank-accounts";
import { syncFinanceAccountsWithSettings } from "@/features/finance/sync-accounts";
import { getSystemSettings } from "@/features/settings/queries";

vi.mock("@/features/settings/queries", () => ({ getSystemSettings: vi.fn() }));

const BRI = "5b0c0c1e-7a57-4c0b-9f0e-0d9a4f0c1a11";
const bri = { id: BRI, bank: "BRI", number: "1234567890", holder: "Kas Komunitas", active: true };

describe("bank accounts", () => {
  it("reads the two old accounts and treats an empty number as hidden", () => {
    const list = bankAccountsOf({ bcaAccountNumber: "3710000000", bcaAccountHolder: "Bendahara", mandiriAccountNumber: "" });
    expect(list.map((a) => [a.id, a.active])).toEqual([["bca", true], ["mandiri", false]]);
  });

  it("never gives members a hidden, empty or made-up account", () => {
    expect(accountsForTransfer({})).toEqual([]);
    expect(accountsForTransfer({ bankAccounts: [{ ...bri, active: false }] })).toEqual([]);
    expect(accountsForTransfer({ bankAccounts: [{ ...bri, number: "" }] })).toEqual([]);
    expect(accountsForTransfer({ bankAccounts: [bri] })).toEqual([
      { id: BRI, bankName: "BRI", accountNumber: "1234567890", accountHolder: "Kas Komunitas" },
    ]);
  });

  it("only accepts complete visible accounts", () => {
    expect(bankAccountsSchema.safeParse([bri]).success).toBe(true);
    expect(bankAccountsSchema.safeParse([{ ...bri, number: "" }]).success).toBe(false);
    expect(bankAccountsSchema.safeParse([{ ...bri, number: "", active: false }]).success).toBe(true);
    expect(bankAccountsSchema.safeParse([{ ...bri, number: "12ab567" }]).success).toBe(false);
    expect(bankAccountsSchema.safeParse([bri, bri]).success).toBe(false);
  });
});

describe("cash accounts", () => {
  let rows: Record<string, unknown>[];
  const db = {
    from: () => ({
      select: () => ({ order: async () => ({ data: [...rows], error: null }) }),
      upsert: (added: Record<string, unknown>[]) => ({
        select: async () => {
          rows = [...rows.filter((r) => !added.some((a) => a.id === r.id)), ...added];
          return { data: added, error: null };
        },
      }),
      update: (patch: Record<string, unknown>) => ({
        eq: async (_: string, id: string) => {
          Object.assign(rows.find((r) => r.id === id)!, patch);
          return { error: null };
        },
      }),
    }),
  } as never;
  const use = (settings: object) => vi.mocked(getSystemSettings).mockResolvedValue(settings as never);

  beforeEach(() => {
    rows = [
      { id: "a", name: "BCA (Rekening Utama)", account_number: "1", is_active: true },
      { id: "b", name: "Mandiri (Kas Operasional)", account_number: "2", is_active: true },
      { id: "c", name: "Kas Tunai / Bendahara Cash", account_number: "CASH-HQ", is_active: true },
    ];
  });

  it("adds a new account once, keeps its id, and puts hidden accounts last", async () => {
    use({ bcaAccountNumber: "3710000000", bankAccounts: undefined });
    const before = await syncFinanceAccountsWithSettings(db);
    expect(before.map((a) => [a.id, a.is_active])).toEqual([["a", true], ["c", true], ["b", false]]);
    expect(rows[0].account_number).toBe("3710000000");

    use({ bankAccounts: [...bankAccountsOf({ bcaAccountNumber: "3710000000" }), bri] });
    await syncFinanceAccountsWithSettings(db);
    const after = await syncFinanceAccountsWithSettings(db);
    expect(rows).toHaveLength(4);
    expect(after.map((a) => a.id)).toEqual(["a", BRI, "c", "b"]);
  });

  it("creates the first accounts once when pages load at the same time", async () => {
    rows = [];
    use({ bankAccounts: [...bankAccountsOf({ bcaAccountNumber: "3710000000", mandiriAccountNumber: "1330000000" }), bri] });
    const results = await Promise.all([1, 2, 3].map(() => syncFinanceAccountsWithSettings(db)));
    expect(rows).toHaveLength(4);
    expect(results.map((r) => r.length)).toEqual([4, 4, 4]);
  });

  it("does not mix up a second BCA account with the first", async () => {
    use({ bankAccounts: [...bankAccountsOf({ bcaAccountNumber: "3710000000" }), { ...bri, bank: "BCA" }] });
    await syncFinanceAccountsWithSettings(db);
    await syncFinanceAccountsWithSettings(db);
    expect(rows.map((r) => [r.id, r.account_number])).toEqual([["a", "3710000000"], ["b", "2"], ["c", "CASH-HQ"], [BRI, "1234567890"]]);
  });
});
