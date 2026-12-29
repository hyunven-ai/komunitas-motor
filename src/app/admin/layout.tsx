"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Shield,
  LayoutDashboard,
  Users,
  UserCheck,
  Calendar,
  Wallet,
  MessageSquare,
  Newspaper,
  Image as ImageIcon,
  ScrollText,
  Settings,
  LogOut,
  Menu,
  X,
  Compass,
  Award,
  History,
  Megaphone,
  Search,
  SlidersHorizontal,
  ExternalLink,
  Handshake,
  Globe,
  MessagesSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: "apps" | "finance";
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    group: "UTAMA",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { href: "/admin/applications", label: "Review Pendaftaran", icon: UserCheck, badgeKey: "apps" },
      { href: "/admin/applications/history", label: "Riwayat Pendaftaran", icon: History },
      { href: "/admin/members", label: "Database Anggota", icon: Users },
    ],
  },
  {
    group: "OPERASIONAL",
    items: [
      { href: "/admin/events", label: "Manajemen Event", icon: Calendar },
      { href: "/admin/finance", label: "Kas & Keuangan", icon: Wallet, badgeKey: "finance" },
      { href: "/admin/sponsors", label: "Sponsorship & Partner", icon: Handshake },
      { href: "/admin/organization", label: "Visi, Misi & SOP", icon: Compass },
      { href: "/admin/committee", label: "Dewan Pengurus", icon: Award },
    ],
  },
  {
    group: "KONTEN & KOMUNITAS",
    items: [
      { href: "/admin/sliders", label: "Pengaturan Slider", icon: SlidersHorizontal },
      { href: "/admin/announcements", label: "Pengumuman Pengurus", icon: Megaphone },
      { href: "/admin/news", label: "Berita & Konten", icon: Newspaper },
      { href: "/admin/gallery", label: "Dokumentasi Galeri", icon: ImageIcon },
      { href: "/admin/forum", label: "Moderasi Forum", icon: MessageSquare },
      { href: "/admin/chat", label: "Community Chat", icon: MessagesSquare },
    ],
  },
  {
    group: "SISTEM",
    items: [
      { href: "/admin/seo", label: "SEO & Brand Authority", icon: Globe },
      { href: "/admin/audit-logs", label: "Audit Log Sistem", icon: ScrollText },
      { href: "/admin/settings", label: "Pengaturan Portal", icon: Settings },
    ],
  },
];

/** The menu entry for the current page; sub-pages match their closest parent. */
function findActiveHref(pathname: string) {
  return ADMIN_NAV_GROUPS.flatMap((group) => group.items.map((item) => item.href))
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
}

