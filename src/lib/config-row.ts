import { createAdminClient } from "@/lib/supabase/admin";
import { currentStaffId } from "@/lib/permissions/require-staff";
import { auditStaff } from "@/lib/audit";

/** Site content kept as JSON in a reserved row of the announcements table */
export type ConfigTitle =
  | "__SYSTEM_SETTINGS__"
  | "__HERO_SLIDERS__"
  | "__COMMITTEE_DATA__"
  | "__ORGANIZATION_PROFILE__"
  | "__CHAT_SETTINGS__"
  | "__ROLE_ACCESS__";

/** Names shown in the audit log. The values themselves are not logged: settings hold secret keys. */
const CONFIG_LABELS: Record<ConfigTitle, string> = {
  __SYSTEM_SETTINGS__: "Pengaturan portal",
  __HERO_SLIDERS__: "Slider homepage",
  __COMMITTEE_DATA__: "Dewan pengurus",
  __ORGANIZATION_PROFILE__: "Visi, misi, SOP, dan sejarah",
  __CHAT_SETTINGS__: "Batas community chat",
  __ROLE_ACCESS__: "Hak akses pengurus",
};

interface ConfigRow {
  id: string;
  content: string;
}

async function findRow(title: ConfigTitle): Promise<ConfigRow | null> {
  const { data, error } = await createAdminClient()
    .from("announcements")
    .select("id, content")
    .eq("title", title)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Gagal membaca data tersimpan: " + error.message);
  return data;
}

/**
 * Stored value, or null when nothing has been saved yet. Throws when the read fails, so a caller
 * never takes a failed read for missing data and overwrites the stored content.
 */
export async function readConfigRow<T>(title: ConfigTitle): Promise<T | null> {
  const row = await findRow(title);
  return row ? (JSON.parse(row.content) as T) : null;
}

/** Replace the stored value. Throws unless the database confirms a stored row. */
export async function writeConfigRow(title: ConfigTitle, value: unknown): Promise<void> {
  await saveRow(title, value);
  await auditStaff("UPDATE_SETTINGS", "site_settings", title, CONFIG_LABELS[title]);
}

/** Like writeConfigRow, for a caller that records the change in the audit log itself */
export async function saveRow(title: ConfigTitle, value: unknown): Promise<void> {
  const supabase = createAdminClient();
  const content = JSON.stringify(value);
  const row = await findRow(title);

  if (row) {
    const { data, error } = await supabase
      .from("announcements")
      .update({ content })
      .eq("id", row.id)
      .select("id");
    if (error) throw new Error("Gagal menyimpan: " + error.message);
    if (!data?.length) throw new Error("Gagal menyimpan: tidak ada baris yang berubah.");
    return;
  }

  const authorId = await currentStaffId();
  if (!authorId) throw new Error("Sesi berakhir. Silakan masuk kembali sebagai pengurus.");
  const { error } = await supabase
    .from("announcements")
    .insert({ title, content, priority: "normal", author_id: authorId });
  if (error) throw new Error("Gagal menyimpan: " + error.message);
}
