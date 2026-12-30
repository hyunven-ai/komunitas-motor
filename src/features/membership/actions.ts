"use server";

import { membershipApplicationSchema, type MembershipApplicationInput } from "./schemas";
import { createAdminClient } from "@/lib/supabase/admin";

export interface ApplicationSubmitResult {
  success: boolean;
  message: string;
  applicationId?: string;
  errors?: Record<string, string[]>;
}

const SAVE_FAILED =
  "Pendaftaran belum tersimpan karena gangguan di sistem kami. Isian Anda masih ada di formulir, silakan coba kirim lagi beberapa saat lagi.";

export async function submitMembershipApplication(
  data: MembershipApplicationInput
): Promise<ApplicationSubmitResult> {
  // 1. Validate payload server-side using Zod
  const validation = membershipApplicationSchema.safeParse(data);
  if (!validation.success) {
    return {
      success: false,
      message: "Data formulir tidak valid. Mohon periksa kembali isian Anda.",
      errors: validation.error.flatten().fieldErrors,
    };
  }

  const validData = validation.data;
  const isMock =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.includes("mock-project");

  if (isMock) {
    // Generate development reference code
    const mockRefId = `REG-${Date.now().toString().slice(-6)}`;
    return {
      success: true,
      message: "Pendaftaran berhasil dikirim! (Mode Pengujian Lokal)",
      applicationId: mockRefId,
    };
  }

  try {
    // Visitors have no read access to applications, so the duplicate checks and the insert run
    // with the server key after the validation above.
    const supabase = createAdminClient();
    const email = validData.email.trim().toLowerCase();

    const { data: openApps, error: lookupError } = await supabase
      .from("membership_applications")
      .select("id, status, user_id")
      .eq("email", email)
      .in("status", ["pending", "approved", "revision_requested"]);

    if (lookupError) {
      console.error("Supabase application lookup error:", lookupError);
      return { success: false, message: SAVE_FAILED };
    }
    if (openApps.some((a) => a.status === "pending")) {
      return {
        success: false,
        message: "Email ini sudah memiliki pendaftaran yang sedang dalam proses review pengurus.",
      };
    }
    const approvedUserIds = openApps
      .filter((a) => a.status === "approved")
      .map((a) => a.user_id)
      .filter(Boolean);
    const { data: activeMembers } = approvedUserIds.length
      ? await supabase.from("members").select("id").in("user_id", approvedUserIds).limit(1)
      : { data: null };
    if (activeMembers?.length) {
      return {
        success: false,
        message: "Email ini sudah terdaftar sebagai anggota. Silakan masuk lewat Portal Anggota.",
      };
    }

    const usernamePattern = validData.username.replace(/_/g, "\\_");
    const [{ data: usedByMember }, { data: usedByApplicant }] = await Promise.all([
      supabase.from("profiles").select("id").ilike("username", usernamePattern).limit(1),
      supabase
        .from("membership_applications")
        .select("id")
        .ilike("username", usernamePattern)
        .eq("status", "pending")
        .limit(1),
    ]);
    if (usedByMember?.length || usedByApplicant?.length) {
      return {
        success: false,
        message: "Username ini sudah dipakai. Silakan pilih username lain.",
      };
    }

    // Attempt to insert with username column
    const insertPayload: Record<string, unknown> = {
      username: validData.username,
      full_name: validData.fullName,
      email,
      phone_number: validData.phoneNumber,
      city: validData.city,
      motorcycle_model: validData.motorcycleModel,
      motorcycle_plate: validData.motorcyclePlate,
      motorcycle_year: validData.motorcycleYear,
      id_card_number: validData.idCardNumber || null,
      driving_license_number: validData.drivingLicenseNumber || null,
      emergency_contact_name: validData.emergencyContactName,
      emergency_contact_phone: validData.emergencyContactPhone,
      reason_to_join: validData.reasonToJoin?.trim() || "-",
      status: "pending",
    };

    // Staff asked this applicant for a correction: the new form replaces the old one in the queue
    const toRevise = openApps.find((a) => a.status === "revision_requested");
    if (toRevise) {
      const { data: revised, error: reviseError } = await supabase
        .from("membership_applications")
        .update({ ...insertPayload, rejection_reason: null, reviewed_by: null, reviewed_at: null })
        .eq("id", toRevise.id)
        .eq("status", "revision_requested")
        .select("id");
      if (reviseError || !revised.length) {
        console.error("Supabase application revision error:", reviseError);
        return { success: false, message: SAVE_FAILED };
      }
      return {
        success: true,
        message: "Perbaikan data pendaftaran berhasil dikirim ke dewan pengurus.",
        applicationId: revised[0].id,
      };
    }

    let { data: inserted, error } = await supabase
      .from("membership_applications")
      .insert(insertPayload)
      .select("id")
      .single();

    // Graceful fallback if remote database does not have username column yet
    if (error && error.message.toLowerCase().includes("username")) {
      console.warn("Retrying application insert without username column (fallback to legacy schema)...");
      delete insertPayload.username;
      insertPayload.reason_to_join = `[Username: ${validData.username}] ${validData.reasonToJoin || ""}`;

      const retry = await supabase
        .from("membership_applications")
        .insert(insertPayload)
        .select("id")
        .single();

      inserted = retry.data;
      error = retry.error;
    }

    if (error) {
      console.error("Supabase application insert error:", error);
      return {
        success: false,
        message: SAVE_FAILED,
      };
    }

    // Two submissions at the same moment both pass the check above; only the first one stays
    const { data: pending } = await supabase
      .from("membership_applications")
      .select("id")
      .eq("email", email)
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });
    if (inserted && pending?.length && pending[0].id !== inserted.id) {
      await supabase.from("membership_applications").delete().eq("id", inserted.id);
      return {
        success: false,
        message: "Email ini sudah memiliki pendaftaran yang sedang dalam proses review pengurus.",
      };
    }

    return {
      success: true,
      message: "Formulir pendaftaran berhasil dikirim ke dewan pengurus.",
      applicationId: inserted?.id,
    };
  } catch (err: unknown) {
    console.error("submitMembershipApplication error:", err);
    return {
      success: false,
      message: SAVE_FAILED,
    };
  }
}
