import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { auditStaff } from "@/lib/audit";
import { accountChangeRefusal } from "@/lib/permissions/manage-account";
import { checkAccess, currentStaff, STAFF_ONLY } from "@/lib/permissions/require-staff";
import { Member, MemberStatus } from "@/types/database";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const access = await checkAccess("manage_members");
    if ("refusal" in access) return NextResponse.json(access.refusal, { status: access.status });
    const supabase = createAdminClient();

    // 1. Everything that does not depend on the member list itself
    const [{ data: members, error: memErr }, authUsers] = await Promise.all([
      supabase.from("members").select("*").order("created_at", { ascending: false }),
      // Emails and usernames live in auth.users. The list still works without them.
      supabase.auth.admin.listUsers({ perPage: 1000 }).then(
        ({ data }) => data?.users ?? [],
        (e) => {
          console.warn("Could not list auth users for email/username map:", e);
          return [];
        }
      ),
    ]);
    const canManageAccounts = access.staff.permissions.includes("manage_accounts");

    if (memErr) {
      console.error("GET /api/admin/members error:", memErr);
      return NextResponse.json(
        { success: false, message: "Gagal memuat database anggota: " + memErr.message },
        { status: 500 }
      );
    }

    if (!members || members.length === 0) {
      return NextResponse.json({
        success: true,
        data: { members: [], canManageAccounts },
      });
    }

    // 2. Profiles, and applications to backfill emails and usernames
    const userIds = members.map((m) => m.user_id).filter(Boolean);
    const [{ data: profiles }, { data: apps }] = await Promise.all([
      supabase.from("profiles").select("*").in("id", userIds),
      supabase
        .from("membership_applications")
        .select("user_id, email, username, full_name, phone_number, city, reason_to_join")
        .in("user_id", userIds),
    ]);

    const profileMap = new Map((profiles || []).map((p) => [p.id, p]));
    const appMap = new Map((apps || []).map((a) => [a.user_id, a]));
    const authEmailMap = new Map<string, string>();
    const authUsernameMap = new Map<string, string>();
    for (const u of authUsers) {
      if (u.email) authEmailMap.set(u.id, u.email);
      const username = u.user_metadata?.username as string | undefined;
      if (username) authUsernameMap.set(u.id, username);
    }

    const combined: Member[] = members.map((m) => {
      const prof = profileMap.get(m.user_id);
      const app = appMap.get(m.user_id);
      const email = authEmailMap.get(m.user_id) || app?.email || null;

      // Smart cascade to resolve username
      const resolvedUsername =
        prof?.username ||
        app?.username ||
        authUsernameMap.get(m.user_id) ||
        (app?.reason_to_join?.match(/\[Username:\s*([^\]]+)\]/)?.[1]) ||
        (email ? email.split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "_") : null);

      const resolvedProfile = prof
        ? {
            ...prof,
            username: resolvedUsername,
          }
        : {
            id: m.user_id,
            username: resolvedUsername,
            full_name: app?.full_name || "Anggota Brotherhood",
            display_name: resolvedUsername || app?.full_name?.split(" ")[0] || "Anggota",
            phone_number: app?.phone_number || null,
            city: app?.city || null,
            created_at: m.created_at,
            updated_at: m.updated_at,
          };

      return {
        ...m,
        email,
        profile: resolvedProfile,
      };
    });

    return NextResponse.json({
      success: true,
      data: { members: combined, canManageAccounts },
    });
  } catch (err: unknown) {
    console.error("GET /api/admin/members catch:", err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Terjadi kesalahan internal.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const access = await checkAccess("manage_members");
    if ("refusal" in access) return NextResponse.json(access.refusal, { status: access.status });
    const body = await req.json();
    const {
      id,
      username,
      status,
      motorcycle_model,
      motorcycle_plate,
      motorcycle_year,
      joined_date,
      full_name,
      display_name,
      phone_number,
      city,
      blood_type,
      email,
    } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, message: "ID anggota wajib disertakan." },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // 1. Fetch current member to find user_id
    const { data: currentMember, error: findErr } = await supabase
      .from("members")
      .select("*")
      .eq("id", id)
      .single();

    if (findErr || !currentMember) {
      return NextResponse.json(
        { success: false, message: "Anggota tidak ditemukan." },
        { status: 404 }
      );
    }

    const newUsername = username?.trim().toLowerCase() || null;
    const newEmail = email?.trim().toLowerCase() || null;

    if (newUsername) {
      if (!/^[a-z0-9_.-]{3,30}$/.test(newUsername)) {
        return NextResponse.json(
          { success: false, message: "Username harus 3 sampai 30 karakter: huruf, angka, titik, strip, atau garis bawah." },
          { status: 400 }
        );
      }
      const { data: taken, error: takenErr } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", newUsername)
        .neq("id", currentMember.user_id)
        .limit(1);
      if (takenErr) throw new Error(takenErr.message);
      if (taken.length) {
        return NextResponse.json(
          { success: false, message: "Username ini sudah dipakai anggota lain." },
          { status: 409 }
        );
      }
    }

    // 2. Prepare member update payload
    const memberUpdate: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (status) {
      const validStatuses: MemberStatus[] = ["active", "inactive", "suspended", "honorary"];
      if (!validStatuses.includes(status)) {
        return NextResponse.json(
          { success: false, message: "Status anggota tidak valid." },
          { status: 400 }
        );
      }
      memberUpdate.status = status;
    }

    if (motorcycle_model !== undefined) memberUpdate.motorcycle_model = motorcycle_model;
    if (motorcycle_plate !== undefined) memberUpdate.motorcycle_plate = motorcycle_plate;
    if (motorcycle_year !== undefined) memberUpdate.motorcycle_year = Number(motorcycle_year);
    if (joined_date !== undefined) memberUpdate.joined_date = joined_date;

    // The login account goes first: it is the step that can be refused, for example for a used email
    const { data: account, error: accountErr } = await supabase.auth.admin.getUserById(currentMember.user_id);
    if (accountErr) throw new Error("Akun login anggota tidak ditemukan: " + accountErr.message);
    const accountUpdate: { email?: string; email_confirm?: boolean; user_metadata?: Record<string, unknown> } = {};
    if (newEmail && newEmail !== account.user.email?.toLowerCase()) {
      const staff = await currentStaff();
      if (!staff) return NextResponse.json(STAFF_ONLY, { status: 401 });
      const refusal = await accountChangeRefusal(supabase, staff, currentMember.user_id);
      if (refusal) return NextResponse.json({ success: false, message: refusal }, { status: 403 });
      accountUpdate.email = newEmail;
      accountUpdate.email_confirm = true;
    }
    if (username !== undefined) {
      accountUpdate.user_metadata = {
        ...account.user.user_metadata,
        username: newUsername,
        ...(full_name ? { full_name } : {}),
      };
    }
    if (Object.keys(accountUpdate).length > 0) {
      const { error } = await supabase.auth.admin.updateUserById(currentMember.user_id, accountUpdate);
      if (error) {
        const taken = error.code === "email_exists" || /already/i.test(error.message);
        return NextResponse.json(
          { success: false, message: taken ? "Email ini sudah dipakai akun lain." : "Akun login gagal diperbarui: " + error.message },
          { status: taken ? 409 : 500 }
        );
      }
    }

    const { data: updatedMember, error: memErr } = await supabase
      .from("members")
      .update(memberUpdate)
      .eq("id", id)
      .select()
      .single();

    if (memErr) {
      return NextResponse.json(
        { success: false, message: "Gagal memperbarui data member: " + memErr.message },
        { status: 500 }
      );
    }

    // 3. Update profile if user_id exists
    if (currentMember.user_id) {
      const profileUpdate: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (username !== undefined) {
        profileUpdate.username = newUsername;
      }
      if (full_name !== undefined) profileUpdate.full_name = full_name;
      if (display_name !== undefined) profileUpdate.display_name = display_name;
      if (phone_number !== undefined) profileUpdate.phone_number = phone_number;
      if (city !== undefined) profileUpdate.city = city;
      if (blood_type !== undefined) profileUpdate.blood_type = blood_type;

      if (Object.keys(profileUpdate).length > 1) {
        const { error } = await supabase
          .from("profiles")
          .update(profileUpdate)
          .eq("id", currentMember.user_id);
        if (error) throw new Error("Data profil gagal disimpan: " + error.message);
      }

      // Also keep membership_applications in sync if matched
      if (
        full_name !== undefined ||
        phone_number !== undefined ||
        city !== undefined ||
        username !== undefined
      ) {
        const appUpdate: Record<string, unknown> = {};
        if (username !== undefined) {
          appUpdate.username = newUsername;
        }
        if (full_name !== undefined) appUpdate.full_name = full_name;
        if (phone_number !== undefined) appUpdate.phone_number = phone_number;
        if (city !== undefined) appUpdate.city = city;
        if (motorcycle_model !== undefined) appUpdate.motorcycle_model = motorcycle_model;
        if (motorcycle_plate !== undefined) appUpdate.motorcycle_plate = motorcycle_plate;
        if (motorcycle_year !== undefined) appUpdate.motorcycle_year = Number(motorcycle_year);

        const { error } = await supabase
          .from("membership_applications")
          .update(appUpdate)
          .eq("user_id", currentMember.user_id);
        if (error) throw new Error("Data pendaftaran gagal disamakan: " + error.message);
      }
    }

    await auditStaff("UPDATE_MEMBER", "members", id, `${currentMember.member_number} ${full_name ?? ""}`.trim());

    return NextResponse.json({
      success: true,
      message: "Data anggota berhasil diperbarui.",
      data: updatedMember,
    });
  } catch (err: unknown) {
    console.error("PUT /api/admin/members catch:", err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Terjadi kesalahan internal.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const access = await checkAccess("manage_members");
    if ("refusal" in access) return NextResponse.json(access.refusal, { status: access.status });
    const { searchParams } = new URL(req.url);
    let id = searchParams.get("id");

    if (!id) {
      const body = await req.json().catch(() => null);
      id = body?.id;
    }

    if (!id) {
      return NextResponse.json(
        { success: false, message: "ID anggota wajib disertakan." },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // 1. Check member
    const { data: member, error: findErr } = await supabase
      .from("members")
      .select("id, user_id, member_number")
      .eq("id", id)
      .maybeSingle();

    if (findErr || !member) {
      return NextResponse.json(
        { success: false, message: "Anggota tidak ditemukan." },
        { status: 404 }
      );
    }

    // 2. Received money must stay traceable, so a member with approved payments is kept
    const { data: payments, error: payErr } = await supabase
      .from("payments")
      .select("id, status")
      .eq("member_id", id);
    if (payErr) throw new Error(payErr.message);
    if (payments.some((p) => p.status === "approved")) {
      return NextResponse.json(
        {
          success: false,
          message: "Anggota ini punya pembayaran yang sudah dibukukan, jadi tidak bisa dihapus. Ubah statusnya menjadi Nonaktif.",
        },
        { status: 409 }
      );
    }
    if (payments.length) {
      const { error } = await supabase.from("payments").delete().eq("member_id", id);
      if (error) throw new Error("Data pembayaran gagal dihapus: " + error.message);
    }

    // 3. Delete member record together with its registrations, and the access that came with it
    const { error: memDelErr } = await supabase
      .from("members")
      .delete()
      .eq("id", id);

    if (memDelErr) {
      return NextResponse.json(
        { success: false, message: "Gagal menghapus data anggota: " + memDelErr.message },
        { status: 500 }
      );
    }

    const { error: roleErr } = await supabase
      .from("user_roles")
      .delete()
      .eq("user_id", member.user_id)
      .eq("role", "member");
    if (roleErr) throw new Error("Anggota terhapus, tetapi aksesnya gagal dicabut: " + roleErr.message);

    await auditStaff("DELETE_MEMBER", "members", id, member.member_number);

    return NextResponse.json({
      success: true,
      message: `Data anggota ${member.member_number} berhasil dihapus.`,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Terjadi kesalahan internal.",
      },
      { status: 500 }
    );
  }
}
