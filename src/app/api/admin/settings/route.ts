import { NextRequest, NextResponse } from "next/server";
import { getSystemSettings } from "@/features/settings/queries";
import { saveSystemSettingsAction } from "@/features/settings/actions";
import { bankAccountsOf } from "@/features/settings/bank-accounts";
import { readConfigRow } from "@/lib/config-row";
import { checkAccess } from "@/lib/permissions/require-staff";
import { SystemSettings } from "@/features/settings/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const access = await checkAccess("manage_settings", "manage_bank_accounts");
    if ("refusal" in access) return NextResponse.json(access.refusal, { status: access.status });
    const { permissions } = access.staff;
    const canEditPortal = permissions.includes("manage_settings");

    // getSystemSettings() falls back to defaults when the read fails. Here that would show empty
    // accounts, and saving them would wipe the real ones, so let a failed read throw instead.
    await readConfigRow("__SYSTEM_SETTINGS__");
    const settings = await getSystemSettings();
    const bankAccounts = bankAccountsOf(settings);
    return NextResponse.json({
      success: true,
      // The settings hold secret keys, so someone who only edits the bank accounts gets just those
      data: canEditPortal ? { ...settings, bankAccounts } : { bankAccounts },
      access: { portal: canEditPortal, bank: permissions.includes("manage_bank_accounts") },
    });
  } catch (err: unknown) {
    console.error("GET /api/admin/settings error:", err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Gagal memuat pengaturan sistem.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json()) as SystemSettings;
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Format payload pengaturan tidak valid." },
        { status: 400 }
      );
    }

    const result = await saveSystemSettingsAction(body);
    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  } catch (err: unknown) {
    console.error("PUT /api/admin/settings error:", err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Gagal menyimpan pengaturan sistem.",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return PUT(req);
}
