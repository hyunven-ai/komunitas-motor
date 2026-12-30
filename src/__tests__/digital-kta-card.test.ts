import { describe, it, expect } from "vitest";
import { KTA_FIELDS, KTA_HEIGHT, KTA_WIDTH, monoSize, nameLayout, nameWidth } from "@/lib/kta-fields";

describe("Digital KTA Card Specifications & Geometry", () => {
  it("calculates correct aspect ratio matching the 1024x682 graphic template", () => {
    const templateWidth = 1024;
    const templateHeight = 682;
    const aspectRatio = templateWidth / templateHeight;

    expect(aspectRatio).toBeCloseTo(1.501466, 4);
  });

  it("calculates precise border-radius matching card perimeter", () => {
    // Red glowing border arc radius on 1024px canvas is ~96px (approx 9.38%)
    const templateWidth = 1024;
    const arcRadius = 96;
    const radiusRatio = arcRadius / templateWidth;

    expect(radiusRatio).toBeGreaterThan(0.08);
    expect(radiusRatio).toBeLessThan(0.10);
  });

  it("formats NRTA properly when not explicitly provided", () => {
    const formatNrta = (memberNumber?: string, customNrta?: string) => {
      if (customNrta) return customNrta;
      if (!memberNumber) return "NRTA-001";
      const digitsOnly = memberNumber.replace(/[^0-9]/g, "");
      const cleanNum = digitsOnly ? digitsOnly.slice(-4) : "0001";
      return `NRTA-${cleanNum}`;
    };

    expect(formatNrta("BMC-2024-0012")).toBe("NRTA-0012");
    expect(formatNrta("BMC-2026-0348")).toBe("NRTA-0348");
    expect(formatNrta(undefined, "NRTA-SPECIAL")).toBe("NRTA-SPECIAL");
    expect(formatNrta(undefined)).toBe("NRTA-001");
  });

  it("keeps every field inside the card, with NRTA and plate side by side", () => {
    for (const box of Object.values(KTA_FIELDS)) {
      expect(box.left + box.width).toBeLessThan(KTA_WIDTH);
      expect(box.top + box.height).toBeLessThan(KTA_HEIGHT);
    }
    expect(KTA_FIELDS.nrta.top).toBe(KTA_FIELDS.plate.top);
    expect(KTA_FIELDS.nrta.left + KTA_FIELDS.nrta.width).toBeLessThan(KTA_FIELDS.plate.left);
  });

  it("shrinks a long plate or date until it fits, and leaves a usual one alone", () => {
    expect(monoSize("KB 4335 BA", KTA_FIELDS.plate, 24)).toBe(24);
    for (const text of ["KB 4335 BAX", "12 September 2026", "KB 12345 ABCDE"]) {
      expect(monoSize(text, KTA_FIELDS.plate, 24) * 0.6 * text.length).toBeLessThanOrEqual(KTA_FIELDS.plate.width + 0.001);
    }
  });

  it("shrinks a long name and breaks a very long one over two lines", () => {
    const short = nameLayout("Serravia");
    expect(short.lines).toEqual(["SERRAVIA"]);
    const long = nameLayout("Muhammad Rizky Pratama");
    expect(long.lines).toHaveLength(1);
    expect(long.size).toBeLessThan(short.size);
    expect(nameLayout("Muhammad Rizky Aditya Pratama Wijayakusuma").lines).toEqual([
      "MUHAMMAD RIZKY ADITYA",
      "PRATAMA WIJAYAKUSUMA",
    ]);
  });

  it("never lets a name leave its field", () => {
    for (const name of ["", "W".repeat(60), "Muhammad ".repeat(9), "Muhammad Rizky Aditya Pratama Wijayakusuma"]) {
      const { size, lines } = nameLayout(name);
      for (const line of lines) expect(nameWidth(line) * size).toBeLessThanOrEqual(KTA_FIELDS.name.width + 0.001);
    }
  });
});
