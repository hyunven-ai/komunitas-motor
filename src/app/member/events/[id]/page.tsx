import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BackLink,
  PageHeader,
  Section,
  StatusText,
  primaryButton,
  secondaryButton,
  type Tone,
} from "@/components/member/page-parts";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { formatDate, formatRupiah } from "@/lib/utils";
import { isEventPast } from "@/lib/event-schedule";
import { getSystemSettings } from "@/features/settings/queries";

export const metadata = {
  title: "Detail Keikutsertaan Event — Portal Member",
};

export default async function MemberEventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const adminSupabase = createAdminClient();
  const supabase = await createServerSupabase();

  // 1. Fetch Event
  const { data: event, error: eventErr } = await adminSupabase
    .from("events")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (eventErr || !event || event.status === "draft") {
    notFound();
  }

  const settings = await getSystemSettings();
  const category = event.description?.match(/<!--CATEGORY:([\s\S]*?)-->/)?.[1]?.trim();
  const description = (event.description || "").replace(/<!--[\s\S]*?-->/g, "").trim();

  // 2. Fetch User & Member
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let member = null;
  let registration = null;
  let invoice = null;

  if (user) {
    const { data: memData } = await adminSupabase
      .from("members")
      .select("id, member_number")
      .eq("user_id", user.id)
      .maybeSingle();

    member = memData;

    if (member) {
      // Check registration
      const { data: regData } = await adminSupabase
        .from("event_registrations")
        .select("*")
        .eq("event_id", id)
        .eq("member_id", member.id)
        .maybeSingle();

      registration = regData;

      // Check invoice
      const { data: invData } = await adminSupabase
        .from("event_invoices")
        .select("*")
        .eq("event_id", id)
        .eq("member_id", member.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      invoice = invData;
    }
  }

  const isFree = !event.fee || event.fee === 0;
  const isRegistered = !!registration && registration.status !== "cancelled";
  const hasDeadline = !event.description?.includes("<!--NO_REGISTRATION_DEADLINE:true-->");
  const isOpen =
    event.status === "published" &&
    !isEventPast(event) &&
    !(hasDeadline && event.registration_deadline && new Date(event.registration_deadline) < new Date());
  const isPaid = isFree || invoice?.status === "paid";
  const isSubmitted = invoice?.status === "submitted";
  const isCancelled = event.status === "cancelled";


  const status: { tone: Tone; text: string } = isCancelled
    ? { tone: "bad", text: "Touring ini dibatalkan" }
    : !isRegistered
      ? { tone: "neutral", text: isOpen ? "Anda belum terdaftar" : "Pendaftaran ditutup" }
      : isPaid
        ? { tone: "good", text: isFree ? "Anda terdaftar" : "Anda terdaftar, iuran lunas" }
        : isSubmitted
          ? { tone: "attention", text: "Bukti bayar sedang diperiksa" }
          : invoice?.status === "rejected"
            ? { tone: "bad", text: "Bukti bayar ditolak, kirim ulang" }
            : { tone: "attention", text: "Anda terdaftar, iuran belum dibayar" };

  const longDate = (value: string) => formatDate(value, { weekday: "long" });
  const start = longDate(event.start_time);
  const end = event.end_time ? longDate(event.end_time) : start;
  const mustPay = isRegistered && !isPaid && !isSubmitted && !isCancelled && invoice;

  const facts = [
    ["Jenis", category],
    ["Waktu", end === start ? start : `${start} sampai ${end}`],
    ["Titik kumpul", event.location_name || "Belum ditentukan"],
    ["Iuran", isFree ? "Gratis untuk anggota" : formatRupiah(event.fee)],
    ["Nomor tagihan", invoice?.invoice_number],
  ].filter(([, value]) => value);

  return (
    <div className="max-w-4xl space-y-8 text-neutral-200">
      <BackLink href="/member/events">Semua agenda</BackLink>

      <PageHeader title={event.title} description={<StatusText tone={status.tone}>{status.text}</StatusText>} />

      {!isCancelled && (isRegistered || isOpen) && (
        <div className="flex flex-col gap-3 sm:flex-row">
          {mustPay && (
            <Link href={`/member/payments/${invoice.id}`} className={primaryButton}>
              Bayar iuran
            </Link>
          )}
          {isRegistered ? (
            <Link
              href={`/member/attendance?eventId=${event.id}`}
              className={mustPay ? secondaryButton : primaryButton}
            >
              Tiket dan QR
            </Link>
          ) : (
            <Link href="/member/events" className={primaryButton}>
              Daftar lewat agenda
            </Link>
          )}
        </div>
      )}

      <dl className="divide-y divide-white/10 border-y border-white/10 text-sm">
        {facts.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-1 py-3 sm:flex-row sm:gap-6">
            <dt className="w-40 shrink-0 text-neutral-400">{label}</dt>
            <dd className="font-medium text-white">{value}</dd>
          </div>
        ))}
      </dl>

      <Section title="Tentang touring ini">
        <p className="max-w-2xl whitespace-pre-line py-5 leading-relaxed text-neutral-300">
          {description || "Belum ada keterangan tambahan dari panitia."}
        </p>
      </Section>

      <Section title="Sebelum berangkat">
        <p className="max-w-2xl py-5 leading-relaxed text-neutral-300">
          Datang ke titik kumpul dengan tangki penuh, dan pastikan ban serta rem dalam kondisi baik.
        </p>
      </Section>

      <Section title="Kontak panitia">
        <p className="py-4 text-neutral-300">
          Sekretariat{" "}
          <a
            href={`tel:${settings.hotlinePhone.replace(/[^+\d]/g, "")}`}
            className="ml-2 inline-flex min-h-11 items-center font-semibold tabular-nums text-white underline underline-offset-4"
          >
            {settings.hotlinePhone}
          </a>
        </p>
      </Section>
    </div>
  );
}
