"use client";

import * as React from "react";
import Link from "next/link";
import {
  MessagesSquare,
  Hash,
  Users,
  ShieldAlert,
  Settings,
  Plus,
  Trash2,
  Lock,
  LockOpen,
  Eye,
  Search,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, PageTitle, buttonClass } from "@/components/admin/ui";
import { sendAdminChange } from "@/lib/admin-data";
import { Input } from "@/components/ui/input";
import { LoadError } from "@/components/ui/notice";
import { getRoleBadgeConfig } from "@/modules/community-chat/utils/chat-permissions";
import type { ChatRoom } from "@/modules/community-chat/types/chat.types";
import type { AppRole } from "@/types/database";

type Room = Pick<ChatRoom, "id" | "name" | "slug" | "description" | "category" | "is_private" | "is_read_only">;

interface Report {
  id: string;
  reason: string;
  status: "pending" | "resolved" | "dismissed";
  actionTaken: string | null;
  createdAt: string;
  reporterName: string;
  senderName: string;
  roomName: string;
  content: string;
}

interface ChatMember {
  userId: string;
  memberNumber: string;
  fullName: string;
  username: string | null;
  role: AppRole;
  mute: { reason: string; expiresAt: string | null } | null;
}

interface ChatAdminData {
  canManage: boolean;
  messagesToday: number;
  settings: { maxUploadMb: number; slowModeSeconds: number };
  rooms: Room[];
  reports: Report[];
  members: ChatMember[];
}

const REPORT_STATUS = { pending: "Menunggu", resolved: "Selesai", dismissed: "Ditolak" };

const formatTime = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" }) + " WIB";

