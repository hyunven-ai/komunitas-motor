import type { SupabaseClient } from "@supabase/supabase-js";
import type { SponsorInquiry } from "./types";

const INQUIRIES_TITLE = "__SPONSOR_INQUIRIES__";

export interface InquiryRecord {
  /** Row id in the announcements table, or null when nothing has been stored yet */
  rowId: string | null;
  inquiries: SponsorInquiry[] | null;
}

/**
 * Read the stored inquiries. Throws when the read fails, so a caller never mistakes a failed read
 * for an empty list and overwrites existing inquiries.
 */
export async function loadInquiryRecord(supabase: SupabaseClient): Promise<InquiryRecord> {
  const { data, error } = await supabase
    .from("announcements")
    .select("id, content")
    .eq("title", INQUIRIES_TITLE)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`Gagal membaca pengajuan: ${error.message}`);
  if (!data) return { rowId: null, inquiries: null };

  const parsed: unknown = JSON.parse(data.content);
  if (!Array.isArray(parsed)) throw new Error("Format data pengajuan tidak dikenali.");
  return { rowId: data.id, inquiries: parsed as SponsorInquiry[] };
}

/** Write the full inquiry list. Throws unless the database confirms a stored row. */
export async function saveInquiryRecord(
  supabase: SupabaseClient,
  rowId: string | null,
  inquiries: SponsorInquiry[]
): Promise<void> {
  const content = JSON.stringify(inquiries);

  if (rowId) {
    const { data, error } = await supabase
      .from("announcements")
      .update({ content })
      .eq("id", rowId)
      .select("id");
    if (error) throw new Error(`Gagal memperbarui pengajuan: ${error.message}`);
    if (!data?.length) throw new Error("Pengajuan tidak tersimpan: tidak ada baris yang berubah.");
    return;
  }

  // announcements.author_id is required, so the row is attributed to an existing profile
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .limit(1)
    .maybeSingle();
  if (profileError || !profile) {
    throw new Error(`Gagal menentukan pemilik data pengajuan: ${profileError?.message ?? "profil kosong"}`);
  }

  const { error } = await supabase.from("announcements").insert({
    title: INQUIRIES_TITLE,
    content,
    priority: "normal",
    author_id: profile.id,
  });
  if (error) throw new Error(`Gagal menyimpan pengajuan: ${error.message}`);
}
