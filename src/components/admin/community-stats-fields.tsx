"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SystemSettings } from "@/features/settings/types";

export type CommunityStats = Pick<
  SystemSettings,
  "foundedYear" | "riderCount" | "touringCount" | "showCommunityStats"
>;

const FIELDS = [
  { key: "foundedYear", label: "Tahun Berdiri", example: "2026" },
  { key: "riderCount", label: "Jumlah Rider", example: "20+" },
  { key: "touringCount", label: "Jumlah Touring", example: "8" },
] as const;

/** Inputs for the community numbers under the home page hero. Saving is up to the page that shows them. */
export function CommunityStatsFields({
  value,
  onChange,
}: {
  value: CommunityStats;
  onChange: (patch: Partial<CommunityStats>) => void;
}) {
  const id = React.useId();

  return (
    <div className="space-y-4">
      <label
        htmlFor={`${id}-show`}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-white"
      >
        <input
          type="checkbox"
          id={`${id}-show`}
          checked={value.showCommunityStats !== false}
          onChange={(e) => onChange({ showCommunityStats: e.target.checked })}
          className="h-4 w-4 rounded border-white/20 bg-charcoal text-red-600 focus:ring-red-500"
        />
        Tampilkan di beranda
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {FIELDS.map(({ key, label, example }) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={`${id}-${key}`} className="text-sm">
              {label}
            </Label>
            <Input
              id={`${id}-${key}`}
              value={value[key] || ""}
              onChange={(e) => onChange({ [key]: e.target.value })}
              placeholder={`Contoh: ${example}`}
              maxLength={12}
              className="text-sm bg-charcoal border-white/10"
            />
          </div>
        ))}
      </div>

      <p className="text-xs text-bone-muted">
        Angka yang dikosongkan tidak ditampilkan. Tahun berdiri juga dipakai di footer dan teks perkenalan beranda.
      </p>
    </div>
  );
}
