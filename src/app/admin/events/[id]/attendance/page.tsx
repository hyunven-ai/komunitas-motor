"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  QrCode,
  Camera,
  CameraOff,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Users,
  Search,
  ArrowLeft,
  Sparkles,
} from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, CloseButton, PageTitle } from "@/components/admin/ui";
import { NotConnectedNotice } from "@/components/ui/notice";
import { IS_MOCK_MODE } from "@/lib/mock-mode";
import { Input } from "@/components/ui/input";
import { verifyAndCheckinAction, manualCheckinAction, type CheckinResultData } from "@/features/events/actions";

interface ParticipantItem {
  id: string;
  memberNumber: string;
  fullName: string;
  motorcycle: string;
  plate: string;
  status: "attended" | "confirmed" | "registered";
  attendedAt?: string;
}

const INITIAL_PARTICIPANTS: ParticipantItem[] = [
  {
    id: "mem-012",
    memberNumber: "BMC-2026-0012",
    fullName: "Bambang Wijaya",
    motorcycle: "Kawasaki Versys 650",
    plate: "B 4421 KBR",
    status: "confirmed",
  },
  {
    id: "mem-001",
    memberNumber: "BMC-2018-0001",
    fullName: "Aryo Perkasa",
    motorcycle: "BMW R1250GS Adv",
    plate: "B 1001 ARY",
    status: "attended",
    attendedAt: "05.15 WIB",
  },
  {
    id: "mem-004",
    memberNumber: "BMC-2018-0004",
    fullName: "Hendrik 'Bison'",
    motorcycle: "Honda Africa Twin",
    plate: "B 4400 BSN",
    status: "attended",
    attendedAt: "05.22 WIB",
  },
  {
    id: "mem-033",
    memberNumber: "BMC-2020-0033",
    fullName: "Teguh Supriyadi",
    motorcycle: "Honda CB500X",
    plate: "F 3321 SO",
    status: "confirmed",
  },
  {
    id: "mem-056",
    memberNumber: "BMC-2021-0056",
    fullName: "Ilham Satria",
    motorcycle: "Suzuki V-Strom 650",
    plate: "B 5500 HMS",
    status: "confirmed",
  },
];

