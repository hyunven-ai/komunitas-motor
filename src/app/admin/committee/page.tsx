"use client";

import * as React from "react";
import { LoadError } from "@/components/ui/notice";
import Link from "next/link";
import { Award, Shield, Users, Compass, Wrench, Megaphone, Star, Zap, Plus, Trash2, Pencil, Save, CheckCircle2, ExternalLink, RotateCcw, Loader2, AlertTriangle, ArrowUp, ArrowDown, X, UploadCloud, Image as 
  Sparkles, BookOpen, Camera, Bike } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, PageTitle } from "@/components/admin/ui";
import { sendAdminChange } from "@/lib/admin-data";
import { ListPlaceholder } from "@/components/member/page-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  CommitteeMemberItem,
  CommitteePageData,
  DEFAULT_COMMITTEE_DATA,
  PRESET_AVATARS,
} from "@/features/committee/types";

const AVAILABLE_ICONS = [
  { name: "Shield", label: "Perisai (Presiden/Pimpinan)", icon: Shield },
  { name: "Award", label: "Medali (Wakil/Bendahara)", icon: Award },
  { name: "Users", label: "Komunitas (Sekjen/Keanggotaan)", icon: Users },
  { name: "Compass", label: "Kompas (Road Captain/Touring)", icon: Compass },
  { name: "Wrench", label: "Kunci Pas (Safety Officer)", icon: Wrench },
  { name: "Megaphone", label: "Megafon (Humas & Media)", icon: Megaphone },
  { name: "Star", label: "Bintang (Dewan Kehormatan)", icon: Star },
  { name: "Zap", label: "Petir (Divisi Khusus)", icon: Zap },
] as const;

