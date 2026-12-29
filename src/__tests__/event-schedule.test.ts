import { describe, it, expect } from "vitest";
import { isEventPast, splitEventsBySchedule } from "@/lib/event-schedule";

const now = new Date("2026-12-29T14:00:00+07:00");
const ev = (id: string, start_time: string, end_time?: string, status = "published") => ({
  id,
  start_time,
  end_time,
  status,
});

describe("event schedule", () => {
  it("treats events from earlier days as past", () => {
    expect(isEventPast(ev("a", "2026-11-07T18:00:00+07:00"), now)).toBe(true);
  });

  it("keeps an event current for its whole last day in WIB", () => {
    expect(isEventPast(ev("a", "2026-12-29T00:00:00+07:00"), now)).toBe(false);
    expect(isEventPast(ev("a", "2026-12-27T08:00:00+07:00", "2026-12-29T01:00:00+07:00"), now)).toBe(false);
    expect(isEventPast(ev("a", "2026-12-28T23:59:00+07:00"), now)).toBe(true);
  });

  it("does not hide events with unreadable dates", () => {
    expect(isEventPast(ev("a", "bukan tanggal"), now)).toBe(false);
  });

  it("sorts upcoming soonest first, past latest first, and drops drafts", () => {
    const { upcoming, past } = splitEventsBySchedule(
      [
        ev("later", "2027-02-01T08:00:00+07:00"),
        ev("soon", "2027-01-02T08:00:00+07:00"),
        ev("old", "2026-11-07T08:00:00+07:00"),
        ev("recent", "2026-11-15T08:00:00+07:00"),
        ev("done", "2027-01-05T08:00:00+07:00", undefined, "completed"),
        ev("draft", "2027-01-03T08:00:00+07:00", undefined, "draft"),
        ev("cancelled", "2027-01-04T08:00:00+07:00", undefined, "cancelled"),
      ],
      now
    );
    expect(upcoming.map((e) => e.id)).toEqual(["soon", "later"]);
    expect(past.map((e) => e.id)).toEqual(["done", "recent", "old"]);
  });
});
