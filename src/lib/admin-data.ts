/**
 * Data of the admin pages, kept in memory while the panel is open. A page that was visited
 * before shows its last data at once and refreshes it in the background.
 */
export interface AdminResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  /** How many rows a long list was cut to */
  limit?: number;
}

const lastResponses = new Map<string, unknown>();
let generation = 0;

export function lastAdminData<T>(url: string): T | undefined {
  return lastResponses.get(url) as T | undefined;
}

/** Fetch the newest data. Check `success` on the result, as with any admin endpoint. */
export async function loadAdminData<T>(url: string): Promise<AdminResponse<T>> {
  const startedIn = generation;
  const res = await fetch(url, { cache: "no-store" });
  const json = (await res.json()) as AdminResponse<T>;
  // A response that was asked for before a change, or before signing out, is already old
  if (json.success && startedIn === generation) lastResponses.set(url, json.data);
  return json;
}

export function clearAdminData(): void {
  generation += 1;
  lastResponses.clear();
}

/** Send a change. Every page reads fresh data afterwards, since one change can show on several pages. */
export async function sendAdminChange(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } finally {
    clearAdminData();
  }
}
