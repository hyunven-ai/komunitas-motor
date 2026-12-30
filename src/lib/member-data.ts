/**
 * Data of the member pages, kept in memory while the portal is open. A page that was visited
 * before shows its last data at once and refreshes it in the background.
 */
const lastData = new Map<string, unknown>();
let generation = 0;

export function lastMemberData<T>(url: string): T | undefined {
  return lastData.get(url) as T | undefined;
}

/** Fetch the newest data. Throws when the server cannot give it. */
export async function loadMemberData<T>(url: string, signal?: AbortSignal): Promise<T> {
  const startedIn = generation;
  const res = await fetch(url, { cache: "no-store", signal });
  const json = await res.json();
  if (!json.success || !json.data) throw new Error(json.message || "Data belum bisa dimuat.");
  // A response that arrives after clearMemberData may belong to the member who just left
  if (startedIn === generation) lastData.set(url, json.data);
  return json.data as T;
}

/** Call after a change that other pages show too, and when the member leaves the portal. */
export function clearMemberData(): void {
  generation += 1;
  lastData.clear();
}
