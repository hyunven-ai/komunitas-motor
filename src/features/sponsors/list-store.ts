import type { SupabaseClient } from "@supabase/supabase-js";

/** Lists kept as JSON in a reserved row of the announcements table */
export type ListTitle = "__SPONSORS_DATA__" | "__SPONSOR_INQUIRIES__";

export interface ListRecord<T> {
  /** Row id in the announcements table, or null when nothing has been stored yet */
  rowId: string | null;
  items: T[] | null;
}

/**
 * Read a stored list. Throws when the read fails, so a caller never mistakes a failed read
 * for an empty list and overwrites existing data.
 */
export async function loadListRecord<T>(
  supabase: SupabaseClient,
  title: ListTitle
): Promise<ListRecord<T>> {
  const { data, error } = await supabase
    .from("announcements")
    .select("id, content")
    .eq("title", title)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`Gagal membaca data: ${error.message}`);
  if (!data) return { rowId: null, items: null };

  const parsed: unknown = JSON.parse(data.content);
  if (!Array.isArray(parsed)) throw new Error("Format data tidak dikenali.");
  return { rowId: data.id, items: parsed as T[] };
}

/** Write the full list. Throws unless the database confirms a stored row. */
export async function saveListRecord<T>(
  supabase: SupabaseClient,
  title: ListTitle,
  rowId: string | null,
  items: T[]
): Promise<void> {
  const content = JSON.stringify(items);

  if (rowId) {
    const { data, error } = await supabase
      .from("announcements")
      .update({ content })
      .eq("id", rowId)
      .select("id");
    if (error) throw new Error(`Gagal memperbarui data: ${error.message}`);
    if (!data?.length) throw new Error("Data tidak tersimpan: tidak ada baris yang berubah.");
    return;
  }

  // announcements.author_id is required, so the row is attributed to an existing profile
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .limit(1)
    .maybeSingle();
  if (profileError || !profile) {
    throw new Error(`Gagal menentukan pemilik data: ${profileError?.message ?? "profil kosong"}`);
  }

  const { error } = await supabase.from("announcements").insert({
    title,
    content,
    priority: "normal",
    author_id: profile.id,
  });
  if (error) throw new Error(`Gagal menyimpan data: ${error.message}`);
}
