import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Calendar,
  MapPin,
  Shield,
  Clock,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Shirt,
  Navigation,
  Handshake,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatRupiah, formatDate } from "@/lib/utils";
import { isEventPast } from "@/lib/event-schedule";
import { fetchEventsList } from "@/features/events/queries";
import { getEventSponsors } from "@/features/sponsors/queries";
import { constructMetadata } from "@/lib/seo/config";
import { generateEventSchema, generateBreadcrumbSchema } from "@/lib/seo/schema-generator";
import { JsonLd } from "@/components/seo/json-ld";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ lang?: string }>;
}

/** Published, finished and cancelled events have a public page; drafts do not. */
async function getPublicEvent(slug: string) {
  const events = await fetchEventsList();
  return events.find((e) => e.slug === slug && e.status !== "draft") ?? null;
}

export async function generateMetadata({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const sParams = searchParams ? await searchParams : {};
  const isEn = sParams.lang === "en";

  const event = await getPublicEvent(slug);
  if (!event) return { title: "Event Tidak Ditemukan" };

  const title = event.title;
  const desc =
    event.description ||
    "Rute, itinerary, kapasitas kuota, dan registrasi touring resmi Borneo Brotherhood.";
  const cover = event.cover_image_url || undefined;

  return constructMetadata({
    title: `${title} — Agenda Touring Borneo Brotherhood`,
    titleEn: `${title} | Borneo Brotherhood Touring Event`,
    description: desc,
    descriptionEn: desc,
    path: `/events/${slug}`,
    image: cover,
    type: "website",
    locale: isEn ? "en" : "id",
  });
}

export default async function PublicEventDetailPage({
  params,
  searchParams,
}: PageProps) {
  const { slug } = await params;
  const [matchedEvent, eventSponsors] = await Promise.all([
    getPublicEvent(slug),
    getEventSponsors(slug),
  ]);
  if (!matchedEvent) notFound();

  const event = {
    title: matchedEvent.title,
    category: matchedEvent.category,
    fee: matchedEvent.fee,
    capacity: matchedEvent.capacity,
    registeredCount: matchedEvent.registeredCount,
    startDate: formatDate(matchedEvent.start_time),
    endDate: formatDate(matchedEvent.end_time || matchedEvent.start_time),
    hasRegistrationDeadline:
      matchedEvent.has_registration_deadline !== false && !!matchedEvent.registration_deadline,
    registrationDeadline: matchedEvent.registration_deadline
      ? formatDate(matchedEvent.registration_deadline)
      : "",
    locationName: matchedEvent.location_name,
    locationAddress: matchedEvent.location_address,
    mapLink: matchedEvent.map_link,
    description: matchedEvent.description,
    coverImageUrl: matchedEvent.cover_image_url || undefined,
    itinerary: matchedEvent.itinerary ?? [],
    includes: matchedEvent.includes ?? [],
    mandatoryGears: matchedEvent.mandatoryGears ?? [],
  };

  const isPast = matchedEvent.status === "completed" || isEventPast(matchedEvent);
  const isCancelled = matchedEvent.status === "cancelled";
  const isDeadlinePassed =
    event.hasRegistrationDeadline && new Date(matchedEvent.registration_deadline) < new Date();
  const quotaPercent = Math.min(
    100,
    Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100)
  );
  const remainingQuota = Math.max(0, event.capacity - event.registeredCount);

  /** Why registration is not possible, or null while it is open */
  const closedReason = isCancelled
    ? "Kegiatan ini dibatalkan."
    : isPast
      ? "Kegiatan ini sudah terlaksana."
      : isDeadlinePassed
        ? "Pendaftaran untuk kegiatan ini sudah ditutup."
        : remainingQuota === 0
          ? "Kuota peserta sudah penuh."
          : null;

  const eventSchema = generateEventSchema({
    title: event.title,
    description: event.description,
    slug,
    startTime: matchedEvent.start_time,
    endTime: matchedEvent.end_time,
    locationName: event.locationName,
    coverImageUrl: event.coverImageUrl,
    fee: event.fee,
    capacity: event.capacity,
  });

  const breadcrumbsSchema = generateBreadcrumbSchema([
    { name: "Beranda", path: "/" },
    { name: "Agenda Touring", path: "/events" },
    { name: event.title, path: `/events/${slug}` },
  ]);

  return (
    <div className="py-12 sm:py-20 bg-[#0B0D12] min-h-screen text-[#F5F5F2]">
      <JsonLd data={eventSchema} />
      <JsonLd data={breadcrumbsSchema} />
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Breadcrumb back */}
        <div>
          <Link
            href="/events"
            className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-bone-muted hover:text-muted-gold transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Kalender Event</span>
          </Link>
        </div>

        {/* HERO TITLE BLOCK WITH FEATURED IMAGE */}
        <div className="rounded-2xl border border-muted-gold/40 bg-gradient-to-br from-asphalt via-[#1f211f] to-charcoal p-6 sm:p-10 relative overflow-hidden shadow-2xl">
          {event.coverImageUrl && (
            <div className="absolute inset-0 opacity-25 pointer-events-none">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={event.coverImageUrl}
                alt={event.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-asphalt via-asphalt/85 to-transparent" />
            </div>
          )}

          <div className="relative z-10 max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="gold">{event.category}</Badge>
              <Badge variant="secondary" className="font-mono">
                {event.fee === 0 ? "GRATIS" : formatRupiah(event.fee)}
              </Badge>
              {isCancelled && <Badge variant="destructive">DIBATALKAN</Badge>}
            </div>

            <h1 className="text-3xl sm:text-5xl font-display font-black uppercase text-bone leading-tight">
              {event.title}
            </h1>

            <p className="text-sm sm:text-base text-bone-muted leading-relaxed">
              {event.description}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/10 pt-6 text-xs text-bone-muted">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-gold" />
                <div>
                  <p className="text-xs uppercase">Waktu Pelaksanaan</p>
                  <p className="font-bold text-bone">
                    {event.startDate === event.endDate ? event.startDate : `${event.startDate} - ${event.endDate}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-gold" />
                <div>
                  <p className="text-xs uppercase">Batas Pendaftaran</p>
                  <p className="font-bold text-bone">
                    {isPast || isCancelled || isDeadlinePassed ? (
                      <span>Pendaftaran Ditutup</span>
                    ) : event.hasRegistrationDeadline ? (
                      event.registrationDeadline
                    ) : (
                      <span className="text-emerald-400">Terbuka Hingga Hari-H</span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-muted-gold" />
                <div>
                  <p className="text-xs uppercase">Titik Kumpul Start</p>
                  <p className="font-bold text-bone">{event.locationName}</p>
                  {event.locationAddress && <p>{event.locationAddress}</p>}
                  {event.mapLink && (
                    <a
                      href={event.mapLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-11 items-center font-semibold text-muted-gold hover:underline"
                    >
                      Buka di Peta
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* TWO COLUMN GRID: CONTENT & REGISTRATION ACTION CARD */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* LEFT 2 COLS: ITINERARY, INCLUSIONS, GEARS */}
          <div className="lg:col-span-2 space-y-8">
            {/* Itinerary */}
            {event.itinerary.length > 0 && (
            <Card className="border-white/10 bg-asphalt/50">
              <CardHeader>
                <CardTitle className="text-xl flex items-center gap-2">
                  <Navigation className="h-5 w-5 text-muted-gold" />
                  <span>Jadwal & Rundown Ekspedisi</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {event.itinerary.map((step, idx) => (
                  <div key={idx} className="flex gap-4 items-start border-l-2 border-muted-gold pl-4 py-1">
                    <div className="space-y-1">
                      <span className="text-xs font-mono font-bold text-muted-gold uppercase">
                        {step.time}
                      </span>
                      <h4 className="text-sm font-bold text-bone font-display">
                        {step.title}
                      </h4>
                      <p className="text-xs text-bone-muted leading-relaxed">
                        {step.note}
                      </p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
            )}

            {/* Inclusions */}
            {event.includes.length > 0 && (
            <Card className="border-white/10 bg-asphalt/50">
              <CardHeader>
                <CardTitle className="text-xl flex items-center gap-2">
                  <Shirt className="h-5 w-5 text-muted-gold" />
                  <span>Fasilitas & Paket Peserta</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-bone-muted">
                  {event.includes.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
            )}

            {/* Mandatory Safety Gears */}
            {event.mandatoryGears.length > 0 && (
            <Card className="border-white/10 bg-asphalt/50">
              <CardHeader>
                <CardTitle className="text-xl flex items-center gap-2">
                  <Shield className="h-5 w-5 text-muted-gold" />
                  <span>Standar Perlengkapan Wajib (Safety Gear)</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-bone-muted">
                  {event.mandatoryGears.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-muted-gold shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-bone-muted italic pt-3 border-t border-white/5">
                  Catatan: Safety Officer berhak membatalkan keikutsertaan rider yang tidak memenuhi kelengkapan keselamatan di lokasi titik kumpul demi keselamatan bersama.
                </p>
              </CardContent>
            </Card>
            )}
          </div>

          {/* RIGHT 1 COL: CAPACITY MONITOR & REGISTRATION CTA */}
          <div className="space-y-6">
            <Card className="border-muted-gold/40 bg-asphalt/80 p-6 space-y-6 sticky top-24 shadow-2xl">
              <div>
                <span className="text-xs uppercase tracking-wider text-bone-muted">
                  Biaya Kontribusi Event
                </span>
                <p className="text-3xl font-mono font-bold text-muted-gold mt-1">
                  {event.fee === 0 ? "GRATIS" : formatRupiah(event.fee)}
                </p>
                <p className="text-xs text-bone-muted">
                  {event.fee === 0 ? "Khusus anggota terverifikasi" : "Per rider (All-in fasilitas)"}
                </p>
              </div>

              {/* Concurrency-safe Capacity Progress */}
              <div className="space-y-2 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-bone">Kapasitas Barisan Konvoi</span>
                  <span className="font-mono text-muted-gold font-bold">
                    {event.registeredCount} / {event.capacity} Terisi
                  </span>
                </div>
                <div className="w-full bg-charcoal rounded-full h-3 overflow-hidden border border-white/10">
                  <div
                    className="bg-gradient-to-r from-muted-gold to-[#c7af7c] h-3 rounded-full transition-all"
                    style={{ width: `${quotaPercent}%` }}
                  />
                </div>
                {!closedReason && (
                  <p className="text-xs text-emerald-400 font-medium">
                    Tersisa {remainingQuota} slot sebelum kuota rombongan ditutup.
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 pt-2">
                {closedReason ? (
                  <>
                    <p className="text-sm font-semibold text-bone">
                      {closedReason}
                    </p>
                    <Link href="/events" className="block">
                      <Button size="lg" className="w-full font-bold text-sm gap-2">
                        <span>Lihat Agenda Lainnya</span>
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </>
                ) : (
                  <Link href="/member/events" className="block">
                    <Button size="lg" className="w-full font-bold text-sm gap-2">
                      <span>Daftar Melalui Portal Member</span>
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                )}

                <Link href="/join" className="block">
                  <Button variant="outline" size="sm" className="w-full text-xs">
                    Belum Jadi Member? Daftar Di Sini
                  </Button>
                </Link>
              </div>

              <div className="rounded-lg bg-charcoal/80 p-3 text-xs text-bone-muted border border-white/5 space-y-1">
                <p className="font-semibold text-bone flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-muted-gold" />
                  <span>Jaminan Integritas Kuota</span>
                </p>
                <p>
                  Setiap pendaftaran langsung mengurangi sisa kuota, sehingga jumlah peserta tidak akan melebihi batas meskipun banyak anggota mendaftar bersamaan.
                </p>
              </div>
            </Card>

            {/* EVENT SPONSORS / OFFICIAL PARTNERS CARD (LAYER 2) */}
            {eventSponsors.length > 0 && (
              <div className="rounded-2xl border border-red-500/30 bg-[#121626] p-5 shadow-xl space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Handshake className="h-4 w-4 text-red-400" />
                    <h4 className="font-display text-xs font-bold uppercase tracking-wider text-white">
                      Didukung Mitra Resmi
                    </h4>
                  </div>
                  <Badge className="bg-red-500/20 text-red-300 border-red-500/30 text-xs font-mono">
                    EVENT SPONSOR
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {eventSponsors.map((sp) => (
                    <a
                      key={sp.id}
                      href={sp.websiteUrl || "#"}
                      target={sp.websiteUrl ? "_blank" : undefined}
                      rel="noreferrer"
                      className="rounded-xl border border-white/10 bg-[#0a0d14] p-3 flex flex-col items-center justify-center text-center hover:border-red-500/50 hover:bg-[#161a2c] transition-all group"
                    >
                      <div className="h-14 w-full flex items-center justify-center mb-2 bg-[#080b12] rounded-lg p-2 border border-white/5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={sp.logoUrl}
                          alt={sp.name}
                          className="max-h-full max-w-full object-contain filter grayscale group-hover:grayscale-0 transition-all"
                          loading="lazy"
                        />
                      </div>
                      <span className="text-xs font-display font-bold text-slate-200 group-hover:text-red-300 truncate w-full">
                        {sp.name}
                      </span>
                      <span className="text-xs font-mono text-emerald-400 truncate w-full mt-0.5">
                        {sp.memberPerk?.discountText || "Mitra Touring"}
                      </span>
                    </a>
                  ))}
                </div>

                <p className="text-xs text-slate-400 font-sans leading-relaxed border-t border-white/5 pt-2">
                  Tunjukkan KTA Digital Anda di lokasi check point touring untuk klaim diskon & fasilitas khusus peserta.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
