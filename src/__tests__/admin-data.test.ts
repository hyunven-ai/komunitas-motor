import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pickUpcoming, summarizeCash } from "@/features/dashboard/admin-summary";
import { clearAdminData, lastAdminData, loadAdminData, sendAdminChange } from "@/lib/admin-data";

const reply = (body: unknown) => ({ json: async () => body }) as Response;

describe("summarizeCash", () => {
  it("adds income and expense, also when amounts arrive as text", () => {
    const rows = [
      { type: "income", amount: "150000.00" },
      { type: "income", amount: 50000 },
      { type: "expense", amount: 80000 },
      { type: "expense", amount: null },
    ];
    expect(summarizeCash(rows)).toEqual({ income: 200000, expense: 80000, balance: 120000 });
  });

  it("is zero without transactions", () => {
    expect(summarizeCash([])).toEqual({ income: 0, expense: 0, balance: 0 });
  });
});

describe("pickUpcoming", () => {
  const now = new Date("2026-12-30T05:00:00Z");
  const event = (id: string, start: string, end: string | null) => ({ id, start_time: start, end_time: end });

  it("drops events that are over and puts the soonest first", () => {
    const events = [
      event("late", "2027-03-01T01:00:00Z", null),
      event("over", "2026-12-01T01:00:00Z", "2026-12-02T01:00:00Z"),
      event("soon", "2027-01-05T01:00:00Z", null),
      event("running", "2026-12-29T01:00:00Z", "2026-12-31T01:00:00Z"),
    ];
    expect(pickUpcoming(events, 5, now).map((e) => e.id)).toEqual(["running", "soon", "late"]);
    expect(pickUpcoming(events, 1, now).map((e) => e.id)).toEqual(["running"]);
  });
});

describe("admin data kept between pages", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    clearAdminData();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("remembers the last good answer, not a failed one", async () => {
    fetchMock.mockResolvedValueOnce(reply({ success: true, data: [1] }));
    await loadAdminData("/a");
    fetchMock.mockResolvedValueOnce(reply({ success: false, message: "gagal" }));
    const failed = await loadAdminData("/a");
    expect(failed.message).toBe("gagal");
    expect(lastAdminData("/a")).toEqual([1]);
  });

  it("forgets everything after a change", async () => {
    fetchMock.mockResolvedValue(reply({ success: true, data: [1] }));
    await loadAdminData("/a");
    await sendAdminChange("/b", { method: "POST" });
    expect(lastAdminData("/a")).toBeUndefined();
  });

  it("does not keep an answer asked for before signing out", async () => {
    let answer!: (r: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (answer = r)));
    const pending = loadAdminData("/a");
    clearAdminData();
    answer(reply({ success: true, data: ["rahasia"] }));
    await pending;
    expect(lastAdminData("/a")).toBeUndefined();
  });
});
