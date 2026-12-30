import { describe, expect, it } from "vitest";
import { settingsAccessNeeded } from "@/features/settings/access";
import { ASSIGNABLE, EDITABLE_ROLES, permissionsOf, switchAccess } from "@/lib/permissions/access-areas";

describe("permissionsOf", () => {
  it("uses the default until a role is saved, and the saved access afterwards", () => {
    expect(permissionsOf(["treasurer"], {})).toContain("manage_finance");
    const saved = { treasurer: ["view_financial_reports" as const] };
    expect(permissionsOf(["treasurer"], saved)).not.toContain("manage_finance");
    expect(permissionsOf(["treasurer"], saved)).toContain("view_admin_dashboard");
    expect(permissionsOf(["chairman"], saved)).toContain("manage_finance");
  });

  it("never limits the Super Admin, not even when the saved access cannot be read", () => {
    for (const saved of [null, {}, { super_admin: [] }]) {
      expect(permissionsOf(["super_admin"], saved)).toEqual(expect.arrayContaining([...ASSIGNABLE, "assign_roles"]));
    }
    expect(permissionsOf(["chairman"], null)).not.toContain("manage_finance");
  });

  it("never lets another role manage access", () => {
    for (const role of EDITABLE_ROLES) {
      expect(permissionsOf([role], { [role]: ["assign_roles", ...ASSIGNABLE] })).not.toContain("assign_roles");
    }
    expect(permissionsOf(["member"], {}).filter((p) => ASSIGNABLE.includes(p))).toEqual([]);
  });

  it("lets only the treasurer, chairman and Super Admin change bank accounts by default", () => {
    const allowed = EDITABLE_ROLES.filter((role) => permissionsOf([role], {}).includes("manage_bank_accounts"));
    expect(allowed).toEqual(["chairman", "treasurer"]);
  });
});

describe("switchAccess", () => {
  it("keeps managing and viewing cash consistent", () => {
    expect(switchAccess([], "manage_finance", true)).toEqual(["manage_finance", "view_financial_reports"]);
    expect(switchAccess(["manage_finance", "view_financial_reports"], "view_financial_reports", false)).toEqual([]);
  });
});

describe("settingsAccessNeeded", () => {
  const current = { siteName: "Borneo", bcaAccountNumber: "1", updatedAt: "a" };

  it("ignores values that stay the same", () => {
    expect(settingsAccessNeeded(current, { ...current, updatedAt: "b", siteUrl: "" })).toEqual([]);
  });
  it("asks for bank access only when a bank field changes", () => {
    expect(settingsAccessNeeded(current, { ...current, bcaAccountNumber: "2" })).toEqual([["manage_bank_accounts"]]);
    expect(settingsAccessNeeded(current, { bcaAccountNumber: "" })).toEqual([["manage_bank_accounts"]]);
    expect(settingsAccessNeeded(current, { siteName: "Baru" })).toEqual([["manage_settings"]]);
  });
});
