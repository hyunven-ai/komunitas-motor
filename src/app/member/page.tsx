"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, Phone, QrCode } from "lucide-react";
import { useMember } from "@/context/member-context";
import { LoadError } from "@/components/ui/notice";
import { cn, formatRupiah } from "@/lib/utils";
import type { DashboardEvent, MemberDashboard } from "@/features/dashboard/summary";

const DEFAULT_WHATSAPP = "628999435054";

const MEMBER_STATUS_LABELS: Record<string, string> = {
  active: "Anggota aktif",
  honorary: "Anggota kehormatan",
  inactive: "Tidak aktif",
  suspended: "Ditangguhkan",
};

const primaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-red-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-red-700";
const secondaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-white/20 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/5";

function formatRelativeTime(dateStr: string) {
  const mins = Math.floor(Math.max(0, Date.now() - new Date(dateStr).getTime()) / 60000);
  if (mins < 1) return "Baru saja";
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return new Date(dateStr).toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
  });
}

function getTimeOfDayGreeting() {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return "Selamat pagi";
  if (hour >= 11 && hour < 15) return "Selamat siang";
  if (hour >= 15 && hour < 18) return "Selamat sore";
  return "Selamat malam";
}

function Placeholder({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("block rounded bg-white/[0.07]", className)} />;
}

