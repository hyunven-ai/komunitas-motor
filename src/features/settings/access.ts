import type { Permission } from "@/lib/permissions/matrix";
import type { SystemSettings } from "./types";

export const BANK_FIELDS = [
  "bcaAccountNumber",
  "bcaAccountHolder",
  "mandiriAccountNumber",
  "mandiriAccountHolder",
] as const satisfies (keyof SystemSettings)[];

/** The community numbers can also be edited on the slider page */
const STATS_FIELDS = ["foundedYear", "riderCount", "touringCount", "showCommunityStats"];

/**
 * The access needed to save these settings, one entry per kind of change; any permission of an
 * entry is enough. Pages send all settings back, so only values that really change count.
 */
export function settingsAccessNeeded(
  current: Partial<SystemSettings>,
  next: Partial<SystemSettings>
): Permission[][] {
  const changed = (Object.keys(next) as (keyof SystemSettings)[]).filter(
    (key) => key !== "updatedAt" && (next[key] ?? "") !== (current[key] ?? "")
  );
  const isBank = (key: string) => (BANK_FIELDS as readonly string[]).includes(key);

  const needed: Permission[][] = [];
  if (changed.some(isBank)) needed.push(["manage_bank_accounts"]);
  if (changed.some((key) => STATS_FIELDS.includes(key))) needed.push(["manage_settings", "publish_news"]);
  if (changed.some((key) => !isBank(key) && !STATS_FIELDS.includes(key))) needed.push(["manage_settings"]);
  return needed;
}
