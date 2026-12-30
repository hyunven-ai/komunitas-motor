import Link from "next/link";
import { Target, HeartHandshake, CheckCircle, AlertTriangle, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionReveal } from "@/components/ui/section-reveal";
import { FadeInSlideUp, StaggerContainer, StaggerItem, ScrollReveal } from "@/components/ui/motion";
import { getSystemSettings } from "@/features/settings/queries";
import { getOrganizationProfile } from "@/features/organization/queries";

export const revalidate = 0; // Ensure fresh data on dynamic updates

export const metadata = {
  title: "Tentang Kami — Brotherhood Community Portal",
  description: "Sejarah, visi, misi, dan ikrar safety riding komunitas motor Brotherhood.",
};

export default async function AboutPage() {
  const [org, settings] = await Promise.all([getOrganizationProfile(), getSystemSettings()]);
  const paragraphs = org.founderStory.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const facts = [
    { label: "Pendiri", value: org.founders.trim() },
    { label: "Berdiri", value: [org.foundedMonth, settings.foundedYear].map((v) => v?.trim()).filter(Boolean).join(" ") },
    { label: "Tempat berdiri", value: org.foundedPlace.trim() },
  ].filter((f) => f.value);

  return (
    <div className="py-16 sm:py-24 bg-[#0B0D12] min-h-screen text-[#F5F5F2]">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-20">
        {/* Header with High-Impact Typography */}
        <FadeInSlideUp trigger="mount" duration={800} className="max-w-4xl space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-muted-gold uppercase tracking-widest">
            <span className="h-1.5 w-6 bg-muted-gold rounded-full" />
            <span>{org.historySubtitle || "Profil & Sejarah Organisasi"}</span>
          </div>
          <h1 className="text-4xl sm:text-6xl font-display font-bold uppercase tracking-tight text-bone leading-none whitespace-pre-line">
            {org.historyTitle || (
              <>
                MENJELAJAH DENGAN KEHORMATAN, <br />
                <span className="text-metallic-gold">BERSAUDARA DALAM KEBAIKAN</span>
              </>
            )}
          </h1>
        </FadeInSlideUp>

        {/* Founding story, edited in Admin > Visi, Misi & SOP > Sejarah */}
        {(paragraphs.length > 0 || facts.length > 0) && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 border-t border-white/15 pt-10 sm:pt-14">
            {facts.length > 0 && (
              <dl className="lg:col-span-4 space-y-6">
                {facts.map((f) => (
                  <div key={f.label}>
                    <dt className="text-sm text-neutral-400">{f.label}</dt>
                    <dd className="mt-1 font-display text-xl sm:text-2xl font-bold leading-snug text-white">{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="lg:col-span-8 space-y-5 max-w-2xl">
              {org.storyTitle.trim() && (
                <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase leading-tight text-white">
                  {org.storyTitle}
                </h2>
              )}
              {paragraphs.map((text, i) => (
                <p key={i} className="text-base sm:text-lg leading-relaxed text-neutral-300">
                  {text}
                </p>
              ))}
            </div>
          </section>
        )}

        {/* Vision & Mission Bento */}
        <SectionReveal>
          <StaggerContainer className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* VISI */}
            <StaggerItem index={0}>
              <div className="tactical-panel rounded-2xl border border-muted-gold/40 bg-gradient-to-br from-charcoal via-asphalt to-charcoal p-8 sm:p-10 space-y-5 shadow-2xl relative h-full">
                <div className="flex items-center justify-between">
                  <div className="h-12 w-12 rounded-xl bg-charcoal border border-muted-gold/50 flex items-center justify-center text-muted-gold shadow-md">
                    <Target className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-mono uppercase tracking-widest text-muted-gold">
                    {org.visionBadge || "VISION 2030"}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-bone uppercase tracking-wide">
                  {org.visionTitle || "Visi Komunitas"}
                </h2>
                <p className="text-xs sm:text-sm text-bone-muted leading-relaxed font-sans">
                  {org.visionText}
                </p>
              </div>
            </StaggerItem>

            {/* MISI POKOK */}
            <StaggerItem index={1}>
              <div className="tactical-panel rounded-2xl border border-white/10 bg-gradient-to-br from-charcoal via-asphalt to-charcoal p-8 sm:p-10 space-y-5 shadow-2xl relative h-full">
                <div className="flex items-center justify-between">
                  <div className="h-12 w-12 rounded-xl bg-charcoal border border-white/10 flex items-center justify-center text-muted-gold shadow-md">
                    <HeartHandshake className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-mono uppercase tracking-widest text-bone-muted">
                    {org.missionBadge || "CORE MISSION"}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-bone uppercase tracking-wide">
                  {org.missionTitle || "Misi Pokok"}
                </h2>
                <ul className="space-y-3 text-xs sm:text-sm text-bone-muted font-sans">
                  {org.missions?.map((mission, index) => (
                    <li key={index} className="flex items-start gap-2.5">
                      <CheckCircle className="h-4 w-4 text-muted-gold shrink-0 mt-0.5" />
                      <span>{mission}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </StaggerItem>
          </StaggerContainer>
        </SectionReveal>

        {/* Safety Riding Pledge — Tactical Stamped Manifesto / SOP Jalanan */}
        <SectionReveal>
          <div
            id="safety-pledge"
            className="rounded-3xl border-2 border-muted-gold/40 bg-gradient-to-b from-charcoal via-tarmac to-charcoal p-8 sm:p-14 relative overflow-hidden shadow-2xl"
          >
            <div className="max-w-4xl space-y-8 relative z-10">
              <div className="flex items-center gap-2 text-muted-gold font-mono text-xs uppercase tracking-widest">
                <AlertTriangle className="h-4 w-4" />
                <span>{org.sopBadge || "SOP Jalanan & Dokumen Resmi Ikrar"}</span>
              </div>

              <h2 className="text-3xl sm:text-5xl font-display font-bold uppercase tracking-tight text-bone leading-tight">
                {org.sopTitle || (
                  <>
                    5 IKRAR KESELAMATAN BERKENDARA <br />
                    <span className="text-metallic-gold">ANGGOTA BROTHERHOOD</span>
                  </>
                )}
              </h2>

              <StaggerContainer className="space-y-4 pt-2">
                {org.sopItems?.map((item, index) => (
                  <StaggerItem key={index} index={index}>
                    <div
                      className="flex gap-5 items-start p-4 rounded-xl bg-charcoal/80 border border-white/5"
                    >
                      <span className="font-display font-bold text-3xl shrink-0 text-muted-gold">
                        {item.number || `0${index + 1}`}
                      </span>
                      <div>
                        <h4 className="font-display font-bold text-bone text-lg uppercase tracking-wider">
                          {item.title}
                        </h4>
                        <p className="text-xs sm:text-sm text-bone-muted leading-relaxed font-sans">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </StaggerItem>
                ))}
              </StaggerContainer>
            </div>
          </div>
        </SectionReveal>

        {/* CTA Banner */}
        <SectionReveal>
          <div className="border-t border-white/10 pt-12 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="space-y-1">
              <h3 className="text-2xl font-display font-bold text-bone uppercase tracking-wider">
                Tertarik Bergabung Dengan Komunitas Kami?
              </h3>
              <p className="text-xs sm:text-sm text-bone-muted font-sans">
                Pendaftaran anggota baru dibuka sepanjang tahun dengan seleksi adab berkendara yang
                transparan.
              </p>
            </div>
            <Link href="/join">
              <Button
                size="lg"
                className="tactical-cut font-display font-bold uppercase tracking-wider text-xs py-6 sm:py-3.5 bg-gradient-to-r from-muted-gold to-forged-gold text-charcoal hover:brightness-110"
              >
                <span>Formulir Pendaftaran</span>
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </Link>
          </div>
        </SectionReveal>
      </div>
    </div>
  );
}
