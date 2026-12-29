import { PublicNavbar } from "@/components/layout/public-navbar";
import { PublicFooter } from "@/components/layout/public-footer";
import { RouteProgressBar } from "@/components/layout/route-progress-bar";
import { getSystemSettings } from "@/features/settings/queries";

export const dynamic = "force-dynamic";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { siteName, basecampAddress, hotlinePhone, secretariatEmail } = await getSystemSettings();
  // The navbar runs in the browser, so only public fields may be passed on
  const settings = { siteName, basecampAddress, hotlinePhone, secretariatEmail };

  return (
    <div className="flex min-h-screen flex-col bg-charcoal text-bone">
      <RouteProgressBar />
      <PublicNavbar settings={settings} />
      <main className="flex-1 w-full min-h-[calc(100vh-80px)]">{children}</main>
      <PublicFooter settings={settings} />
    </div>
  );
}
