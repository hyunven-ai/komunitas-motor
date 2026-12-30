import { getHeroSlides } from "@/features/sliders/queries";
import { getSystemSettings } from "@/features/settings/queries";
import { SliderManagerClient } from "./slider-manager-client";

export const dynamic = "force-dynamic";

export default async function AdminSlidersPage() {
  const [slides, settings] = await Promise.all([
    getHeroSlides(),
    getSystemSettings(),
  ]);
  // Everything passed to a client component reaches the browser, and the settings hold secret keys
  const { foundedYear, riderCount, touringCount, showCommunityStats } = settings;

  return (
    <div className="space-y-6">
      <SliderManagerClient initialSlides={slides} initialSettings={{ foundedYear, riderCount, touringCount, showCommunityStats }} />
    </div>
  );
}
