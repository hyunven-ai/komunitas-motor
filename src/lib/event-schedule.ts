const WIB_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

interface EventSchedule {
  start_time: string;
  end_time?: string | null;
}

/**
 * An event counts as past from the day after its last day (WIB), so it stays
 * listed for the whole day even when only a date was entered.
 */
export function isEventPast(event: EventSchedule, now: Date = new Date()): boolean {
  const times = [event.start_time, event.end_time]
    .map((t) => (t ? new Date(t).getTime() : NaN))
    .filter((t) => !Number.isNaN(t));
  if (times.length === 0) return false;

  return WIB_DATE.format(Math.max(...times)) < WIB_DATE.format(now);
}

/** Splits events into upcoming (soonest first) and past (latest first). */
export function splitEventsBySchedule<T extends EventSchedule & { status: string }>(
  events: T[],
  now: Date = new Date()
): { upcoming: T[]; past: T[] } {
  const startOf = (e: T) => new Date(e.start_time).getTime();
  const isPast = (e: T) => e.status === "completed" || isEventPast(e, now);
  const visible = events.filter((e) => e.status === "published" || e.status === "completed");

  return {
    upcoming: visible.filter((e) => !isPast(e)).sort((a, b) => startOf(a) - startOf(b)),
    past: visible.filter(isPast).sort((a, b) => startOf(b) - startOf(a)),
  };
}
