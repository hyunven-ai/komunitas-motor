import { ListPlaceholder, Placeholder } from "@/components/member/page-parts";

/** Shown at once when a menu entry is opened, so a click never looks ignored. */
export default function AdminLoading() {
  return (
    <div className="space-y-6">
      <Placeholder className="h-10 w-72 max-w-full" />
      <ListPlaceholder label="Memuat halaman..." rows={4} />
    </div>
  );
}
