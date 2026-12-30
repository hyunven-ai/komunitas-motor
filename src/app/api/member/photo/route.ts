import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { PHOTO_MAX_BYTES, isJpeg, ownPhotoKey, photoFolder } from "@/lib/member-photo";
import { deleteFromR2, getR2PublicUrl, isR2Configured, uploadToR2 } from "@/lib/storage/r2";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient as createServerSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const refuse = (message: string, status: number) => NextResponse.json({ success: false, message }, { status });

/** The signed-in member and the photo they have now, or the reason there is none */
async function currentMember() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { refusal: refuse("Sesi login tidak ditemukan. Silakan login kembali.", 401) };

  const admin = createAdminClient();
  const [member, profile] = await Promise.all([
    admin.from("members").select("id").eq("user_id", user.id).maybeSingle(),
    admin.from("profiles").select("avatar_url").eq("id", user.id).maybeSingle(),
  ]);
  if (member.error || profile.error) throw new Error((member.error ?? profile.error)?.message);
  if (!member.data) return { refusal: refuse("Foto KTA hanya untuk anggota terdaftar.", 403) };
  if (!profile.data) return { refusal: refuse("Lengkapi dan simpan Profil Anggota dulu, lalu unggah foto.", 409) };
  return { userId: user.id, currentUrl: profile.data.avatar_url as string | null };
}

async function storePhoto(key: string, body: Buffer): Promise<string> {
  if (isR2Configured()) return (await uploadToR2({ key, body, contentType: "image/jpeg" })).url;
  if (process.env.NODE_ENV === "production") throw new Error("R2 storage is not configured");
  const file = path.join(process.cwd(), "public", "uploads", key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
  return `/uploads/${key}`;
}

async function savePhotoUrl(userId: string, url: string | null) {
  const { data, error } = await createAdminClient()
    .from("profiles")
    .update({ avatar_url: url, updated_at: new Date().toISOString() })
    .eq("id", userId)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("No profile row was updated");
}

/** A file that stays behind does no harm to the member, so it does not fail the request */
async function removeStored(url: string | null, userId: string) {
  const key = ownPhotoKey(url, userId, getR2PublicUrl);
  if (!key || !isR2Configured()) return;
  await deleteFromR2(key).catch((err) => console.error("Old member photo was not deleted:", key, err));
}

export async function POST(req: NextRequest) {
  try {
    const current = await currentMember();
    if ("refusal" in current) return current.refusal;

    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return refuse("Tidak ada foto yang dipilih.", 400);
    if (file.size > PHOTO_MAX_BYTES) return refuse("Ukuran foto terlalu besar.", 400);
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!isJpeg(bytes)) return refuse("Format foto tidak didukung.", 400);

    const url = await storePhoto(`${photoFolder(current.userId)}${randomUUID()}.jpg`, bytes);
    try {
      await savePhotoUrl(current.userId, url);
    } catch (err) {
      await removeStored(url, current.userId);
      throw err;
    }
    await removeStored(current.currentUrl, current.userId);

    return NextResponse.json({ success: true, data: { avatarUrl: url } });
  } catch (err) {
    console.error("POST /api/member/photo:", err);
    return refuse("Foto belum tersimpan. Silakan coba lagi.", 500);
  }
}

export async function DELETE() {
  try {
    const current = await currentMember();
    if ("refusal" in current) return current.refusal;
    await savePhotoUrl(current.userId, null);
    await removeStored(current.currentUrl, current.userId);
    return NextResponse.json({ success: true, data: { avatarUrl: null } });
  } catch (err) {
    console.error("DELETE /api/member/photo:", err);
    return refuse("Foto belum terhapus. Silakan coba lagi.", 500);
  }
}
