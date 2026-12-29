import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function resolveUser(req: NextRequest) {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();

  if (user) return user;

  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.replace("Bearer ", "").trim();
    const { data: tokenData } = await supabase.auth.getUser(token);
    if (tokenData?.user) return tokenData.user;
  }

  return null;
}

export async function GET(req: NextRequest) {
  try {
    const user = await resolveUser(req);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Sesi login tidak ditemukan. Silakan login kembali." },
        { status: 401 }
      );
    }

    const adminSupabase = createAdminClient();

    // 1. Get profile from public.profiles
    const { data: profile } = await adminSupabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    // 2. Get member record from public.members
    const { data: member } = await adminSupabase
      .from("members")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    // 3. Fallback to membership_applications if needed
    const latestApplication = (column: "user_id" | "email", value: string) =>
      adminSupabase
        .from("membership_applications")
        .select("*")
        .eq(column, value)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

    let { data: app } = await latestApplication("user_id", user.id);
    if (!app && user.email) ({ data: app } = await latestApplication("email", user.email));

    const fullName =
      profile?.full_name ||
      app?.full_name ||
      user.user_metadata?.full_name ||
      "Anggota Brotherhood";

    const displayName =
      profile?.display_name ||
      fullName.split(" ")[0] ||
      "Bro";

    let qrToken = member?.qr_verification_token || "";
    if (member && !qrToken) {
      const crypto = await import("crypto");
      qrToken = `bmc_tok_${crypto.randomBytes(8).toString("hex")}`;
      await adminSupabase
        .from("members")
        .update({ qr_verification_token: qrToken, updated_at: new Date().toISOString() })
        .eq("id", member.id);
    }

    const memberData = {
      id: member?.id || user.id,
      userId: user.id,
      email: user.email || app?.email || "",
      fullName,
      displayName,
      phoneNumber: profile?.phone_number || app?.phone_number || "",
      city: profile?.city || app?.city || "",
      bloodType: profile?.blood_type || "",
      bio: profile?.bio || "",
      avatarUrl: profile?.avatar_url || null,
      emergencyContactName: profile?.emergency_contact_name || app?.emergency_contact_name || "",
      emergencyContactPhone: profile?.emergency_contact_phone || app?.emergency_contact_phone || "",
      memberNumber: member?.member_number || "BMC-MEMBER",
      status: member?.status || "active",
      motorcycleModel: member?.motorcycle_model || app?.motorcycle_model || "",
      motorcyclePlate: member?.motorcycle_plate || app?.motorcycle_plate || "",
      motorcycleYear: member?.motorcycle_year || app?.motorcycle_year || 2024,
      joinedDate: member?.joined_date || (app?.created_at ? app.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10)),
      qrVerificationToken: qrToken,
    };

    return NextResponse.json({
      success: true,
      data: memberData,
    });
  } catch (err: unknown) {
    console.error("GET /api/member/profile catch:", err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Terjadi kesalahan sistem internal.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await resolveUser(req);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Sesi login tidak ditemukan. Silakan login kembali." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const adminSupabase = createAdminClient();

    const fullName = String(body.fullName ?? "").trim();
    if (fullName.length < 3) {
      return NextResponse.json(
        { success: false, message: "Nama lengkap minimal 3 karakter." },
        { status: 400 }
      );
    }
    const displayName = String(body.displayName ?? "").trim() || fullName.split(" ")[0];
    const bloodType = String(body.bloodType ?? "").trim();
    if (bloodType.length > 5) {
      return NextResponse.json(
        { success: false, message: "Golongan darah maksimal 5 karakter, contoh: O+." },
        { status: 400 }
      );
    }
    const motorcycleYear = Number(body.motorcycleYear) || undefined;
    if (motorcycleYear !== undefined && (!Number.isInteger(motorcycleYear) || motorcycleYear < 1950 || motorcycleYear > 2100)) {
      return NextResponse.json(
        { success: false, message: "Tahun motor tidak valid." },
        { status: 400 }
      );
    }

    // 1. Update Profile
    const { error: profErr } = await adminSupabase.from("profiles").upsert({
      id: user.id,
      full_name: fullName,
      display_name: displayName,
      phone_number: body.phoneNumber,
      city: body.city,
      blood_type: bloodType || null,
      bio: body.bio,
      emergency_contact_name: body.emergencyContactName,
      emergency_contact_phone: body.emergencyContactPhone,
      updated_at: new Date().toISOString(),
    });

    if (profErr) {
      console.error("PUT /api/member/profile profile upsert error:", profErr);
      return NextResponse.json(
        { success: false, message: "Gagal memperbarui profil: " + profErr.message },
        { status: 500 }
      );
    }

    // 2. Update Member Vehicle Info
    if (body.motorcycleModel !== undefined || body.motorcyclePlate !== undefined || body.motorcycleYear !== undefined) {
      const memberUpdate: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (body.motorcycleModel !== undefined) memberUpdate.motorcycle_model = body.motorcycleModel;
      if (body.motorcyclePlate !== undefined) memberUpdate.motorcycle_plate = body.motorcyclePlate;
      if (body.motorcycleYear !== undefined) memberUpdate.motorcycle_year = motorcycleYear;

      const { error: memberErr } = await adminSupabase
        .from("members")
        .update(memberUpdate)
        .eq("user_id", user.id);

      if (memberErr) {
        console.error("PUT /api/member/profile members error:", memberErr);
        return NextResponse.json(
          { success: false, message: "Data motor belum tersimpan. Silakan coba lagi." },
          { status: 500 }
        );
      }
    }

    // 3. Keep membership_applications in sync
    const { error: appErr } = await adminSupabase
      .from("membership_applications")
      .update({
        full_name: fullName,
        phone_number: body.phoneNumber,
        city: body.city,
        motorcycle_model: body.motorcycleModel,
        motorcycle_plate: body.motorcyclePlate,
        motorcycle_year: motorcycleYear,
        emergency_contact_name: body.emergencyContactName,
        emergency_contact_phone: body.emergencyContactPhone,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);
    // The profile and member rows are what the site shows; the application is only a copy
    if (appErr) console.error("PUT /api/member/profile application sync error:", appErr);

    return NextResponse.json({
      success: true,
      message: "Profil dan data rider berhasil disimpan!",
    });
  } catch (err: unknown) {
    console.error("PUT /api/member/profile catch:", err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Terjadi kesalahan sistem internal.",
      },
      { status: 500 }
    );
  }
}
