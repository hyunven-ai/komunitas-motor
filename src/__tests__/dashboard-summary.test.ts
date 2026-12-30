import { describe, expect, it } from "vitest";
import { summarizeInvoices, summarizeTouring, type EventRow, type InvoiceRow } from "@/features/dashboard/summary";
import { toMemberAnnouncement } from "@/lib/announcements";

const now = new Date("2026-12-30T08:00:00Z");
const event = (id: string, start: string, status = "published"): EventRow => ({
  id,
  title: id,
  status,
  location_name: null,
  start_time: start,
  end_time: null,
  fee: 0,
});

describe("summarizeTouring", () => {
  it("picks the soonest upcoming event and ignores past and draft ones", () => {
    const result = summarizeTouring(
      [
        event("later", "2027-02-01T01:00:00Z"),
        event("past", "2026-12-01T01:00:00Z"),
        event("draft", "2026-12-31T01:00:00Z", "draft"),
        event("soon", "2027-01-05T01:00:00Z"),
      ],
      [{ id: "inv", event_id: "soon", status: "rejected" }],
      now
    );
    expect(result.count).toBe(2);
    expect(result.next).toMatchObject({ id: "soon", invoiceId: "inv", invoiceStatus: "rejected" });
  });

  it("shows a cancelled event without counting it", () => {
    const result = summarizeTouring([event("off", "2027-01-05T01:00:00Z", "cancelled")], [], now);
    expect(result.count).toBe(0);
    expect(result.next?.isCancelled).toBe(true);
  });

  it("returns nothing without registrations", () => {
    expect(summarizeTouring([], [], now)).toEqual({ count: 0, next: null });
  });
});

describe("summarizeInvoices", () => {
  it("counts a rejected proof as unpaid", () => {
    const rows = ["unpaid", "rejected", "submitted", "paid", "cancelled"].map(
      (status, i) => ({ id: String(i), event_id: "e", status }) as InvoiceRow
    );
    expect(summarizeInvoices(rows)).toEqual({ unpaid: 2, submitted: 1 });
  });
});

describe("toMemberAnnouncement", () => {
  const row = { id: "1", title: "t", priority: "urgent", created_at: "2026-12-30T00:00:00Z" };

  it("reads JSON content and falls back to plain text", () => {
    expect(
      toMemberAnnouncement({ ...row, content: JSON.stringify({ text: "isi", division: "Humas", badgeColor: "red" }) })
    ).toMatchObject({ content: "isi", division: "Humas", badgeColor: "red" });
    expect(toMemberAnnouncement({ ...row, content: "polos" })).toMatchObject({
      content: "polos",
      division: "Sekretariat Pengurus",
      badgeColor: "gold",
    });
  });
});