export default function EventAttendanceScannerPage() {
  const params = useParams();
  const eventId = (params?.id as string) || "evt-south-2026";

  const [activeTab, setActiveTab] = React.useState<"camera" | "manual">("camera");
  const [scannerStarted, setScannerStarted] = React.useState(false);
  const [scannerError, setScannerError] = React.useState<string | null>(null);
  const [lastResult, setLastResult] = React.useState<{
    success: boolean;
    message: string;
    data?: CheckinResultData;
  } | null>(null);

  const [participants, setParticipants] = React.useState<ParticipantItem[]>(IS_MOCK_MODE ? INITIAL_PARTICIPANTS : []);
  const [searchManual, setSearchManual] = React.useState("");

  const scannerRef = React.useRef<Html5Qrcode | null>(null);
  const isProcessingRef = React.useRef(false);
  const lastScanRef = React.useRef({ code: "", at: 0 });

  // Start Camera QR Scanner
  const startScanner = async () => {
    setScannerError(null);
    try {
      if (!scannerRef.current) {
        scannerRef.current = new Html5Qrcode("reader");
      }

      await scannerRef.current.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0,
        },
        async (decodedText) => {
          // The ticket stays in view after a scan; reading it again would replace the result with "already present"
          const last = lastScanRef.current;
          if (isProcessingRef.current || (last.code === decodedText && Date.now() - last.at < 10000)) return;
          isProcessingRef.current = true;

          let res: Awaited<ReturnType<typeof verifyAndCheckinAction>>;
          try {
            res = await verifyAndCheckinAction({ eventId, tokenHash: decodedText });
            lastScanRef.current = { code: decodedText, at: Date.now() };
          } catch {
            res = { success: false, message: "Tidak bisa terhubung ke server. Pindai ulang tiket ini." };
          }
          setLastResult(res);

          if (res.success && res.data) {
            // Update local participants state
            setParticipants((prev) =>
              prev.map((p) =>
                p.memberNumber === res.data?.memberNumber
                  ? { ...p, status: "attended", attendedAt: res.data.checkedInAt }
                  : p
              )
            );
          }

          // Reset scan lock after 2 seconds
          setTimeout(() => {
            isProcessingRef.current = false;
          }, 2000);
        },
        () => {
          // ignore frame decode misses
        }
      );

      setScannerStarted(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal mengakses kamera ponsel";
      setScannerError(msg);
      setScannerStarted(false);
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current && scannerStarted) {
      try {
        await scannerRef.current.stop();
        setScannerStarted(false);
      } catch (err) {
        console.error("Error stopping scanner:", err);
      }
    }
  };

  React.useEffect(() => {
    return () => {
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  // Manual Check-in Handler
  const handleManualCheckin = async (participant: ParticipantItem) => {
    const res = await manualCheckinAction(eventId, participant.id);
    setLastResult(res);

    if (res.success) {
      setParticipants((prev) =>
        prev.map((p) =>
          p.id === participant.id
            ? { ...p, status: "attended", attendedAt: res.data?.checkedInAt || "05.30 WIB" }
            : p
        )
      );
    }
  };

  // Test scan trigger for local testing without camera
  const handleTestScan = async (type: "valid" | "duplicate" | "invalid") => {
    const token =
      type === "valid"
        ? "evt_att_token_touring_selatan_bw0012"
        : type === "duplicate"
        ? "evt_att_token_touring_selatan_bw0012"
        : "evt_att_token_invalid_fake";

    const res = await verifyAndCheckinAction({ eventId, tokenHash: token });
    setLastResult(res);

    if (res.success && res.data) {
      setParticipants((prev) =>
        prev.map((p) =>
          p.memberNumber === res.data?.memberNumber
            ? { ...p, status: "attended", attendedAt: res.data.checkedInAt }
            : p
        )
      );
    }
  };

  const attendedCount = participants.filter((p) => p.status === "attended").length;
  const totalCount = participants.length;

  const filteredManual = participants.filter(
    (p) =>
      p.fullName.toLowerCase().includes(searchManual.toLowerCase()) ||
      p.memberNumber.toLowerCase().includes(searchManual.toLowerCase()) ||
      p.plate.toLowerCase().includes(searchManual.toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <Link
            href="/admin/events"
            className="inline-flex items-center gap-1.5 text-sm text-neutral-400 hover:text-white mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Manajemen Event</span>
          </Link>
          <PageTitle title="Presensi peserta">Pindai kode QR tiket di titik kumpul, atau catat manual.</PageTitle>
        </div>

        {/* Attendance Counter Badge */}
        {totalCount > 0 && (
        <div className="rounded-md border border-white/15 px-4 py-2 text-right">
          <p className="text-xs text-neutral-400">Kehadiran Peserta</p>
          <p className="text-xl tabular-nums font-bold text-emerald-400">
            {attendedCount} / {totalCount} Hadir
          </p>
        </div>
        )}
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex rounded-lg border border-white/10 p-1">
        <button
          onClick={() => {
            setActiveTab("camera");
          }}
          className={`flex-1 py-2 text-sm font-bold rounded-md flex items-center justify-center gap-2 transition-colors ${
            activeTab === "camera"
              ? "bg-white/10"
              : "text-neutral-400 hover:text-white"
          }`}
        >
          <Camera className="h-4 w-4" />
          <span>Kamera Scanner QR</span>
        </button>

        <button
          onClick={() => {
            stopScanner();
            setActiveTab("manual");
          }}
          className={`flex-1 py-2 text-sm font-bold rounded-md flex items-center justify-center gap-2 transition-colors ${
            activeTab === "manual"
              ? "bg-white/10"
              : "text-neutral-400 hover:text-white"
          }`}
        >
          <Users className="h-4 w-4" />
          <span>Presensi Manual</span>
        </button>
      </div>

      {/* SCANNER NOTIFICATION POPUP */}
      {lastResult && (
        <div
          className={`p-4 rounded-md border flex items-start gap-3 transition-all ${
            lastResult.success
              ? "bg-emerald-950/80 border-white/15 text-emerald-100"
              : "bg-red-950/80 border-white/15 text-red-100"
          }`}
        >
          {lastResult.success ? (
            <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <XCircle className="h-6 w-6 text-red-400 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 space-y-1">
            <p className="font-bold text-sm">
              {lastResult.success ? "Check-In Berhasil!" : "Gagal Melakukan Check-In"}
            </p>
            <p className="text-sm opacity-90">{lastResult.message}</p>
            {lastResult.data && (
              <div className="pt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums font-semibold text-emerald-300">
                <span>Rider: {lastResult.data.memberName}</span>
                <span>No. KTA: {lastResult.data.memberNumber}</span>
                <span>Waktu: {lastResult.data.checkedInAt}</span>
              </div>
            )}
          </div>
          <CloseButton onClick={() => setLastResult(null)} />
        </div>
      )}

      {/* TAB 1: CAMERA SCANNER */}
      {activeTab === "camera" && (
        <div className="space-y-6">
          <Card className="border-white/15 p-6 flex flex-col items-center text-center space-y-4">
            {/* Viewport for html5-qrcode */}
            <div className="w-full max-w-sm aspect-square rounded-md border-2 border-dashed border-white/15 flex flex-col items-center justify-center relative overflow-hidden">
              <div id="reader" className="w-full h-full" />

              {!scannerStarted && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 space-y-3 z-10">
                  <QrCode className="h-16 w-16 text-neutral-500" />
                  <p className="text-sm text-neutral-400 max-w-xs">
                    Posisikan kamera ponsel ke kode QR tiket peserta untuk mencatat kehadiran.
                  </p>
                  <Button
                    onClick={startScanner}
                    size="sm"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Aktifkan Kamera Scanner</span>
                  </Button>
                </div>
              )}
            </div>

            {scannerError && (
              <div className="flex items-center gap-2 text-sm text-red-300 bg-red-950/60 border border-white/15 p-3 rounded-lg max-w-sm">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                <span>{scannerError}</span>
              </div>
            )}

            {scannerStarted && (
              <div className="flex items-center gap-3">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={stopScanner}
                >
                  <CameraOff className="h-4 w-4" />
                  <span>Matikan Kamera</span>
                </Button>
              </div>
            )}

            {/* Quick Test Triggers (For testing on Laptop / Desktop without camera) */}
            {IS_MOCK_MODE && (
            <div className="border-t border-white/5 pt-4 w-full max-w-sm">
              <p className="text-xs tabular-nums text-white mb-2 flex items-center justify-center gap-1.5">
                <Sparkles className="h-3 w-3" /> Quick Simulate Check-In
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleTestScan("valid")}
                >
                  Simulasi Scan Valid
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleTestScan("invalid")}
                >
                  Simulasi Token Palsu
                </Button>
              </div>
            </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: MANUAL LOOKUP FALLBACK */}
      {activeTab === "manual" && (
        <Card className="border-white/10">
          <CardHeader>
            <CardTitle className="text-base flex items-center justify-between">
              <span>Daftar Peserta Terdaftar ({filteredManual.length})</span>
              <span className="text-sm text-neutral-400 font-normal">
                Fallback jika kamera peserta retak atau perangkat bermasalah
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
              <Input
                placeholder="Cari nama peserta, nomor KTA, atau nomor plat motor..."
                value={searchManual}
                onChange={(e) => setSearchManual(e.target.value)}
                className="pl-9 text-sm"
              />
            </div>

            {!IS_MOCK_MODE && (
              <NotConnectedNotice>
                Presensi manual belum terhubung ke daftar peserta yang sebenarnya. Gunakan kamera scanner QR untuk mencatat
                kehadiran.
              </NotConnectedNotice>
            )}

            <div className="divide-y divide-white/5">
              {filteredManual.map((p) => (
                <div
                  key={p.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white text-sm">{p.fullName}</span>
                      <span className="tabular-nums text-sm text-white font-bold">
                        {p.memberNumber}
                      </span>
                    </div>
                    <p className="text-sm text-neutral-400">
                      {p.motorcycle} &bull; Plat: <strong className="text-white">{p.plate}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {p.status === "attended" ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>HADIR ({p.attendedAt || "Tercatat"})</span>
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="default"
                        onClick={() => handleManualCheckin(p)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Check-In Manual</span>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
