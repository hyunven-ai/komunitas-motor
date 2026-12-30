"use client";

import * as React from "react";
import { LoadError } from "@/components/ui/notice";
import Link from "next/link";
import { History, Search, CheckCircle2, XCircle, Eye, Filter, Phone, Mail, MapPin, Bike, Shield, RefreshCw, MessageCircle, RotateCcw, ArrowLeft, ChevronLeft, ChevronRight, Award, Calendar, AlertTriangle } from "lucide-react";
import { Badge, Button, Card, CardContent, CloseButton, PageTitle } from "@/components/admin/ui";
import { lastAdminData, loadAdminData, sendAdminChange } from "@/lib/admin-data";
import { ListPlaceholder } from "@/components/member/page-parts";
import { Input } from "@/components/ui/input";
import { MembershipApplication } from "@/types/database";

interface ApplicationWithKTA extends MembershipApplication {
  member_number?: string | null;
}

const DATA_URL = "/api/admin/applications?scope=history";

export default function ApplicationsHistoryPage() {
  const [historyApps, setHistoryApps] = React.useState<ApplicationWithKTA[]>(() => lastAdminData<ApplicationWithKTA[]>(DATA_URL) ?? []);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [selectedApp, setSelectedApp] = React.useState<ApplicationWithKTA | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<"all" | "approved" | "rejected">("all");
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [pageSize, setPageSize] = React.useState<number>(10);
  const [currentPage, setCurrentPage] = React.useState<number>(1);
  const [actionProcessing, setActionProcessing] = React.useState<boolean>(false);
  const [actionFeedback, setActionFeedback] = React.useState<string | null>(null);

  const fetchHistory = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const json = await loadAdminData<ApplicationWithKTA[]>(DATA_URL);
      if (json.success && Array.isArray(json.data)) {
        setHistoryApps(json.data);
        setLoadFailed(false);
      } else {
        setLoadFailed(true);
        setHistoryApps([]);
      }
    } catch (err) {
      console.error("Gagal memuat log riwayat pendaftaran:", err);
      setHistoryApps([]);
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleRestoreToPending = async (appId: string, applicantName: string) => {
    const confirmRestore = confirm(
      `Apakah Anda yakin ingin mengembalikan pendaftaran atas nama "${applicantName}" kembali ke Antrean Review aktif?`
    );
    if (!confirmRestore) return;

    setActionProcessing(true);
    try {
      const res = await sendAdminChange("/api/admin/applications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: appId,
          status: "pending",
          rejection_reason: null,
        }),
      });
      const json = await res.json();
      if (json.success) {
        // Remove from history list
        setHistoryApps((prev) => prev.filter((a) => a.id !== appId));
        window.dispatchEvent(new Event("application-status-changed"));
        setActionFeedback(`Pendaftaran ${applicantName} berhasil dikembalikan ke antrean review.`);
        setSelectedApp(null);
      } else {
        alert(json.message || "Gagal mengembalikan berkas pendaftaran.");
      }
    } catch (err) {
      console.error(err);
      alert("Terjadi kesalahan jaringan.");
    } finally {
      setActionProcessing(false);
    }
  };

  const formatWhatsAppUrl = (phone: string, applicantName: string, status: string, kta?: string | null) => {
    const cleanPhone = phone.replace(/\D/g, "");
    const formatted = cleanPhone.startsWith("0") ? "62" + cleanPhone.slice(1) : cleanPhone;
    let message = "";
    if (status === "approved") {
      message = `Halo Bro/Sis ${applicantName}, selamat! Pendaftaran Anda di Brotherhood Community telah DISETUJUI${
        kta ? ` dengan No. Registrasi/KTA: ${kta}` : ""
      }. Selamat bergabung dalam persaudaraan aspal!`;
    } else {
      message = `Halo Bro/Sis ${applicantName}, terima kasih atas ketertarikan Anda mendaftar di Brotherhood Community. Terkait status review pendaftaran Anda...`;
    }
    return `https://wa.me/${formatted}?text=${encodeURIComponent(message)}`;
  };

  // Filter & Search Logic
  const filteredApps = React.useMemo(() => {
    return historyApps.filter((app) => {
      const matchesStatus = statusFilter === "all" || app.status === statusFilter;
      const q = searchQuery.toLowerCase().trim();
      if (!q) return matchesStatus;

      const matchesSearch =
        app.full_name?.toLowerCase().includes(q) ||
        app.city?.toLowerCase().includes(q) ||
        app.motorcycle_model?.toLowerCase().includes(q) ||
        app.motorcycle_plate?.toLowerCase().includes(q) ||
        app.email?.toLowerCase().includes(q) ||
        app.phone_number?.toLowerCase().includes(q) ||
        app.member_number?.toLowerCase().includes(q) ||
        app.id?.toLowerCase().includes(q);

      return matchesStatus && matchesSearch;
    });
  }, [historyApps, statusFilter, searchQuery]);

  // Pagination Logic
  const totalPages = Math.ceil(filteredApps.length / pageSize) || 1;
  const paginatedApps = React.useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredApps.slice(start, start + pageSize);
  }, [filteredApps, currentPage, pageSize]);

  // Reset page when search/filter changes
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, pageSize]);

  const approvedCount = historyApps.filter((a) => a.status === "approved").length;
  const rejectedCount = historyApps.filter((a) => a.status === "rejected").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Riwayat pendaftaran">Berkas pendaftaran yang sudah disetujui atau ditolak.</PageTitle>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/admin/applications">
            <Button
              variant="outline"
              size="sm"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-neutral-500" />
              <span>Antrean Review Aktif</span>
            </Button>
          </Link>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchHistory}
            disabled={isLoading}
          >
            <RefreshCw className={`h-3.5 w-3.5 text-neutral-500 ${isLoading ? "animate-spin" : ""}`} />
            <span>Segarkan Riwayat</span>
          </Button>
        </div>
      </div>

      {loadFailed && <LoadError what="riwayat pendaftaran" onRetry={fetchHistory} />}

      {actionFeedback && (
        <div className="flex items-center justify-between border-l-2 border-emerald-500! bg-white/[0.04] p-4 text-sm text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{actionFeedback}</span>
          </div>
          <CloseButton onClick={() => setActionFeedback(null)} />
        </div>
      )}

      {/* Metrics Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-white/10">
          <CardContent className="py-3">
            <div>
              <p className="text-xs text-neutral-400 tabular-nums">
                Total Diproses
              </p>
              <h3 className="text-2xl font-bold text-white mt-0.5">{historyApps.length}</h3>
              <p className="text-xs text-neutral-400 mt-0.5">Semua berkas yang telah diputuskan</p>
            </div>
                      </CardContent>
        </Card>

        <Card>
          <CardContent className="py-3">
            <div>
              <p className="text-xs text-neutral-400 tabular-nums">
                Pendaftaran Disetujui
              </p>
              <h3 className="text-2xl font-bold text-white mt-0.5">{approvedCount}</h3>
              <p className="text-xs text-neutral-400 mt-0.5">KTA terbit & masuk Database Anggota</p>
            </div>
                      </CardContent>
        </Card>

        <Card>
          <CardContent className="py-3">
            <div>
              <p className="text-xs text-neutral-400 tabular-nums">
                Pendaftaran Ditolak
              </p>
              <h3 className="text-2xl font-bold text-white mt-0.5">{rejectedCount}</h3>
              <p className="text-xs text-neutral-400 mt-0.5">Tersimpan beserta catatan alasan</p>
            </div>
                      </CardContent>
        </Card>
      </div>

      {/* Filter, Search & Page Size Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 py-3 border-t border-white/10">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
          <Input
            placeholder="Cari nama, kota, tipe motor, plat, No. KTA, email, atau telp..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Status Filter */}
          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="h-9 rounded-md border border-white/10 px-2.5 text-sm text-white focus:outline-none"
            >
              <option value="all">Semua Keputusan ({historyApps.length})</option>
              <option value="approved">Disetujui ({approvedCount})</option>
              <option value="rejected">Ditolak ({rejectedCount})</option>
            </select>
          </div>

          {/* Items Per Page Toggle */}
          <div className="flex items-center gap-1.5 pl-2 border-l border-white/10">
            <span className="text-xs text-neutral-400 whitespace-nowrap">Tampilkan:</span>
            <div className="inline-flex rounded-md border border-white/10 p-0.5">
              {[10, 20, 30, 50].map((size) => (
                <button
                  key={size}
                  onClick={() => setPageSize(size)}
                  className={`px-2.5 py-1 text-xs tabular-nums rounded transition-colors ${
                    pageSize === size
                      ? "bg-white/10 font-bold"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* History Applications List */}
      {isLoading && historyApps.length === 0 ? (
        <ListPlaceholder label="Memuat log riwayat pendaftaran..." rows={4} />
      ) : filteredApps.length === 0 ? (
        <Card className="border-white/10 p-12 text-center">
          <History className="h-12 w-12 text-neutral-400 mx-auto mb-3 opacity-40" />
          <h3 className="text-base font-bold text-white">Belum Ada Riwayat Pendaftaran</h3>
          <p className="text-sm text-neutral-400 mt-1 max-w-md mx-auto">
            {searchQuery || statusFilter !== "all"
              ? "Tidak ada data riwayat yang cocok dengan filter atau kata kunci pencarian."
              : "Formulir pendaftaran yang telah Anda setujui atau tolak akan otomatis tercatat dan tersimpan rapi di sini."}
          </p>
          {(searchQuery || statusFilter !== "all") && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
              }}
              className="mt-4"
            >
              Reset Filter Pencarian
            </Button>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {paginatedApps.map((app) => (
            <Card key={app.id}>
              <CardContent className="pt-4">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                  {/* Left Column: Details */}
                  <div className="space-y-2.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-display font-bold text-white">
                        {app.full_name}
                      </h3>

                      {app.status === "approved" ? (
                        <Badge
                          variant="success"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Disetujui</span>
                        </Badge>
                      ) : (
                        <Badge
                          variant="destructive"
                        >
                          <XCircle className="h-3 w-3" />
                          <span>Ditolak</span>
                        </Badge>
                      )}

                      {app.member_number && (
                        <Badge
                          variant="default"
                        >
                          <Award className="h-3 w-3" />
                          <span>KTA: {app.member_number}</span>
                        </Badge>
                      )}

                      <span className="text-xs tabular-nums text-neutral-400">
                        ID: {app.id.slice(0, 8).toUpperCase()}
                      </span>
                    </div>

                    {/* Metadata Specs */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-1.5 gap-x-4 text-sm text-neutral-400">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                        <span>Kota: <strong className="text-white">{app.city}</strong></span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Bike className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                        <span>
                          Motor: <strong className="text-white">{app.motorcycle_model} ({app.motorcycle_year})</strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Shield className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                        <span>Plat: <strong className="text-white">{app.motorcycle_plate}</strong></span>
                      </div>
                    </div>

                    {/* Contact details */}
                    <div className="flex flex-wrap items-center gap-4 text-sm text-neutral-400 pt-0.5">
                      <span className="flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 text-neutral-500 shrink-0" /> {app.email}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-neutral-500 shrink-0" /> {app.phone_number}
                      </span>
                      <a
                        href={formatWhatsAppUrl(app.phone_number, app.full_name, app.status, app.member_number)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm text-emerald-400 underline-offset-4 hover:underline"
                      >
                        <MessageCircle className="h-3 w-3" />
                        <span>Chat WhatsApp</span>
                      </a>
                    </div>

                    {/* Decision note or review info */}
                    {app.status === "rejected" && app.rejection_reason && (
                      <div className="text-sm text-red-300">
                        <p className="font-semibold text-red-200 mb-0.5 flex items-center gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
                          Alasan Penolakan:
                        </p>
                        <p>&ldquo;{app.rejection_reason}&rdquo;</p>
                      </div>
                    )}

                    {app.reviewed_at && (
                      <div className="flex items-center gap-1.5 text-xs text-neutral-400">
                        <Calendar className="h-3 w-3 text-neutral-500" />
                        <span>
                          Ditinjau pada:{" "}
                          <strong className="text-white">
                            {new Date(app.reviewed_at).toLocaleDateString("id-ID", {
                              timeZone: "Asia/Jakarta",
                              day: "numeric",
                              month: "long",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </strong>
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Actions */}
                  <div className="flex lg:flex-col items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-center"
                      onClick={() => setSelectedApp(app)}
                    >
                      <Eye className="h-3.5 w-3.5 text-neutral-500" />
                      <span>Detail Lengkap</span>
                    </Button>

                    {/* Someone who is a member already is managed in the member database */}
                    {!app.member_number && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full justify-center"
                        disabled={actionProcessing}
                        title="Kembalikan pendaftaran ini ke antrean review jika ingin ditinjau ulang"
                        onClick={() => handleRestoreToPending(app.id, app.full_name)}
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-neutral-500" />
                        <span>Review Ulang</span>
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {/* Pagination Controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-white/10 text-sm text-neutral-400">
            <div>
              Menampilkan{" "}
              <strong className="text-white">
                {Math.min((currentPage - 1) * pageSize + 1, filteredApps.length)}
              </strong>{" "}
              sampai{" "}
              <strong className="text-white">
                {Math.min(currentPage * pageSize, filteredApps.length)}
              </strong>{" "}
              dari <strong className="text-white">{filteredApps.length}</strong> data riwayat
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage === 1}
              >
                <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                Sebelumnya
              </Button>

              <span className="px-2 tabular-nums text-sm text-white">
                {currentPage} / {totalPages}
              </span>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                disabled={currentPage >= totalPages}
                className="h-8 px-2.5 text-sm border-white/10 disabled:opacity-30"
              >
                Selanjutnya
                <ChevronRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* DETAIL MODAL */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 ">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant={selectedApp.status === "approved" ? "success" : "destructive"}>
                    {selectedApp.status === "approved" ? "DISETUJUI" : "DITOLAK"}
                  </Badge>
                  {selectedApp.member_number && (
                    <Badge variant="default">
                      KTA: {selectedApp.member_number}
                    </Badge>
                  )}
                  <span className="text-sm tabular-nums text-neutral-400">
                    ID: {selectedApp.id}
                  </span>
                </div>
                <h2 className="text-xl font-display font-bold uppercase text-white mt-1.5">
                  Arsip Formulir: {selectedApp.full_name}
                </h2>
              </div>
              <CloseButton onClick={() => setSelectedApp(null)} />
            </div>

            <div className="space-y-5 py-4 text-sm">
              {/* Review Decision Summary */}
              <div
                className={`rounded-lg p-4 border ${
                  selectedApp.status === "approved"
                    ? "bg-emerald-950/30 border-white/15 text-emerald-200"
                    : "bg-red-950/30 border-white/15 text-red-200"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {selectedApp.status === "approved" ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <p className="font-bold text-sm text-white">
                      Status Keputusan:{" "}
                      {selectedApp.status === "approved"
                        ? "Disetujui Sebagai Anggota Brotherhood"
                        : "Pendaftaran Tidak Disetujui"}
                    </p>
                    {selectedApp.member_number && (
                      <p className="text-sm text-white tabular-nums">
                        Nomor Tanda Anggota (KTA): <strong>{selectedApp.member_number}</strong>
                      </p>
                    )}
                    {selectedApp.rejection_reason && (
                      <p className="text-sm text-red-300">
                        Alasan Penolakan: <em>&ldquo;{selectedApp.rejection_reason}&rdquo;</em>
                      </p>
                    )}
                    {selectedApp.reviewed_at && (
                      <p className="text-xs text-neutral-400">
                        Waktu Keputusan:{" "}
                        {new Date(selectedApp.reviewed_at).toLocaleDateString("id-ID", {
                          timeZone: "Asia/Jakarta",
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Data Pribadi */}
              <div className="border-t border-white/10 py-3 space-y-3">
                <h4 className="font-display font-bold uppercase text-white text-xs">
                  1. Informasi Pemohon
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-neutral-400">Nama Lengkap:</span>
                    <p className="font-semibold text-white">{selectedApp.full_name}</p>
                  </div>
                  <div>
                    <span className="text-neutral-400">Domisili / Kota:</span>
                    <p className="font-semibold text-white">{selectedApp.city}</p>
                  </div>
                  <div>
                    <span className="text-neutral-400">Email:</span>
                    <p className="font-semibold text-white">{selectedApp.email}</p>
                  </div>
                  <div>
                    <span className="text-neutral-400">Nomor Telepon:</span>
                    <p className="font-semibold text-white">{selectedApp.phone_number}</p>
                  </div>
                </div>
              </div>

              {/* Data Motor */}
              <div className="border-t border-white/10 py-3 space-y-3">
                <h4 className="font-display font-bold uppercase text-white text-xs">
                  2. Spesifikasi Kendaraan
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="text-neutral-400">Merk & Tipe Motor:</span>
                    <p className="font-semibold text-white">{selectedApp.motorcycle_model}</p>
                  </div>
                  <div>
                    <span className="text-neutral-400">Tahun Pembuatan:</span>
                    <p className="font-semibold text-white">{selectedApp.motorcycle_year}</p>
                  </div>
                  <div>
                    <span className="text-neutral-400">Nomor Polisi (Plat):</span>
                    <p className="font-semibold text-white tabular-nums">
                      {selectedApp.motorcycle_plate}
                    </p>
                  </div>
                </div>
              </div>

              {/* Kontak Darurat */}
              {(selectedApp.emergency_contact_name || selectedApp.emergency_contact_phone) && (
                <div className="border-t border-white/10 py-3 space-y-3">
                  <h4 className="font-display font-bold uppercase text-white text-xs">
                    3. Kontak Darurat
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="text-neutral-400">Nama Kontak:</span>
                      <p className="font-semibold text-white">
                        {selectedApp.emergency_contact_name || "-"}
                      </p>
                    </div>
                    <div>
                      <span className="text-neutral-400">Nomor Telepon Darurat:</span>
                      <p className="font-semibold text-white">
                        {selectedApp.emergency_contact_phone || "-"}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Motivasi */}
              {selectedApp.reason_to_join && (
                <div className="border-t border-white/10 py-3 space-y-2">
                  <h4 className="font-display font-bold uppercase text-white text-xs">
                    4. Motivasi & Alasan Bergabung
                  </h4>
                  <p className="text-white italic py-3 border-t border-white/10">
                    &ldquo;{selectedApp.reason_to_join}&rdquo;
                  </p>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              {!selectedApp.member_number && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleRestoreToPending(selectedApp.id, selectedApp.full_name)}
                  disabled={actionProcessing}
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                  Kembalikan ke Antrean Review
                </Button>
              )}

              <div className="flex items-center gap-2">
                <a
                  href={formatWhatsAppUrl(
                    selectedApp.phone_number,
                    selectedApp.full_name,
                    selectedApp.status,
                    selectedApp.member_number
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 transition-colors"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>Chat WhatsApp Pemohon</span>
                </a>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedApp(null)}
                >
                  Tutup
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
