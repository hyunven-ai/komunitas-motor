"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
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
  ShieldCheck,
} from "lucide-react";
import { clearAdminData, loadAdminData } from "@/lib/admin-data";
import type { Permission } from "@/lib/permissions/matrix";
import { NoAccess } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

interface PendingCounts {
  applications: number;
  payments: number;
}

interface MenuData extends PendingCounts {
  permissions: Permission[];
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: keyof PendingCounts;
  /** Any one of these opens the page. Everyone in the panel sees an entry without it. */
  needs?: Permission[];
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    group: "Utama",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { href: "/admin/applications", needs: ["approve_applications"], label: "Review Pendaftaran", icon: UserCheck, badgeKey: "applications" },
      { href: "/admin/applications/history", needs: ["approve_applications"], label: "Riwayat Pendaftaran", icon: History },
      { href: "/admin/members", needs: ["manage_members"], label: "Database Anggota", icon: Users },
    ],
  },
  {
    group: "Operasional",
    items: [
      { href: "/admin/events", needs: ["manage_events", "checkin_attendance"], label: "Manajemen Event", icon: Calendar },
      { href: "/admin/finance", needs: ["view_financial_reports"], label: "Kas & Keuangan", icon: Wallet, badgeKey: "payments" },
      { href: "/admin/sponsors", needs: ["manage_sponsors"], label: "Sponsorship & Partner", icon: Handshake },
      { href: "/admin/organization", needs: ["manage_positions"], label: "Visi, Misi & SOP", icon: Compass },
      { href: "/admin/committee", needs: ["manage_positions"], label: "Dewan Pengurus", icon: Award },
    ],
  },
  {
    group: "Konten dan komunitas",
    items: [
      { href: "/admin/sliders", needs: ["publish_news"], label: "Pengaturan Slider", icon: SlidersHorizontal },
      { href: "/admin/announcements", needs: ["publish_news"], label: "Pengumuman Pengurus", icon: Megaphone },
      { href: "/admin/news", needs: ["publish_news"], label: "Berita & Konten", icon: Newspaper },
      { href: "/admin/gallery", needs: ["manage_gallery"], label: "Dokumentasi Galeri", icon: ImageIcon },
      { href: "/admin/forum", needs: ["moderate_forum"], label: "Moderasi Forum", icon: MessageSquare },
      { href: "/admin/chat", needs: ["moderate_chat"], label: "Community Chat", icon: MessagesSquare },
    ],
  },
  {
    group: "Sistem",
    items: [
      { href: "/admin/seo", needs: ["manage_settings"], label: "SEO & Brand Authority", icon: Globe },
      { href: "/admin/access", needs: ["assign_roles"], label: "Hak Akses", icon: ShieldCheck },
      { href: "/admin/audit-logs", needs: ["view_audit_logs"], label: "Audit Log Sistem", icon: ScrollText },
      { href: "/admin/settings", needs: ["manage_settings", "manage_bank_accounts"], label: "Pengaturan Portal", icon: Settings },
    ],
  },
];

/** The menu entry for the current page; sub-pages match their closest parent. */
function findActiveHref(pathname: string) {
  return ADMIN_NAV_GROUPS.flatMap((group) => group.items.map((item) => item.href))
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
}

/** Scrolls the menu, not the page, so the open page is always visible in a long menu */
function showInMenu(link: HTMLAnchorElement | null) {
  const menu = link?.closest("nav");
  if (!link || !menu) return;
  const hidden = link.getBoundingClientRect().bottom - menu.getBoundingClientRect().bottom;
  if (hidden > 0) menu.scrollTop += hidden + 8;
}

