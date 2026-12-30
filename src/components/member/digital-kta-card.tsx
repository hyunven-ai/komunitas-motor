"use client";

import * as React from "react";
import Image from "next/image";
import QRCode from "qrcode";
import { QrCode } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DigitalKtaCardProps {
  fullName?: string;
  memberNumber?: string;
  nrta?: string;
  motorcyclePlate?: string;
  motorcycleModel?: string;
  joinedDate?: string;
  validUntil?: string;
  photoUrl?: string | null;
  qrDataUrl?: string;
  status?: string;
  className?: string;
  priority?: boolean;
  /** Copy on the hidden print sheet: its pictures have to load before the sheet is shown */
  printCopy?: boolean;
}

/**
 * DigitalKtaCard
 * High-tech official KTA card for Borneo Brotherhood Motorcycle Community.
 * Renders dynamically on top of the official graphic template (/images/kta-template.webp)
 * with proportional container queries and pixel-precision border radius matching the card boundary.
 */
export function DigitalKtaCard({
  fullName = "BAMBANG WIJAYA",
  memberNumber = "BMC-2024-0012",
  nrta,
  motorcyclePlate = "KB 4521 XX",
  motorcycleModel,
  joinedDate = "Oktober 2024",
  validUntil = "SEUMUR HIDUP",
  photoUrl,
  qrDataUrl,
  status = "active",
  className,
  priority = false,
  printCopy = false,
}: DigitalKtaCardProps) {
  // Format fallback NRTA if not explicitly provided
  const displayNrta = React.useMemo(() => {
    if (nrta) return nrta;
    if (!memberNumber) return "NRTA-001";
    const digitsOnly = memberNumber.replace(/[^0-9]/g, "");
    const cleanNum = digitsOnly ? digitsOnly.slice(-4) : "0001";
    return `NRTA-${cleanNum}`;
  }, [nrta, memberNumber]);

  const isActive = status?.toLowerCase() === "active";

  // Auto-generate high-res, edge-to-edge QR Code if not supplied externally
  const [autoQr, setAutoQr] = React.useState<string>("");

  React.useEffect(() => {
    if (qrDataUrl) return;

    const token = memberNumber || "BMC-OFFICIAL";
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://brotherhood.id";
    const targetUrl = `${origin}/verify/card/${token}`;

    QRCode.toDataURL(targetUrl, {
      width: 400,
      margin: 0,
      color: {
        dark: "#000000",
        light: "#FFFFFF",
      },
    })
      .then((dataUri) => setAutoQr(dataUri))
      .catch((err) => console.error("Failed to generate KTA QR:", err));
  }, [qrDataUrl, memberNumber]);

  const activeQr = qrDataUrl || autoQr;

  return (
    <div
      className={cn(
        "@container relative w-full aspect-[1024/682] select-none overflow-hidden",
        "rounded-[22px] sm:rounded-[32px] md:rounded-[36px]",
        "border border-red-500/20",
        "shadow-[0_12px_40px_rgba(0,0,0,0.8),0_0_30px_rgba(220,38,38,0.2)]",
        className
      )}
      style={{
        borderRadius: "clamp(20px, 8.8%, 42px)",
      }}
    >
      {/* 1. High-Tech Card Template Graphic */}
      <Image
        src="/images/kta-template.webp"
        alt="KTA Digital Borneo Brotherhood"
        fill
        priority={priority}
        loading={printCopy ? "eager" : undefined}
        unoptimized={printCopy}
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 500px, 600px"
        className="object-cover pointer-events-none select-none"
      />

      {/* 2. Photo / Avatar Slot (FOTO ANGGOTA Frame) */}
      <div
        className="absolute overflow-hidden flex items-center justify-center pointer-events-none"
        style={{
          left: "6.84%",
          top: "29.62%",
          width: "20.12%",
          height: "37.4%",
          borderRadius: "1.8cqw",
        }}
      >
        {photoUrl ? (
          <Image
            src={photoUrl}
            alt={fullName}
            fill
            unoptimized
            loading="eager"
            className="object-cover"
          />
        ) : (
          /* When no custom photo is uploaded, template's native red shield & 'FOTO ANGGOTA' shines through */
          null
        )}
      </div>

      {/* 3. Member Name Slot ("NAMA ANGGOTA") */}
      <div
        className="absolute flex items-center px-1 pointer-events-none"
        style={{
          left: "31.0%",
          top: "35.8%",
          width: "34.0%",
          height: "4.4%",
        }}
      >
        <span className="font-display font-extrabold text-white uppercase tracking-wider truncate text-[clamp(9px,2.8cqw,17px)] leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          {fullName}
        </span>
      </div>

      {/* 4. Member Number Slot ("No. ANGGOTA") */}
      <div
        className="absolute flex items-center px-1 pointer-events-none"
        style={{
          left: "31.0%",
          top: "49.3%",
          width: "34.0%",
          height: "5.2%",
        }}
      >
        <span className="font-mono font-extrabold text-red-400 tracking-wider truncate text-[clamp(8px,2.4cqw,15px)] leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          {memberNumber}
        </span>
      </div>

      {/* 5. NRTA Slot ("NRTA:") */}
      <div
        className="absolute flex items-center px-1 pointer-events-none"
        style={{
          left: "31.0%",
          top: "61.9%",
          width: "17.0%",
          height: "5.0%",
        }}
      >
        <span className="font-mono font-bold text-white tracking-tight sm:tracking-normal whitespace-nowrap text-[clamp(8px,2.1cqw,13px)] leading-none">
          {displayNrta}
        </span>
      </div>

      {/* 6. Plate Number Slot ("Plat:") - Spacious & Non-Truncating */}
      <div
        className="absolute flex items-center px-1 pointer-events-none"
        style={{
          left: "53.2%",
          top: "61.9%",
          width: "18.0%",
          height: "5.0%",
        }}
      >
        <span className="font-mono font-bold text-white tracking-tight sm:tracking-normal whitespace-nowrap text-[clamp(8px,2.1cqw,13px)] leading-none">
          {motorcyclePlate || "-"}
        </span>
      </div>

      {/* 7. Validity Slot ("Berlaku s/d:") */}
      <div
        className="absolute flex items-center px-1 pointer-events-none"
        style={{
          left: "34.8%",
          top: "75.4%",
          width: "37.0%",
          height: "5.5%",
        }}
      >
        <span className="font-mono font-bold text-neutral-100 uppercase tracking-wider truncate text-[clamp(8px,2.3cqw,13px)] leading-none">
          {validUntil}
        </span>
      </div>

      {/* 8. Masa Berlaku Value Pill (Bottom Left) - Centered in Capsule */}
      <div
        className="absolute flex items-center justify-center text-center pointer-events-none"
        style={{
          left: "20.2%",
          top: "85.0%",
          width: "18.0%",
          height: "3.8%",
        }}
      >
        <span className="font-mono font-medium text-neutral-200 whitespace-nowrap text-[clamp(7px,1.8cqw,11px)] leading-none">
          {validUntil === "SEUMUR HIDUP" ? "Seumur Hidup" : validUntil}
        </span>
      </div>

      {/* 9. Joined Date Value Pill ("Bergabung:") - Centered in Capsule */}
      <div
        className="absolute flex items-center justify-center text-center pointer-events-none"
        style={{
          left: "17.6%",
          top: "89.6%",
          width: "17.4%",
          height: "3.8%",
        }}
      >
        <span className="font-mono font-medium text-neutral-300 whitespace-nowrap text-[clamp(7px,1.8cqw,11px)] leading-none">
          {joinedDate}
        </span>
      </div>

      {/* 10. QR Code Frame (Bracketed Scanner Target at Bottom Right) - Full Size Fill */}
      <div
        className="absolute flex items-center justify-center p-[2%] pointer-events-none"
        style={{
          left: "80.47%",
          top: "68.62%",
          width: "14.16%",
          height: "21.70%",
        }}
      >
        {activeQr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activeQr}
            alt="Verifikasi QR KTA"
            className="w-full h-full object-contain"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center p-1">
            <QrCode className="w-full h-full text-neutral-800 animate-pulse" />
          </div>
        )}
      </div>

      {/* 11. Dynamic Status Override (If not Active) */}
      {!isActive && (
        <div
          className="absolute flex items-center justify-center bg-amber-950/90 border border-amber-500 rounded-full px-2"
          style={{
            left: "80.5%",
            top: "14%",
            width: "14.5%",
            height: "5.5%",
          }}
        >
          <span className="text-[clamp(6px,1.8cqw,10px)] font-mono font-bold text-amber-300 uppercase tracking-wider">
            {status}
          </span>
        </div>
      )}
    </div>
  );
}

