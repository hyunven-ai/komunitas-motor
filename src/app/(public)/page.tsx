import React, { Suspense, cache } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Shield,
  Calendar,
  MapPin,
  ArrowRight,
  ChevronRight,
  CheckCircle2,
  QrCode,
  Users,
  Camera,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroCarousel } from "@/components/home/hero-carousel";
import { MainSponsors } from "@/components/home/main-sponsors";
import { CommunityMediaCarousel } from "@/components/home/community-media-carousel";
import { DigitalKtaCard } from "@/components/member/digital-kta-card";
import { SectionReveal } from "@/components/ui/section-reveal";
import {
  FadeInSlideUp,
  StaggerContainer,
  StaggerItem,
  ScrollReveal,
} from "@/components/ui/motion";
import {
  HeroSkeleton,
  CommunityStatsSkeleton,
  SpotlightEventsSkeleton,
  MediaCarouselSkeleton,
  SponsorsSkeleton,
} from "@/components/ui/section-skeleton";
import { fetchEventsList } from "@/features/events/queries";
import { getActiveHeroSlides } from "@/features/sliders/queries";
import { getMainSponsors } from "@/features/sponsors/queries";
import { fetchGalleryAlbumsList, type GalleryAlbumItem } from "@/features/gallery/queries";
import { fetchNewsArticlesList, type NewsArticleItem } from "@/features/cms/queries";
import { getSystemSettings } from "@/features/settings/queries";
import committeeData from "@/data/committee-data.json";
import { formatRupiah, formatDate } from "@/lib/utils";
import { splitEventsBySchedule } from "@/lib/event-schedule";

export const dynamic = "force-dynamic";

/**
 * Shared by the agenda and media sections. Without upcoming events the agenda shows album
 * highlights instead, and the media section then leaves the albums out so they do not repeat.
 */
const getAgendaData = cache(async () => {
  const [allEvents, albums] = await Promise.all([
    fetchEventsList(),
    fetchGalleryAlbumsList({ publicOnly: true }),
  ]);
  const upcoming = splitEventsBySchedule(allEvents).upcoming.slice(0, 3);
  return { upcoming, albums, showAlbumHighlights: upcoming.length === 0 && albums.length > 0 };
});

/**
 * 1. ASYNC SECTION: Hero Carousel (loads independently)
 */
async function HeroSection() {
  const heroSlides = await getActiveHeroSlides();
  return <HeroCarousel slides={heroSlides} />;
}

/**
 * 2. ASYNC SECTION: Community numbers (edited in Admin > Pengaturan)
 */
