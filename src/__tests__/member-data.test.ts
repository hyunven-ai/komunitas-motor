import { afterEach, describe, expect, it, vi } from "vitest";
import { clearMemberData, lastMemberData, loadMemberData } from "@/lib/member-data";

const URL = "/api/member/events";
const respond = (body: unknown) => vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => body })));

describe("member data kept between pages", () => {
  afterEach(() => {
    clearMemberData();
    vi.unstubAllGlobals();
  });

  it("remembers the last data until it is cleared", async () => {
    respond({ success: true, data: ["touring"] });
    expect(lastMemberData(URL)).toBeUndefined();
    await loadMemberData(URL);
    expect(lastMemberData(URL)).toEqual(["touring"]);
    clearMemberData();
    expect(lastMemberData(URL)).toBeUndefined();
  });

  it("keeps the last data when a refresh fails", async () => {
    respond({ success: true, data: ["touring"] });
    await loadMemberData(URL);
    respond({ success: false, message: "Gagal" });
    await expect(loadMemberData(URL)).rejects.toThrow("Gagal");
    expect(lastMemberData(URL)).toEqual(["touring"]);
  });

  it("does not store a response that arrives after the member left", async () => {
    respond({ success: true, data: ["milik anggota lama"] });
    const pending = loadMemberData(URL);
    clearMemberData();
    await pending;
    expect(lastMemberData(URL)).toBeUndefined();
  });
});
