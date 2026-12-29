import { describe, expect, it } from "vitest";
import { firstValidDate } from "@/lib/dates";

describe("firstValidDate", () => {
  it("skips Indonesian display dates and uses the next valid value", () => {
    expect(firstValidDate("16 Okt 2026", "2026-10-16T12:00:00Z")?.toISOString()).toBe(
      "2026-10-16T12:00:00.000Z"
    );
  });

  it("returns null when nothing is parseable", () => {
    expect(firstValidDate(undefined, null, "", "-", "7 Agustus 2026")).toBeNull();
  });
});
