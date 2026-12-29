import Link from "next/link";
import { notFound } from "next/navigation";
import {
  MapPin,
  Clock,
  ArrowLeft,
  CheckCircle2,
  QrCode,
  Phone,
  FileCheck,
  CreditCard,
  AlertCircle,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { formatRupiah } from "@/lib/utils";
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

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <Link
          href="/member/events"
          className="inline-flex items-center gap-2 text-xs font-semibold text-bone-muted hover:text-muted-gold transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Agenda Event Saya</span>
        </Link>
      </div>

      {/* Main Status Header */}
      <Card className="border-muted-gold/40 bg-asphalt/80 p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 border-b border-white/10 pb-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              {isRegistered ? (
                <Badge variant={isPaid ? "success" : isSubmitted ? "warning" : "gold"}>
                  {isPaid
                    ? "TERDAFTAR & LUNAS"
                    : isSubmitted
                    ? "MENUNGGU VERIFIKASI"
                    : "BELUM DIBAYAR"}
                </Badge>
              ) : (
                <Badge variant="outline">BELUM TERDAFTAR</Badge>
              )}
              <span className="text-xs font-mono text-muted-gold">
                {category?.toUpperCase() || "TOURING"}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-black uppercase text-bone">
              {event.title}
            </h1>
            <p className="text-xs text-bone-muted">
              {formatDate(event.start_time)}
              {event.end_time && ` s/d ${formatDate(event.end_time)}`}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2 shrink-0">
            {isRegistered ? (
              <Link href={`/member/attendance?eventId=${event.id}`}>
                <Button size="sm" variant="default" className="text-xs font-bold gap-2">
                  <QrCode className="h-4 w-4" />
                  <span>Buka Tiket Presensi QR</span>
                </Button>
              </Link>
            ) : isOpen ? (
              <Link href="/member/events">
                <Button size="sm" variant="gold" className="text-xs font-bold">
                  Daftar Sekarang di Agenda
                </Button>
              </Link>
            ) : (
              <span className="text-xs text-bone-muted">Pendaftaran ditutup</span>
            )}

            {isRegistered && !isPaid && !isSubmitted && invoice && (
              <Link href={`/member/payments/${invoice.id}`}>
                <Button size="sm" variant="secondary" className="text-xs font-bold gap-1.5">
                  <CreditCard className="h-3.5 w-3.5" />
                  <span>Bayar Tagihan</span>
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Quick Info Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 text-xs text-bone-muted">
          <div className="space-y-1">
            <span className="text-xs uppercase text-bone-muted">Status Pembayaran</span>
            <p
              className={`font-bold flex items-center gap-1.5 ${
                isPaid ? "text-emerald-400" : isSubmitted ? "text-amber-400" : "text-bone"
              }`}
            >
              {isPaid ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Lunas {isFree ? "(Gratis)" : `(${formatRupiah(event.fee)})`}
                </>
              ) : isSubmitted ? (
                <>
                  <Clock className="h-3.5 w-3.5" /> Menunggu Verifikasi
                </>
              ) : (
                <>
                  <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
                  Belum Dibayar ({formatRupiah(event.fee)})
                </>
              )}
            </p>
          </div>

          <div className="space-y-1">
            <span className="text-xs uppercase text-bone-muted">Nomor Invoice</span>
            <p className="font-mono font-bold text-muted-gold">
              {invoice?.invoice_number ? `#${invoice.invoice_number}` : isFree ? "GRATIS" : "-"}
            </p>
          </div>

          <div className="space-y-1">
            <span className="text-xs uppercase text-bone-muted">Lokasi / Titik Kumpul</span>
            <p className="font-bold text-bone flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-muted-gold shrink-0" />
              <span>{event.location_name || "Basecamp Brotherhood"}</span>
            </p>
          </div>
        </div>
      </Card>

      {/* Itinerary & Meeting Point */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-white/10 bg-asphalt/60">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FileCheck className="h-4 w-4 text-muted-gold" />
              <span>Deskripsi & Instruksi Kegiatan</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-bone-muted">
            <div className="p-3 bg-charcoal rounded-md border border-white/5 space-y-1">
              <p className="font-semibold text-bone">Deskripsi Acara</p>
              <p className="whitespace-pre-line text-xs leading-relaxed text-bone-muted">
                {description || "Tidak ada rincian tambahan."}
              </p>
            </div>
            <div className="p-3 bg-charcoal rounded-md border border-white/5 space-y-1">
              <p className="font-semibold text-bone">Kelayakan BBM & Kendaraan</p>
              <p className="text-xs">
                Wajib tiba di meeting point dengan tangki bahan bakar terisi penuh (Full Tank) dan
                kondisi ban serta rem optimal.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-white/10 bg-asphalt/60">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Phone className="h-4 w-4 text-muted-gold" />
              <span>Kontak Panitia</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-bone-muted">
            <div className="p-3 bg-charcoal rounded-md border border-white/5 space-y-1">
              <p className="font-semibold text-bone">Sekretariat Brotherhood</p>
              <a
                href={`tel:${settings.hotlinePhone.replace(/[^+\d]/g, "")}`}
                className="inline-flex min-h-11 items-center text-muted-gold font-mono hover:underline"
              >
                {settings.hotlinePhone}
              </a>
              <p className="text-xs">Pusat koordinasi dan informasi resmi kegiatan</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
