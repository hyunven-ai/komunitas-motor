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