export default function AdminChatManagementPage() {
  const [activeTab, setActiveTab] = React.useState<
    "overview" | "rooms" | "members" | "reports" | "settings"
  >("overview");

  const [data, setData] = React.useState<ChatAdminData | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [newRoomName, setNewRoomName] = React.useState("");
  const [newRoomCategory, setNewRoomCategory] = React.useState("COMMUNITY");
  const [newRoomDesc, setNewRoomDesc] = React.useState("");
  const [newRoomReadOnly, setNewRoomReadOnly] = React.useState(false);
  const [isCreatingRoom, setIsCreatingRoom] = React.useState(false);
  const [searchMember, setSearchMember] = React.useState("");

  // Settings state
  const [maxUploadMb, setMaxUploadMb] = React.useState("");
  const [slowModeSeconds, setSlowModeSeconds] = React.useState("");

  const load = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/chat");
      const json = await res.json();
      if (!json.success) {
        setLoadError(json.message);
        return;
      }
      setLoadError(null);
      setData(json.data);
      setMaxUploadMb(String(json.data.settings.maxUploadMb));
      setSlowModeSeconds(String(json.data.settings.slowModeSeconds));
    } catch {
      setLoadError("Tidak bisa terhubung ke server.");
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  /** Send one change and reload. Returns whether it was saved. */
  const send = async (body: Record<string, unknown>): Promise<boolean> => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await sendAdminChange("/api/admin/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      setNotice({ ok: json.success, text: json.message });
      if (json.success) await load();
      return json.success;
    } catch {
      setNotice({ ok: false, text: "Tidak bisa terhubung. Perubahan belum tersimpan." });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = await send({
      action: "createRoom",
      name: newRoomName,
      category: newRoomCategory,
      description: newRoomDesc,
      readOnly: newRoomReadOnly,
    });
    if (!saved) return;
    setNewRoomName("");
    setNewRoomDesc("");
    setNewRoomReadOnly(false);
    setIsCreatingRoom(false);
  };

  const handleDeleteRoom = (room: Room) => {
    if (confirm(`Hapus channel #${room.name} beserta semua pesannya? Pesan tidak bisa dikembalikan.`)) {
      send({ action: "deleteRoom", roomId: room.id });
    }
  };

  const handleMute = (member: ChatMember, hours: number) => {
    const reason = prompt(`Alasan membisukan ${member.fullName} selama ${hours / 24} hari:`);
    if (reason !== null) send({ action: "mute", userId: member.userId, hours, reason });
  };

  if (!data) {
    return loadError ? (
      <div className="space-y-3">
        <p className="text-sm text-neutral-400">{loadError}</p>
        <LoadError what="data community chat" onRetry={load} />
      </div>
    ) : (
      <p className="p-16 text-center text-sm text-neutral-400">Memuat data community chat...</p>
    );
  }

  const { rooms, reports, canManage } = data;
  const pendingReports = reports.filter((r) => r.status === "pending").length;
  const query = searchMember.trim().toLowerCase();
  const shownMembers = data.members.filter((m) =>
    [m.fullName, m.username ?? "", m.memberNumber].some((text) => text.toLowerCase().includes(query))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Chat komunitas">Atur channel, tinjau laporan, dan bisukan anggota yang melanggar.</PageTitle>

        <div className="flex items-center gap-2">
          <Link
            href="/community/chat"
            target="_blank"
            className={buttonClass("outline", "sm")}
          >
            <Eye className="w-4 h-4 text-neutral-500" />
            Buka chat
          </Link>
        </div>
      </div>

      {notice && (
        <div
          role={notice.ok ? "status" : "alert"}
          className={`rounded-lg border p-3 text-sm ${
            notice.ok
              ? "border-white/15 bg-emerald-950/40 text-emerald-200"
              : "border-white/15 bg-red-950/40 text-red-200"
          }`}
        >
          {notice.text}
        </div>
      )}
      {loadError && <LoadError what="data terbaru" onRetry={load} />}

      {/* Tabs Bar */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-white/5 pb-2">
        {[
          { key: "overview", label: "Ringkasan", icon: MessagesSquare },
          { key: "rooms", label: "Kelola Channel", icon: Hash, badge: rooms.length },
          { key: "members", label: "Anggota & Mute", icon: Users },
          {
            key: "reports",
            label: "Laporan Moderasi",
            icon: ShieldAlert,
            badge: pendingReports,
          },
          ...(canManage ? [{ key: "settings", label: "Pengaturan & Limit", icon: Settings, badge: 0 }] : []),
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as typeof activeTab)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all shrink-0 ${
                isActive
                  ? "text-white"
                  : "text-neutral-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-black/40 text-xs tabular-nums">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-white/5">
              <CardContent className="p-4 space-y-1">
                <span className="text-xs font-bold text-neutral-400">
                  Total Channel
                </span>
                <div className="text-2xl font-bold text-white">{rooms.length}</div>
                <div className="text-xs text-neutral-400">
                  3 Kategori (Community, Touring, Chapter)
                </div>
              </CardContent>
            </Card>

            <Card className="border-white/5">
              <CardContent className="p-4 space-y-1">
                <span className="text-xs font-bold text-neutral-400">
                  Pesan 24 Jam Terakhir
                </span>
                <div className="text-2xl font-bold text-emerald-400">
                  {data.messagesToday}
                </div>
                <div className="text-xs text-neutral-400">Di semua channel</div>
              </CardContent>
            </Card>

            <Card className="border-white/5">
              <CardContent className="p-4 space-y-1">
                <span className="text-xs font-bold text-neutral-400">
                  Laporan Pending
                </span>
                <div className="text-2xl font-bold text-amber-300">
                  {pendingReports}
                </div>
                <div className="text-xs text-neutral-400">Perlu peninjauan moderator</div>
              </CardContent>
            </Card>

            <Card className="border-white/5">
              <CardContent className="p-4 space-y-1">
                <span className="text-xs font-bold text-neutral-400">
                  Anggota Dibisukan
                </span>
                <div className="text-2xl font-bold text-neutral-300">{data.members.filter((m) => m.mute).length}</div>
                <div className="text-xs text-neutral-400">Hanya bisa membaca chat</div>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions Card */}
          <Card className="border-white/5">
            <CardHeader>
              <CardTitle className="text-sm font-bold text-white">Panduan Kebijakan & Moderasi Chat</CardTitle>
              <CardDescription className="text-sm text-neutral-400">
                Standar operasional chat komunitas motor Borneo Brotherhood
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-white">
              <div>
                1. <strong>Satu Identitas Terpadu:</strong> Anggota otomatis memakai nama, nomor KTA, dan foto profil website resmi tanpa registrasi ulang.
              </div>
              <div>
                2. <strong>Role Hirarki:</strong> Pengurus Utama & Admin memiliki wewenang membuat channel dan mengunci channel. Moderator dapat menghapus pesan dan membisukan anggota.
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span>3. <strong>Channel Khusus:</strong> Channel kategori</span>
                <Badge variant="outline">Riding & events</Badge>
                <span>digunakan untuk koordinasi touring lapangan dan sweeper.</span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 2: Room Management */}
      {activeTab === "rooms" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              Daftar Channel Aktif ({rooms.length})
            </h3>
            {canManage && (
              <Button
                onClick={() => setIsCreatingRoom(!isCreatingRoom)}
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Buat Channel Baru
              </Button>
            )}
          </div>

          {isCreatingRoom && (
            <Card className="border-white/15 animate-in fade-in duration-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-bold text-white">Formulir Tambah Channel</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateRoom} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm text-neutral-400 block mb-1">Nama Channel (#)</label>
                      <Input
                        value={newRoomName}
                        onChange={(e) => setNewRoomName(e.target.value)}
                        placeholder="contoh: rute-pantai"
                        className="border-white/10 text-sm text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-sm text-neutral-400 block mb-1">Kategori</label>
                      <select
                        value={newRoomCategory}
                        onChange={(e) => setNewRoomCategory(e.target.value)}
                        className="w-full h-9 rounded-md border border-white/10 px-3 text-sm text-white focus:outline-none"
                      >
                        <option value="COMMUNITY">COMMUNITY</option>
                        <option value="RIDING & EVENTS">RIDING & EVENTS</option>
                        <option value="CHAPTERS">CHAPTERS</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-sm text-neutral-400 block mb-1">Deskripsi / Topik</label>
                    <Input
                      value={newRoomDesc}
                      onChange={(e) => setNewRoomDesc(e.target.value)}
                      placeholder="Fokus obrolan channel ini..."
                      className="border-white/10 text-sm text-white"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      id="readonlyCheck"
                      checked={newRoomReadOnly}
                      onChange={(e) => setNewRoomReadOnly(e.target.checked)}
                      className="accent-crimson w-4 h-4 rounded"
                    />
                    <label htmlFor="readonlyCheck" className="text-sm text-white cursor-pointer">
                      Kunci Channel (Read-Only pengumuman oleh Pengurus saja)
                    </label>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <Button type="submit" disabled={busy}>
                      Simpan & Luncurkan Channel
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setIsCreatingRoom(false)}
                    >
                      Batal
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Rooms Table */}
          <div className="rounded-md border border-white/5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-neutral-400 font-bold border-b border-white/5">
                <tr>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Tipe & Status</th>
                  <th className="py-3 px-4">Deskripsi</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-white">
                {rooms.map((room) => (
                  <tr key={room.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-bold flex items-center gap-2">
                      <Hash className="w-4 h-4 text-neutral-500" />
                      <span>{room.name}</span>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="outline">
                        {room.category}
                      </Badge>
                    </td>
                    <td className="py-3 px-4">
                      {room.is_read_only ? (
                        <span className="text-amber-300 flex items-center gap-1 font-semibold">
                          <Lock className="w-3 h-3" /> Read-Only
                        </span>
                      ) : (
                        <span className="text-emerald-400">Publik (Terbuka)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-neutral-400 truncate max-w-xs">
                      {room.description || "—"}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canManage && (
                        <>
                          <button
                            onClick={() => send({ action: "lockRoom", roomId: room.id, readOnly: !room.is_read_only })}
                            disabled={busy}
                            className="p-1.5 rounded text-neutral-400 hover:text-amber-400 transition-colors disabled:opacity-50"
                            title={room.is_read_only ? "Buka Kunci Channel" : "Kunci Channel"}
                          >
                            {room.is_read_only ? <LockOpen className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                          </button>
                          <button
                            onClick={() => handleDeleteRoom(room)}
                            disabled={busy}
                            className="p-1.5 rounded hover:bg-red-500/10 text-neutral-400 hover:text-red-400 transition-colors disabled:opacity-50"
                            title="Hapus Channel"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Member Management */}
      {activeTab === "members" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-sm font-bold text-white">
              Status Anggota di Chat
            </h3>
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <Input
                value={searchMember}
                onChange={(e) => setSearchMember(e.target.value)}
                placeholder="Cari anggota..."
                className="border-white/10 pl-9 text-sm text-white"
              />
            </div>
          </div>

          <div className="rounded-md border border-white/5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-neutral-400 font-bold border-b border-white/5">
                <tr>
                  <th className="py-3 px-4">Nama Anggota</th>
                  <th className="py-3 px-4">Nomor KTA</th>
                  <th className="py-3 px-4">Role Portal</th>
                  <th className="py-3 px-4">Status Chat</th>
                  <th className="py-3 px-4 text-right">Aksi Disipliner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-white">
                {shownMembers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 px-4 text-center text-neutral-400">
                      Tidak ada anggota yang cocok.
                    </td>
                  </tr>
                )}
                {shownMembers.map((m) => (
                  <tr key={m.userId} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-semibold">
                      <div>{m.fullName}</div>
                      {m.username && <div className="text-xs text-neutral-400">@{m.username}</div>}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-amber-300">{m.memberNumber}</td>
                    <td className="py-3 px-4">
                      <Badge>{getRoleBadgeConfig(m.role).label}</Badge>
                    </td>
                    <td className="py-3 px-4">
                      {m.mute ? (
                        <div className="text-amber-300">
                          <div className="font-medium">
                            Dibisukan {m.mute.expiresAt ? `sampai ${formatTime(m.mute.expiresAt)}` : "tanpa batas waktu"}
                          </div>
                          <div className="text-xs text-neutral-400">{m.mute.reason}</div>
                        </div>
                      ) : (
                        <span className="text-emerald-400 font-medium">Aktif</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {m.mute ? (
                        <button
                          onClick={() => send({ action: "unmute", userId: m.userId })}
                          disabled={busy}
                          className="px-2 py-1 rounded bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-xs font-semibold transition-colors disabled:opacity-50"
                        >
                          Buka Bisu
                        </button>
                      ) : (
                        [24, 24 * 7].map((hours) => (
                          <button
                            key={hours}
                            onClick={() => handleMute(m, hours)}
                            disabled={busy}
                            className="px-2 py-1 rounded text-amber-300 text-xs font-semibold transition-colors disabled:opacity-50"
                          >
                            Bisukan {hours / 24} Hari
                          </button>
                        ))
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Report Management */}
      {activeTab === "reports" && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-white">
            Antrean Laporan Pesan dari Anggota
          </h3>

          {reports.length === 0 ? (
            <div className="p-8 text-center text-sm text-neutral-400 rounded-md border border-white/5">
              Belum ada laporan pesan.
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((rep) => (
                <Card key={rep.id} className="border-white/5">
                  <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge
                          className={`text-xs ${
                            rep.status === "pending"
                              ? "text-amber-300 border-white/15"
                              : "bg-emerald-500/20 text-emerald-400 border-white/15"
                          }`}
                        >
                          {REPORT_STATUS[rep.status]}
                        </Badge>
                        <span className="text-sm font-bold text-white">
                          Channel #{rep.roomName}
                        </span>
                      </div>
                      <p className="text-sm text-white font-medium">
                        {rep.senderName}: &quot;{rep.content}&quot;
                      </p>
                      <div className="text-xs text-neutral-400 flex flex-wrap items-center gap-2">
                        <span>Pelapor: <strong>{rep.reporterName}</strong></span>
                        <span>•</span>
                        <span>Alasan: {rep.reason}</span>
                        <span>•</span>
                        <span>{formatTime(rep.createdAt)}</span>
                      </div>
                      {rep.actionTaken && (
                        <div className="text-xs text-emerald-400 font-semibold mt-1">
                          Tindakan: {rep.actionTaken}
                        </div>
                      )}
                    </div>

                    {rep.status === "pending" && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          onClick={() => send({ action: "resolveReport", reportId: rep.id, mute: false })}
                          disabled={busy}
                        >
                          Hapus Pesan
                        </Button>
                        <Button
                          onClick={() => send({ action: "resolveReport", reportId: rep.id, mute: true })}
                          disabled={busy}
                          variant="outline"
                        >
                          Hapus & Bisukan 24 Jam
                        </Button>
                        <Button
                          onClick={() => send({ action: "dismissReport", reportId: rep.id })}
                          disabled={busy}
                          variant="ghost"
                        >
                          Tolak Laporan
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Settings */}
      {activeTab === "settings" && canManage && (
        <Card className="border-white/5">
          <CardHeader>
            <CardTitle className="text-sm font-bold text-white">
              Konfigurasi & Parameter Keamanan Chat
            </CardTitle>
            <CardDescription className="text-sm text-neutral-400">
              Atur batasan upload file, proteksi spam, dan slow mode.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-neutral-400 block mb-1">
                  Maksimum Ukuran Lampiran (MB)
                </label>
                <Input
                  type="number"
                  value={maxUploadMb}
                  onChange={(e) => setMaxUploadMb(e.target.value)}
                  className="border-white/10 text-sm text-white"
                />
                <span className="text-xs text-neutral-400 mt-1 block">
                  Antara 1 dan 4 MB per gambar atau dokumen.
                </span>
              </div>

              <div>
                <label className="text-sm text-neutral-400 block mb-1">
                  Slow-Mode / Rate Limit (Detik)
                </label>
                <Input
                  type="number"
                  value={slowModeSeconds}
                  onChange={(e) => setSlowModeSeconds(e.target.value)}
                  className="border-white/10 text-sm text-white"
                  placeholder="0 untuk nonaktif"
                />
                <span className="text-xs text-neutral-400 mt-1 block">
                  Jeda antar pesan anggota di satu channel. Isi 0 untuk mematikan. Tidak berlaku bagi admin dan moderator.
                </span>
              </div>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <Button
                onClick={() =>
                  send({
                    action: "saveSettings",
                    maxUploadMb: Number(maxUploadMb),
                    slowModeSeconds: Number(slowModeSeconds),
                  })
                }
                disabled={busy || maxUploadMb === "" || slowModeSeconds === ""}
              >
                Simpan Konfigurasi Chat
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

