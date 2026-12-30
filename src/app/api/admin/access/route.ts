import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { readConfigRow, saveRow } from "@/lib/config-row";
import {
  ASSIGNABLE,
  EDITABLE_ROLES,
  ROLE_LABELS,
  areaLabel,
  assignableOf,
  withNeeded,
  type EditableRole,
  type RoleAccess,
} from "@/lib/permissions/access-areas";
import type { Permission } from "@/lib/permissions/matrix";
import { primaryRole } from "@/lib/permissions/primary-role";
import { checkAccess } from "@/lib/permissions/require-staff";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AppRole } from "@/types/database";

export const dynamic = "force-dynamic";

export interface AccessPerson {
  userId: string;
  name: string;
  memberNumber: string | null;
  role: AppRole;
}

export interface AccessData {
  access: Record<EditableRole, Permission[]>;
  people: AccessPerson[];
}

const fail = (message: string, status: number) => NextResponse.json({ success: false, message }, { status });

// Only the Super Admin has "assign_roles", and it cannot be given to another role
const SUPER_ONLY = "assign_roles";

const readAccess = async () => (await readConfigRow<RoleAccess>("__ROLE_ACCESS__")) ?? {};

export async function GET() {
  try {
    const access = await checkAccess(SUPER_ONLY);
    if ("refusal" in access) return NextResponse.json(access.refusal, { status: access.status });

    const db = createAdminClient();
    const [saved, roles, members] = await Promise.all([
      readAccess(),
      db.from("user_roles").select("user_id, role"),
      db.from("members").select("user_id, member_number"),
    ]);
    if (roles.error) throw roles.error;
    if (members.error) throw members.error;

    const userIds = [...new Set([...roles.data, ...members.data].map((row) => row.user_id as string))];
    const { data: profiles, error } = await db.from("profiles").select("id, full_name");
    if (error) throw error;

    const people: AccessPerson[] = userIds.map((userId) => ({
      userId,
      name: profiles.find((p) => p.id === userId)?.full_name || "Tanpa nama",
      memberNumber: members.data.find((m) => m.user_id === userId)?.member_number ?? null,
      role: primaryRole(roles.data.filter((r) => r.user_id === userId).map((r) => r.role as AppRole)),
    }));
    people.sort((a, b) => a.name.localeCompare(b.name, "id"));

    const data: AccessData = {
      access: Object.fromEntries(EDITABLE_ROLES.map((role) => [role, assignableOf(role, saved)])) as AccessData["access"],
      people,
    };
    return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("GET /api/admin/access:", err);
    return fail("Hak akses belum bisa dimuat.", 500);
  }
}

const accessSchema = z.object({
  role: z.enum(EDITABLE_ROLES),
  permissions: z.array(z.string()).refine((list) => list.every((p) => (ASSIGNABLE as string[]).includes(p))),
});

/** Change what a role may do */
export async function PUT(req: NextRequest) {
  try {
    const access = await checkAccess(SUPER_ONLY);
    if ("refusal" in access) return NextResponse.json(access.refusal, { status: access.status });

    const input = accessSchema.safeParse(await req.json());
    if (!input.success) return fail("Pilihan akses tidak valid. Muat ulang halaman.", 400);
    const { role } = input.data;

    const saved = await readAccess();
    const before = assignableOf(role, saved);
    const after = withNeeded(input.data.permissions as Permission[]);
    const added = after.filter((p) => !before.includes(p)).map(areaLabel);
    const removed = before.filter((p) => !after.includes(p)).map(areaLabel);

    if (added.length || removed.length) {
      await saveRow("__ROLE_ACCESS__", { ...saved, [role]: after });
      const changes = [added.length && `diberi ${added.join(", ")}`, removed.length && `dicabut ${removed.join(", ")}`];
      await writeAudit(createAdminClient(), {
        userId: access.staff.id,
        action: "UPDATE_ROLE_ACCESS",
        entityType: "site_settings",
        entityId: "__ROLE_ACCESS__",
        oldData: { role, permissions: before },
        newData: { role, permissions: after, label: `${ROLE_LABELS[role]}: ${changes.filter(Boolean).join("; ")}` },
      });
    }
    return NextResponse.json({ success: true, message: `Akses ${ROLE_LABELS[role]} tersimpan.` });
  } catch (err) {
    console.error("PUT /api/admin/access:", err);
    return fail("Akses belum tersimpan. Silakan coba lagi.", 500);
  }
}

const roleSchema = z.object({ userId: z.uuid(), role: z.enum([...EDITABLE_ROLES, "member"]) });

/** Give an account another role */
export async function POST(req: NextRequest) {
  try {
    const access = await checkAccess(SUPER_ONLY);
    if ("refusal" in access) return NextResponse.json(access.refusal, { status: access.status });

    const input = roleSchema.safeParse(await req.json());
    if (!input.success) return fail("Pilihan peran tidak valid. Muat ulang halaman.", 400);
    const { userId, role } = input.data;

    const db = createAdminClient();
    const [current, profile] = await Promise.all([
      db.from("user_roles").select("role").eq("user_id", userId),
      db.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
    ]);
    if (current.error) throw current.error;
    if (profile.error) throw profile.error;
    const before = current.data.map((r) => r.role as AppRole);
    if (!before.length) return fail("Akun tidak ditemukan. Muat ulang halaman.", 404);
    // This also keeps the Super Admin from locking themselves out
    if (before.includes("super_admin")) return fail("Peran Super Admin tidak bisa diubah dari sini.", 403);

    // The new role first, so a failure halfway never leaves the account without a role
    const { error: addError } = await db
      .from("user_roles")
      .upsert({ user_id: userId, role, assigned_by: access.staff.id }, { onConflict: "user_id,role" });
    if (addError) throw addError;
    const { error: removeError } = await db
      .from("user_roles")
      .delete()
      .eq("user_id", userId)
      .in("role", EDITABLE_ROLES.filter((r) => r !== role));
    if (removeError) throw removeError;

    const name = profile.data?.full_name || "Tanpa nama";
    await writeAudit(db, {
      userId: access.staff.id,
      action: "CHANGE_STAFF_ROLE",
      entityType: "user_roles",
      entityId: userId,
      oldData: { roles: before },
      newData: { role, label: `${name}: ${ROLE_LABELS[primaryRole(before)]} menjadi ${ROLE_LABELS[role]}` },
    });
    return NextResponse.json({ success: true, message: `${name} sekarang ${ROLE_LABELS[role]}.` });
  } catch (err) {
    console.error("POST /api/admin/access:", err);
    return fail("Peran belum tersimpan. Silakan coba lagi.", 500);
  }
}
