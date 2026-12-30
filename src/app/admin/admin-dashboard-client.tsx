"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { LoadError } from "@/components/ui/notice";
import { buttonClass } from "@/components/admin/ui";
import { DateBlock, Placeholder, Section } from "@/components/member/page-parts";
import type { AdminDashboard, AdminDashboardEvent } from "@/features/dashboard/admin-summary";
import { lastAdminData, loadAdminData } from "@/lib/admin-data";
import { formatRelativeTime } from "@/lib/dates";
import { cn, formatRupiah } from "@/lib/utils";

const DASHBOARD_URL = "/api/admin/dashboard";

const NOTHING_LOADED: AdminDashboard = {
  activeMembers: null,
  applications: null,
  pendingPayments: null,
  cash: null,
  canCreateEvents: false,
  canPublish: false,
  events: null,
  announcements: null,
};

function SummaryItem({
  href,
  label,
  value,
  highlight = false,
}: {
  href: string;
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <Link
      href={href}
      className="group flex min-h-14 items-center gap-3 xl:flex-1 xl:flex-col xl:items-start xl:justify-center xl:gap-1 xl:px-6 xl:py-5 xl:first:pl-0"
    >
      <span className="flex-1 text-sm text-neutral-400 xl:flex-none">{label}</span>
      <span
        className={cn(
          "text-base font-semibold tabular-nums underline-offset-4 group-hover:underline xl:text-xl",
          highlight ? "text-amber-300" : "text-white"
        )}
      >
        {value}
      </span>
      <ChevronRight aria-hidden="true" className="h-4 w-4 text-neutral-500 xl:hidden" />
    </Link>
  );
}

function EventRow({ event }: { event: AdminDashboardEvent }) {
  const isFull = event.capacity > 0 && event.registered >= event.capacity;
  const filled = event.capacity > 0 ? Math.min(100, (event.registered / event.capacity) * 100) : 0;

  return (
    <li className="flex gap-5 py-6 sm:gap-8">
      <DateBlock value={event.startTime} />
      <div className="min-w-0 flex-1">
        <h4 className="text-lg font-semibold leading-snug text-white">{event.title}</h4>
        <p className="mt-1 text-sm text-neutral-400">
          {[event.locationName, event.fee > 0 ? formatRupiah(event.fee) : "Gratis"].filter(Boolean).join(", ")}
        </p>
        <div aria-hidden="true" className="mt-4 h-1 max-w-md bg-white/10">
          <div className={cn("h-full", isFull ? "bg-amber-300" : "bg-white")} style={{ width: `${filled}%` }} />
        </div>
        <p className={cn("mt-2 text-sm", isFull ? "text-amber-300" : "text-neutral-400")}>
          {event.registered} dari {event.capacity} tempat terisi{isFull && ", kuota penuh"}
        </p>
      </div>
    </li>
  );
}

function ListState({ loading, failed, empty }: { loading: boolean; failed: boolean; empty: string }) {
  if (loading) {
    return (
      <div className="space-y-3 py-5">
        <Placeholder className="h-5 w-3/4" />
        <Placeholder className="h-4 w-1/2" />
      </div>
    );
  }
  return <p className="py-5 text-sm text-neutral-400">{failed ? "Data belum bisa ditampilkan." : empty}</p>;
}