function Section({
  title,
  href,
  linkLabel,
  children,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex min-h-11 items-center justify-between gap-4 border-b border-white/15">
        <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-white">{title}</h2>
        {href && (
          <Link
            href={href}
            className="inline-flex min-h-11 shrink-0 items-center text-sm text-neutral-400 underline-offset-4 hover:text-white hover:underline"
          >
            {linkLabel}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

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
      className="group flex min-h-14 items-center gap-3 md:flex-1 md:flex-col md:items-start md:justify-center md:gap-1 md:px-6 md:py-5 md:first:pl-0"
    >
      <span className="flex-1 text-sm text-neutral-400 md:flex-none">{label}</span>
      <span
        className={cn(
          "text-base font-semibold group-hover:underline underline-offset-4 md:text-xl",
          highlight ? "text-amber-300" : "text-white"
        )}
      >
        {value}
      </span>
      <ChevronRight aria-hidden="true" className="h-4 w-4 text-neutral-500 md:hidden" />
    </Link>
  );
}

const EVENT_NOTES: Partial<Record<NonNullable<DashboardEvent["invoiceStatus"]>, string>> = {
  paid: "Iuran lunas",
  submitted: "Bukti bayar sedang diperiksa",
  unpaid: "Iuran belum dibayar",
  rejected: "Bukti bayar ditolak, kirim ulang",
};

function NextTouring({ event }: { event: DashboardEvent }) {
  const date = new Date(event.startTime);
  const part = (options: Intl.DateTimeFormatOptions) =>
    date.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", ...options });
  const mustPay = !event.isCancelled && (event.invoiceStatus === "unpaid" || event.invoiceStatus === "rejected");
  const note = event.isCancelled
    ? "Touring ini dibatalkan"
    : (event.invoiceStatus && EVENT_NOTES[event.invoiceStatus]) || "Anda sudah terdaftar";

  return (
    <div className="flex gap-5 py-6 sm:gap-8">
      <p className="w-14 shrink-0 text-center sm:w-20">
        <span className="block font-display text-5xl font-bold leading-none text-white sm:text-7xl">
          {part({ day: "numeric" })}
        </span>
        <span className="mt-2 block font-display text-sm uppercase tracking-wide text-red-500 sm:text-base">
          {part({ month: "short" })}
        </span>
      </p>
      <div className="min-w-0 flex-1">
        <h3 className="text-lg font-semibold leading-snug text-white sm:text-xl">{event.title}</h3>
        <p className="mt-1 text-sm text-neutral-400">
          {[part({ weekday: "long" }), event.locationName].filter(Boolean).join(", ")}
        </p>
        <p className={cn("mt-1 text-sm", mustPay || event.isCancelled ? "text-amber-300" : "text-neutral-400")}>
          {note}
          {event.fee > 0 && !event.isCancelled && ` (${formatRupiah(event.fee)})`}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          {mustPay && event.invoiceId && (
            <Link href={`/member/payments/${event.invoiceId}`} className={primaryButton}>
              Bayar iuran
            </Link>
          )}
          <Link href={`/member/events/${event.id}`} className={secondaryButton}>
            {event.isCancelled ? "Lihat detail" : "Tiket dan QR"}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function MemberDashboardPage() {
  const { member, loading: memberLoading } = useMember();
  const [dashboard, setDashboard] = React.useState<MemberDashboard | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [reloadKey, setReloadKey] = React.useState(0);

  React.useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/member/dashboard", { cache: "no-store", signal: controller.signal });
        const json = await res.json();
        setDashboard(json.success ? json.data : null);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error("Gagal memuat dashboard:", err);
        setDashboard(null);
      }
      setLoading(false);
    }
    load();
    return () => controller.abort();
  }, [reloadKey]);

  const { touring = null, invoices = null, topics = null, announcements = null } = dashboard ?? {};
  const failed = !loading && (!touring || !invoices || !topics || !announcements);
  const summaryValue = (value: string | null) => (loading ? "..." : value ?? "Gagal dimuat");

  const isActiveMember = member?.status === "active" || member?.status === "honorary";
  const name = member?.displayName || member?.fullName?.split(" ")[0];

  const emergencyText = encodeURIComponent(
    `Halo, saya ${member?.fullName || "anggota"}${
      member ? ` (No. KTA: ${member.memberNumber})` : ""
    }. Saya butuh bantuan darurat di jalan.`
  );

  return (
    <div className="space-y-10 text-neutral-200">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        {/* The time of day is only known in the browser, so the greeting waits for the profile */}
        <div className="min-w-0">
          <p className="min-h-10 truncate font-display text-2xl min-[400px]:text-3xl font-bold uppercase leading-10 tracking-tight text-white sm:min-h-12 sm:text-4xl sm:leading-[3rem]">
            {memberLoading ? "Halo, Bro" : `${getTimeOfDayGreeting()}, Bro${name ? ` ${name}` : ""}`}
          </p>
          <div className="mt-1 flex h-6 items-center text-sm text-neutral-400">
            {member ? (
              <p className="truncate">
                <span className="tabular-nums text-neutral-200">{member.memberNumber}</span>
                <span aria-hidden="true" className="mx-2 text-neutral-600">
                  /
                </span>
                <span className={isActiveMember ? undefined : "text-amber-300"}>
                  {MEMBER_STATUS_LABELS[member.status] || member.status}
                  {!isActiveMember && ", hubungi pengurus"}
                </span>
              </p>
            ) : memberLoading ? (
              <Placeholder className="h-4 w-48" />
            ) : (
              <p>Data keanggotaan belum bisa dimuat</p>
            )}
          </div>
        </div>
        <Link href="/member/card" className={cn(primaryButton, "min-h-12 w-full sm:w-auto")}>
          <QrCode aria-hidden="true" className="h-5 w-5" />
          Tampilkan QR KTA
        </Link>
      </div>

      {failed && <LoadError what="sebagian data dashboard" onRetry={() => setReloadKey((k) => k + 1)} />}

      <nav
        aria-label="Ringkasan"
        aria-busy={loading}
        className="flex flex-col divide-y divide-white/10 border-y border-white/10 md:flex-row md:divide-x md:divide-y-0"
      >
        <SummaryItem
          href="/member/events"
          label="Touring terdaftar"
          value={summaryValue(touring && (touring.count > 0 ? `${touring.count} agenda` : "Belum ada"))}
        />
        <SummaryItem
          href="/member/payments"
          label="Tagihan iuran"
          value={summaryValue(
            invoices &&
              (invoices.unpaid > 0
                ? `${invoices.unpaid} perlu dibayar`
                : invoices.submitted > 0
                  ? "Sedang diperiksa"
                  : "Tidak ada")
          )}
          highlight={!!invoices && invoices.unpaid > 0}
        />
        <SummaryItem href="/member/attendance" label="Riwayat presensi" value="Lihat" />
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-5 lg:grid-rows-[auto_1fr] lg:gap-x-14">
        <div className="lg:col-span-3">
          <Section title="Touring berikutnya" href="/member/events" linkLabel="Semua agenda">
            <div className="min-h-48">
              {loading ? (
                <div className="flex gap-5 py-6 sm:gap-8">
                  <Placeholder className="h-20 w-14 sm:h-24 sm:w-20" />
                  <div className="flex-1 space-y-3">
                    <Placeholder className="h-6 w-4/5" />
                    <Placeholder className="h-4 w-1/2" />
                    <Placeholder className="mt-5 h-11 w-36" />
                  </div>
                </div>
              ) : !touring ? (
                <p className="py-6 text-sm text-neutral-400">Agenda Anda belum bisa ditampilkan.</p>
              ) : touring.next ? (
                <NextTouring event={touring.next} />
              ) : (
                <div className="py-6">
                  <p className="text-lg font-semibold text-white">Anda belum terdaftar di touring mana pun.</p>
                  <p className="mt-1 max-w-md text-sm leading-relaxed text-neutral-400">
                    Lihat jadwal yang sedang dibuka, lalu daftar langsung dari halaman agenda.
                  </p>
                  <Link href="/member/events" className={cn(secondaryButton, "mt-5")}>
                    Lihat jadwal touring
                  </Link>
                </div>
              )}
            </div>
          </Section>
        </div>

        <div className="space-y-10 lg:col-span-2 lg:row-span-2">
          <Section title="Maklumat pengurus">
            {loading ? (
              <div className="space-y-3 py-5">
                <Placeholder className="h-5 w-3/4" />
                <Placeholder className="h-4 w-full" />
              </div>
            ) : !announcements ? (
              <p className="py-5 text-sm text-neutral-400">Maklumat belum bisa ditampilkan.</p>
            ) : announcements.length > 0 ? (
              <ul className="divide-y divide-white/10">
                {announcements.map((item) => (
                  <li key={item.id} className="py-4">
                    <p className="font-semibold text-white">
                      {(item.priority === "urgent" || item.badgeColor === "red") && (
                        <span className="text-red-400">Penting: </span>
                      )}
                      {item.title}
                    </p>
                    <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-neutral-300">{item.content}</p>
                    <p className="mt-2 text-sm text-neutral-400">
                      {item.division}, {formatRelativeTime(item.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-5 text-sm text-neutral-400">Belum ada maklumat baru.</p>
            )}
          </Section>

          <Section title="Darurat di jalan">
            <p className="py-4 text-sm leading-relaxed text-neutral-300">
              Motor mogok atau ada insiden? Hubungi basecamp lewat WhatsApp.
            </p>
            <a
              href={`https://wa.me/${dashboard?.adminWhatsApp || DEFAULT_WHATSAPP}?text=${emergencyText}`}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(secondaryButton, "w-full sm:w-auto")}
            >
              <Phone aria-hidden="true" className="h-4 w-4" />
              Hubungi basecamp
            </a>
          </Section>
        </div>

        <div className="lg:col-span-3">
          <Section title="Obrolan forum" href="/member/forum" linkLabel="Buka forum">
            {loading ? (
              <div className="space-y-3 py-5">
                <Placeholder className="h-5 w-3/4" />
                <Placeholder className="h-4 w-1/3" />
              </div>
            ) : !topics ? (
              <p className="py-5 text-sm text-neutral-400">Forum belum bisa ditampilkan.</p>
            ) : topics.length > 0 ? (
              <ul className="divide-y divide-white/10">
                {topics.map((topic) => (
                  <li key={topic.id}>
                    <Link href={`/member/forum/${topic.id}`} className="group block py-4">
                      <p className="line-clamp-2 font-semibold text-white underline-offset-4 group-hover:underline">
                        {topic.title}
                      </p>
                      <p className="mt-1 text-sm text-neutral-400">
                        {topic.author}, {formatRelativeTime(topic.createdAt)}
                        {topic.replies > 0 && `, ${topic.replies} balasan`}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-5 text-sm text-neutral-400">Belum ada obrolan. Mulai topik pertama di forum.</p>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