const CARD_TERMS = [
  "Bukti sah keanggotaan resmi Borneo Brotherhood.",
  "Tunjukkan saat touring, kopdar, dan klaim diskon mitra.",
  "Hanya untuk pemilik terdaftar, tidak dapat dipindahtangankan.",
  "Pemegang wajib mematuhi AD/ART dan aturan safety riding.",
];

/**
 * DigitalKtaCardBack
 * Reverse side of the KTA, drawn on /images/kta-template-back.webp with the same frame, header
 * and size as the front. The contact block stays out when the portal settings are not available.
 */
export function DigitalKtaCardBack({
  memberNumber,
  contactPhone,
  contactAddress,
  className,
  printCopy = false,
}: {
  memberNumber?: string;
  contactPhone?: string;
  contactAddress?: string;
  className?: string;
  printCopy?: boolean;
}) {
  return (
    <div
      className={cn(
        "@container relative w-full aspect-[1024/682] select-none overflow-hidden text-white",
        "border border-red-500/20",
        "shadow-[0_12px_40px_rgba(0,0,0,0.8),0_0_30px_rgba(220,38,38,0.2)]",
        className
      )}
      style={{ borderRadius: "clamp(20px, 8.8%, 42px)" }}
    >
      <Image
        src="/images/kta-template-back.webp"
        alt="Borneo Brotherhood Motorcycle Community Indonesia"
        fill
        loading={printCopy ? "eager" : undefined}
        unoptimized={printCopy}
        sizes="(max-width: 640px) 100vw, 500px"
        className="object-cover pointer-events-none"
      />

      <div className="absolute" style={{ left: "6.9%", right: "5.6%", top: "29.4%" }}>
        <p className="font-display font-bold uppercase tracking-wider text-red-400 text-[2.9cqw] leading-none">
          Ketentuan pemegang kartu
        </p>
        <ol className="mt-[2.3cqw] space-y-[1.5cqw] text-[2.75cqw] leading-tight text-neutral-100">
          {CARD_TERMS.map((term, index) => (
            <li key={term} className="flex gap-[1.4cqw]">
              <span className="w-[2cqw] shrink-0 font-bold text-red-400">{index + 1}</span>
              <span>{term}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="absolute" style={{ left: "28.4%", right: "5.6%", top: "72%" }}>
        {contactPhone && (
          <div className="text-[2.5cqw] leading-snug text-neutral-200">
            <p>
              Menemukan kartu ini? Hubungi <strong className="whitespace-nowrap text-white">{contactPhone}</strong>
            </p>
            {contactAddress && <p className="line-clamp-2 text-neutral-400">{contactAddress}</p>}
          </div>
        )}
      </div>

      <div
        className="absolute flex items-end justify-between gap-[2cqw] text-[2.5cqw] leading-none"
        style={{ left: "28.4%", right: "5.6%", bottom: "7.6%" }}
      >
        <span className="font-mono font-bold text-red-400">{memberNumber}</span>
        <span className="text-neutral-300">borneobikers.com/verify</span>
      </div>
    </div>
  );
}