export default function AdminPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);
  const [pendingCount, setPendingCount] = React.useState<number>(0);
  const [pendingFinanceCount, setPendingFinanceCount] = React.useState<number>(0);
  const [searchQuery, setSearchQuery] = React.useState("");

  React.useEffect(() => {
    // Nobody is signed in yet on the login page
    if (pathname === "/admin/login") return;

    async function loadPendingCount() {
      try {
        const res = await fetch("/api/admin/applications?scope=pending");
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setPendingCount(json.data.length);
        }
      } catch {
        // ignore
      }
    }

    async function loadPendingFinance() {
      try {
        const res = await fetch("/api/admin/finance");
        const json = await res.json();
        if (json.success && json.data?.stats) {
          setPendingFinanceCount(json.data.stats.pendingCount || 0);
        }
      } catch {
        // ignore
      }
    }

    loadPendingCount();
    loadPendingFinance();

    const handleAppStatus = () => loadPendingCount();
    const handleFinanceStatus = () => loadPendingFinance();

    window.addEventListener("application-status-changed", handleAppStatus);
    window.addEventListener("finance-status-changed", handleFinanceStatus);

    return () => {
      window.removeEventListener("application-status-changed", handleAppStatus);
      window.removeEventListener("finance-status-changed", handleFinanceStatus);
    };
  }, [pathname]);

  const handleLogout = async () => {
    const isMock =
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL.includes("mock-project");

    if (isMock) {
      router.push("/admin/login");
      return;
    }

    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/admin/login");
    } catch {
      router.push("/admin/login");
    }
  };

  const activeHref = findActiveHref(pathname);

  React.useEffect(() => {
    if (!mobileSidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileSidebarOpen]);

  // Find active title for header
  const currentTitle = React.useMemo(() => {
    for (const group of ADMIN_NAV_GROUPS) {
      for (const item of group.items) {
        if (pathname === item.href) return item.label;
      }
    }
    if (pathname.startsWith("/admin/events")) return "Manajemen Event";
    if (pathname.startsWith("/admin/applications")) return "Review Pendaftaran";
    if (pathname.startsWith("/admin/finance")) return "Kas & Keuangan";
    if (pathname.startsWith("/admin/seo")) return "SEO & Brand Authority";
    return "Dashboard";
  }, [pathname]);

  // Bypass sidebar layout if on admin login page
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  return (
    <div className="admin-portal-theme flex min-h-screen bg-[#0b0d14] text-[#f1f5f9] selection:bg-red-600 selection:text-white relative">
      {/* Subtle cosmic background glow in the top-right corner matching image */}
      <div className="pointer-events-none fixed top-0 right-0 w-[600px] h-[500px] bg-gradient-to-bl from-red-600/10 via-neutral-500/5 to-transparent blur-3xl z-0" />
      <div className="pointer-events-none fixed bottom-0 left-64 w-[450px] h-[450px] bg-gradient-to-tr from-red-950/15 via-transparent to-transparent blur-3xl z-0" />

      {/* DESKTOP SIDEBAR (MATCHING SCREENSHOT) */}
      <aside className="hidden lg:flex w-64 xl:w-72 flex-col shrink-0 border-r border-white/[0.07] bg-[#0e111b] relative z-20">
        {/* Brand / Workspace Switcher Header */}
        <div className="flex h-16 items-center justify-between border-b border-white/[0.07] px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#171b29] p-1 text-white shadow-inner">
              <Image
                src="/icon.png"
                alt="Borneo Brotherhood"
                width={28}
                height={28}
                className="h-full w-full object-contain"
              />
            </div>
            <div className="leading-tight">
              <span className="font-bold text-sm tracking-wide text-white flex items-center gap-1.5">
                Borneo Brotherhood <span className="text-xs px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30 font-mono">HQ</span>
              </span>
              <p className="text-xs text-slate-400 font-medium">Management Suite</p>
            </div>
          </div>
        </div>

        {/* Quick Search Bar */}
        <div className="px-4 pt-4 pb-2">
          <div className="relative flex items-center rounded-lg bg-[#141724] border border-white/[0.08] px-3 py-2 text-xs text-slate-400 focus-within:border-red-500/50 focus-within:ring-1 focus-within:ring-red-500/30 transition-all">
            <Search className="h-3.5 w-3.5 text-slate-500 mr-2 shrink-0" />
            <input
              type="text"
              placeholder="Cari menu..."
              aria-label="Cari menu"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none w-full"
            />
          </div>
        </div>

        {/* Categorized Navigation Menu */}
        <nav className="flex-1 space-y-4 px-3 py-2 overflow-y-auto">
          {ADMIN_NAV_GROUPS.map((group) => {
            const filteredItems = group.items.filter((item) =>
              item.label.toLowerCase().includes(searchQuery.toLowerCase())
            );

            if (filteredItems.length === 0) return null;

            return (
              <div key={group.group} className="space-y-1">
                <p className="px-3 text-xs font-bold uppercase tracking-wider text-slate-500 font-mono">
                  {group.group}
                </p>
                {filteredItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.href === activeHref;
                  const isAppBadge = item.badgeKey === "apps" && pendingCount > 0;
                  const isFinBadge = item.badgeKey === "finance" && pendingFinanceCount > 0;
                  const showBadge = isAppBadge || isFinBadge;
                  const badgeValue = isAppBadge ? pendingCount : pendingFinanceCount;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      className={`group flex items-center justify-between rounded-lg px-3 py-2.5 text-xs font-medium transition-all duration-150 ${
                        isActive
                          ? "bg-[#1f1518] text-white font-semibold border border-red-500/40 shadow-[0_0_15px_rgba(220,38,38,0.22)]"
                          : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 transition-colors ${
                            isActive
                              ? "text-red-500 drop-shadow-[0_0_8px_rgba(220,38,38,0.5)]"
                              : "text-slate-500 group-hover:text-slate-300"
                          }`}
                        />
                        <span>{item.label}</span>
                      </div>

                      {showBadge && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-bold font-mono transition-all ${
                            isActive
                              ? "bg-red-600 text-white shadow-sm"
                              : "bg-red-500/20 text-red-300 border border-red-500/30"
                          }`}
                        >
                          {badgeValue}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Bottom Card: Device Verification / KTA QR (Matching Screenshot) */}
        <div className="p-3 border-t border-white/[0.07] space-y-3">
          <div className="rounded-xl border border-white/[0.08] bg-[#131724] p-3.5 space-y-2.5">
            <div className="space-y-0.5">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Sesi Pengurus
              </span>
              <p className="text-xs text-slate-400 leading-relaxed">
                Portal manajemen operasional, verifikasi KTA, dan iuran komunitas.
              </p>
            </div>

            <div className="flex items-center gap-1.5 pt-0.5">
              <Link href="/member" className="flex-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs h-7 bg-[#171b29] border-white/10 text-slate-300 hover:text-white hover:bg-white/10"
                >
                  Portal Member
                </Button>
              </Link>
              <Link href="/" target="_blank">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 bg-[#171b29] border-white/10 text-slate-400 hover:text-white"
                  title="Buka Website Publik"
                  aria-label="Buka website publik"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>

          {/* Logout Action */}
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-between rounded-lg px-3 py-1.5 text-xs text-rose-400 hover:bg-rose-950/30 hover:text-rose-300 transition-colors"
          >
            <div className="flex items-center gap-2">
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar Sesi HQ</span>
            </div>
            
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex flex-1 flex-col overflow-hidden relative z-10">
        {/* TOPBAR (MATCHING SCREENSHOT) */}
        <header className="flex h-16 items-center justify-between border-b border-white/[0.07] bg-[#0e111b]/80 px-4 sm:px-6 backdrop-blur-md">
          {/* Mobile Menu Trigger & Title */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Buka menu"
              aria-expanded={mobileSidebarOpen}
              className="lg:hidden p-2.5 text-slate-400 hover:text-white rounded-lg border border-white/10 bg-[#141724]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-white tracking-tight">
              {currentTitle}
            </h1>
          </div>

          {/* Right Controls: Theme Toggle with Beam, Notifications & Profile Chip */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Profile Chip (Matching Screenshot: Name + Avatar) */}
            <div className="flex items-center gap-2 pl-1 sm:pl-2 border-l border-white/[0.08]">
              <span className="hidden sm:inline-block text-xs font-semibold text-slate-200">
                Pengurus
              </span>
              <div className="h-8 w-8 rounded-full border border-red-500/40 bg-gradient-to-tr from-red-950 to-neutral-800 flex items-center justify-center text-xs font-bold text-white shadow-sm">
                HQ
              </div>
            </div>
          </div>
        </header>

        {/* MOBILE SIDEBAR MODAL */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="relative flex w-72 flex-col bg-[#0e111b] p-5 text-white shadow-2xl z-10 border-r border-white/10">
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <span className="font-bold text-sm tracking-wide text-white flex items-center gap-2">
                  <Image
                    src="/icon.png"
                    alt="Borneo Brotherhood"
                    width={20}
                    height={20}
                    className="h-5 w-5 object-contain"
                  />
                  Borneo Brotherhood HQ
                </span>
                <button
                  type="button"
                  aria-label="Tutup menu"
                  autoFocus
                  onClick={() => setMobileSidebarOpen(false)}
                  className="text-slate-400 hover:text-white p-2.5 rounded hover:bg-white/5"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="flex-1 space-y-4 py-4 overflow-y-auto">
                {ADMIN_NAV_GROUPS.map((group) => (
                  <div key={group.group} className="space-y-1">
                    <p className="px-2 text-xs font-bold uppercase tracking-wider text-slate-500 font-mono">
                      {group.group}
                    </p>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = item.href === activeHref;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileSidebarOpen(false)}
                          aria-current={isActive ? "page" : undefined}
                          className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium ${
                            isActive
                              ? "bg-[#1f1518] text-white font-semibold border border-red-500/40"
                              : "text-slate-400 hover:bg-white/[0.04]"
                          }`}
                        >
                          <Icon className={`h-4 w-4 ${isActive ? "text-red-500" : "text-slate-500"}`} />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </nav>

              <div className="border-t border-white/10 pt-4 space-y-2">
                <button
                  onClick={handleLogout}
                  className="w-full rounded-lg bg-rose-950/40 border border-rose-800/40 py-3 text-sm text-rose-300 font-semibold"
                >
                  Keluar Sesi Admin
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MAIN BODY SCROLL */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
