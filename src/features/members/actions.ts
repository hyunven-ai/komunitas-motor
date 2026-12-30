"use server";

import { checkAccess } from "@/lib/permissions/require-staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { writeAudit } from "@/lib/audit";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import crypto from "crypto";
import { revalidatePath } from "next/cache";

async function findAuthUserByEmail(supabase: SupabaseClient, email: string): Promise<User | null> {
  const perPage = 1000;
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error("Gagal memeriksa akun yang sudah ada: " + error.message);
    const match = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (match) return match;
    if (data.users.length < perPage) return null;
  }
}

/** The wanted username, or the same name with a number when another account already uses it */
async function freeUsername(supabase: SupabaseClient, wanted: string, userId: string | null) {
  for (let n = 1; n < 100; n++) {
    const candidate = n === 1 ? wanted : `${wanted}${n}`;
    const { data, error } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", candidate)
      .limit(1);
    if (error) throw new Error("Gagal memeriksa username: " + error.message);
    if (!data.length || data[0].id === userId) return candidate;
  }
  throw new Error("Username sudah dipakai anggota lain.");
}

/** Next number after the highest one in use; numbers of removed members are not handed out again */
async function nextMemberNumber(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase
    .from("members")
    .select("member_number")
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error("Gagal menentukan nomor anggota: " + error.message);
  const highest = Math.max(0, ...data.map((m) => Number(m.member_number.match(/(\d+)$/)?.[1] ?? 0)));
  return `BMC-${new Date().getFullYear()}-${String(highest + 1).padStart(4, "0")}`;
}

/**
 * Approve an application: create the login account when needed, then the profile, role and member
 * record. A new account gets a temporary password, returned once so staff can pass it on.
 */
export async function approveApplicationAndCreateMember(applicationId: string) {
  const access = await checkAccess("approve_applications");
  if ("refusal" in access) throw new Error(access.refusal.message);
  const staffId = access.staff.id;

  const supabase = createAdminClient();

  const { data: app, error: appErr } = await supabase
    .from("membership_applications")
    .select("*")
    .eq("id", applicationId)
    .single();

  if (appErr || !app) {
    throw new Error("Data pendaftaran tidak ditemukan: " + (appErr?.message || ""));
  }
  if (app.status === "approved" || app.status === "rejected") {
    throw new Error("Pendaftaran ini sudah diproses sebelumnya. Muat ulang halaman.");
  }

  const wantedUsername = (
    app.username ||
    app.reason_to_join?.match(/\[Username:\s*([^\]]+)\]/)?.[1] ||
    app.email.split("@")[0]
  )
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, "");

  const existingUser = app.user_id ? null : await findAuthUserByEmail(supabase, app.email);
  let userId: string | null = app.user_id || existingUser?.id || null;
  const username = await freeUsername(supabase, wantedUsername, userId);

  let temporaryPassword: string | null = null;
  if (!userId) {
    temporaryPassword = "Bmc" + crypto.randomBytes(4).toString("hex") + "!";
    const { data: created, error: createErr } = await supabase.auth.admin.createUser({
      email: app.email,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: {
        username,
        full_name: app.full_name,
        phone_number: app.phone_number,
        city: app.city,
      },
    });
    if (createErr || !created.user) {
      throw new Error("Gagal membuat akun untuk pendaftar: " + (createErr?.message || ""));
    }
    userId = created.user.id;
  }

  try {
    const member = await createMemberRecords(supabase, app, userId as string, username);

    const now = new Date().toISOString();
    const { error: updateErr } = await supabase
      .from("membership_applications")
      .update({ user_id: userId, status: "approved", reviewed_at: now, reviewed_by: staffId, updated_at: now })
      .eq("id", applicationId);
    if (updateErr) throw new Error("Gagal menyimpan status pendaftaran: " + updateErr.message);

    await writeAudit(supabase, {
      userId: staffId,
      action: "APPROVE_APPLICATION",
      entityType: "membership_applications",
      entityId: applicationId,
      newData: { label: `${member.member_number} ${app.full_name}` },
    });

    revalidatePath("/admin/applications");
    revalidatePath("/admin/members");

    return { member, username, temporaryPassword };
  } catch (err) {
    // Removing the new account also removes its profile, role and member record, so staff can retry
    if (temporaryPassword) {
      const { error } = await supabase.auth.admin.deleteUser(userId as string);
      if (error) console.error("Account cleanup after failed approval:", error);
    }
    throw err;
  }
}

async function createMemberRecords(
  supabase: SupabaseClient,
  app: Record<string, unknown>,
  userId: string,
  username: string
) {
  const { error: profileErr } = await supabase.from("profiles").upsert({
    id: userId,
    full_name: app.full_name,
    username,
    display_name: username,
    phone_number: app.phone_number,
    city: app.city,
    emergency_contact_name: app.emergency_contact_name,
    emergency_contact_phone: app.emergency_contact_phone,
    updated_at: new Date().toISOString(),
  });
  if (profileErr) throw new Error("Gagal menyimpan profil anggota: " + profileErr.message);

  const { error: roleErr } = await supabase
    .from("user_roles")
    .upsert({ user_id: userId, role: "member" }, { onConflict: "user_id,role" });
  if (roleErr) throw new Error("Gagal memberi akses anggota: " + roleErr.message);

  const { data: existing, error: findErr } = await supabase
    .from("members")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (findErr) throw new Error("Gagal memeriksa data anggota: " + findErr.message);
  if (existing) return existing;

  // Two approvals at the same moment can pick the same number; the second one tries the next
  for (let attempt = 1; ; attempt++) {
    const { data: member, error } = await supabase
      .from("members")
      .insert({
        user_id: userId,
        member_number: await nextMemberNumber(supabase),
        status: "active",
        motorcycle_model: app.motorcycle_model,
        motorcycle_plate: app.motorcycle_plate,
        motorcycle_year: app.motorcycle_year,
        joined_date: new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }),
        qr_verification_token: `bmc_tok_${crypto.randomBytes(8).toString("hex")}`,
      })
      .select()
      .single();
    if (!error) return member;
    if (error.code !== "23505" || attempt === 5) {
      throw new Error("Gagal membuat data anggota: " + error.message);
    }
  }
}
