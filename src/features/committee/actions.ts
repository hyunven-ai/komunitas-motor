"use server";

import { checkAccess } from "@/lib/permissions/require-staff";
import { writeConfigRow } from "@/lib/config-row";
import { CommitteePageData } from "./types";
import fs from "fs";
import path from "path";
import { revalidatePath } from "next/cache";

const LOCAL_BACKUP_PATH = path.join(process.cwd(), "src", "data", "committee-data.json");

export async function saveCommitteeDataAction(
  committeeData: CommitteePageData
): Promise<{ success: boolean; message: string }> {
  const access = await checkAccess("manage_positions");
  if ("refusal" in access) return access.refusal;

  try {
    const serialized = JSON.stringify(committeeData, null, 2);

    // 1. Save to local JSON backup
    try {
      const dir = path.dirname(LOCAL_BACKUP_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(LOCAL_BACKUP_PATH, serialized, "utf-8");
    } catch (fsErr) {
      console.warn("Gagal menulis cadangan lokal data komite:", fsErr);
    }

    // 2. Save to Supabase (table: announcements)
    await writeConfigRow("__COMMITTEE_DATA__", committeeData);

    revalidatePath("/committee");
    revalidatePath("/admin/committee");

    return {
      success: true,
      message: "Data struktur pengurus berhasil disimpan!",
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan internal";
    console.error("Error saveCommitteeDataAction:", err);
    return { success: false, message: msg };
  }
}
