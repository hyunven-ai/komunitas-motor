import { describe, expect, it } from "vitest";
import { cropArea, isJpeg, moveCrop, ownPhotoKey } from "@/lib/member-photo";

describe("cropArea", () => {
  it("fills the 4:5 frame from a landscape and a portrait picture", () => {
    expect(cropArea(1000, 500, { zoom: 1, x: 0.5, y: 0.5 })).toEqual({ left: 300, top: 0, width: 400, height: 500 });
    expect(cropArea(400, 1000, { zoom: 1, x: 0.5, y: 0 })).toEqual({ left: 0, top: 0, width: 400, height: 500 });
  });

  it("stays inside the picture at every edge", () => {
    for (const zoom of [1, 1.7, 3])
      for (const edge of [0, 1]) {
        const { left, top, width, height } = cropArea(3024, 4032, { zoom, x: edge, y: edge });
        expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
        expect(left + width).toBeLessThanOrEqual(3024.001);
        expect(top + height).toBeLessThanOrEqual(4032.001);
      }
  });
});

describe("moveCrop", () => {
  it("lets the picture follow the drag and stops at the edge", () => {
    const start = { zoom: 1, x: 0.5, y: 0.5 };
    const moved = moveCrop(1000, 500, start, 0.25, 0);
    expect(cropArea(1000, 500, moved).left).toBeCloseTo(200);
    expect(moveCrop(1000, 500, start, 5, 0).x).toBe(0);
  });

  it("does not move along a side that already fits", () => {
    expect(moveCrop(1000, 500, { zoom: 1, x: 0.5, y: 0.35 }, 0, 1).y).toBe(0.35);
  });
});

describe("ownPhotoKey", () => {
  const publicUrl = (key: string) => `https://cdn.example/${key}`;

  it("finds the member's own photo only", () => {
    expect(ownPhotoKey("https://cdn.example/member-photos/a/1-2.jpg", "a", publicUrl)).toBe("member-photos/a/1-2.jpg");
    expect(ownPhotoKey("https://cdn.example/member-photos/b/1-2.jpg", "a", publicUrl)).toBeNull();
    expect(ownPhotoKey("https://cdn.example/member-photos/a/../b/1.jpg", "a", publicUrl)).toBeNull();
    expect(ownPhotoKey("https://cdn.example/sliders/1.jpg", "a", publicUrl)).toBeNull();
    expect(ownPhotoKey(null, "a", publicUrl)).toBeNull();
  });
});

it("recognises JPEG data", () => {
  expect(isJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
  expect(isJpeg(new TextEncoder().encode("<svg></svg>"))).toBe(false);
});
