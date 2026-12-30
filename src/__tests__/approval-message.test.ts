import { describe, expect, it } from "vitest";
import { approvalMessage } from "@/features/members/approval-message";

describe("approvalMessage", () => {
  const text = approvalMessage(
    { fullName: "Budi Uji ", memberNumber: "BMC-2026-0099", username: "budi", password: "Uji123!" },
    "https://example.test"
  );

  it("fills in the account details", () => {
    expect(text).toContain("Halo *Budi Uji*,");
    expect(text).toContain("No. Anggota: *BMC-2026-0099*");
    expect(text).toContain("Username: budi\n");
    expect(text).toContain("https://example.test/login\n");
  });

  it("puts the password on a line of its own so it is easy to copy", () => {
    expect(text.split("\n")).toContain("Uji123!");
  });
});
