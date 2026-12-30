import { z } from "zod";
import type { SystemSettings } from "./types";

const fields = z.object({
  /** Also the id of the matching cash account, except for the first two accounts of the site */
  id: z.union([z.literal("bca"), z.literal("mandiri"), z.uuid()]),
  bank: z.string().trim().min(2, "Isi nama bank untuk setiap rekening.").max(60, "Nama bank terlalu panjang."),
  number: z.string().trim().regex(/^[\d .-]*$/, "Nomor rekening hanya boleh berisi angka, spasi, titik, atau strip.").max(40),
  holder: z.string().trim().max(100, "Nama pemilik rekening terlalu panjang."),
  /** Hidden accounts are not shown to members and cannot be chosen for new cash entries */
  active: z.boolean(),
});

export type BankAccount = z.infer<typeof fields>;

export const bankAccountsSchema = z
  .array(
    fields.refine((a) => !a.active || (a.number.replace(/\D/g, "").length >= 5 && a.holder.length >= 2), {
      error: "Rekening yang ditampilkan harus punya nomor dan nama pemilik. Lengkapi atau sembunyikan.",
    })
  )
  .max(10, "Paling banyak 10 rekening.")
  .refine((list) => new Set(list.map((a) => a.id)).size === list.length, "Ada rekening yang tercatat dua kali.");

/**
 * The community accounts. Settings saved before accounts could be added hold one BCA and one
 * Mandiri account; one without a number counts as hidden.
 */
export function bankAccountsOf(settings: Partial<SystemSettings>): BankAccount[] {
  if (settings.bankAccounts) return settings.bankAccounts;
  const legacy = (id: "bca" | "mandiri", bank: string, number = "", holder = ""): BankAccount => ({
    id,
    bank,
    number,
    holder,
    active: number.trim() !== "",
  });
  return [
    legacy("bca", "BCA", settings.bcaAccountNumber, settings.bcaAccountHolder),
    legacy("mandiri", "Mandiri", settings.mandiriAccountNumber, settings.mandiriAccountHolder),
  ];
}

/** What members see. Only accounts that are really filled in: a made-up number would cost them money. */
export function accountsForTransfer(settings: Partial<SystemSettings>) {
  return bankAccountsOf(settings)
    .filter((a) => a.active && a.number.trim())
    .map((a) => ({ id: a.id, bankName: a.bank, accountNumber: a.number, accountHolder: a.holder }));
}
