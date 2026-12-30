"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import QRCode from "qrcode";
import {
  Download,
  Share2,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  Lock,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LoadError } from "@/components/ui/notice";
import { useMember } from "@/context/member-context";
import { KtaPhotoEditor } from "@/components/member/kta-photo-editor";
import { loadMemberData, lastMemberData } from "@/lib/member-data";
import { DigitalKtaCard, DigitalKtaCardBack } from "@/components/member/digital-kta-card";

interface CardContact {
  hotlinePhone?: string;
  basecampAddress?: string;
}

const SETTINGS_URL = "/api/settings";

export default function DigitalCardPage() {
  const { member, loading, refreshMember } = useMember();
  const [qrDataUrl, setQrDataUrl] = React.useState<string>("");
  const [isFlipped, setIsFlipped] = React.useState<boolean>(false);
  const [copied, setCopied] = React.useState<boolean>(false);

  const [contact, setContact] = React.useState(() => lastMemberData<CardContact>(SETTINGS_URL));

  React.useEffect(() => {
    // The back of the card works without the contact block
    loadMemberData<CardContact>(SETTINGS_URL)
      .then(setContact)
      .catch((err) => console.error("Gagal memuat kontak untuk KTA:", err));
  }, []);

  // Secure verification token (from member record or member number)
  const verificationToken = member?.qrVerificationToken || member?.memberNumber || "";
  const verificationUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/verify/card/${verificationToken || "loading"}`
      : `http://localhost:3000/verify/card/${verificationToken || "loading"}`;

  React.useEffect(() => {
    if (!verificationToken) return;
    // Generate QR Code containing strictly the verification URL (No sensitive PII inside the QR)
    QRCode.toDataURL(verificationUrl, {
      width: 400,
      margin: 0,
      color: {
        dark: "#000000",
        light: "#FFFFFF",
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error("Error generating QR code:", err));
  }, [verificationUrl, verificationToken]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(verificationUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const printSheet = React.useRef<HTMLDivElement>(null);

  const handlePrint = async () => {
    // A picture that is still loading would leave a hole in the printed card
    const pictures = Array.from(printSheet.current?.querySelectorAll("img") ?? []);
    await Promise.all(pictures.map((picture) => picture.decode().catch(() => undefined)));
    window.print();
  };

  if (!member) {
    return loading ? (
      <p role="status" className="py-16 text-center text-sm text-bone-muted">Memuat KTA Anda...</p>
    ) : (
      <LoadError what="KTA Anda" onRetry={refreshMember} />
    );
  }

  const front = {
    fullName: member.fullName,
    memberNumber: member.memberNumber,
    motorcyclePlate: member.motorcyclePlate || "-",
    motorcycleModel: member.motorcycleModel,
    joinedDate: member.joinedDate || "-",
    photoUrl: member.avatarUrl,
    qrDataUrl,
    status: member.status,
  };
  const back = {
    memberNumber: member.memberNumber,
    contactPhone: contact?.hotlinePhone,
    contactAddress: contact?.basecampAddress,
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto py-4">
      {/* Outside the portal layout, so globals.css can print these two cards and nothing else */}
      {createPortal(
        <div ref={printSheet} className="kta-print-sheet">
          <div>
            <DigitalKtaCard {...front} printCopy />
          </div>
          <div>
            <DigitalKtaCardBack {...back} printCopy />
          </div>
        </div>,
        document.body
      )}

      {/* Page Header */}
      <div className="text-center space-y-2">
        <Badge variant="gold">KARTU TANDA ANGGOTA DIGITAL (KTA)</Badge>
        <h1 className="text-3xl font-serif font-black uppercase text-bone">
          Kartu Identitas Resmi Brotherhood
        </h1>
        <p className="text-sm text-bone-muted max-w-lg mx-auto">
          Tunjukkan KTA ini saat registrasi touring, verifikasi kopdar, dan klaim benefit rekanan bengkel resmi Brotherhood.
        </p>
      </div>

      {/* Card Display Container */}
      <div className="flex flex-col items-center justify-center gap-6">
        {/* Interactive Flip Card */}
        <div className="w-full max-w-[460px] aspect-[1024/682] perspective-[1200px]">
          <div
            role="button"
            tabIndex={0}
            aria-label={isFlipped ? "Lihat sisi depan KTA" : "Lihat sisi belakang KTA"}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              setIsFlipped(!isFlipped);
            }}
            className={`relative w-full h-full duration-500 rounded-[22px] sm:rounded-[36px] transition-transform transform-3d motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
              isFlipped ? "rotate-y-180" : ""
            }`}
            onClick={() => setIsFlipped(!isFlipped)}
            title="Klik untuk membalik kartu"
          >
            {/* FRONT OF THE CARD */}
            <div aria-hidden={isFlipped} className="absolute inset-0 backface-hidden">
              <DigitalKtaCard {...front} priority />
            </div>

            {/* BACK OF THE CARD */}
            <div aria-hidden={!isFlipped} className="absolute inset-0 backface-hidden rotate-y-180">
              <DigitalKtaCardBack {...back} />
            </div>
          </div>
        </div>

        {/* Flip Instruction Hint */}
        <p className="text-xs text-bone-muted flex items-center gap-1.5">
          <RefreshCw className="h-3.5 w-3.5 text-muted-gold" />
          <span>Klik kartu di atas untuk melihat sisi sebaliknya.</span>
        </p>

        <KtaPhotoEditor />

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button
            variant="default"
            onClick={handlePrint}
            className="gap-2 text-xs font-bold"
          >
            <Download className="h-4 w-4" />
            <span>Cetak / Simpan KTA</span>
          </Button>

          <Button
            variant="outline"
            onClick={handleCopyLink}
            className="gap-2 text-xs"
          >
            {copied ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span className="text-emerald-400">Tautan Tersalin!</span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4 text-muted-gold" />
                <span>Salin Tautan Verifikasi</span>
              </>
            )}
          </Button>

          <Link
            href={verificationToken ? `/verify/card/${verificationToken}` : "#"}
            target={verificationToken ? "_blank" : undefined}
          >
            <Button
              variant="ghost"
              disabled={!verificationToken || loading}
              className="gap-2 text-xs text-bone-muted hover:text-bone"
            >
              <ExternalLink className="h-4 w-4 text-muted-gold" />
              <span>Buka Halaman Verifikasi Publik</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Security Details Section */}
      <Card className="border-white/10 bg-asphalt/50 mt-8">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-muted-gold">
            <Lock className="h-5 w-5" />
            <h3 className="font-serif font-bold text-base text-bone">
              Keamanan Verifikasi KTA Tanpa Bocor Data Pribadi
            </h3>
          </div>
          <p className="text-xs text-bone-muted leading-relaxed">
            Sesuai standar keamanan sistem informasi komunitas, kode QR pada kartu tidak menyimpan NIK KTP, alamat rumah, atau data rahasia lainnya secara mentah. Kode QR hanya berisi kode acak yang diperiksa langsung oleh sistem kami untuk menampilkan status keanggotaan yang sah dan valid. Foto Anda hanya tampil di halaman verifikasi yang dibuka dari kode QR atau tautan verifikasi Anda, tidak saat orang mengetik nomor anggota.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
