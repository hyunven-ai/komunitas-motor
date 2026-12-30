import type { Permission } from "@/lib/permissions/matrix";
import type { SystemSettings } from "./types";

/** Replaced by `bankAccounts`, see bank-accounts.ts */
export const OLD_BANK_FIELDS = [
  "bcaAccountNumber",
  "bcaAccountHolder",
  "mandiriAccountNumber",
  "mandiriAccountHolder",
] as const satisfies (keyof SystemSettings)[];

export const BANK_FIELDS = ["bankAccounts", ...OLD_BANK_FIELDS] as const satisfies (keyof SystemSettings)[];

/** The community numbers can also be edited on the slider page */
const STATS_FIELDS = ["foundedYear", "riderCount", "touringCount", "showCommunityStats"];

/** Names of the settings that differ */
export function changedSettings(current: Partial<SystemSettings>, next: Partial<SystemSettings>) {
  return (Object.keys(next) as (keyof SystemSettings)[]).filter(
    (key) => key !== "updatedAt" && JSON.stringify(next[key] ?? "") !== JSON.stringify(current[key] ?? "")
  );
}

/**
 * The access needed to save these settings, one entry per kind of change; any permission of an
 * entry is enough. Pages send all settings back, so only values that really change count.
 */
export function settingsAccessNeeded(
  current: Partial<SystemSettings>,
  next: Partial<SystemSettings>
): Permission[][] {
  const changed = changedSettings(current, next);
  const isBank = (key: string) => (BANK_FIELDS as readonly string[]).includes(key);

  const needed: Permission[][] = [];
  if (changed.some(isBank)) needed.push(["manage_bank_accounts"]);
  if (changed.some((key) => STATS_FIELDS.includes(key))) needed.push(["manage_settings", "publish_news"]);
  if (changed.some((key) => !isBank(key) && !STATS_FIELDS.includes(key))) needed.push(["manage_settings"]);
  return needed;
}
