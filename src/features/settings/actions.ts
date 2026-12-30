"use server";

import { checkAccess, NO_ACCESS } from "@/lib/permissions/require-staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { readConfigRow, writeConfigRow } from "@/lib/config-row";
import { settingsAccessNeeded } from "./access";
import { getSystemSettings } from "./queries";
import { SystemSettings } from "./types";
import fs from "fs";
import path from "path";
import { revalidatePath } from "next/cache";

const LOCAL_BACKUP_PATH = path.join(process.cwd(), "src", "data", "system-settings.json");

/** Save the given settings. Settings that are left out keep their stored value. */
export async function saveSystemSettingsAction(
  settings: Partial<SystemSettings>
): Promise<{ success: boolean; message: string }> {
  const access = await checkAccess("manage_settings", "manage_bank_accounts", "publish_news");
  if ("refusal" in access) return access.refusal;

  try {
    const needed = settingsAccessNeeded(await getSystemSettings(), settings);
    if (!needed.every((anyOf) => anyOf.some((p) => access.staff.permissions.includes(p)))) return NO_ACCESS;

    const stored = await readConfigRow<Partial<SystemSettings>>("__SYSTEM_SETTINGS__");
    const updatedSettings: Partial<SystemSettings> = {
      ...stored,
      ...settings,
      updatedAt: new Date().toISOString(),
    };
    const serialized = JSON.stringify(updatedSettings, null, 2);

    // 1. Save to local JSON backup
    try {
      const dir = path.dirname(LOCAL_BACKUP_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(LOCAL_BACKUP_PATH, serialized, "utf-8");
    } catch (fsErr) {
      console.warn("Gagal menulis cadangan lokal pengaturan sistem:", fsErr);
    }

    // 2. Save to Supabase (table: announcements)
    await writeConfigRow("__SYSTEM_SETTINGS__", updatedSettings);

    // 3. Automatically sync finance_accounts with updated bank account numbers
    try {
      const { syncFinanceAccountsWithSettings } = await import("@/features/finance/sync-accounts");
      await syncFinanceAccountsWithSettings(createAdminClient());
    } catch (syncErr) {
      console.warn("Gagal sinkronisasi rekening kas otomatis:", syncErr);
    }

    revalidatePath("/admin/settings");
    revalidatePath("/admin/finance");
    revalidatePath("/admin/finance/transactions");
    revalidatePath("/admin/finance/reports");
    revalidatePath("/join");
    revalidatePath("/");
    revalidatePath("/", "layout");

    return {
      success: true,
      message: "Pengaturan portal, rekening kas, dan nomor WhatsApp Admin berhasil disimpan & disinkronkan!",
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan internal";
    console.error("Error saveSystemSettingsAction:", err);
    return { success: false, message: msg };
  }
}
