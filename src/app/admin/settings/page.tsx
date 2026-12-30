"use client";

import * as React from "react";
import { LoadError } from "@/components/ui/notice";
import {
  Save,
  CheckCircle2,
  Building2,
  Shield,
  MessageCircle,
  ExternalLink,
  Phone,
  Loader2,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, CloseButton, PageTitle } from "@/components/admin/ui";
import { sendAdminChange } from "@/lib/admin-data";
import { ListPlaceholder } from "@/components/member/page-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CommunityStatsFields } from "@/components/admin/community-stats-fields";
import { BANK_FIELDS } from "@/features/settings/access";
import { SystemSettings, DEFAULT_SYSTEM_SETTINGS } from "@/features/settings/types";

export default function AdminSettingsPage() {
  const [settings, setSettings] = React.useState<SystemSettings>(DEFAULT_SYSTEM_SETTINGS);
  // Two separate kinds of access; the endpoint checks them again
  const [access, setAccess] = React.useState({ portal: false, bank: false });
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [isSaving, setIsSaving] = React.useState<boolean>(false);
  const [savedSuccess, setSavedSuccess] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Fetch settings from API
  const fetchSettings = React.useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/admin/settings");
      const json = await res.json();
      if (json.success && json.data) {
        setSettings((prev) => ({ ...prev, ...json.data }));
        setAccess(json.access);
        setLoadFailed(false);
      } else {
        setLoadFailed(true);
      }
    } catch (err) {
      console.error("Gagal memuat pengaturan:", err);
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  // Clean and format WhatsApp phone number
  const cleanWhatsAppNumber = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (digits.startsWith("0")) {
      return "62" + digits.slice(1);
    }
    return digits;
  };

  const formattedWhatsAppNumber = cleanWhatsAppNumber(settings.adminWhatsApp || "");
  const testWhatsAppUrl = `https://wa.me/${formattedWhatsAppNumber}?text=${encodeURIComponent("Halo Admin Brotherhood Community, ini adalah uji coba pesan WhatsApp dari Pengaturan Admin Panel.")}`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSavedSuccess(null);
    setErrorMessage(null);

    // Normalisasi nomor whatsapp sebelum disimpan
    const normalizedWhatsApp = cleanWhatsAppNumber(settings.adminWhatsApp);

    const full: SystemSettings = { ...settings, adminWhatsApp: normalizedWhatsApp };
    // Send only what this person can edit
    const payload = Object.fromEntries(
      Object.entries(full).filter(([key]) =>
        (BANK_FIELDS as readonly string[]).includes(key) ? access.bank : access.portal
      )
    );

    try {
      const res = await sendAdminChange("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (json.success) {
        if (access.portal) setSettings(full);
        setSavedSuccess("Pengaturan tersimpan.");
        setTimeout(() => setSavedSuccess(null), 5000);
      } else {
        setErrorMessage(json.message || "Gagal menyimpan pengaturan.");
      }
    } catch (err) {
      console.error("Gagal simpan:", err);
      setErrorMessage("Terjadi kesalahan jaringan saat menyimpan data.");
    } finally {
      setIsSaving(false);
    }
  };

  if (loadFailed && !isLoading) {
    return <LoadError what="pengaturan" onRetry={fetchSettings} />;
  }

  if (isLoading) {
    return (
      <ListPlaceholder label="Memuat data pengaturan portal..." rows={4} />
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Pengaturan portal">{access.portal ? "Nomor WhatsApp admin dan identitas komunitas." : "Rekening tujuan iuran anggota."}</PageTitle>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={fetchSettings}
          className="self-start sm:self-auto"
        >
          <RefreshCw className="h-3.5 w-3.5 text-neutral-500" />
          <span>Muat Ulang</span>
        </Button>
      </div>

      {savedSuccess && (
        <div className="flex items-center justify-between p-4 border-l-2 border-emerald-500! bg-white/[0.04] text-emerald-200 text-sm">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{savedSuccess}</span>
          </div>
          <CloseButton onClick={() => setSavedSuccess(null)} />
        </div>
      )}

      {errorMessage && (
        <div className="flex items-center justify-between p-4 border-l-2 border-red-500! bg-white/[0.04] text-red-200 text-sm">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{errorMessage}</span>
          </div>
          <CloseButton onClick={() => setErrorMessage(null)} />
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {access.portal && (
          <>
            {/* 1. WHATSAPP ADMIN SETTING (TOP PRIORITY) */}
            <Card id="whatsapp" className="border-white/15 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1" />
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2.5 text-emerald-400">
                    <div className="p-1.5 rounded-lg bg-emerald-500/20 border border-white/15">
                      <MessageCircle className="h-4 w-4 text-[#25D366]" />
                    </div>
                    <span>Hotline WhatsApp Admin (Pendaftaran Calon Anggota)</span>
                  </CardTitle>
                  <Badge variant="default">
                    Prioritas Konfirmasi
                  </Badge>
                </div>
                <CardDescription className="text-sm text-neutral-400 pt-1">
                  Nomor WhatsApp ini digunakan sebagai target konfirmasi langsung saat calon anggota selesai mengisi formulir di halaman pendaftaran (/join).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                  <div className="space-y-1.5">
                    <Label htmlFor="adminWhatsApp" className="text-sm font-semibold text-white flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-neutral-500" />
                      <span>Nomor WhatsApp Admin Aktif *</span>
                    </Label>
                    <Input
                      id="adminWhatsApp"
                      value={settings.adminWhatsApp}
                      onChange={(e) => setSettings({ ...settings, adminWhatsApp: e.target.value })}
                      placeholder="Contoh: 081299887711 atau 6281299887711"
                      className="text-sm tabular-nums border-white/20"
                      required
                    />
                    <p className="text-xs text-neutral-400">
                      Bisa dimasukkan dengan awalan <strong>08...</strong> atau <strong>628...</strong>. Sistem akan otomatis memformat ke standar internasional.
                    </p>
                  </div>

                  {/* Live Preview & Test Link */}
                  <div className="p-4 rounded-lg border border-white/15 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs tabular-nums text-emerald-400 font-bold">
                        Pratinjau Tautan WhatsApp
                      </span>
                      <span className="text-xs tabular-nums text-neutral-400">wa.me/{formattedWhatsAppNumber}</span>
                    </div>
                    <p className="text-xs text-neutral-400 truncate">
                      Target URL: <code className="text-white tabular-nums">https://wa.me/{formattedWhatsAppNumber}</code>
                    </p>
                    <a
                      href={testWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 w-full px-3 py-2 rounded-md font-bold text-sm text-black bg-[#25D366] hover:bg-[#20ba59] transition-all active:scale-[0.98]"
                    >
                      <MessageCircle className="h-3.5 w-3.5 fill-black" />
                      <span>Uji Coba Tautan WhatsApp</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2">
                  <Label htmlFor="whatsAppGreeting" className="text-sm text-white">
                    Kalimat Salam Pembuka / Template Konfirmasi (Opsional)
                  </Label>
                  <Textarea
                    id="whatsAppGreeting"
                    rows={2}
                    value={settings.whatsAppGreeting || ""}
                    onChange={(e) => setSettings({ ...settings, whatsAppGreeting: e.target.value })}
                    placeholder="Kalimat pembuka saat pesan WhatsApp terisi otomatis..."
                    className="text-sm border-white/10"
                  />
                  <p className="text-xs text-neutral-400">
                    Pesan ini akan disisipkan di baris pertama chat WhatsApp calon anggota sebelum rincian data pendaftarannya.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* 2. Identity */}
            <Card className="border-white/10">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Shield className="h-4 w-4 text-neutral-500" />
                  <span>Identitas Resmi Organisasi</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="siteName" className="text-sm">Nama Resmi Komunitas</Label>
                  <Input
                    id="siteName"
                    value={settings.siteName}
                    onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                    className="text-sm border-white/10"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="basecamp" className="text-sm">Alamat Sekretariat / Basecamp</Label>
                    <Input
                      id="basecamp"
                      value={settings.basecampAddress}
                      onChange={(e) => setSettings({ ...settings, basecampAddress: e.target.value })}
                      className="text-sm border-white/10"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="hotline" className="text-sm">Hotline Rescue / Darurat Touring</Label>
                    <Input
                      id="hotline"
                      value={settings.hotlinePhone}
                      onChange={(e) => setSettings({ ...settings, hotlinePhone: e.target.value })}
                      className="text-sm tabular-nums border-white/10"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="secretariatEmail" className="text-sm">Email Resmi Sekretariat</Label>
                    <Input
                      id="secretariatEmail"
                      type="email"
                      value={settings.secretariatEmail || ""}
                      onChange={(e) => setSettings({ ...settings, secretariatEmail: e.target.value })}
                      placeholder="sekretariat@brotherhood.id"
                      className="text-sm tabular-nums border-white/10"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 2.5. Angka komunitas di beranda */}
            <Card className="border-white/10">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Shield className="h-4 w-4 text-red-500" />
                  <span>Angka Komunitas di Beranda</span>
                </CardTitle>
                <CardDescription className="text-sm text-neutral-400 pt-1">
                  Tampil tepat di bawah banner utama beranda.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <CommunityStatsFields
                  value={settings}
                  onChange={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
                />
              </CardContent>
            </Card>
          </>
        )}

        {access.bank && (
          <Card className="border-white/10">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="h-4 w-4 text-neutral-500" />
                <span>Rekening Resmi Penampung Kas Komunitas</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="py-3 border-t border-white/10 space-y-2">
                  <Badge variant="default">Rekening utama (BCA)</Badge>
                  <div className="space-y-1">
                    <Label htmlFor="bcaNumber" className="text-xs text-neutral-400">Nomor Rekening BCA</Label>
                    <Input
                      id="bcaNumber"
                      value={settings.bcaAccountNumber || ""}
                      onChange={(e) => setSettings({ ...settings, bcaAccountNumber: e.target.value })}
                      className="text-sm tabular-nums border-white/10"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="bcaHolder" className="text-xs text-neutral-400">Atas Nama (A.N.)</Label>
                    <Input
                      id="bcaHolder"
                      value={settings.bcaAccountHolder || ""}
                      onChange={(e) => setSettings({ ...settings, bcaAccountHolder: e.target.value })}
                      className="text-sm border-white/10"
                    />
                  </div>
                </div>

                <div className="py-3 border-t border-white/10 space-y-2">
                  <Badge variant="secondary">Rekening operasional (mandiri)</Badge>
                  <div className="space-y-1">
                    <Label htmlFor="mandiriNumber" className="text-xs text-neutral-400">Nomor Rekening Mandiri</Label>
                    <Input
                      id="mandiriNumber"
                      value={settings.mandiriAccountNumber || ""}
                      onChange={(e) => setSettings({ ...settings, mandiriAccountNumber: e.target.value })}
                      className="text-sm tabular-nums border-white/10"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="mandiriHolder" className="text-xs text-neutral-400">Atas Nama (A.N.)</Label>
                    <Input
                      id="mandiriHolder"
                      value={settings.mandiriAccountHolder || ""}
                      onChange={(e) => setSettings({ ...settings, mandiriAccountHolder: e.target.value })}
                      className="text-sm border-white/10"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Bottom Save Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-white/10">
          <p className="text-xs text-neutral-400">
            Perubahan langsung berlaku di situs.
          </p>
          <Button
            type="submit"
            variant="default"
            disabled={isSaving}
            className="w-full sm:w-auto"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menyimpan Pengaturan...</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>Simpan Pengaturan Sekarang</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
