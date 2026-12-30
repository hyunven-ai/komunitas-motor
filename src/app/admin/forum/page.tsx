"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Pin, Lock, Unlock, Trash2, Eye, AlertTriangle } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, PageTitle } from "@/components/admin/ui";
import { ListPlaceholder } from "@/components/member/page-parts";
import { lastAdminData, loadAdminData, sendAdminChange } from "@/lib/admin-data";

interface ReportedItem {
  id: string;
  topicId: string;
  postId: string | null;
  topicTitle: string;
  authorName: string;
  authorNumber: string;
  reportedBy: string;
  reason: string;
  reportedAt: string;
  snippet: string;
  status: "pending" | "resolved" | "dismissed";
}

interface ModTopic {
  id: string;
  title: string;
  category: string;
  author: string;
  replies: number;
  views: number;
  isPinned: boolean;
  isLocked: boolean;
  isHidden?: boolean;
  date: string;
}

const CONNECTION_ERROR = "Tidak bisa terhubung ke server. Periksa koneksi lalu coba lagi.";

interface ForumData {
  reports: ReportedItem[];
  topics: ModTopic[];
}

const DATA_URL = "/api/admin/forum";

export default function AdminForumPage() {
  const [loading, setLoading] = React.useState(true);
  const [reports, setReports] = React.useState<ReportedItem[]>(() => lastAdminData<ForumData>(DATA_URL)?.reports ?? []);
  const [topics, setTopics] = React.useState<ModTopic[]>(() => lastAdminData<ForumData>(DATA_URL)?.topics ?? []);
  const [notification, setNotification] = React.useState<string | null>(null);
  const [errorText, setErrorText] = React.useState<string | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);

  const showError = React.useCallback((message?: string) => {
    setErrorText(message || "Terjadi kesalahan. Coba lagi.");
    setTimeout(() => setErrorText(null), 6000);
  }, []);

  const loadData = React.useCallback(async () => {
    try {
      setLoading(true);
      const json = await loadAdminData<ForumData>(DATA_URL);
      if (json.success && json.data) {
        setReports(json.data.reports || []);
        setTopics(json.data.topics || []);
      } else {
        showError(json.message || "Gagal memuat data forum.");
      }
    } catch (err) {
      console.error("Error loading admin forum data:", err);
      showError(CONNECTION_ERROR);
    } finally {
      setLoading(false);
    }
  }, [showError]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const pendingReportsCount = reports.filter((r) => r.status === "pending").length;

  const handleResolveReport = async (
    reportId: string,
    action: "dismiss" | "warn_member"
  ) => {
    setIsProcessing(true);
    try {
      const res = await sendAdminChange("/api/admin/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "resolveReport",
          reportId,
          value: action === "dismiss" ? "dismissed" : "resolved",
        }),
      });
      const json = await res.json();
      if (json.success) {
        setReports((prev) =>
          prev.map((r) => (r.id === reportId ? { ...r, status: action === "dismiss" ? "dismissed" : "resolved" } : r))
        );
        setNotification(json.message || "Status laporan berhasil diperbarui.");
        setTimeout(() => setNotification(null), 4000);
      } else {
        showError(json.message);
      }
    } catch (err) {
      showError(CONNECTION_ERROR);
      console.error("Error resolving report:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTogglePin = async (topicId: string, currentPin: boolean) => {
    try {
      const res = await sendAdminChange("/api/admin/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "togglePin",
          topicId,
          value: !currentPin,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setTopics((prev) =>
          prev.map((t) => (t.id === topicId ? { ...t, isPinned: !currentPin } : t))
        );
        setNotification(json.message);
        setTimeout(() => setNotification(null), 3000);
      } else {
        showError(json.message);
      }
    } catch (err) {
      showError(CONNECTION_ERROR);
      console.error("Error toggling pin:", err);
    }
  };

  const handleToggleLock = async (topicId: string, currentLock: boolean) => {
    try {
      const res = await sendAdminChange("/api/admin/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggleLock",
          topicId,
          value: !currentLock,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setTopics((prev) =>
          prev.map((t) => (t.id === topicId ? { ...t, isLocked: !currentLock } : t))
        );
        setNotification(json.message);
        setTimeout(() => setNotification(null), 3000);
      } else {
        showError(json.message);
      }
    } catch (err) {
      showError(CONNECTION_ERROR);
      console.error("Error toggling lock:", err);
    }
  };

  const handleDeleteTopic = async (topicId: string) => {
    if (!confirm("Apakah Anda yakin ingin menghapus topik ini dari forum?")) return;
    try {
      const res = await sendAdminChange("/api/admin/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "deleteTopic",
          topicId,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setTopics((prev) => prev.filter((t) => t.id !== topicId));
        // Reports about a topic are removed together with it
        setReports((prev) => prev.filter((r) => r.topicId !== topicId));
        setNotification(json.message || "Topik diskusi berhasil dihapus.");
        setTimeout(() => setNotification(null), 3000);
      } else {
        showError(json.message);
      }
    } catch (err) {
      showError(CONNECTION_ERROR);
      console.error("Error deleting topic:", err);
    }
  };

  const handleDeleteReported = async (report: ReportedItem) => {
    if (!report.postId) {
      if (report.topicId) await handleDeleteTopic(report.topicId);
      return;
    }
    if (!confirm("Hapus balasan yang dilaporkan ini dari forum?")) return;
    try {
      const res = await sendAdminChange("/api/admin/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "deletePost", postId: report.postId }),
      });
      const json = await res.json();
      if (!json.success) return showError(json.message);
      setReports((prev) => prev.filter((r) => r.postId !== report.postId));
      setNotification(json.message);
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      showError(CONNECTION_ERROR);
      console.error("Error deleting reply:", err);
    }
  };

  const formatRelativeTime = (dateStr: string) => {
    if (!dateStr) return "-";
    try {
      const date = new Date(dateStr);
      return (
        date.toLocaleDateString("id-ID", {
          timeZone: "Asia/Jakarta",
          day: "numeric",
          month: "short",
          year: "numeric",
        }) +
        ", " +
        date.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }) +
        " WIB"
      );
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Moderasi forum">Tinjau laporan anggota, sematkan topik penting, dan kunci topik bermasalah.</PageTitle>

        <Link href="/member/forum">
          <Button variant="outline" size="sm" className="shrink-0">
            <Eye className="h-3.5 w-3.5 text-neutral-500" />
            <span>Lihat Forum Publik Member</span>
          </Button>
        </Link>
      </div>

      {notification && (
        <div className="flex items-center gap-2 p-3.5 border-l-2 border-emerald-500! bg-white/[0.04] text-emerald-200 text-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {errorText && (
        <div role="alert" className="flex items-center gap-2 p-3.5 border-l-2 border-red-500! bg-white/[0.04] text-red-200 text-sm">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorText}</span>
        </div>
      )}

      {loading && topics.length === 0 && reports.length === 0 ? (
        <ListPlaceholder label="Memuat data moderasi forum..." rows={5} />
      ) : (
        <>
          {/* 1. REPORTED CONTENT QUEUE */}
          <Card className="border-white/15">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div className="flex items-center gap-2">
                                    <span>Laporan anggota</span>
                </div>
                <span className={`font-sans text-sm font-medium normal-case tracking-normal ${pendingReportsCount > 0 ? "text-amber-300" : "text-neutral-400"}`}>
                  {pendingReportsCount} belum ditinjau
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {reports.filter((r) => r.status === "pending").length === 0 ? (
                <div className="p-6 rounded-lg border border-white/5 text-center text-sm text-neutral-400 space-y-1">
                  <CheckCircle2 className="h-8 w-8 text-emerald-400 mx-auto opacity-70" />
                  <p className="font-bold text-white">Forum Bersih dan Teratur</p>
                  <p>Tidak ada laporan pelanggaran yang belum terselesaikan.</p>
                </div>
              ) : (
                reports
                  .filter((r) => r.status === "pending")
                  .map((rep) => (
                    <div
                      key={rep.id}
                      className="p-4 rounded-lg border border-white/15 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2">
                        <div className="flex items-center gap-2">
                          <Badge variant="destructive">
                            Dilaporkan
                          </Badge>
                          <span className="font-bold text-white text-sm">{rep.topicTitle}</span>
                        </div>
                        <span className="text-xs text-neutral-400 tabular-nums">
                          {formatRelativeTime(rep.reportedAt)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-neutral-400">Penulis:</span>{" "}
                          <strong className="text-white">{rep.authorName}</strong>{" "}
                          <span className="text-xs tabular-nums text-white">
                            ({rep.authorNumber})
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-400">Pelapor:</span>{" "}
                          <span className="text-white">{rep.reportedBy}</span>
                        </div>
                      </div>

                      <div className="py-3 border-t border-white/10 text-sm text-neutral-400 space-y-1">
                        <span className="text-xs font-bold text-red-400">
                          Alasan Pelaporan:
                        </span>
                        <p className="text-white">{rep.reason}</p>
                      </div>

                      {rep.snippet && rep.snippet !== "-" && (
                        <div className="text-xs text-neutral-400 italic bg-black/30 p-2 rounded border border-white/5">
                          Cuplikan konten: &ldquo;{rep.snippet}&rdquo;
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-white/5">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isProcessing}
                          onClick={() => handleResolveReport(rep.id, "dismiss")}
                        >
                          Abaikan Laporan
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={isProcessing}
                          onClick={() => handleDeleteReported(rep)}
                        >
                          {rep.postId ? "Hapus Balasan & Selesaikan" : "Hapus Topik & Selesaikan"}
                        </Button>
                        <Button
                          size="sm"
                          variant="default"
                          disabled={isProcessing}
                          onClick={() => handleResolveReport(rep.id, "warn_member")}
                        >
                          Tandai Selesai
                        </Button>
                      </div>
                    </div>
                  ))
              )}
            </CardContent>
          </Card>

          {/* 2. FORUM TOPICS MODERATION LIST */}
          <Card className="border-white/10">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span>Semua topik ({topics.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {topics.length === 0 ? (
                <div className="p-8 text-center text-sm text-neutral-400">
                  Belum ada topik yang dibuat di forum.
                </div>
              ) : (
                topics.map((t) => (
                  <div
                    key={t.id}
                    className="py-3 border-t border-white/10 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {t.isPinned && (
                          <Badge variant="default">
                            <Pin className="h-2.5 w-2.5" /> Disematkan
                          </Badge>
                        )}
                        {t.isLocked && (
                          <Badge variant="destructive">
                            <Lock className="h-2.5 w-2.5" /> Dikunci
                          </Badge>
                        )}
                        <Badge variant="secondary">
                          {t.category}
                        </Badge>
                      </div>

                      <h4 className="font-display font-bold text-sm text-white">{t.title}</h4>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-400">
                        <span>Penulis: <strong className="text-white">{t.author}</strong></span>
                        <span>&bull;</span>
                        <span>Tanggal: {t.date}</span>
                        <span>&bull;</span>
                        <span>{t.replies} balasan</span>
                        <span>&bull;</span>
                        <span>{t.views} dilihat</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleTogglePin(t.id, t.isPinned)}
                        title={t.isPinned ? "Lepaskan Pin" : "Sematkan di Atas"}
                      >
                        <Pin className="h-3 w-3" />
                        <span>{t.isPinned ? "Lepas" : "Sematkan"}</span>
                      </Button>

                      <Button
                        size="sm"
                        variant={t.isLocked ? "destructive" : "outline"}
                        onClick={() => handleToggleLock(t.id, t.isLocked)}
                        title={t.isLocked ? "Buka Kunci Diskusi" : "Kunci Diskusi"}
                      >
                        {t.isLocked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                        <span>{t.isLocked ? "Buka" : "Kunci"}</span>
                      </Button>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteTopic(t.id)}
                        title="Hapus Topik"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
