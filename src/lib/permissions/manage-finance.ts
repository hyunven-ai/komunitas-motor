import { hasPermission } from "./matrix";
import { currentStaff, STAFF_ONLY } from "./require-staff";

export const FINANCE_ONLY = {
  success: false as const,
  message: "Hanya Bendahara, Ketua, dan Super Admin yang bisa mengelola kas dan memverifikasi pembayaran.",
};

type FinanceAccess =
  | { staffId: string }
  | { refusal: typeof STAFF_ONLY | typeof FINANCE_ONLY; status: 401 | 403 };

/** The staff member behind the current request when they may change cash data, otherwise the refusal */
export async function financeAccess(): Promise<FinanceAccess> {
  const staff = await currentStaff();
  if (!staff) return { refusal: STAFF_ONLY, status: 401 };
  if (!hasPermission(staff.roles, "manage_finance")) {
    return { refusal: FINANCE_ONLY, status: 403 };
  }
  return { staffId: staff.id };
}