export function AdminDashboardClient() {
  const [dashboard, setDashboard] = React.useState<AdminDashboard | null>(
    () => lastAdminData<AdminDashboard>(DASHBOARD_URL) ?? null
  );
  const [loading, setLoading] = React.useState(!dashboard);
  const [reloadKey, setReloadKey] = React.useState(0);

  React.useEffect(() => {
    let ignore = false;
    async function load() {
      let data: AdminDashboard | null = null;
      try {
        const json = await loadAdminData<AdminDashboard>(DASHBOARD_URL);
        data = json.success && json.data ? json.data : null;
      } catch (err) {
        console.error("Gagal memuat dashboard admin:", err);
      }
      if (ignore) return;
      setDashboard(data);
      setLoading(false);
    }
    load();
    return () => {
      ignore = true;
    };
  }, [reloadKey]);

  const retry = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  // A part is left out when this person has no access to it, and null when it failed to load
  const { activeMembers, applications, pendingPayments, cash, events, announcements } = dashboard ?? NOTHING_LOADED;
  const failed =
    !loading && [activeMembers, applications, pendingPayments, cash, events, announcements].some((part) => part === null);
  const show = (value: string | null | undefined) => (loading ? "..." : value ?? "Gagal dimuat");

  return (
    <div className="space-y-10 text-neutral-200">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-3xl font-bold uppercase leading-tight tracking-tight text-white sm:text-4xl">
            Ringkasan komunitas
          </h2>
          <p className="mt-2 text-sm text-neutral-400">Yang perlu diurus hari ini dan agenda terdekat.</p>
        </div>
        {dashboard?.canCreateEvents && (
          <Link href="/admin/events/new" className={buttonClass("default", "default", "w-full sm:w-auto")}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            Buat event
          </Link>
        )}
      </div>

      {failed && <LoadError what="sebagian data dashboard" onRetry={retry} />}

      <nav
        aria-label="Ringkasan"
        aria-busy={loading}
        className="flex flex-col divide-y divide-white/10 border-y empty:hidden border-white/10 xl:flex-row xl:divide-x xl:divide-y-0"
      >
        {applications !== undefined && (
          <SummaryItem
            href="/admin/applications"
            label="Pendaftaran menunggu"
            value={show(applications && (applications.waiting > 0 ? `${applications.waiting} berkas` : "Tidak ada"))}
            highlight={!!applications && applications.waiting > 0}
          />
        )}
        {pendingPayments !== undefined && (
          <SummaryItem
            href="/admin/finance"
            label="Bukti bayar menunggu"
            value={show(pendingPayments == null ? null : pendingPayments > 0 ? `${pendingPayments} bukti` : "Tidak ada")}
            highlight={!!pendingPayments}
          />
        )}
        {activeMembers !== undefined && (
          <SummaryItem
            href="/admin/members"
            label="Anggota aktif"
            value={show(activeMembers == null ? null : `${activeMembers} orang`)}
          />
        )}
        {cash !== undefined && (
          <SummaryItem
            href="/admin/finance/transactions"
            label="Saldo kas"
            value={show(cash && formatRupiah(cash.balance))}
          />
        )}
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-5 lg:gap-x-14">
        <div className="space-y-10 lg:col-span-3">
          {applications !== undefined && (
            <Section title="Pendaftaran terbaru" href="/admin/applications" linkLabel="Periksa berkas">
              {applications?.latest.length ? (
                <ul className="divide-y divide-white/10">
                  {applications.latest.map((item) => (
                    <li key={item.id} className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                      <div className="min-w-0">
                        <p className="font-semibold text-white">{item.fullName}</p>
                        <p className="mt-1 text-sm text-neutral-400">
                          {[item.city, item.motorcycle, item.plate].filter(Boolean).join(", ")}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm text-neutral-400">{formatRelativeTime(item.createdAt)}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <ListState loading={loading} failed={!applications} empty="Semua berkas pendaftaran sudah ditinjau." />
              )}
            </Section>
          )}

          <Section title="Event terdekat" href={dashboard?.canCreateEvents ? "/admin/events" : undefined} linkLabel="Semua event">
            {events?.length ? (
              <ul className="divide-y divide-white/10">
                {events.map((event) => (
                  <EventRow key={event.id} event={event} />
                ))}
              </ul>
            ) : (
              <ListState loading={loading} failed={!events} empty="Belum ada event mendatang yang diterbitkan." />
            )}
          </Section>
        </div>

        <div className="space-y-10 lg:col-span-2">
          {cash !== undefined && (
            <Section title="Kas komunitas" href="/admin/finance/transactions" linkLabel="Buku kas">
              <dl className="divide-y divide-white/10 text-sm">
                {[
                  { label: "Total pemasukan", value: cash?.income },
                  { label: "Total pengeluaran", value: cash?.expense },
                  { label: "Saldo", value: cash?.balance },
                ].map((row) => (
                  <div key={row.label} className="flex min-h-12 items-center justify-between gap-4">
                    <dt className="text-neutral-400">{row.label}</dt>
                    <dd className="font-semibold tabular-nums text-white">
                      {show(row.value === undefined ? null : formatRupiah(row.value))}
                    </dd>
                  </div>
                ))}
              </dl>
            </Section>
          )}

          <Section title="Pengumuman terbaru" href={dashboard?.canPublish ? "/admin/announcements" : undefined} linkLabel="Kelola">
            {announcements?.length ? (
              <ul className="divide-y divide-white/10">
                {announcements.map((item) => (
                  <li key={item.id} className="py-4">
                    <p className="font-semibold text-white">{item.title}</p>
                    <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-neutral-300">{item.content}</p>
                    <p className="mt-2 text-sm text-neutral-400">
                      {item.division}, {formatRelativeTime(item.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <ListState loading={loading} failed={!announcements} empty="Belum ada pengumuman." />
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
