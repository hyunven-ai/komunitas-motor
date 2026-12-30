"use client";

import * as React from "react";
import { LoadError } from "@/components/ui/notice";
import Link from "next/link";
import {
  Target,
  HeartHandshake,
  AlertTriangle,
  Save,
  CheckCircle2,
  Plus,
  Trash2,
  ExternalLink,
  RotateCcw,
  Loader2,
  BookOpen,
  Eye,
  ArrowUp,
  ArrowDown,
  Sparkles,
} from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, PageTitle } from "@/components/admin/ui";
import { sendAdminChange } from "@/lib/admin-data";
import { ListPlaceholder } from "@/components/member/page-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  OrganizationProfile,
  OrganizationPledgeItem,
  DEFAULT_ORGANIZATION_PROFILE,
} from "@/features/organization/types";

export default function AdminOrganizationPage() {
  const [profile, setProfile] = React.useState<OrganizationProfile>(DEFAULT_ORGANIZATION_PROFILE);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<"visi" | "misi" | "sop" | "sejarah">("visi");
  const [notification, setNotification] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Fetch initial data
  const [loadFailed, setLoadFailed] = React.useState(false);
  const loadProfile = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/admin/organization");
      const json = await res.json();
      if (json.success && json.data) {
        setProfile(json.data);
        setLoadFailed(false);
      } else {
        setLoadFailed(true);
      }
    } catch (err) {
      console.error("Gagal memuat profil organisasi:", err);
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  // Save changes
  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    setNotification(null);

    try {
      const res = await sendAdminChange("/api/admin/organization", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const json = await res.json();

      if (json.success) {
        setNotification({
          type: "success",
          message: "Visi, Misi Pokok, dan SOP Jalanan berhasil disimpan ke database!",
        });
        setTimeout(() => setNotification(null), 4500);
      } else {
        setNotification({
          type: "error",
          message: json.message || "Gagal menyimpan perubahan.",
        });
      }
    } catch {
      setNotification({
        type: "error",
        message: "Terjadi kesalahan koneksi saat menyimpan perubahan.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Reset to default
  const handleResetToDefault = () => {
    if (
      confirm(
        "Apakah Anda yakin ingin memulihkan seluruh teks visi, misi, dan SOP ke draf bawaan asli Brotherhood?"
      )
    ) {
      setProfile(DEFAULT_ORGANIZATION_PROFILE);
      setNotification({
        type: "success",
        message: "Data dikembalikan ke draf default. Klik 'Simpan Semua Perubahan' untuk menetapkan.",
      });
      setTimeout(() => setNotification(null), 4000);
    }
  };

  // Mission handlers
  const handleAddMission = () => {
    setProfile((prev) => ({
      ...prev,
      missions: [...prev.missions, ""],
    }));
  };

  const handleUpdateMission = (index: number, val: string) => {
    setProfile((prev) => {
      const updated = [...prev.missions];
      updated[index] = val;
      return { ...prev, missions: updated };
    });
  };

  const handleDeleteMission = (index: number) => {
    if (profile.missions.length <= 1) {
      alert("Minimal harus ada 1 butir misi pokok.");
      return;
    }
    setProfile((prev) => ({
      ...prev,
      missions: prev.missions.filter((_, i) => i !== index),
    }));
  };

  const handleMoveMission = (index: number, direction: "up" | "down") => {
    setProfile((prev) => {
      const updated = [...prev.missions];
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= updated.length) return prev;
      const temp = updated[index];
      updated[index] = updated[targetIndex];
      updated[targetIndex] = temp;
      return { ...prev, missions: updated };
    });
  };

  // SOP handlers
  const handleAddSop = () => {
    const nextNumber = String(profile.sopItems.length + 1).padStart(2, "0");
    const newItem: OrganizationPledgeItem = {
      number: nextNumber,
      title: "Aturan Baru",
      description: "Deskripsi SOP keselamatan atau tata tertib jalanan di sini...",
    };
    setProfile((prev) => ({
      ...prev,
      sopItems: [...prev.sopItems, newItem],
    }));
  };

  const handleUpdateSop = (index: number, field: keyof OrganizationPledgeItem, val: string) => {
    setProfile((prev) => {
      const updated = [...prev.sopItems];
      updated[index] = { ...updated[index], [field]: val };
      return { ...prev, sopItems: updated };
    });
  };

  const handleDeleteSop = (index: number) => {
    if (profile.sopItems.length <= 1) {
      alert("Minimal harus ada 1 aturan SOP jalanan.");
      return;
    }
    setProfile((prev) => ({
      ...prev,
      sopItems: prev.sopItems.filter((_, i) => i !== index),
    }));
  };

  const handleMoveSop = (index: number, direction: "up" | "down") => {
    setProfile((prev) => {
      const updated = [...prev.sopItems];
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= updated.length) return prev;
      const temp = updated[index];
      updated[index] = updated[targetIndex];
      updated[targetIndex] = temp;
      return { ...prev, sopItems: updated };
    });
  };

  if (loadFailed && !isLoading) {
    return <LoadError what="profil organisasi" onRetry={loadProfile} />;
  }

  if (isLoading) {
    return (
      <ListPlaceholder label="Memuat data profil & visi misi..." rows={4} />
    );
  }

  return (
    <div className="space-y-6 max-w-6xl pb-16">
      {/* HEADER SECTION */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Visi, misi, dan SOP">
          Teks yang tampil di halaman{" "}
          <Link href="/about" target="_blank" className="text-white underline underline-offset-4">
            Tentang Kami
          </Link>
          .
        </PageTitle>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/about" target="_blank">
            <Button
              variant="outline"
              size="sm"
            >
              <ExternalLink className="h-3.5 w-3.5 text-neutral-500" />
              <span>Lihat halaman</span>
            </Button>
          </Link>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleResetToDefault}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Kembalikan bawaan</span>
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={isSaving}
            onClick={() => handleSave()}
          >
            {isSaving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                <span>Simpan Semua Perubahan</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* NOTIFICATION BANNER */}
      {notification && (
        <div
          className={`flex items-center gap-2.5 p-3.5 rounded-md border text-sm animate-in fade-in ${
            notification.type === "success"
              ? "border-white/15 bg-emerald-950/60 text-emerald-200"
              : "border-white/15 bg-red-950/60 text-red-200"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
          )}
          <span className="font-medium">{notification.message}</span>
        </div>
      )}

      {/* NAVIGATION TABS */}
      <div className="flex border-b border-white/10 gap-2 overflow-x-auto text-sm">
        <button
          type="button"
          onClick={() => setActiveTab("visi")}
          className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 font-medium transition-colors ${
            activeTab === "visi"
              ? "border-red-600! text-white"
              : "border-transparent! text-neutral-400 hover:text-white"
          }`}
        >
          <Target className="h-4 w-4" />
          <span>Visi Komunitas</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("misi")}
          className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 font-medium transition-colors ${
            activeTab === "misi"
              ? "border-red-600! text-white"
              : "border-transparent! text-neutral-400 hover:text-white"
          }`}
        >
          <HeartHandshake className="h-4 w-4" />
          <span>Misi Pokok</span>
          <span
            className={`text-xs px-1.5 py-0.2 rounded-full tabular-nums ${
              activeTab === "misi" ? "text-white" : "text-neutral-400"
            }`}
          >
            {profile.missions.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("sop")}
          className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 font-medium transition-colors ${
            activeTab === "sop"
              ? "border-red-600! text-white"
              : "border-transparent! text-neutral-400 hover:text-white"
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
          <span>SOP Jalanan & Ikrar Safety</span>
          <span
            className={`text-xs px-1.5 py-0.2 rounded-full tabular-nums ${
              activeTab === "sop" ? "text-white" : "text-neutral-400"
            }`}
          >
            {profile.sopItems.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("sejarah")}
          className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 font-medium transition-colors ${
            activeTab === "sejarah"
              ? "border-red-600! text-white"
              : "border-transparent! text-neutral-400 hover:text-white"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Sejarah & Profil Singkat</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: VISI KOMUNITAS                                                     */}
      {/* ========================================================================= */}
      {activeTab === "visi" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <Card className="border-white/10">
              <CardHeader className="pb-3 border-b border-white/5">
                <CardTitle className="text-sm font-bold flex items-center gap-2 text-white">
                  <Target className="h-4 w-4 text-neutral-500" />
                  <span>Formulir Pengaturan Visi</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="visionBadge" className="text-sm">
                      Label Badge Visi (Atas)
                    </Label>
                    <Input
                      id="visionBadge"
                      value={profile.visionBadge}
                      onChange={(e) =>
                        setProfile((prev) => ({ ...prev, visionBadge: e.target.value }))
                      }
                      placeholder="e.g. VISION 2030"
                      className="text-sm tabular-nums"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="visionTitle" className="text-sm">
                      Judul Section Visi
                    </Label>
                    <Input
                      id="visionTitle"
                      value={profile.visionTitle}
                      onChange={(e) =>
                        setProfile((prev) => ({ ...prev, visionTitle: e.target.value }))
                      }
                      placeholder="e.g. Visi Komunitas"
                      className="text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="visionText" className="text-sm">
                      Teks Lengkap Pernyataan Visi *
                    </Label>
                    <span className="text-xs tabular-nums text-neutral-400">
                      {profile.visionText.length} karakter
                    </span>
                  </div>
                  <Textarea
                    id="visionText"
                    rows={6}
                    value={profile.visionText}
                    onChange={(e) =>
                      setProfile((prev) => ({ ...prev, visionText: e.target.value }))
                    }
                    placeholder="Tuliskan pernyataan visi komunitas jangka panjang di sini..."
                    className="text-sm leading-relaxed"
                  />
                  <p className="text-xs text-neutral-400">
                    Visi ini mencerminkan arah tujuan utama komunitas Brotherhood dalam keselamatan
                    berkendara, transparansi organisasi, dan persaudaraan tanpa sekat.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* PREVIEW CARD */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between text-sm text-neutral-400 tabular-nums">
              <span className="flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-neutral-500" />
                Live Preview (Tampilan Frontend)
              </span>
              <span className="text-xs text-amber-400/80">/about</span>
            </div>

            <div className="rounded-md border border-white/15 p-6 space-y-4 relative">
              <div className="flex items-center justify-between">
                <div className="h-10 w-10 rounded-md border border-white/15 flex items-center justify-center text-amber-300">
                  <Target className="h-5 w-5" />
                </div>
                <span className="text-xs tabular-nums text-amber-300">
                  {profile.visionBadge || "VISION"}
                </span>
              </div>
              <h2 className="text-xl font-display font-bold text-white">
                {profile.visionTitle || "Visi Komunitas"}
              </h2>
              <p className="text-sm text-neutral-400 leading-relaxed font-sans">
                {profile.visionText || "Teks visi belum diisi..."}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: MISI POKOK                                                         */}
      {/* ========================================================================= */}
      {activeTab === "misi" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <Card className="border-white/10">
              <CardHeader className="pb-3 border-b border-white/5 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-bold flex items-center gap-2 text-white">
                  <HeartHandshake className="h-4 w-4 text-neutral-500" />
                  <span>Daftar Butir Misi Pokok</span>
                </CardTitle>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddMission}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Butir Misi</span>
                </Button>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="missionBadge" className="text-sm">
                      Label Badge Misi
                    </Label>
                    <Input
                      id="missionBadge"
                      value={profile.missionBadge}
                      onChange={(e) =>
                        setProfile((prev) => ({ ...prev, missionBadge: e.target.value }))
                      }
                      placeholder="e.g. CORE MISSION"
                      className="text-sm tabular-nums"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="missionTitle" className="text-sm">
                      Judul Section Misi
                    </Label>
                    <Input
                      id="missionTitle"
                      value={profile.missionTitle}
                      onChange={(e) =>
                        setProfile((prev) => ({ ...prev, missionTitle: e.target.value }))
                      }
                      placeholder="e.g. Misi Pokok"
                      className="text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <Label className="text-sm text-white flex items-center justify-between">
                    <span>Butir Misi (Total: {profile.missions.length})</span>
                    <span className="text-xs text-neutral-400">Urutan dapat diatur</span>
                  </Label>

                  {profile.missions.map((mission, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 p-3 rounded-md border border-white/10 bg-black/40"
                    >
                      <div className="flex flex-col items-center justify-center gap-1 pt-1 shrink-0">
                        <span className="text-xs tabular-nums font-bold text-amber-300">
                          #{idx + 1}
                        </span>
                        <div className="flex flex-col gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveMission(idx, "up")}
                            className="p-1 rounded bg-white/5 hover:bg-white/10 text-neutral-400 disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Naikkan urutan"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === profile.missions.length - 1}
                            onClick={() => handleMoveMission(idx, "down")}
                            className="p-1 rounded bg-white/5 hover:bg-white/10 text-neutral-400 disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Turunkan urutan"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex-1 space-y-1">
                        <Textarea
                          rows={2}
                          value={mission}
                          onChange={(e) => handleUpdateMission(idx, e.target.value)}
                          placeholder={`Tulis butir misi ke-${idx + 1}...`}
                          className="text-sm"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteMission(idx)}
                        className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-white/15 transition shrink-0 mt-1"
                        title="Hapus butir misi"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* PREVIEW CARD */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between text-sm text-neutral-400 tabular-nums">
              <span className="flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-neutral-500" />
                Live Preview (Tampilan Frontend)
              </span>
              <span className="text-xs text-amber-400/80">/about</span>
            </div>

            <div className="rounded-md border border-white/10 p-6 space-y-4 relative">
              <div className="flex items-center justify-between">
                <div className="h-10 w-10 rounded-md border border-white/10 flex items-center justify-center text-amber-300">
                  <HeartHandshake className="h-5 w-5" />
                </div>
                <span className="text-xs tabular-nums text-neutral-400">
                  {profile.missionBadge || "CORE MISSION"}
                </span>
              </div>
              <h2 className="text-xl font-display font-bold text-white">
                {profile.missionTitle || "Misi Pokok"}
              </h2>
              <ul className="space-y-2.5 text-sm text-neutral-400 font-sans">
                {profile.missions.map((m, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-neutral-500 shrink-0 mt-0.5" />
                    <span>{m || "(Teks butir misi kosong)"}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: SOP JALANAN & IKRAR SAFETY RIDING                                  */}
      {/* ========================================================================= */}
      {activeTab === "sop" && (
        <div className="space-y-4">
          <Card className="border-white/10">
            <CardHeader className="pb-3 border-b border-white/5 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold flex items-center gap-2 text-white">
                  <AlertTriangle className="h-4 w-4 text-neutral-500" />
                  <span>Daftar Aturan SOP Jalanan & Ikrar Keselamatan</span>
                </CardTitle>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Aturan konvoi resmi dan standar operasional touring komunitas.
                </p>
              </div>

              <Button
                type="button"
                size="sm"
                onClick={handleAddSop}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Aturan SOP</span>
              </Button>
            </CardHeader>

            <CardContent className="space-y-4 pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="sopBadge" className="text-sm">
                    Label Dokumen SOP
                  </Label>
                  <Input
                    id="sopBadge"
                    value={profile.sopBadge}
                    onChange={(e) =>
                      setProfile((prev) => ({ ...prev, sopBadge: e.target.value }))
                    }
                    placeholder="e.g. SOP Jalanan & Dokumen Resmi Ikrar"
                    className="text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sopTitle" className="text-sm">
                    Judul Utama Ikrar Keselamatan
                  </Label>
                  <Input
                    id="sopTitle"
                    value={profile.sopTitle}
                    onChange={(e) =>
                      setProfile((prev) => ({ ...prev, sopTitle: e.target.value }))
                    }
                    placeholder="e.g. 5 IKRAR KESELAMATAN BERKENDARA ANGGOTA BROTHERHOOD"
                    className="text-sm"
                  />
                </div>
              </div>

              {/* LIST OF SOP ITEMS */}
              <div className="space-y-3 pt-3">
                {profile.sopItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-md border border-white/10 bg-black/40 space-y-3 relative group"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-white/5 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums text-sm font-bold text-amber-300 px-2 py-0.5 rounded border border-white/15">
                          #{item.number || String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="text-sm font-bold text-white">Aturan Atribut SOP</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveSop(idx, "up")}
                          className="p-1 rounded bg-white/5 hover:bg-white/10 text-neutral-400 disabled:opacity-30 disabled:cursor-not-allowed"
                          title="Pindah ke atas"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === profile.sopItems.length - 1}
                          onClick={() => handleMoveSop(idx, "down")}
                          className="p-1 rounded bg-white/5 hover:bg-white/10 text-neutral-400 disabled:opacity-30 disabled:cursor-not-allowed"
                          title="Pindah ke bawah"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSop(idx)}
                          className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-white/15 transition"
                          title="Hapus aturan ini"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-2 space-y-1">
                        <Label className="text-xs text-neutral-400">Nomor Urut</Label>
                        <Input
                          value={item.number}
                          onChange={(e) => handleUpdateSop(idx, "number", e.target.value)}
                          placeholder="01"
                          className="text-sm tabular-nums text-center"
                        />
                      </div>

                      <div className="sm:col-span-10 space-y-1">
                        <Label className="text-xs text-neutral-400">Judul / Pokok Aturan *</Label>
                        <Input
                          value={item.title}
                          onChange={(e) => handleUpdateSop(idx, "title", e.target.value)}
                          placeholder="e.g. Kelayakan Teknis Kendaraan"
                          className="text-sm font-semibold text-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-400">
                        Penjelasan Narasi & Larangan / Kewajiban
                      </Label>
                      <Textarea
                        rows={2}
                        value={item.description}
                        onChange={(e) => handleUpdateSop(idx, "description", e.target.value)}
                        placeholder="Uraikan detail SOP, perlengkapan yang wajib dibawa, atau larangan terkait..."
                        className="text-sm leading-relaxed"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: SEJARAH & PROFIL SINGKAT                                           */}
      {/* ========================================================================= */}
      {activeTab === "sejarah" && (
        <Card className="border-white/10">
          <CardHeader className="pb-3 border-b border-white/5">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-white">
              <BookOpen className="h-4 w-4 text-neutral-500" />
              <span>Profil Header & Narasi Sejarah Komunitas</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="space-y-1.5">
              <Label htmlFor="historySubtitle" className="text-sm">
                Sub-Judul Label (Kategori)
              </Label>
              <Input
                id="historySubtitle"
                value={profile.historySubtitle}
                onChange={(e) =>
                  setProfile((prev) => ({ ...prev, historySubtitle: e.target.value }))
                }
                placeholder="e.g. Profil & Sejarah Organisasi"
                className="text-sm tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="historyTitle" className="text-sm">
                Slogan / Judul Utama Halaman
              </Label>
              <Input
                id="historyTitle"
                value={profile.historyTitle}
                onChange={(e) =>
                  setProfile((prev) => ({ ...prev, historyTitle: e.target.value }))
                }
                placeholder="e.g. MENJELAJAH DENGAN KEHORMATAN, BERSAUDARA DALAM KEBAIKAN"
                className="text-sm font-display uppercase font-bold"
              />
            </div>

            {profile.founderStory === DEFAULT_ORGANIZATION_PROFILE.founderStory && (
              <p className="rounded-lg border border-white/15 px-4 py-3 text-sm text-amber-300">
                Cerita di bawah masih teks sementara. Periksa juga pendiri, bulan, dan tempat berdiri, lalu ganti dengan yang sebenarnya.
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="founders" className="text-sm">
                  Pendiri
                </Label>
                <Input
                  id="founders"
                  value={profile.founders}
                  onChange={(e) => setProfile((prev) => ({ ...prev, founders: e.target.value }))}
                  placeholder="Contoh: nama para pendiri"
                  className="text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="foundedMonth" className="text-sm">
                  Bulan Berdiri
                </Label>
                <Input
                  id="foundedMonth"
                  value={profile.foundedMonth}
                  onChange={(e) => setProfile((prev) => ({ ...prev, foundedMonth: e.target.value }))}
                  placeholder="Contoh: Januari"
                  className="text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="foundedPlace" className="text-sm">
                  Tempat Berdiri
                </Label>
                <Input
                  id="foundedPlace"
                  value={profile.foundedPlace}
                  onChange={(e) => setProfile((prev) => ({ ...prev, foundedPlace: e.target.value }))}
                  placeholder="Contoh: Sungai Pinyuh"
                  className="text-sm"
                />
              </div>
            </div>
            <p className="text-sm text-neutral-400">
              Tahun berdiri diatur di Pengaturan Portal, bagian Angka Komunitas. Isian yang dikosongkan tidak ditampilkan.
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="storyTitle" className="text-sm">
                Judul Cerita
              </Label>
              <Input
                id="storyTitle"
                value={profile.storyTitle}
                onChange={(e) => setProfile((prev) => ({ ...prev, storyTitle: e.target.value }))}
                placeholder="Contoh: Berawal dari hobi, menjadi saudara"
                className="text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="founderStory" className="text-sm">
                Cerita Pendiri
              </Label>
              <Textarea
                id="founderStory"
                rows={14}
                value={profile.founderStory}
                onChange={(e) => setProfile((prev) => ({ ...prev, founderStory: e.target.value }))}
                placeholder="Ceritakan bagaimana komunitas ini dimulai..."
                className="text-sm leading-relaxed"
              />
              <p className="text-sm text-neutral-400">Beri satu baris kosong untuk memulai paragraf baru.</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* BOTTOM FLOATING SAVE BAR */}
      <div className="flex items-center justify-between py-3 border-t border-white/10">
        <div className="flex items-center gap-2 text-sm text-neutral-400">
          <Sparkles className="h-4 w-4 text-neutral-500" />
          <span>Perubahan akan langsung terlihat di seluruh halaman website publik.</span>
        </div>

        <Button
          type="button"
          disabled={isSaving}
          onClick={() => handleSave()}
        >
          {isSaving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Menyimpan Perubahan...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4" />
              <span>Simpan Semua Perubahan</span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
