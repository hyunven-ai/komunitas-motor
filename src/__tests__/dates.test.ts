import { describe, expect, it } from "vitest";
import { endsSoon, firstValidDate } from "@/lib/dates";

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

describe("endsSoon", () => {
  const now = new Date("2026-12-30T15:00:00Z");

  it("marks a promo in its last two weeks, the last day included", () => {
    expect(endsSoon("2027-01-01", now)).toBe(true);
    expect(endsSoon("2026-12-30", now)).toBe(true);
    expect(endsSoon("2027-01-12", now)).toBe(true);
  });

  it("leaves out later, past and missing dates", () => {
    expect(endsSoon("2027-01-15", now)).toBe(false);
    expect(endsSoon("2026-12-29", now)).toBe(false);
    expect(endsSoon(undefined, now)).toBe(false);
  });
});