async function CommunityStatsSection() {
  const settings = await getSystemSettings();
  if (settings.showCommunityStats === false) return null;

  const stats = [
    { value: settings.foundedYear?.trim(), label: "Tahun berdiri" },
    { value: settings.riderCount?.trim(), label: "Rider" },
    { value: settings.touringCount?.trim(), label: "Touring" },
  ].filter((s) => s.value);
  if (stats.length === 0) return null;

  return (
    <section aria-label="Angka komunitas" className="bg-[#0B0D12] border-b border-white/10">
      <dl className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex divide-x divide-white/10">
        {stats.map((s) => (
          <div
            key={s.label}
            className="flex-1 flex flex-col-reverse sm:flex-row-reverse sm:items-baseline sm:justify-end gap-1 sm:gap-4 py-6 sm:py-8 px-4 sm:px-8 first:pl-0 last:pr-0"
          >
            <dt className="text-xs sm:text-base text-neutral-300">{s.label}</dt>
            <dd className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">{s.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Opening line of the community introduction; the year comes from Admin > Pengaturan */
async function FoundingLine() {
  const { foundedYear } = await getSystemSettings();
  const year = foundedYear?.trim();
  return <>{year ? `Sejak berdiri pada ${year}, ` : ""}Borneo Brotherhood</>;
}

/**
 * 3. ASYNC SECTION: Spotlight Events (3 Cards)
 */
async function SpotlightEventsSection() {
  const { upcoming: spotlightEvents, albums, showAlbumHighlights } = await getAgendaData();
  if (spotlightEvents.length === 0) {
    return <NoUpcomingEvents albums={showAlbumHighlights ? albums.slice(0, 3) : []} />;
  }

  return (
    <SectionReveal>
      <section className="py-20 sm:py-28 bg-[#0E1017] border-b border-white/10">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 pb-6 border-b border-white/10">
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-neutral-400">
                Kalender Ekspedisi Resmi 2026–2027
              </span>
              <h2 className="text-3xl sm:text-5xl font-display font-extrabold uppercase tracking-tight text-[#F5F5F2] mt-1">
                Agenda Touring <span className="text-red-500">Mendatang</span>
              </h2>
              <p className="text-xs sm:text-sm text-neutral-400 mt-2 max-w-xl font-sans">
                Kuota rombongan dibatasi secara ketat demi keselamatan barisan konvoi, keselamatan peserta, dan kelancaran arus lalu lintas publik.
              </p>
            </div>

            <Link href="/events">
              <Button
                variant="outline"
                className="w-full sm:w-auto text-xs font-display font-semibold uppercase tracking-wider py-4 border-white/20 text-neutral-200 hover:text-white hover:border-white/40 rounded-md"
              >
                <span>Lihat Seluruh Kalender</span>
                <ChevronRight className="h-4 w-4 ml-1.5" />
              </Button>
            </Link>
          </div>

          <StaggerContainer className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {spotlightEvents.map((event, index) => {
                const isFull = event.registeredCount >= event.capacity;
                const remainingSlots = Math.max(0, event.capacity - event.registeredCount);

                return (
                  <StaggerItem key={event.id} index={index}>
                    <div
                      className="group rounded-lg border border-white/10 bg-[#12141C] overflow-hidden flex flex-col justify-between transition-colors hover:border-white/25 h-full"
                    >
                      <div>
                        {/* Image Banner */}
                        <div className="relative aspect-[16/10] w-full bg-[#181B26] overflow-hidden">
                          {event.cover_image_url ? (
                            <Image
                              src={event.cover_image_url}
                              alt={event.title}
                              fill
                              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                              className="object-cover group-hover:scale-105 transition-transform duration-500"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-[#181B26] text-neutral-500 font-mono text-xs uppercase tracking-wider">
                              Brotherhood Expedition
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />

                          {/* Status Stamp */}
                          <div className="absolute top-3 right-3">
                            {isFull ? (
                              <span className="text-xs font-mono text-red-400 bg-red-950/80 border border-red-800/60 px-2 py-0.5 rounded font-semibold">
                                KUOTA PENUH
                              </span>
                            ) : (
                              <span className="text-xs font-mono text-emerald-400 bg-emerald-950/80 border border-emerald-800/60 px-2 py-0.5 rounded font-semibold">
                                SISA {remainingSlots} SLOT
                              </span>
                            )}
                          </div>

                          <div className="absolute bottom-3 left-3">
                            <span className="text-xs font-mono uppercase tracking-widest text-neutral-300 bg-black/60 px-2 py-0.5 rounded border border-white/10">
                              {event.category || "TOURING RESMI"}
                            </span>
                          </div>
                        </div>

                        {/* Content Body */}
                        <div className="p-6 space-y-3">
                          <Link href={`/events/${event.slug}`}>
                            <h3 className="font-display text-xl font-bold text-white uppercase tracking-tight group-hover:text-red-400 transition-colors line-clamp-2">
                              {event.title}
                            </h3>
                          </Link>

                          <p className="text-xs text-neutral-400 leading-relaxed line-clamp-2 font-sans">
                            {event.description}
                          </p>

                          <div className="space-y-1.5 pt-3 border-t border-white/5 text-xs font-mono text-neutral-300">
                            <div className="flex items-center justify-between">
                              <span className="text-neutral-500 flex items-center gap-1.5">
                                <Calendar className="h-3.5 w-3.5 text-neutral-400" />
                                Waktu:
                              </span>
                              <span className="truncate max-w-[180px]">{formatDate(event.start_time)}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-neutral-500 flex items-center gap-1.5">
                                <MapPin className="h-3.5 w-3.5 text-neutral-400" />
                                Lokasi:
                              </span>
                              <span className="truncate max-w-[180px]">{event.location_name}</span>
                            </div>
                            <div className="flex items-center justify-between pt-1">
                              <span className="text-neutral-500">Biaya:</span>
                              <span className="font-semibold text-white">
                                {event.fee > 0 ? formatRupiah(event.fee) : "Gratis (Kas Member)"}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="p-6 pt-0">
                        <Link href={`/events/${event.slug}`}>
                          <Button className="w-full py-4 text-xs font-display font-semibold uppercase tracking-wider bg-red-600 hover:bg-red-700 text-white rounded-md shadow-sm">
                            <span>Detail Rute &amp; Registrasi</span>
                            <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </StaggerItem>
                );
              })}
          </StaggerContainer>
        </div>
      </section>
    </SectionReveal>
  );
}

/** Agenda section while no touring is scheduled: a slim notice, then photos of past rides */
function NoUpcomingEvents({ albums }: { albums: GalleryAlbumItem[] }) {
  return (
    <SectionReveal>
      <section className="py-16 sm:py-24 bg-[#0E1017] border-b border-white/10">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-x-6 rounded-md bg-white/[0.06] px-4 py-3 sm:py-1.5 text-sm">
            <p className="text-neutral-200">Jadwal touring berikutnya belum diumumkan.</p>
            <Link
              href="/events"
              className="inline-flex min-h-11 items-center gap-1.5 font-medium text-white hover:text-red-400 transition-colors"
            >
              <span>Lihat agenda touring</span>
              <ArrowRight className="h-4 w-4 text-red-500" />
            </Link>
          </div>

          {albums.length > 0 && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mt-12 sm:mt-16 mb-8">
                <h2 className="text-3xl sm:text-5xl font-display font-extrabold uppercase tracking-tight leading-tight text-[#F5F5F2]">
                  Jejak <span className="text-red-500">Touring Kami</span>
                </h2>
                <Link
                  href="/gallery"
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-neutral-200 hover:text-white transition-colors"
                >
                  <span>Lihat semua foto</span>
                  <ArrowRight className="h-4 w-4 text-red-500" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-6">
                {albums.map((album) => (
                  <Link key={album.id} href="/gallery" className="group block">
                    <div className="relative aspect-[3/2] overflow-hidden rounded-md bg-[#181B26]">
                      <Image
                        src={album.coverImageUrl}
                        alt={`Foto ${album.title}`}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                    </div>
                    <h3 className="mt-4 font-display text-xl font-bold uppercase leading-snug text-white group-hover:text-red-400 transition-colors">
                      {album.title}
                    </h3>
                    <p className="mt-1 text-sm text-neutral-400">
                      {album.location}, {album.date}
                    </p>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </SectionReveal>
  );
}

/** News on its own, used while the album photos are shown in the agenda section */
function NewsSection({ articles }: { articles: NewsArticleItem[] }) {
  if (articles.length === 0) return null;

  return (
    <SectionReveal>
      <section className="py-16 sm:py-24 bg-[#0B0D12] border-b border-white/10">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <h2 className="text-3xl sm:text-5xl font-display font-extrabold uppercase tracking-tight leading-tight text-[#F5F5F2]">
              Kabar &amp; <span className="text-red-500">Cerita</span>
            </h2>
            <Link
              href="/news"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-neutral-200 hover:text-white transition-colors"
            >
              <span>Lihat semua berita</span>
              <ArrowRight className="h-4 w-4 text-red-500" />
            </Link>
          </div>

          <div className="divide-y divide-white/10 border-y border-white/10">
            {articles.slice(0, 3).map((article) => (
              <Link
                key={article.id}
                href={`/news/${article.slug}`}
                className="group grid grid-cols-1 sm:grid-cols-[240px_1fr] lg:grid-cols-[320px_1fr] gap-5 sm:gap-8 py-8 sm:items-center"
              >
                <div className="relative aspect-video overflow-hidden rounded-md bg-[#181B26]">
                  {article.coverImageUrl && (
                    <Image
                      src={article.coverImageUrl}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 100vw, 320px"
                      className="object-cover"
                      loading="lazy"
                    />
                  )}
                </div>
                <div className="space-y-2">
                  <p className="text-sm text-neutral-400">
                    {article.publishedAt}
                    {article.category ? ` · ${article.category}` : ""}
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-bold uppercase leading-snug text-white group-hover:text-red-400 transition-colors">
                    {article.title}
                  </h3>
                  {article.summary && article.summary !== article.title && (
                    <p className="text-sm text-neutral-300 leading-relaxed line-clamp-2 max-w-2xl">{article.summary}</p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </SectionReveal>
  );
}

/**
 * 4. ASYNC SECTION: Media Carousel (Gallery & News Side-by-Side)
 */
async function MediaCarouselSection() {
  const [{ albums: galleryAlbums, showAlbumHighlights }, newsArticles] = await Promise.all([
    getAgendaData(),
    fetchNewsArticlesList("published"),
  ]);
  if (showAlbumHighlights) return <NewsSection articles={newsArticles} />;

  return (
    <SectionReveal>
      <section className="py-20 sm:py-28 bg-[#0B0D12] border-b border-white/10">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 pb-6 border-b border-white/10">
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-neutral-400">
                Jurnal &amp; Fotografi Lapangan
              </span>
              <h2 className="text-3xl sm:text-5xl font-display font-extrabold uppercase tracking-tight text-[#F5F5F2] mt-1">
                Catatan Perjalanan &amp; <span className="text-red-500">Dokumentasi</span>
              </h2>
              <p className="text-xs sm:text-sm text-neutral-400 mt-2 max-w-xl font-sans">
                Kisah nyata di balik helm dan aspal — persahabatan, tantangan cuaca ekstrem, dan indahnya bentang alam Indonesia.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link href="/gallery">
                <Button variant="outline" size="sm" className="text-xs border-white/20 text-neutral-200 hover:text-white rounded-md">
                  <Camera className="h-3.5 w-3.5 mr-1.5 text-neutral-400" />
                  <span>Galeri Foto</span>
                </Button>
              </Link>
              <Link href="/news">
                <Button variant="outline" size="sm" className="text-xs border-white/20 text-neutral-200 hover:text-white rounded-md">
                  <BookOpen className="h-3.5 w-3.5 mr-1.5 text-neutral-400" />
                  <span>Seluruh Berita</span>
                </Button>
              </Link>
            </div>
          </div>

          {/* Media Carousel (1 Gallery & 1 News side-by-side with slider controls) */}
          <CommunityMediaCarousel albums={galleryAlbums} articles={newsArticles} />
        </div>
      </section>
    </SectionReveal>
  );
}

/**
 * 5. ASYNC SECTION: Main Sponsors & Strategic Partners
 */
async function SponsorsSection() {
  const mainSponsors = await getMainSponsors();
  return (
    <SectionReveal>
      <MainSponsors sponsors={mainSponsors} />
    </SectionReveal>
  );
}

/**
 * HOME PAGE
 * Utilizes React 19 / Next.js Streaming with Suspense and SectionReveal.
 * Sections load progressively and smoothly, eliminating monolithic blocking.
 */
export default function HomePage() {
  const featuredLeaders = (committeeData?.members || []).slice(0, 4);

  return (
    <div className="flex flex-col w-full overflow-x-hidden bg-[#0B0D12] text-[#F5F5F2]">
      {/* 1. DOCUMENTARY HERO (Above-the-fold Instant Initial Document Paint) */}
      <HeroSection />

      {/* 2. COMMUNITY NUMBERS (Progressive Stream) */}
      <Suspense fallback={<CommunityStatsSkeleton />}>
        <CommunityStatsSection />
      </Suspense>

      {/* 3. EDITORIAL MANIFESTO (Immediate Stream + Scroll Reveal) */}
      <SectionReveal>
        <section className="py-20 sm:py-28 bg-[#0B0D12] border-b border-white/10">
          <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
              {/* Left Column: Bold Typographic Narrative */}
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-neutral-400">
                  <span className="h-1.5 w-6 bg-red-600 rounded-full" />
                  <span>Prinsip Kehormatan Komunitas</span>
                </div>

                <h2 className="text-3xl sm:text-5xl font-display font-extrabold uppercase tracking-tight text-[#F5F5F2] leading-[1.2]">
                  Satu aspal, <br />
                  <span className="text-red-500">tanpa arogansi.</span>
                </h2>

                <blockquote className="border-l-2 border-red-600 pl-5 py-1 text-sm sm:text-base text-neutral-300 italic font-sans leading-relaxed">
                  &ldquo;Jalan raya adalah fasilitas bersama milik rakyat. Strobo liar, sirine intimidatif, dan arogansi knalpot adalah musuh terbesar kehormatan seorang rider sejati.&rdquo;
                </blockquote>

                <p className="text-sm text-neutral-300 leading-relaxed font-sans">
                  <FoundingLine /> berkomitmen mengikis stigma negatif klub motor. Kami dipersatukan oleh sumpah integritas, disiplin berkendara yang ketat, dan dedikasi sosial di setiap titik singgah ekspedisi.
                </p>

                <div className="pt-2">
                  <Link
                    href="/about"
                    className="inline-flex min-h-11 items-center gap-2 text-xs font-display font-semibold uppercase tracking-wider text-red-500 hover:text-red-400 transition-colors group"
                  >
                    <span>Pelajari Anggaran Dasar &amp; SOP Konvoi</span>
                    <ChevronRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>
              </div>

              {/* Right Column: 3 Authentic Tenets */}
              <ol className="lg:col-span-6 divide-y divide-white/15 border-y border-white/15">
                <li className="flex gap-5 sm:gap-8 py-7 sm:py-8">
                  <span aria-hidden="true" className="w-12 sm:w-16 shrink-0 font-display text-4xl sm:text-6xl font-bold leading-none text-red-500">
                    01
                  </span>
                  <div className="space-y-2">
                    <h3 className="font-display text-lg sm:text-xl font-bold uppercase leading-snug text-white">
                      Disiplin Formasi &amp; Komando Road Captain
                    </h3>
                    <p className="text-sm text-neutral-300 leading-relaxed">
                      Formasi zig-zag teratur dengan batas kecepatan terkoordinasi (maksimal 70 km/jam). Mematuhi sinyal tangan komando Road Captain dan memastikan tidak ada peserta yang terpisah dari barisan.
                    </p>
                  </div>
                </li>
                <li className="flex gap-5 sm:gap-8 py-7 sm:py-8">
                  <span aria-hidden="true" className="w-12 sm:w-16 shrink-0 font-display text-4xl sm:text-6xl font-bold leading-none text-red-500">
                    02
                  </span>
                  <div className="space-y-2">
                    <h3 className="font-display text-lg sm:text-xl font-bold uppercase leading-snug text-white">
                      Zero Alcohol &amp; Kepatuhan Safety Gear
                    </h3>
                    <p className="text-sm text-neutral-300 leading-relaxed">
                      Nol toleransi bagi alkohol dan obat terlarang. Wajib menggunakan helm standar SNI/DOT/ECE, jaket berprotektor, sarung tangan tertutup, dan sepatu tinggi menutupi mata kaki.
                    </p>
                  </div>
                </li>
                <li className="flex gap-5 sm:gap-8 py-7 sm:py-8">
                  <span aria-hidden="true" className="w-12 sm:w-16 shrink-0 font-display text-4xl sm:text-6xl font-bold leading-none text-red-500">
                    03
                  </span>
                  <div className="space-y-2">
                    <h3 className="font-display text-lg sm:text-xl font-bold uppercase leading-snug text-white">
                      Aksi Kemanusiaan &amp; Non-Komersial
                    </h3>
                    <p className="text-sm text-neutral-300 leading-relaxed">
                      Organisasi tidak mencari keuntungan materiil dari anggota. Setiap agenda ekspedisi selalu mengalokasikan donasi sosial bagi warga lokal di daerah yang dilalui.
                    </p>
                  </div>
                </li>
              </ol>
            </div>
          </div>
        </section>
      </SectionReveal>

      {/* 4. UPCOMING TOURING AGENDA (Progressive Stream) */}
      <Suspense fallback={<SpotlightEventsSkeleton />}>
        <SpotlightEventsSection />
      </Suspense>

      {/* 5. DOCUMENTARY GALLERY & REAL ACTIVITY STORIES (Progressive Stream) */}
      <Suspense fallback={<MediaCarouselSkeleton />}>
        <MediaCarouselSection />
      </Suspense>

      {/* 6. COMMUNITY LEADERSHIP (Genuine Committee Data + Scroll Reveal) */}
      <SectionReveal>
        <section className="py-20 sm:py-28 bg-[#0E1017] border-b border-white/10">
          <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 pb-6 border-b border-white/10">
              <div>
                <span className="text-xs font-mono uppercase tracking-widest text-neutral-400">
                  Struktur Organisasi
                </span>
                <h2 className="text-3xl sm:text-5xl font-display font-extrabold uppercase tracking-tight text-[#F5F5F2] mt-1">
                  Dewan Pengurus &amp; <span className="text-red-500">Komando Lapangan</span>
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400 mt-2 max-w-xl font-sans">
                  Pengurus Brotherhood tidak menerima gaji atau kompensasi komersial. Seluruh jabatan diemban secara sukarela atas dasar kecintaan pada dunia touring dan pelayanan bagi sesama anggota.
                </p>
              </div>

              <Link href="/committee">
                <Button
                  variant="outline"
                  className="w-full sm:w-auto text-xs font-display font-semibold uppercase tracking-wider py-4 border-white/20 text-neutral-200 hover:text-white rounded-md"
                >
                  <span>Lihat Seluruh Pengurus</span>
                  <ChevronRight className="h-4 w-4 ml-1.5" />
                </Button>
              </Link>
            </div>

            <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featuredLeaders.map((m, idx) => (
                <StaggerItem key={m.id} index={idx}>
                  <div
                    className="rounded-lg border border-white/10 bg-[#12141C] p-5 flex flex-col justify-between space-y-4 transition-colors hover:border-white/20 h-full"
                  >
                    <div className="space-y-3">
                      {/* Portrait Avatar */}
                      <div className="relative aspect-square w-full rounded-md overflow-hidden bg-[#181B26] border border-white/5">
                        {m.avatarUrl ? (
                          <Image
                            src={m.avatarUrl}
                            alt={m.name}
                            fill
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                            className="object-cover filter grayscale contrast-110"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-neutral-600">
                            <Users className="h-8 w-8" />
                          </div>
                        )}
                        <div className="absolute top-2 left-2 z-10">
                          <span className="text-xs font-mono uppercase tracking-wider bg-black/80 text-white px-2 py-0.5 rounded border border-white/10">
                            {m.code}
                          </span>
                        </div>
                      </div>

                      <div>
                        <span className="text-xs font-mono text-red-400 uppercase tracking-wider">
                          {m.position}
                        </span>
                        <h3 className="font-display text-lg font-bold text-white uppercase tracking-tight mt-0.5">
                          {m.name}
                        </h3>
                        <p className="text-xs font-mono text-neutral-400">
                          KTA: {m.memberNumber}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-white/5">
                        <p className="text-xs font-mono text-neutral-400">
                          Tunggangan: <span className="text-neutral-200">{m.motorcycle}</span>
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-neutral-400 leading-relaxed line-clamp-3 font-sans">
                      {m.roleDescription}
                    </p>
                  </div>
                </StaggerItem>
              ))}
            </StaggerContainer>
          </div>
        </section>
      </SectionReveal>

      {/* 7. DIGITAL MEMBERSHIP & QR VERIFICATION (Matte Card Replica + Scroll Reveal) */}
      <SectionReveal>
        <section className="py-20 sm:py-28 bg-[#0B0D12] border-b border-white/10">
          <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
              {/* Left Narrative */}
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-neutral-400">
                  <span className="h-1.5 w-6 bg-red-600 rounded-full" />
                  <span>Identitas &amp; Hak Anggota</span>
                </div>

                <h2 className="text-3xl sm:text-5xl font-display font-extrabold uppercase tracking-tight text-[#F5F5F2] leading-tight">
                  KTA DIGITAL DENGAN <br />
                  <span className="text-red-500">VERIFIKASI QR RESMI</span>
                </h2>

                <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed font-sans">
                  Setiap anggota Brotherhood yang telah melewati tahapan seleksi administrasi, uji kelayakan safety riding, dan pelantikan resmi dibekali nomor registrasi urut sistematis dan Kartu Tanda Anggota (KTA) digital.
                </p>

                <div className="space-y-3 pt-2">
                  <div className="flex items-start gap-3 p-3.5 rounded-lg bg-[#12141C] border border-white/5">
                    <CheckCircle2 className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-xs font-bold font-display uppercase tracking-wider text-white">
                        Nomor Anggota Unik Berurutan
                      </h3>
                      <p className="text-xs text-neutral-400">
                        Setiap anggota mendapat nomor resmi yang berurutan dan tidak pernah ganda (misal: BMC-2026-0001).
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3.5 rounded-lg bg-[#12141C] border border-white/5">
                    <QrCode className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-xs font-bold font-display uppercase tracking-wider text-white">
                        Presensi QR di Titik Kumpul (Tikum)
                      </h3>
                      <p className="text-xs text-neutral-400">
                        Road Captain dan Safety Officer memindai kode QR dari layar smartphone member untuk verifikasi kehadiran cepat.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3.5 rounded-lg bg-[#12141C] border border-white/5">
                    <Shield className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-xs font-bold font-display uppercase tracking-wider text-white">
                        Hak Suara Musyawarah &amp; Akses Forum
                      </h3>
                      <p className="text-xs text-neutral-400">
                        Hak memilih kepengurusan dalam Musyawarah Besar dan akses ruang diskusi internal tertutup.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex flex-col sm:flex-row gap-3">
                  <Link href="/join" className="w-full sm:w-auto">
                    <Button
                      size="lg"
                      className="w-full sm:w-auto font-display font-semibold uppercase tracking-wider text-xs py-4 px-6 bg-red-600 hover:bg-red-700 text-white rounded-md shadow-sm"
                    >
                      <span>Daftar Calon Anggota</span>
                      <ArrowRight className="h-4 w-4 ml-1.5" />
                    </Button>
                  </Link>
                  <Link href="/verify" className="w-full sm:w-auto">
                    <Button
                      variant="outline"
                      size="lg"
                      className="w-full sm:w-auto text-xs font-display font-semibold uppercase tracking-wider py-4 px-6 border-white/20 text-neutral-200 hover:text-white rounded-md"
                    >
                      <span>Verifikasi KTA Publik</span>
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Right: Official High-Tech Digital KTA Card */}
              <div className="lg:col-span-6 flex justify-center items-center">
                <div className="w-full max-w-[480px]">
                  <DigitalKtaCard
                    fullName="BAMBANG WIJAYA"
                    memberNumber="BMC-2026-0012"
                    nrta="NRTA-0012"
                    motorcyclePlate="KB 4521 XX"
                    motorcycleModel="Kawasaki Versys 650"
                    joinedDate="12 Oktober 2026"
                    validUntil="SEUMUR HIDUP"
                    status="active"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </SectionReveal>

      {/* 8. INTEGRATED SPONSORS & PARTNERS (Progressive Stream) */}
      <Suspense fallback={<SponsorsSkeleton />}>
        <SponsorsSection />
      </Suspense>

      {/* 9. RESTRAINED MEMBERSHIP CTA (Immediate Stream + Scroll Reveal) */}
      <SectionReveal>
        <section className="py-20 sm:py-24 bg-[#0B0D12] text-center">
          <div className="container mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 space-y-6">
            <span className="inline-block border border-white/10 px-3 py-1 rounded-full text-xs font-mono uppercase tracking-widest text-neutral-400">
              Pintu Terbuka Untuk Rider Sejati
            </span>

            <h2 className="text-3xl sm:text-5xl font-display font-extrabold uppercase tracking-tight text-[#F5F5F2] leading-tight">
              SIAP MENJELAJAH BERSAMA <br />
              <span className="text-red-500">KELUARGA BESAR BROTHERHOOD?</span>
            </h2>

            <p className="text-xs sm:text-sm text-neutral-400 max-w-xl mx-auto leading-relaxed font-sans">
              Syarat utama adalah memiliki SIM C aktif, motor terawat prima, dan kesiapan menjunjung tinggi adab berkendara. Terbuka bagi seluruh merk dan kapasitas mesin motor.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
              <Link href="/join" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  className="w-full sm:w-auto px-8 font-display font-semibold uppercase tracking-wider text-xs py-4 bg-red-600 hover:bg-red-700 text-white rounded-md shadow-sm"
                >
                  <span>Isi Formulir Pendaftaran</span>
                  <ArrowRight className="h-4 w-4 ml-1.5" />
                </Button>
              </Link>
              <Link href="/about" className="w-full sm:w-auto">
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto px-8 font-display font-semibold uppercase tracking-wider text-xs py-4 border-white/20 text-neutral-200 hover:text-white rounded-md"
                >
                  <span>Pelajari Syarat &amp; AD/ART</span>
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </SectionReveal>
    </div>
  );
}
