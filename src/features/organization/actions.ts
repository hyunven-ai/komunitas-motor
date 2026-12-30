"use server";

import { checkAccess } from "@/lib/permissions/require-staff";
import { writeConfigRow } from "@/lib/config-row";
import { OrganizationProfile } from "./types";
import fs from "fs";
import path from "path";
import { revalidatePath } from "next/cache";

const LOCAL_BACKUP_PATH = path.join(process.cwd(), "src", "data", "organization-profile.json");

export async function saveOrganizationProfileAction(
  profileData: OrganizationProfile
): Promise<{ success: boolean; message: string }> {
  const access = await checkAccess("manage_positions");
  if ("refusal" in access) return access.refusal;

  try {
    const serialized = JSON.stringify(profileData, null, 2);

    // 1. Save to local JSON backup
    try {
      const dir = path.dirname(LOCAL_BACKUP_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(LOCAL_BACKUP_PATH, serialized, "utf-8");
    } catch (fsErr) {
      console.warn("Gagal menulis cadangan lokal profil organisasi:", fsErr);
    }

    // 2. Save to Supabase (table: announcements)
    await writeConfigRow("__ORGANIZATION_PROFILE__", profileData);

    revalidatePath("/about");
    revalidatePath("/admin/organization");

    return {
      success: true,
      message: "Visi, Misi, dan SOP Jalanan berhasil disimpan!",
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan internal";
    console.error("Error saveOrganizationProfileAction:", err);
    return { success: false, message: msg };
  }
}
