import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authErrorMessage } from "@/lib/auth/messages";
import { emailForUsername } from "@/lib/auth/resolve-email";
import { STAFF_ROLES } from "@/lib/permissions/staff-roles";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200),
});

// Can never belong to an account. An unknown username is tried with it, so that the answer
// is the same as for a wrong password.
const NO_ACCOUNT = "tidak-terdaftar@login.invalid";

/** Sign in with a username. The email address that belongs to it never leaves the server. */
export async function POST(req: NextRequest) {
  try {
    const parsed = loginSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Username dan kata sandi wajib diisi." },
        { status: 400 }
      );
    }

    const email = (await emailForUsername(parsed.data.username)) ?? NO_ACCOUNT;
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: parsed.data.password,
    });
    if (error) {
      return NextResponse.json({ success: false, message: authErrorMessage(error) }, { status: 401 });
    }

    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
    return NextResponse.json({
      success: true,
      isStaff: (roles ?? []).some((r) => STAFF_ROLES.includes(r.role)),
    });
  } catch (err) {
    console.error("POST /api/auth/login:", err);
    return NextResponse.json(
      { success: false, message: "Gagal menghubungkan ke server autentikasi." },
      { status: 500 }
    );
  }
}
