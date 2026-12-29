import { describe, expect, it } from "vitest";
import { adminApiAccess } from "@/lib/permissions/staff-roles";

describe("adminApiAccess", () => {
  it("requires staff for admin data endpoints", () => {
    expect(adminApiAccess("/api/admin/members")).toBe("staff");
    expect(adminApiAccess("/api/admin/members/reset-password")).toBe("staff");
    expect(adminApiAccess("/api/admin/upload/other")).toBe("staff");
  });
  it("lets signed-in members upload, and leaves other endpoints alone", () => {
    expect(adminApiAccess("/api/admin/upload")).toBe("signed-in");
    expect(adminApiAccess("/api/member/events")).toBeNull();
    expect(adminApiAccess("/api/settings")).toBeNull();
  });
});
