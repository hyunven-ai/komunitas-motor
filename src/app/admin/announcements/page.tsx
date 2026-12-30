"use client";

import * as React from "react";
import Link from "next/link";
import { Megaphone, PlusCircle, Pencil, Trash2, CheckCircle2, Loader2, Calendar, Eye } from "lucide-react";
import { Badge, Button, Card, PageTitle } from "@/components/admin/ui";
import { ListPlaceholder } from "@/components/member/page-parts";
import { lastAdminData, loadAdminData, sendAdminChange } from "@/lib/admin-data";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  division: string;
  priority: string;
  badgeColor: string;
  createdAt: string;
}

const DATA_URL = "/api/admin/announcements";

export default function AdminAnnouncementsPage() {
  const [loading, setLoading] = React.useState(true);
  const [announcements, setAnnouncements] = React.useState<AnnouncementItem[]>(() => lastAdminData<AnnouncementItem[]>(DATA_URL) ?? []);
  const [notification, setNotification] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Modal states
  const [showModal, setShowModal] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<AnnouncementItem | null>(null);

  // Form states
  const [formData, setFormData] = React.useState({
    title: "",
    text: "",
    division: "Divisi Safety Officer",
    priority: "high",
    badgeColor: "gold",
  });

  const loadAnnouncements = React.useCallback(async () => {
    try {
      setLoading(true);
      const json = await loadAdminData<AnnouncementItem[]>(DATA_URL);
      if (json.success && json.data) {
        setAnnouncements(json.data);
      } else {
        alert(json.message || "Gagal memuat pengumuman.");
      }
    } catch (err) {
      console.error("Error loading announcements:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormData({
      title: "",
      text: "",
      division: "Divisi Safety Officer",
      priority: "high",
      badgeColor: "gold",
    });
    setShowModal(true);
  };

  const handleOpenEdit = (item: AnnouncementItem) => {
    setEditingItem(item);
    setFormData({
      title: item.title,
      text: item.content,
      division: item.division,
      priority: item.priority,
      badgeColor: item.badgeColor,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.text.trim()) {
      alert("Harap isi judul dan teks pengumuman.");
      return;
    }

    setIsSubmitting(true);
    try {
      const isEdit = !!editingItem;
      const url = "/api/admin/announcements";
      const method = isEdit ? "PUT" : "POST";
      const body = isEdit
        ? { id: editingItem.id, ...formData }
        : formData;

      const res = await sendAdminChange(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal menyimpan pengumuman.");
      }

      await loadAnnouncements();
      setShowModal(false);
      setNotification(json.message || "Pengumuman berhasil disimpan!");
      setTimeout(() => setNotification(null), 3000);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Terjadi kesalahan sistem.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Apakah Anda yakin ingin menghapus pengumuman ini?")) return;
    try {
      const res = await sendAdminChange(`/api/admin/announcements?id=${id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.success) {
        setAnnouncements((prev) => prev.filter((a) => a.id !== id));
        setNotification("Pengumuman berhasil dihapus.");
        setTimeout(() => setNotification(null), 3000);
      } else {
        alert(json.message || "Gagal menghapus pengumuman.");
      }
    } catch (err) {
      alert("Tidak bisa terhubung. Pengumuman belum dihapus.");
      console.error("Delete error:", err);
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "-";
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("id-ID", {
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
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Pengumuman pengurus">Tulis dan kelola pengumuman yang tampil di dashboard semua anggota.</PageTitle>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/member">
            <Button variant="outline" size="sm" className="shrink-0">
              <Eye className="h-3.5 w-3.5 text-neutral-500" />
              <span>Lihat di Dashboard Member</span>
            </Button>
          </Link>
          <Button
            size="sm"
            variant="default"
            onClick={handleOpenCreate}
            className="shrink-0"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Tambah Pengumuman Baru</span>
          </Button>
        </div>
      </div>

      {notification && (
        <div className="flex items-center gap-2 p-3.5 border-l-2 border-emerald-500! bg-white/[0.04] text-emerald-200 text-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {loading && announcements.length === 0 ? (
        <ListPlaceholder label="Memuat pengumuman..." rows={3} />
      ) : announcements.length === 0 ? (
        <Card className="border-dashed border-white/15 p-12 text-center space-y-3">
          <Megaphone className="h-10 w-10 text-neutral-400 mx-auto" />
          <h3 className="font-display font-bold text-lg text-white">Belum Ada Pengumuman</h3>
          <p className="text-sm text-neutral-400 max-w-sm mx-auto">
            Terbitkan maklumat pengurus pertama untuk ditampilkan pada portal dashboard seluruh anggota.
          </p>
          <Button
            size="sm"
            variant="default"
            onClick={handleOpenCreate}
            className="mt-2"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span>Buat Pengumuman Baru</span>
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
          {announcements.map((item) => {
            const isGold = item.badgeColor === "gold" || item.priority === "high";
            const isRed = item.badgeColor === "red" || item.priority === "urgent";

            return (
              <Card
                key={item.id}
                className="space-y-3 py-4"
              >
                <div className="flex items-start justify-between gap-2 ">
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      {item.title}
                    </h3>
                    <div className="flex items-center gap-2 pt-1 text-xs text-neutral-400">
                      <span className="flex items-center gap-1 tabular-nums">
                        <Calendar className="h-3 w-3 text-neutral-500" />
                        {formatDate(item.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleOpenEdit(item)}
                      title="Edit Pengumuman"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDelete(item.id)}
                      title="Hapus Pengumuman"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <p className="text-sm text-neutral-400 leading-relaxed whitespace-pre-line">
                  {item.content}
                </p>

                <div className="flex items-center justify-between ">
                  <span
                    className="text-sm text-neutral-400"
                  >
                    {item.division}
                  </span>
                  <Badge variant={isRed ? "destructive" : isGold ? "warning" : "default"}>
                    {item.priority === "urgent" ? "Mendesak" : item.priority === "high" ? "Penting" : "Biasa"}
                  </Badge>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* CREATE & EDIT MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="border-b border-white/10 pb-3">
              <Badge variant="default">
                {editingItem ? "EDIT PENGUMUMAN" : "PENGUMUMAN BARU"}
              </Badge>
              <h3 className="text-xl font-display font-bold uppercase text-white mt-1">
                {editingItem ? "Edit Maklumat Pengurus" : "Terbitkan Maklumat Pengurus"}
              </h3>
              <p className="text-sm text-neutral-400">
                Pengumuman ini akan langsung muncul di panel samping Dashboard Anggota.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="title">Judul Pengumuman *</Label>
                <Input
                  id="title"
                  placeholder="Contoh: Kewajiban Uji Emisi & Servis Berkala"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="text">Isi / Uraian Maklumat *</Label>
                <Textarea
                  id="text"
                  rows={4}
                  placeholder="Tuliskan isi instruksi, jadwal, atau pengumuman secara rinci..."
                  value={formData.text}
                  onChange={(e) => setFormData({ ...formData, text: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="division">Divisi / Penanggung Jawab *</Label>
                  <select
                    id="division"
                    value={formData.division}
                    onChange={(e) => setFormData({ ...formData, division: e.target.value })}
                    className="w-full h-10 rounded-md border border-white/15 px-3 text-sm text-white focus:outline-none focus:ring-1 focus:ring-muted-gold"
                  >
                    <option value="Divisi Safety Officer">Divisi Safety Officer</option>
                    <option value="Divisi Sosial & Humas">Divisi Sosial & Humas</option>
                    <option value="Sekretariat Pusat">Sekretariat Pusat</option>
                    <option value="Road Captain & Touring">Road Captain & Touring</option>
                    <option value="Bendahara Umum">Bendahara Umum</option>
                    <option value="Divisi Logistik & Rescue">Divisi Logistik & Rescue</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="priority">Tingkat Prioritas & Aksen *</Label>
                  <select
                    id="priority"
                    value={formData.priority}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData({
                        ...formData,
                        priority: val,
                        badgeColor: val === "urgent" ? "red" : val === "high" ? "gold" : "emerald",
                      });
                    }}
                    className="w-full h-10 rounded-md border border-white/15 px-3 text-sm text-white focus:outline-none focus:ring-1 focus:ring-muted-gold"
                  >
                    <option value="high">Penting (Aksen Emas)</option>
                    <option value="urgent">Mendesak / Wajib (Aksen Merah)</option>
                    <option value="normal">Sosial / Informasi (Aksen Hijau)</option>
                  </select>
                </div>
              </div>

              {/* Live Preview */}
              <div className="border-t border-white/10 py-3 space-y-1.5">
                <span className="text-xs tabular-nums text-neutral-400">
                  Pratinjau di Dashboard Member:
                </span>
                <div
                  className={`p-3 rounded-md border-l-2 ${
                    formData.priority === "urgent"
                      ? "border-white/15"
                      : formData.priority === "high"
                      ? "border-white/15"
                      : "border-white/15"
                  } space-y-1`}
                >
                  <p className="font-bold text-white text-sm">
                    {formData.title || "Judul Pengumuman"}
                  </p>
                  <p className="text-neutral-400 text-xs leading-relaxed">
                    {formData.text || "Isi uraian maklumat pengurus..."}
                  </p>
                  <p
                    className={`text-xs tabular-nums pt-1 ${
                      formData.priority === "urgent"
                        ? "text-red-400"
                        : formData.priority === "high"
                        ? "text-white"
                        : "text-emerald-400"
                    }`}
                  >
                    {formData.division}
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-white/5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowModal(false)}
                  disabled={isSubmitting}
                >
                  Batal
                </Button>
                <Button type="submit" size="sm" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>{editingItem ? "Simpan Perubahan" : "Terbitkan Pengumuman"}</span>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
