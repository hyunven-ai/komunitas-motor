import * as React from "react";
import { AlertCircle, Info } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Shown instead of an empty state when data could not be loaded. */
export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-red-500/40 bg-red-950/40 p-4 text-sm text-red-200"
    >
      <AlertCircle className="h-5 w-5 shrink-0 text-red-400" />
      <span className="flex-1">Gagal memuat {what}. Periksa koneksi internet Anda, lalu coba lagi.</span>
      <Button type="button" size="sm" variant="outline" onClick={onRetry}>
        Coba Lagi
      </Button>
    </div>
  );
}

/** Marks a page or section that is not connected to real data yet. */
export function NotConnectedNotice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-950/30 p-4 text-sm text-amber-100">
      <Info className="h-5 w-5 shrink-0 text-amber-400" />
      <p>{children}</p>
    </div>
  );
}
