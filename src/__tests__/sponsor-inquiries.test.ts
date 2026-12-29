import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadListRecord, saveListRecord } from "@/features/sponsors/list-store";
import { membershipApplicationSchema } from "@/features/membership/schemas";

type Result = { data?: unknown; error?: { message: string } | null };

/** Minimal chainable Supabase stand-in: each table answers with the given result */
function fakeClient(results: Record<string, Result>, insert = vi.fn()) {
  const from = (table: string) => {
    const result = { data: null, error: null, ...results[table] };
    const chain: Record<string, unknown> = {
      then: (resolve: (r: Result) => unknown) => Promise.resolve(result).then(resolve),
    };
    for (const m of ["select", "eq", "order", "limit", "maybeSingle", "update"]) chain[m] = () => chain;
    chain.insert = (row: unknown) => {
      insert(row);
      return Promise.resolve({ error: results.insert?.error ?? null });
    };
    return chain;
  };
  return { from } as unknown as SupabaseClient;
}

describe("sponsor list store", () => {
  it("throws when the read fails instead of reporting an empty list", async () => {
    const client = fakeClient({ announcements: { error: { message: "down" } } });
    await expect(loadListRecord(client, "__SPONSORS_DATA__")).rejects.toThrow("down");
  });

  it("reports a missing row as not stored yet", async () => {
    expect(await loadListRecord(fakeClient({}), "__SPONSORS_DATA__")).toEqual({ rowId: null, items: null });
  });

  it("throws when an update changes no row", async () => {
    const client = fakeClient({ announcements: { data: [] } });
    await expect(saveListRecord(client, "__SPONSORS_DATA__", "row-1", [])).rejects.toThrow("tidak tersimpan");
  });

  it("creates the first row with the required author", async () => {
    const insert = vi.fn();
    await saveListRecord(fakeClient({ profiles: { data: { id: "p1" } } }, insert), "__SPONSORS_DATA__", null, []);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ author_id: "p1" }));
  });

  it("throws when the insert is rejected", async () => {
    const client = fakeClient({
      profiles: { data: { id: "p1" } },
      insert: { error: { message: "denied" } },
    });
    await expect(saveListRecord(client, "__SPONSORS_DATA__", null, [])).rejects.toThrow("denied");
  });
});

describe("membership phone numbers", () => {
  it("accepts numbers filled in by the browser with spaces and dashes", () => {
    const phone = membershipApplicationSchema.shape.phoneNumber;
    expect(phone.parse("+62 899-9435-054")).toBe("+628999435054");
    expect(phone.safeParse("0899abc4350").success).toBe(false);
  });
});
