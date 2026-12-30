/**
 * First value that parses to a real date, or null. Display strings such as "16 Okt 2026" are not
 * parseable and are skipped instead of producing an Invalid Date.
 */
export function firstValidDate(...values: Array<string | null | undefined>): Date | null {
  for (const value of values) {
    if (!value) continue;
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date;
  }
  return null;
}

/** "5 menit lalu" up to 30 days, then a short date. */
export function formatRelativeTime(value: string, now: Date = new Date()): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  const mins = Math.floor(Math.max(0, now.getTime() - date.getTime()) / 60000);
  if (mins < 1) return "Baru saja";
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return date.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    ...(date.getFullYear() !== now.getFullYear() && { year: "numeric" }),
  });
}

/** Whether the last day (still valid, in WIB) falls within the coming days. */
export function endsSoon(lastDay: string | null | undefined, now: Date = new Date(), days = 14): boolean {
  if (!lastDay) return false;
  const left = new Date(`${lastDay.slice(0, 10)}T23:59:59+07:00`).getTime() - now.getTime();
  return left >= 0 && left <= days * 24 * 60 * 60 * 1000;
}