export default function AdminPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);
  const [pending, setPending] = React.useState<PendingCounts>({ applications: 0, payments: 0 });
  // Unknown until the first answer; the endpoints check the access themselves
  const [permissions, setPermissions] = React.useState<Permission[] | null>(null);
  const [searchQuery, setSearchQuery] = React.useState("");

  React.useEffect(() => {
    // Nobody is signed in yet on the login page
    if (pathname === "/admin/login") return;

    async function loadPending() {
      try {
        const json = await loadAdminData<MenuData>("/api/admin/pending-counts");
        if (!json.success || !json.data) return;
        setPending(json.data);
        setPermissions(json.data.permissions);
      } catch {
        // The menu works without the numbers
      }
    }

    loadPending();
    window.addEventListener("application-status-changed", loadPending);
    window.addEventListener("finance-status-changed", loadPending);
    return () => {
      window.removeEventListener("application-status-changed", loadPending);
      window.removeEventListener("finance-status-changed", loadPending);
    };
  }, [pathname]);

  const handleLogout = async () => {
    clearAdminData();
    const isMock =
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL.includes("mock-project");

    try {
      if (!isMock) {
        const { createClient } = await import("@/lib/supabase/client");
        await createClient().auth.signOut();
      }
    } catch (err) {
      console.error("Gagal keluar:", err);
    }
    router.push("/admin/login");
  };

  const activeHref = findActiveHref(pathname);
  const mayOpen = (item: NavItem) =>
    !item.needs || !permissions || item.needs.some((permission) => permissions.includes(permission));
  const activeItem = ADMIN_NAV_GROUPS.flatMap((group) => group.items).find((item) => item.href === activeHref);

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

  const renderMenu = (query: string, onNavigate?: () => void) =>
    ADMIN_NAV_GROUPS.map((group) => {
      const items = group.items.filter((item) => mayOpen(item) && item.label.toLowerCase().includes(query.trim().toLowerCase()));
      if (items.length === 0) return null;

      return (
        <div key={group.group}>
          <p className="px-3 pb-1 text-xs text-neutral-500">{group.group}</p>
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = item.href === activeHref;
            const count = item.badgeKey ? pending[item.badgeKey] : 0;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={isActive ? "page" : undefined}
                ref={isActive ? showInMenu : undefined}
                className={cn(
                  "group flex min-h-11 items-center gap-3 rounded-md px-3 text-sm transition-colors lg:min-h-9",
                  isActive
                    ? "bg-white/[0.06] font-semibold text-white"
                    : "text-neutral-400 hover:bg-white/[0.04] hover:text-white"
                )}
              >
                <Icon
                  className={cn("h-4 w-4 shrink-0", isActive ? "text-red-500" : "text-neutral-500 group-hover:text-neutral-300")}
                />
                <span className="flex-1">{item.label}</span>
                {count > 0 && (
                  <span className="font-semibold tabular-nums text-amber-300">
                    {count}
                    <span className="sr-only"> menunggu</span>
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      );
    });

  const footerLink =
    "flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-sm text-neutral-400 transition-colors hover:bg-white/[0.04] hover:text-white lg:min-h-9";
  const menuFooter = (
    <div className="border-t border-white/10 p-3">
      <Link href="/member" className={footerLink}>
        <Users className="h-4 w-4 text-neutral-500" />
        Portal anggota
      </Link>
      <Link href="/" target="_blank" className={footerLink}>
        <ExternalLink className="h-4 w-4 text-neutral-500" />
        Situs publik
      </Link>
      <button type="button" onClick={handleLogout} className={footerLink}>
        <LogOut className="h-4 w-4 text-neutral-500" />
        Keluar
      </button>
    </div>
  );
  const brand = (
    <div className="flex items-center gap-3">
      <Image src="/icon.png" alt="" width={32} height={32} className="h-8 w-8 object-contain" />
      <div className="leading-tight">
        <p className="text-sm font-bold text-white">Borneo Brotherhood</p>
        <p className="text-xs text-neutral-400">Panel pengurus</p>
      </div>
    </div>
  );

  return (
    <div className="admin-portal-theme relative [color-scheme:dark] flex min-h-screen bg-[#0b0d14] text-[#f1f5f9] selection:bg-red-600 selection:text-white">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 shrink-0 flex-col border-r border-white/10 bg-[#0e111b] lg:flex">
        <div className="flex h-16 shrink-0 items-center border-b border-white/10 px-5">{brand}</div>
        <div className="relative px-3 pt-4">
          <Search aria-hidden="true" className="pointer-events-none absolute left-6 top-7 h-4 w-4 text-neutral-500" />
          <input
            type="text"
            placeholder="Cari menu"
            aria-label="Cari menu"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-10 w-full rounded-md border border-white/10 pl-9 pr-3 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
          />
        </div>
        <nav aria-label="Menu admin" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {renderMenu(searchQuery)}
        </nav>
        {menuFooter}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="flex h-16 items-center gap-3 border-b border-white/10 bg-[#0e111b] px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Buka menu"
            aria-expanded={mobileSidebarOpen}
            className="-ml-2 inline-flex h-11 w-11 items-center justify-center rounded-md text-neutral-300 hover:bg-white/5 hover:text-white lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="truncate text-base font-bold text-white">{currentTitle}</h1>
        </header>

        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-black/80" onClick={() => setMobileSidebarOpen(false)} />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-white/10 bg-[#0e111b]"
            >
              <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 pl-5 pr-2">
                {brand}
                <button
                  type="button"
                  aria-label="Tutup menu"
                  autoFocus
                  onClick={() => setMobileSidebarOpen(false)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-md text-neutral-400 hover:bg-white/5 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav aria-label="Menu admin" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
                {renderMenu("", () => setMobileSidebarOpen(false))}
              </nav>
              {menuFooter}
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">{activeItem && !mayOpen(activeItem) ? <NoAccess /> : children}</div>
        </main>
      </div>
    </div>
  );
}
