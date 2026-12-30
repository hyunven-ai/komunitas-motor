import Link from "next/link";
import Image from "next/image";
import { Shield, CheckCircle2, AlertTriangle, ArrowLeft, Bike, Calendar, MapPin } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createAdminClient } from "@/lib/supabase/admin";
import { DigitalKtaCard } from "@/components/member/digital-kta-card";

export const metadata = {
  title: "Verifikasi Keaslian KTA — Brotherhood Community Portal",
  description: "Hasil verifikasi keabsahan Kartu Tanda Anggota resmi Brotherhood Motorcycle Community.",
  // These pages show a person, so a shared link must not end up in search results
  robots: { index: false, follow: false },
};

export default async function VerifyCardPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const decodedToken = decodeURIComponent(token || "").trim();

  const adminSupabase = createAdminClient();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decodedToken);

  const findMember = (column: "id" | "qr_verification_token" | "member_number", value: string) =>
    adminSupabase
      .from("members")
      .select(`
      id,
      user_id,
      member_number,
      status,
      motorcycle_model,
      motorcycle_plate,
      motorcycle_year,
      joined_date,
      qr_verification_token
    `)
      .eq(column, value)
      .maybeSingle();

  // QR codes carry the token (or member id); the form on /verify sends the member number
  let { data: member } = await findMember("qr_verification_token", decodedToken);
  // Member numbers are sequential and easy to guess, so only the random token shows the photo
  const openedByToken = !!member;
  if (!member && isUuid) ({ data: member } = await findMember("id", decodedToken));
  if (!member && !isUuid)
    ({ data: member } = await findMember("member_number", decodedToken.toUpperCase()));

  let fullName = "Anggota Brotherhood";
  let city = "-";
  let bloodType = "-";
  let photoUrl: string | null = null;

  if (member) {
    const { data: profile } = await adminSupabase
      .from("profiles")
      .select("full_name, display_name, city, blood_type, avatar_url")
      .eq("id", member.user_id)
      .maybeSingle();

    if (profile?.full_name) {
      fullName = profile.full_name;
    } else {
      const { data: appData } = await adminSupabase
        .from("membership_applications")
        .select("full_name, city")
        .eq("user_id", member.user_id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (appData?.full_name) {
        fullName = appData.full_name;
      }
      if (appData?.city && city === "-") {
        city = appData.city;
      }
    }

    if (openedByToken) photoUrl = profile?.avatar_url ?? null;
    if (profile?.city) city = profile.city;
    if (profile?.blood_type) bloodType = profile.blood_type;
  }

  const isValid = !!member;
  const isActive = member?.status === "active";

  const formatJoinedDate = (dateStr: string | null) => {
    if (!dateStr) return "-";
    try {
      return new Date(dateStr).toLocaleDateString("id-ID", {
        timeZone: "Asia/Jakarta",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="min-h-screen bg-charcoal text-bone flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[300px] bg-muted-gold/5 blur-[120px] rounded-full pointer-events-none" />

      {/* Brand Icon */}
      <div className="mb-6 flex flex-col items-center text-center">
        <Image
          src="/logo.png"
          alt="Borneo Brotherhood"
          width={260}
          height={58}
          priority
          className="h-14 sm:h-16 w-auto object-contain drop-shadow-[0_2px_14px_rgba(239,68,68,0.35)]"
        />
        <p className="text-xs tracking-wider text-red-400 font-mono uppercase mt-1.5 font-semibold">
          Sistem Verifikasi KTA Resmi
        </p>
      </div>

      <Card className="w-full max-w-md border-muted-gold/40 bg-asphalt/90 shadow-2xl backdrop-blur-md">
        <CardHeader className="text-center pb-4 border-b border-white/10 space-y-2">
          {isValid ? (
            <div className="space-y-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-950/80 text-emerald-400 border border-emerald-500/40">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <Badge variant="gold" className="text-xs font-mono font-bold tracking-wider">
                ANGGOTA RESMI & TERVERIFIKASI
              </Badge>
              <CardTitle className="text-xl font-display font-black uppercase text-bone">
                KTA Sah Terdaftar
              </CardTitle>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-950/80 text-red-400 border border-red-500/40">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <Badge variant="destructive" className="text-xs">
                TIDAK TERDAFTAR
              </Badge>
              <CardTitle className="text-xl font-display font-black uppercase text-bone">
                KTA Tidak Ditemukan
              </CardTitle>
            </div>
          )}
        </CardHeader>

        <CardContent className="pt-6 space-y-4">
          {isValid && member ? (
            <div className="space-y-4">
              {/* Official Digital KTA Visual Replica */}
              <div className="w-full drop-shadow-xl">
                <DigitalKtaCard
                  fullName={fullName}
                  memberNumber={member.member_number}
                  motorcyclePlate={member.motorcycle_plate || "-"}
                  motorcycleModel={member.motorcycle_model || undefined}
                  joinedDate={member.joined_date || "-"}
                  validUntil="SEUMUR HIDUP"
                  photoUrl={photoUrl}
                  status={member.status || "active"}
                  priority
                />
              </div>

              {photoUrl ? (
                <div className="relative flex items-center gap-4">
                  <Image
                    src={photoUrl}
                    alt={`Foto ${fullName}`}
                    width={128}
                    height={160}
                    unoptimized
                    className="h-40 w-32 shrink-0 rounded-md border border-white/15 object-cover"
                  />
                  <p className="text-sm leading-relaxed text-bone">
                    Cocokkan foto ini dengan wajah pembawa kartu. Kalau berbeda, kartu ini bukan miliknya.
                  </p>
                </div>
              ) : (
                <p className="text-xs leading-relaxed text-bone-muted">
                  {openedByToken
                    ? "Anggota ini belum mengunggah foto."
                    : "Foto anggota hanya tampil saat kode QR di kartunya dipindai."}
                </p>
              )}

              <div className="rounded-lg bg-charcoal p-4 border border-white/5 space-y-3">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <span className="text-xs text-bone-muted uppercase">Nama Anggota</span>
                  <span className="text-sm font-display font-bold text-bone uppercase">{fullName}</span>
                </div>

                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <span className="text-xs text-bone-muted uppercase">Nomor Anggota (KTA)</span>
                  <span className="text-xs font-mono font-bold text-muted-gold">{member.member_number}</span>
                </div>

                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <span className="text-xs text-bone-muted uppercase">Status Keanggotaan</span>
                  <span className={`text-xs font-bold ${isActive ? "text-emerald-400" : "text-amber-400"}`}>
                    {isActive ? "Aktif (Good Standing)" : member.status?.toUpperCase() || "TERDAFTAR"}
                  </span>
                </div>

                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <span className="text-xs text-bone-muted uppercase">Tanggal Bergabung</span>
                  <span className="text-xs text-bone">{formatJoinedDate(member.joined_date)}</span>
                </div>

                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <span className="text-xs text-bone-muted uppercase">Tipe Motor Terdaftar</span>
                  <span className="text-xs text-bone">{member.motorcycle_model || "-"}</span>
                </div>

                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <span className="text-xs text-bone-muted uppercase">Nomor Polisi (Plat)</span>
                  <span className="text-xs font-mono text-muted-gold">{member.motorcycle_plate || "-"}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs text-bone-muted uppercase">Kota / Domisili</span>
                  <span className="text-xs text-bone">{city}</span>
                </div>
              </div>

              <div className="text-xs text-bone-muted leading-relaxed text-center">
                Data ini diambil langsung dari catatan keanggotaan resmi Brotherhood Motorcycle Community saat halaman dibuka.
              </div>
            </div>
          ) : (
            <p className="text-xs text-bone-muted text-center py-4 leading-relaxed">
              Nomor anggota, kode QR, atau tautan ini tidak cocok dengan data keanggotaan aktif yang sah di Brotherhood. Waspada terhadap potensi pemalsuan kartu atau keanggotaan.
            </p>
          )}
        </CardContent>

        <CardFooter className="flex flex-col gap-2 pt-0 border-t border-white/5">
          <Link href="/verify" className="w-full">
            <Button className="w-full text-xs">Periksa Kartu Lain</Button>
          </Link>
          <Link href="/" className="w-full">
            <Button variant="outline" className="w-full text-xs gap-2">
              <ArrowLeft className="h-4 w-4" />
              <span>Buka Website Resmi Brotherhood</span>
            </Button>
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