export default function AdminCommitteePage() {
  const [data, setData] = React.useState<CommitteePageData>(DEFAULT_COMMITTEE_DATA);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);

  // Modals
  const [showMemberModal, setShowMemberModal] = React.useState(false);
  const [editingMember, setEditingMember] = React.useState<CommitteeMemberItem | null>(null);
  const [memberToDelete, setMemberToDelete] = React.useState<CommitteeMemberItem | null>(null);
  const [quickPhotoMember, setQuickPhotoMember] = React.useState<CommitteeMemberItem | null>(null);

  const [activeTab, setActiveTab] = React.useState<"members" | "pageInfo">("members");
  const [uploadLoading, setUploadLoading] = React.useState(false);
  const [avatarMode, setAvatarMode] = React.useState<"upload" | "url" | "preset">("upload");

  // Form states for Member Modal
  const [formName, setFormName] = React.useState("");
  const [formPosition, setFormPosition] = React.useState("");
  const [formCode, setFormCode] = React.useState("");
  const [formMemberNumber, setFormMemberNumber] = React.useState("");
  const [formMotorcycle, setFormMotorcycle] = React.useState("");
  const [formRoleDescription, setFormRoleDescription] = React.useState("");
  const [formIconName, setFormIconName] = React.useState<CommitteeMemberItem["iconName"]>("Shield");
  const [formAvatarUrl, setFormAvatarUrl] = React.useState("");

  const [notification, setNotification] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Load committee data
  const [loadFailed, setLoadFailed] = React.useState(false);
  const loadData = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/admin/committee");
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
        setLoadFailed(false);
      } else {
        setLoadFailed(true);
      }
    } catch (err) {
      console.error("Gagal memuat data komite:", err);
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  // Save all changes
  const handleSave = async (overrideData?: CommitteePageData) => {
    const payload = overrideData || data;
    setIsSaving(true);
    setNotification(null);

    try {
      const res = await sendAdminChange("/api/admin/committee", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (json.success) {
        setNotification({
          type: "success",
          message: "Data susunan pengurus & foto profil berhasil disimpan ke database!",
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
        "Apakah Anda yakin ingin memulihkan seluruh susunan pengurus ke draf bawaan asli Brotherhood (termasuk foto profil default)?"
      )
    ) {
      setData(DEFAULT_COMMITTEE_DATA);
      handleSave(DEFAULT_COMMITTEE_DATA);
    }
  };

  // Open modal for Create
  const handleOpenCreateModal = () => {
    setEditingMember(null);
    setFormName("");
    setFormPosition("");
    setFormCode("");
    setFormMemberNumber("BMC-2024-" + String(Math.floor(1000 + Math.random() * 9000)));
    setFormMotorcycle("");
    setFormRoleDescription("");
    setFormIconName("Shield");
    setFormAvatarUrl("");
    setAvatarMode("upload");
    setShowMemberModal(true);
  };

  // Open modal for Edit
  const handleOpenEditModal = (member: CommitteeMemberItem) => {
    setEditingMember(member);
    setFormName(member.name);
    setFormPosition(member.position);
    setFormCode(member.code);
    setFormMemberNumber(member.memberNumber);
    setFormMotorcycle(member.motorcycle);
    setFormRoleDescription(member.roleDescription);
    setFormIconName(member.iconName || "Shield");
    setFormAvatarUrl(member.avatarUrl || "");
    setAvatarMode("upload");
    setShowMemberModal(true);
  };

  // Upload file avatar for Main Modal
  const handleAvatarFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadLoading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "committee");

    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const resData = await res.json();
      if (resData.success && resData.data?.url) {
        setFormAvatarUrl(resData.data.url);
        setNotification({
          type: "success",
          message: "Foto profil berhasil diunggah ke Cloudflare R2!",
        });
        setTimeout(() => setNotification(null), 3000);
      } else {
        alert(resData.message || "Gagal mengunggah foto.");
      }
    } catch {
      alert("Terjadi kesalahan koneksi saat mengunggah foto.");
    } finally {
      setUploadLoading(false);
    }
  };

  // Quick Photo Upload directly from Card
  const handleQuickPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!quickPhotoMember) return;
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadLoading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "committee");

    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const resData = await res.json();
      if (resData.success && resData.data?.url) {
        const nextMembers = data.members.map((m) =>
          m.id === quickPhotoMember.id ? { ...m, avatarUrl: resData.data.url } : m
        );
        const nextData = { ...data, members: nextMembers };
        setData(nextData);
        setQuickPhotoMember(null);
        handleSave(nextData);
      } else {
        alert(resData.message || "Gagal mengunggah foto.");
      }
    } catch {
      alert("Terjadi kesalahan koneksi saat mengunggah foto.");
    } finally {
      setUploadLoading(false);
    }
  };

  // Quick Photo Set from URL / Preset
  const handleQuickPhotoSetUrl = (url: string) => {
    if (!quickPhotoMember) return;
    const nextMembers = data.members.map((m) =>
      m.id === quickPhotoMember.id ? { ...m, avatarUrl: url || undefined } : m
    );
    const nextData = { ...data, members: nextMembers };
    setData(nextData);
    setQuickPhotoMember(null);
    handleSave(nextData);
  };

  // Save member from Modal
  const handleSaveMemberModal = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formName.trim() || !formPosition.trim() || !formCode.trim()) {
      alert("Nama, Posisi Jabatan, dan Kode Singkat wajib diisi.");
      return;
    }

    if (editingMember) {
      // Update existing
      const updatedMembers = data.members.map((m) =>
        m.id === editingMember.id
          ? {
              ...m,
              name: formName.trim(),
              position: formPosition.trim(),
              code: formCode.trim().toUpperCase(),
              memberNumber: formMemberNumber.trim(),
              motorcycle: formMotorcycle.trim(),
              roleDescription: formRoleDescription.trim(),
              iconName: formIconName,
              avatarUrl: formAvatarUrl.trim() || undefined,
            }
          : m
      );

      const nextData = { ...data, members: updatedMembers };
      setData(nextData);
      setShowMemberModal(false);
      handleSave(nextData);
    } else {
      // Create new
      const newMember: CommitteeMemberItem = {
        id: "comm-" + Date.now(),
        name: formName.trim(),
        position: formPosition.trim(),
        code: formCode.trim().toUpperCase(),
        memberNumber: formMemberNumber.trim(),
        motorcycle: formMotorcycle.trim(),
        roleDescription: formRoleDescription.trim(),
        iconName: formIconName,
        avatarUrl: formAvatarUrl.trim() || undefined,
      };

      const nextData = { ...data, members: [...data.members, newMember] };
      setData(nextData);
      setShowMemberModal(false);
      handleSave(nextData);
    }
  };

  // Delete member
  const handleConfirmDelete = () => {
    if (!memberToDelete) return;
    const nextMembers = data.members.filter((m) => m.id !== memberToDelete.id);
    const nextData = { ...data, members: nextMembers };
    setData(nextData);
    setMemberToDelete(null);
    handleSave(nextData);
  };

  // Move member position
  const handleMoveMember = (index: number, direction: "up" | "down") => {
    const updated = [...data.members];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= updated.length) return;
    const temp = updated[index];
    updated[index] = updated[targetIndex];
    updated[targetIndex] = temp;

    const nextData = { ...data, members: updated };
    setData(nextData);
    handleSave(nextData);
  };

  if (loadFailed && !isLoading) {
    return <LoadError what="susunan pengurus" onRetry={loadData} />;
  }

  if (isLoading) {
    return (
      <ListPlaceholder label="Memuat data dewan pengurus..." rows={4} />
    );
  }

  return (
    <div className="space-y-6 max-w-6xl pb-16">
      {/* HEADER SECTION */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Dewan pengurus">
          Nama, jabatan, dan foto yang tampil di halaman{" "}
          <Link href="/committee" target="_blank" className="text-white underline underline-offset-4">
            Pengurus
          </Link>
          .
        </PageTitle>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/committee" target="_blank">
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
            variant="outline"
            size="sm"
            onClick={handleOpenCreateModal}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Pengurus</span>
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
                <span>Simpan Perubahan</span>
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
      <div className="flex gap-2 overflow-x-auto border-b border-white/10 text-sm">
        <button
          type="button"
          onClick={() => setActiveTab("members")}
          className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 font-medium transition-colors ${
            activeTab === "members"
              ? "border-red-600! text-white"
              : "border-transparent! text-neutral-400 hover:text-white"
          }`}
        >
          <Award className="h-4 w-4" />
          <span>Daftar pengurus</span>
          <span
            className={`text-xs px-1.5 py-0.2 rounded-full tabular-nums ${
              activeTab === "members" ? "text-white" : "text-neutral-400"
            }`}
          >
            {data.members.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("pageInfo")}
          className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 font-medium transition-colors ${
            activeTab === "pageInfo"
              ? "border-red-600! text-white"
              : "border-transparent! text-neutral-400 hover:text-white"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Judul dan ikrar</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: DAFTAR PENGURUS & PROMINENT FOTO PROFIL                            */}
      {/* ========================================================================= */}
      {activeTab === "members" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-sm text-neutral-400 tabular-nums">
            <span>
              Total: <strong className="text-white">{data.members.length}</strong> pengurus
            </span>
            <span>Klik foto untuk menggantinya</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {data.members.map((officer, idx) => {
              const matchedIcon =
                AVAILABLE_ICONS.find((i) => i.name === officer.iconName)?.icon || Shield;
              const IconComp = matchedIcon;

              return (
                <Card
                  key={officer.id || officer.code}
                  className="flex flex-col justify-between"
                >
                  <CardContent className="space-y-4 py-3">
                    {/* Top Bar: Code, Order, & Action buttons */}
                    <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
                      <div className="flex items-center gap-1.5 text-neutral-400">
                        <IconComp className="h-4 w-4" />
                        <span className="text-sm tabular-nums font-bold">
                          {officer.code}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveMember(idx, "up")}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-neutral-300 hover:bg-white/5 hover:text-white disabled:opacity-25"
                          title="Pindah ke atas"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === data.members.length - 1}
                          onClick={() => handleMoveMember(idx, "down")}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-neutral-300 hover:bg-white/5 hover:text-white disabled:opacity-25"
                          title="Pindah ke bawah"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(officer)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-neutral-300 hover:bg-white/5 hover:text-white"
                          title="Edit Pejabat"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setMemberToDelete(officer)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-neutral-300 hover:bg-red-950/60 hover:text-red-300"
                          title="Hapus Pejabat"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Member Profile Info with Prominent Image */}
                    <div className="flex items-center gap-3.5">
                      {/* Interactive Profile Photo Container */}
                      <div
                        onClick={() => setQuickPhotoMember(officer)}
                        className="relative h-20 w-20 rounded-md overflow-hidden shrink-0 cursor-pointer group/photo transition-all"
                        title="Klik untuk mengganti foto profil"
                      >
                        {officer.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={officer.avatarUrl}
                            alt={officer.name}
                            className="w-full h-full object-cover group-hover/photo:scale-105 transition-transform"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-neutral-500">
                            <IconComp className="h-7 w-7 opacity-70" />
                            <span className="text-xs tabular-nums text-neutral-400 mt-0.5">
                              No Photo
                            </span>
                          </div>
                        )}

                        {/* Quick Hover Overlay: Ubah Foto */}
                        <div className="absolute inset-0 bg-black/70 opacity-0 group-hover/photo:opacity-100 flex flex-col items-center justify-center text-white transition-opacity">
                          <Camera className="h-4 w-4" />
                          <span className="text-xs font-bold mt-0.5">Ubah Foto</span>
                        </div>
                      </div>

                      {/* Name, Position & KTA */}
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <h4 className="text-base font-semibold text-white truncate">
                            {officer.name}
                          </h4>
                        </div>

                        <p className="text-sm text-neutral-300 truncate">
                          {officer.position}
                        </p>

                        <div className="flex items-center gap-1.5 pt-0.5">
                          {officer.memberNumber && (
                            <Badge
                              variant="secondary"
                            >
                              {officer.memberNumber}
                            </Badge>
                          )}
                          <button
                            type="button"
                            onClick={() => setQuickPhotoMember(officer)}
                            className="flex items-center gap-1 text-xs text-white underline underline-offset-4"
                          >
                            <Camera className="h-3 w-3" />
                            <span>Ganti Foto</span>
                          </button>
                        </div>

                        {officer.motorcycle && (
                          <div className="flex items-center gap-1 text-xs text-neutral-400 truncate pt-0.5">
                            <Bike className="h-3 w-3 text-neutral-500 shrink-0" />
                            <span className="truncate">{officer.motorcycle}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Role Description */}
                    <p className="text-xs text-neutral-400 leading-relaxed border-t border-white/5 pt-2.5 line-clamp-3">
                      {officer.roleDescription || "Belum ada uraian tugas."}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: INFORMASI HALAMAN & PRINSIP KEPEMIMPINAN                           */}
      {/* ========================================================================= */}
      {activeTab === "pageInfo" && (
        <Card className="border-white/10">
          <CardHeader className="pb-3 border-b border-white/5">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-white">
              <BookOpen className="h-4 w-4 text-neutral-500" />
              <span>Header Halaman & Ikrar Dewan Pengurus</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="pageBadge" className="text-sm">
                  Label Badge Header
                </Label>
                <Input
                  id="pageBadge"
                  value={data.badge}
                  onChange={(e) => setData((prev) => ({ ...prev, badge: e.target.value }))}
                  placeholder="e.g. Organisasi & Kepengurusan"
                  className="text-sm tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pageTitle" className="text-sm">
                  Judul Utama Halaman
                </Label>
                <Input
                  id="pageTitle"
                  value={data.title}
                  onChange={(e) => setData((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. Dewan Pengurus & Pejabat Komunitas"
                  className="text-sm font-display uppercase font-bold"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pageDescription" className="text-sm">
                Keterangan Periode & Deskripsi Kepengurusan
              </Label>
              <Textarea
                id="pageDescription"
                rows={3}
                value={data.description}
                onChange={(e) => setData((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Tuliskan periode masa bakti (e.g. Periode 2024–2027) dan mandat pemilihan dewan pengurus..."
                className="text-sm leading-relaxed"
              />
            </div>

            <div className="border-t border-white/10 pt-4 space-y-3">
              <h4 className="text-sm font-bold text-amber-300">
                Kotak Komitmen: Prinsip Kepemimpinan Melayani
              </h4>

              <div className="space-y-1.5">
                <Label htmlFor="commitmentTitle" className="text-sm">
                  Judul Kotak Komitmen
                </Label>
                <Input
                  id="commitmentTitle"
                  value={data.commitmentTitle}
                  onChange={(e) =>
                    setData((prev) => ({ ...prev, commitmentTitle: e.target.value }))
                  }
                  placeholder="e.g. Prinsip Kepemimpinan Melayani"
                  className="text-sm font-display uppercase"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="commitmentDescription" className="text-sm">
                  Pernyataan Komitmen / Nilai Organisasi
                </Label>
                <Textarea
                  id="commitmentDescription"
                  rows={3}
                  value={data.commitmentDescription}
                  onChange={(e) =>
                    setData((prev) => ({ ...prev, commitmentDescription: e.target.value }))
                  }
                  placeholder="Pernyataan komitmen sukarela pengurus tanpa komersialisasi kas komunitas..."
                  className="text-sm leading-relaxed"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* BOTTOM FLOATING SAVE BAR */}
      <div className="flex items-center justify-between py-3 border-t border-white/10">
        <div className="flex items-center gap-2 text-sm text-neutral-400">
          <Sparkles className="h-4 w-4 text-neutral-500" />
          <span>Foto profil dan perubahan pengurus akan langsung tampil di seluruh halaman website publik.</span>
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

      {/* ========================================================================= */}
      {/* MODAL 1: TAMBAH / EDIT PEJABAT PENGURUS LENGKAP                           */}
      {/* ========================================================================= */}
      {showMemberModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <Badge variant="default">
                  {editingMember ? "EDIT DATA PENGURUS" : "TAMBAH PENGURUS BARU"}
                </Badge>
                <h3 className="font-display font-bold uppercase text-lg text-white mt-1">
                  {editingMember ? editingMember.name : "Pejabat Dewan Pengurus"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMemberModal(false)}
                className="h-8 w-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMemberModal} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="memberName" className="text-sm">
                    Nama Lengkap & Gelar *
                  </Label>
                  <Input
                    id="memberName"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Aryo Perkasa, S.T."
                    className="text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="memberNumber" className="text-sm">
                    Nomor KTA / Registrasi
                  </Label>
                  <Input
                    id="memberNumber"
                    value={formMemberNumber}
                    onChange={(e) => setFormMemberNumber(e.target.value)}
                    placeholder="e.g. BMC-2018-0001"
                    className="text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1.5">
                  <Label htmlFor="memberPosition" className="text-sm">
                    Nama Jabatan *
                  </Label>
                  <Input
                    id="memberPosition"
                    required
                    value={formPosition}
                    onChange={(e) => setFormPosition(e.target.value)}
                    placeholder="e.g. Ketua Umum (President)"
                    className="text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="memberCode" className="text-sm">
                    Kode Singkat *
                  </Label>
                  <Input
                    id="memberCode"
                    required
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="e.g. PRESIDENT"
                    className="text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="memberMotorcycle" className="text-sm">
                    Tipe Motor / Tunggangan
                  </Label>
                  <Input
                    id="memberMotorcycle"
                    value={formMotorcycle}
                    onChange={(e) => setFormMotorcycle(e.target.value)}
                    placeholder="e.g. BMW R1250GS Adventure"
                    className="text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="memberIcon" className="text-sm">
                    Ikon Divisi
                  </Label>
                  <select
                    id="memberIcon"
                    value={formIconName}
                    onChange={(e) =>
                      setFormIconName(e.target.value as CommitteeMemberItem["iconName"])
                    }
                    className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    {AVAILABLE_ICONS.map((ic) => (
                      <option key={ic.name} value={ic.name}>
                        {ic.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* FOTO PROFIL PEJABAT */}
              <div className="space-y-2 p-3 rounded-md border border-white/15 bg-black/50">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
                    <Camera className="h-4 w-4" />
                    Foto Profil Pejabat (Profile Image)
                  </Label>
                  <div className="flex items-center gap-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setAvatarMode("upload")}
                      className={`px-2 py-0.5 rounded transition ${
                        avatarMode === "upload"
                          ? "font-bold"
                          : "text-neutral-400 hover:text-white"
                      }`}
                    >
                      Upload File
                    </button>
                    <button
                      type="button"
                      onClick={() => setAvatarMode("preset")}
                      className={`px-2 py-0.5 rounded transition ${
                        avatarMode === "preset"
                          ? "font-bold"
                          : "text-neutral-400 hover:text-white"
                      }`}
                    >
                      Pilih Koleksi
                    </button>
                    <button
                      type="button"
                      onClick={() => setAvatarMode("url")}
                      className={`px-2 py-0.5 rounded transition ${
                        avatarMode === "url"
                          ? "font-bold"
                          : "text-neutral-400 hover:text-white"
                      }`}
                    >
                      Input URL
                    </button>
                  </div>
                </div>

                {avatarMode === "upload" && (
                  <div className="flex items-center gap-3">
                    <label className="flex items-center justify-center gap-2 px-3 py-2 border border-dashed border-white/15 rounded-lg cursor-pointer bg-black/30 text-sm text-white hover:text-amber-400 transition w-full">
                      {uploadLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-neutral-500" />
                          <span>Mengunggah foto ke Cloudflare R2...</span>
                        </>
                      ) : (
                        <>
                          <UploadCloud className="h-4 w-4 text-neutral-500" />
                          <span>Pilih foto profil dari komputer</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadLoading}
                        onChange={handleAvatarFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}

                {avatarMode === "preset" && (
                  <div className="space-y-1.5">
                    <p className="text-xs text-neutral-400">Pilih salah satu foto rider siap pakai:</p>
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                      {PRESET_AVATARS.map((p, pIdx) => (
                        <div
                          key={pIdx}
                          onClick={() => setFormAvatarUrl(p.url)}
                          className={`h-12 w-12 rounded-lg overflow-hidden border cursor-pointer transition ${
                            formAvatarUrl === p.url ? "border-white/15 ring-2 ring-amber-400" : "border-white/20"
                          }`}
                          title={p.label}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.url} alt={p.label} className="w-full h-full object-cover" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {avatarMode === "url" && (
                  <Input
                    placeholder="https://images.unsplash.com/..."
                    value={formAvatarUrl}
                    onChange={(e) => setFormAvatarUrl(e.target.value)}
                    className="text-sm tabular-nums"
                  />
                )}

                {/* Preview Thumbnail */}
                {formAvatarUrl && (
                  <div className="flex items-center gap-3 pt-2">
                    <div className="h-14 w-14 rounded-md overflow-hidden border-2 border-white/15 shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={formAvatarUrl}
                        alt="Preview Foto"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="text-xs text-neutral-400 space-y-0.5 truncate flex-1">
                      <p className="font-bold text-amber-300">Foto Terpilih</p>
                      <p className="truncate tabular-nums">{formAvatarUrl}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setFormAvatarUrl("")}
                    >
                      Hapus Foto
                    </Button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="memberRole" className="text-sm">
                  Uraian Tugas & Tanggung Jawab
                </Label>
                <Textarea
                  id="memberRole"
                  rows={3}
                  value={formRoleDescription}
                  onChange={(e) => setFormRoleDescription(e.target.value)}
                  placeholder="Ringkasan wewenang dan cakupan tanggung jawab jabatan ini..."
                  className="text-sm leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowMemberModal(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{editingMember ? "Simpan Perubahan" : "Tambahkan Pengurus"}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: QUICK UBAH FOTO PROFIL SAJA                                      */}
      {/* ========================================================================= */}
      {quickPhotoMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg border border-white/15 flex items-center justify-center text-amber-300">
                  <Camera className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold uppercase text-base text-white">
                    Ubah Foto Profil Pejabat
                  </h3>
                  <p className="text-xs text-neutral-400 truncate max-w-[240px]">
                    {quickPhotoMember.name} ({quickPhotoMember.position})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuickPhotoMember(null)}
                className="h-8 w-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Current photo preview */}
            <div className="flex items-center justify-center py-2">
              <div className="h-28 w-28 rounded-md overflow-hidden border-2 border-white/15 relative">
                {quickPhotoMember.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={quickPhotoMember.avatarUrl}
                    alt={quickPhotoMember.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-amber-400/60">
                    <Camera className="h-8 w-8 mb-1" />
                    <span className="text-xs tabular-nums">Belum ada foto</span>
                  </div>
                )}
              </div>
            </div>

            {/* Upload Button */}
            <div className="space-y-3">
              <label className="flex items-center justify-center gap-2 px-4 py-2.5 border border-dashed border-white/15 rounded-md cursor-pointer text-sm text-white hover:text-amber-400 transition w-full">
                {uploadLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-neutral-500" />
                    <span>Mengunggah ke Cloudflare R2...</span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-4 w-4 text-neutral-500" />
                    <span className="font-bold">Unggah Foto Baru dari Komputer</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadLoading}
                  onChange={handleQuickPhotoUpload}
                  className="hidden"
                />
              </label>

              {/* Presets */}
              <div className="space-y-1.5 pt-1">
                <Label className="text-xs text-neutral-400">Atau pilih dari koleksi rider Brotherhood:</Label>
                <div className="grid grid-cols-4 gap-2">
                  {PRESET_AVATARS.slice(0, 4).map((p, idx) => (
                    <div
                      key={idx}
                      onClick={() => handleQuickPhotoSetUrl(p.url)}
                      className="h-14 rounded-lg overflow-hidden border border-white/20 cursor-pointer transition relative group"
                      title={p.label}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt={p.label} className="w-full h-full object-cover group-hover:scale-110 transition" />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleQuickPhotoSetUrl("")}
              >
                Hapus Foto (Gunakan Ikon)
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setQuickPhotoMember(null)}
              >
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: KONFIRMASI HAPUS PENGURUS                                        */}
      {/* ========================================================================= */}
      {memberToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3 border-b border-white/10 pb-3">
              <div className="h-10 w-10 rounded-md bg-red-500/20 text-red-400 flex items-center justify-center border border-white/15">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display font-bold uppercase text-base text-white">
                  Hapus Pejabat Pengurus?
                </h3>
                <p className="text-xs text-neutral-400 truncate max-w-[260px]">
                  {memberToDelete.name} ({memberToDelete.position})
                </p>
              </div>
            </div>

            <div className="p-3 rounded-md bg-red-950/40 border border-white/15 text-sm text-red-200 space-y-1">
              <p className="font-semibold flex items-center gap-1.5 text-red-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Data akan dihapus dari daftar pengurus publik
              </p>
              <p className="text-xs text-red-300/80">
                Tindakan ini akan menghapus pejabat ini dari tampilan halaman /committee.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMemberToDelete(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleConfirmDelete}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Ya, Hapus Pejabat</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
