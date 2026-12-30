"use client";

import * as React from "react";
import Link from "next/link";
import { Search, CheckCircle2, XCircle, Clock, Eye, Filter, Phone, Mail, MapPin, Bike, Shield, RefreshCw, MessageCircle, History } from "lucide-react";
import { Badge, Button, Card, CardContent, CloseButton, PageTitle, buttonClass } from "@/components/admin/ui";
import { lastAdminData, loadAdminData, sendAdminChange } from "@/lib/admin-data";
import { ListPlaceholder } from "@/components/member/page-parts";
import { Input } from "@/components/ui/input";
import { LoadError } from "@/components/ui/notice";
import { MembershipApplication, ApplicationStatus } from "@/types/database";
import { approvalMessage } from "@/features/members/approval-message";

interface NewAccount {
  fullName: string;
  phone: string;
  memberNumber: string;
  username: string;
  password: string;
}

const DATA_URL = "/api/admin/applications?scope=pending";

export default function AdminApplicationsPage() {
  const [applications, setApplications] = React.useState<MembershipApplication[]>(() => lastAdminData<MembershipApplication[]>(DATA_URL) ?? []);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [selectedApp, setSelectedApp] = React.useState<MembershipApplication | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [actionProcessing, setActionProcessing] = React.useState<boolean>(false);
  const [newAccount, setNewAccount] = React.useState<NewAccount | null>(null);
  const [actionFeedback, setActionFeedback] = React.useState<string | null>(null);

  const fetchApplications = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const json = await loadAdminData<MembershipApplication[]>(DATA_URL);
      if (json.success && Array.isArray(json.data)) {
        setApplications(json.data);
        setLoadFailed(false);
      } else {
        setApplications([]);
        setLoadFailed(true);
      }
    } catch (err) {
      console.error("Gagal memuat antrean pendaftaran:", err);
      setApplications([]);
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const filteredApps = applications.filter((app) => {
    const matchesStatus = statusFilter === "all" || app.status === statusFilter;
    const matchesSearch =
      app.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (app.username && app.username.toLowerCase().includes(searchQuery.toLowerCase())) ||
      app.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.motorcycle_model.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.phone_number.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const handleApprove = async (appId: string) => {
    setActionProcessing(true);
    try {
      const res = await sendAdminChange("/api/admin/applications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: appId, status: "approved" }),
      });
      const json = await res.json();
      if (json.success) {
        // Otomatis keluarkan dari antrean review dan pindahkan ke log history
        const approved = applications.find((app) => app.id === appId);
        if (approved && json.account?.temporaryPassword) {
          setNewAccount({
            fullName: approved.full_name,
            phone: approved.phone_number,
            memberNumber: json.data.member_number,
            username: json.account.username,
            password: json.account.temporaryPassword,
          });
        }
        setApplications((prev) => prev.filter((app) => app.id !== appId));
        window.dispatchEvent(new Event("application-status-changed"));
        setActionFeedback("Pendaftaran telah disetujui, KTA diterbitkan, dan formulir otomatis dipindahkan ke Riwayat Pendaftaran.");
        setSelectedApp(null);
      } else {
        alert(json.message || "Gagal menyetujui pendaftaran.");
      }
    } catch (err) {
      console.error(err);
      alert("Terjadi kesalahan jaringan saat memperbarui status.");
    } finally {
      setActionProcessing(false);
    }
  };

  const handleReject = async (appId: string) => {
    const reason = prompt("Masukkan alasan penolakan aplikasi:", "Persyaratan administrasi atau kelaikan motor belum memenuhi standar AD/ART");
    if (!reason) return;

    setActionProcessing(true);
    try {
      const res = await sendAdminChange("/api/admin/applications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: appId, status: "rejected", rejection_reason: reason }),
      });
      const json = await res.json();
      if (json.success) {
        // Otomatis keluarkan dari antrean review dan pindahkan ke log history
        setApplications((prev) => prev.filter((app) => app.id !== appId));
        window.dispatchEvent(new Event("application-status-changed"));
        setActionFeedback("Aplikasi telah ditolak dengan catatan alasan tersimpan dan otomatis dipindahkan ke Riwayat Pendaftaran.");
        setSelectedApp(null);
      } else {
        alert(json.message || "Gagal menolak pendaftaran.");
      }
    } catch (err) {
      console.error(err);
      alert("Terjadi kesalahan jaringan saat memperbarui status.");
    } finally {
      setActionProcessing(false);
    }
  };

  const handleRequestRevision = async (appId: string) => {
    const note = prompt("Catatan perbaikan berkas untuk calon anggota:", "Mohon perbarui berkas kelengkapan atau konfirmasi plat nomor motor");
    if (!note) return;

    setActionProcessing(true);
    try {
      const res = await sendAdminChange("/api/admin/applications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: appId, status: "revision_requested", rejection_reason: note }),
      });
      const json = await res.json();
      if (json.success) {
        setApplications((prev) =>
          prev.map((app) =>
            app.id === appId
              ? { ...app, status: "revision_requested" as ApplicationStatus, rejection_reason: note, reviewed_at: new Date().toISOString() }
              : app
          )
        );
        window.dispatchEvent(new Event("application-status-changed"));
        setActionFeedback("Permintaan revisi data telah disimpan.");
        setSelectedApp(null);
      } else {
        alert(json.message || "Gagal meminta revisi.");
      }
    } catch (err) {
      console.error(err);
      alert("Terjadi kesalahan jaringan saat memperbarui status.");
    } finally {
      setActionProcessing(false);
    }
  };

  const formatWhatsAppUrl = (phone: string, applicantName: string, message?: string) => {
    const cleanPhone = phone.replace(/\D/g, "");
    const formatted = cleanPhone.startsWith("0") ? "62" + cleanPhone.slice(1) : cleanPhone;
    const text = encodeURIComponent(
      message ?? `Halo Bro/Sis ${applicantName}, kami dari Pengurus Brotherhood Community terkait formulir pendaftaran calon anggota yang Anda kirimkan...`
    );
    return `https://wa.me/${formatted}?text=${text}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Review pendaftaran">Periksa berkas dan data motor calon anggota, lalu setujui untuk menerbitkan KTA.</PageTitle>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/admin/applications/history">
            <Button
              variant="outline"
              size="sm"
            >
              <History className="h-3.5 w-3.5" />
              <span>Lihat Riwayat Review</span>
            </Button>
          </Link>

          <Link href="/admin/settings#whatsapp">
            <Button
              variant="outline"
              size="sm"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
              <span>Setting No. WA Admin</span>
            </Button>
          </Link>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchApplications}
            disabled={isLoading}
          >
            <RefreshCw className={`h-3.5 w-3.5 text-neutral-500 ${isLoading ? "animate-spin" : ""}`} />
            <span>Segarkan Antrean</span>
          </Button>
        </div>
      </div>

      {newAccount && (
        <div className="space-y-3 border-l-2 border-amber-500! bg-white/[0.04] p-4 text-sm text-amber-100">
          <p>
            Akun untuk <strong>{newAccount.fullName}</strong> ({newAccount.memberNumber}) sudah dibuat. Kirim data
            masuk ini ke anggota sekarang, karena kata sandinya hanya ditampilkan sekali.
          </p>
          <p className="font-mono">
            Username: {newAccount.username}
            <br />
            Kata sandi sementara: {newAccount.password}
          </p>
          <div className="flex flex-wrap gap-2">
            <a
                href={formatWhatsAppUrl(
                  newAccount.phone,
                  newAccount.fullName,
                  approvalMessage(newAccount, window.location.origin)
                )}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass("default", "sm")}
              >
                Kirim lewat WhatsApp
              </a>
            <Button size="sm" variant="outline" onClick={() => setNewAccount(null)}>
              Sudah dicatat, tutup
            </Button>
          </div>
        </div>
      )}

      {actionFeedback && (
        <div className="flex items-center justify-between border-l-2 border-emerald-500! bg-white/[0.04] p-4 text-sm text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{actionFeedback}</span>
          </div>
          <CloseButton onClick={() => setActionFeedback(null)} />
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
          <Input
            placeholder="Cari nama pemohon, kota, tipe motor, no telp, atau email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 text-sm"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="h-4 w-4 text-neutral-500 shrink-0" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none w-full sm:w-auto"
          >
            <option value="all">Semua Menunggu</option>
            <option value="pending">Menunggu Review</option>
            <option value="revision_requested">Perlu Revisi</option>
          </select>
        </div>
      </div>

      {/* Applications Table / Cards */}
      {isLoading && applications.length === 0 ? (
        <ListPlaceholder label="Memuat antrean pendaftaran dari database..." rows={4} />
      ) : loadFailed ? (
        <LoadError what="antrean pendaftaran" onRetry={fetchApplications} />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredApps.length === 0 ? (
            <Card className="border-white/10 p-12 text-center">
              <CheckCircle2 className="h-12 w-12 text-emerald-400 mx-auto mb-3 opacity-80" />
              <h3 className="text-base font-bold text-white">Antrean Review Pendaftaran Bersih!</h3>
              <p className="text-sm text-neutral-400 mt-1 max-w-md mx-auto">
                Semua pendaftaran calon anggota baru telah selesai ditinjau. Berkas yang sudah disetujui atau ditolak otomatis tersimpan rapi di menu <strong>Riwayat Pendaftaran</strong>.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
                <Link href="/admin/applications/history">
                  <Button
                    variant="outline"
                    size="sm"
                  >
                    <History className="h-3.5 w-3.5 mr-1.5" />
                    Buka Riwayat Pendaftaran
                  </Button>
                </Link>
                <Link href="/admin/members">
                  <Button
                    variant="outline"
                    size="sm"
                  >
                    Lihat Database Anggota
                  </Button>
                </Link>
              </div>
            </Card>
          ) : (
            filteredApps.map((app) => (
              <Card
                key={app.id}
                className="border-white/10 transition-colors"
              >
                <CardContent className="p-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    {/* Left Column: Applicant Overview */}
                    <div className="space-y-3 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-lg font-display font-bold text-white">
                          {app.full_name}
                        </h3>
                        {app.username && (
                          <span className="text-sm tabular-nums text-white px-2 py-0.5 rounded border border-white/15">
                            @{app.username}
                          </span>
                        )}
                        {app.status === "pending" && (
                          <Badge variant="warning">
                            Menunggu review
                          </Badge>
                        )}
                        {app.status === "approved" && (
                          <Badge variant="success">
                            Disetujui
                          </Badge>
                        )}
                        {app.status === "rejected" && (
                          <Badge variant="destructive">
                            Ditolak
                          </Badge>
                        )}
                        {app.status === "revision_requested" && (
                          <Badge variant="secondary">
                            Perlu revisi
                          </Badge>
                        )}
                        <span className="text-xs tabular-nums text-neutral-400">
                          ID: {app.id.slice(0, 8).toUpperCase()}...
                        </span>
                        {app.created_at && (
                          <span className="text-xs text-neutral-400">
                            • {new Date(app.created_at).toLocaleDateString("id-ID", {
                              timeZone: "Asia/Jakarta",
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-1.5 gap-x-4 text-sm text-neutral-400">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                          <span>Kota: <strong className="text-white">{app.city}</strong></span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Bike className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                          <span>Motor: <strong className="text-white">{app.motorcycle_model} ({app.motorcycle_year})</strong></span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Shield className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                          <span>Plat: <strong className="text-white">{app.motorcycle_plate}</strong></span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-sm text-neutral-400 pt-1">
                        <span className="flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 text-neutral-500 shrink-0" /> {app.email}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 text-neutral-500 shrink-0" /> {app.phone_number}
                        </span>
                        <a
                          href={formatWhatsAppUrl(app.phone_number, app.full_name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm text-emerald-400 underline-offset-4 hover:underline"
                        >
                          <MessageCircle className="h-3 w-3" />
                          <span>Chat WhatsApp</span>
                        </a>
                      </div>

                      {app.reason_to_join && (
                        <div className="py-3 text-sm text-neutral-400 border-t border-white/10">
                          <p className="font-semibold text-white mb-0.5">Motivasi & Alasan Bergabung:</p>
                          <p className="italic">&ldquo;{app.reason_to_join}&rdquo;</p>
                        </div>
                      )}
                    </div>

                    {/* Right Column: Actions */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full justify-center"
                        onClick={() => setSelectedApp(app)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Detail Lengkap</span>
                      </Button>

                      {(app.status === "pending" || app.status === "revision_requested") && (
                        <>
                          <Button
                            variant="default"
                            size="sm"
                            className="w-full justify-center"
                            disabled={actionProcessing}
                            onClick={() => handleApprove(app.id)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Setujui (Terbitkan KTA)</span>
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full justify-center"
                            disabled={actionProcessing}
                            onClick={() => handleRequestRevision(app.id)}
                          >
                            <Clock className="h-3.5 w-3.5" />
                            <span>Minta Revisi</span>
                          </Button>

                          <Button
                            variant="destructive"
                            size="sm"
                            className="w-full justify-center"
                            disabled={actionProcessing}
                            onClick={() => handleReject(app.id)}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Tolak</span>
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* DETAIL MODAL */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <Badge variant="default">Berkas pendaftaran</Badge>
                <h3 className="text-xl font-display font-bold uppercase text-white mt-1">
                  {selectedApp.full_name}
                </h3>
                <p className="text-xs tabular-nums text-white mt-0.5">
                  ID: {selectedApp.id}
                </p>
              </div>
              <CloseButton onClick={() => setSelectedApp(null)} />
            </div>

            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="py-3 border-t border-white/10 space-y-1">
                  <span className="text-neutral-400 text-xs">Username Akun (Login ID)</span>
                  <p className="font-semibold text-white tabular-nums">
                    {selectedApp.username ? `@${selectedApp.username}` : "-"}
                  </p>
                </div>
                <div className="py-3 border-t border-white/10 space-y-1">
                  <span className="text-neutral-400 text-xs">Alamat Email</span>
                  <p className="font-semibold text-white">{selectedApp.email}</p>
                </div>
                <div className="py-3 border-t border-white/10 space-y-1">
                  <span className="text-neutral-400 text-xs">Nomor WhatsApp</span>
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-white">{selectedApp.phone_number}</p>
                    <a
                      href={formatWhatsAppUrl(selectedApp.phone_number, selectedApp.full_name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300"
                    >
                      <MessageCircle className="h-3 w-3" /> Chat
                    </a>
                  </div>
                </div>
                <div className="py-3 border-t border-white/10 space-y-1">
                  <span className="text-neutral-400 text-xs">Kota Domisili</span>
                  <p className="font-semibold text-white">{selectedApp.city}</p>
                </div>
                <div className="py-3 border-t border-white/10 space-y-1">
                  <span className="text-neutral-400 text-xs">Tanggal Mendaftar</span>
                  <p className="tabular-nums text-white">
                    {selectedApp.created_at
                      ? new Date(selectedApp.created_at).toLocaleString("id-ID")
                      : "-"}
                  </p>
                </div>
              </div>

              <div className="py-3 border-t border-white/10 space-y-2">
                <p className="font-semibold text-white text-xs">
                  Kontak Darurat Medis
                </p>
                <p className="text-white">
                  Nama: <strong>{selectedApp.emergency_contact_name}</strong> &bull; Telepon: <strong>{selectedApp.emergency_contact_phone}</strong>
                </p>
              </div>

              <div className="py-3 border-t border-white/10 space-y-2">
                <p className="font-semibold text-white text-xs">
                  Spesifikasi Kendaraan
                </p>
                <p className="text-white">
                  Tipe: <strong>{selectedApp.motorcycle_model}</strong> ({selectedApp.motorcycle_year}) &bull; Plat: <strong>{selectedApp.motorcycle_plate}</strong>
                </p>
              </div>

              <div className="py-3 border-t border-white/10 space-y-2">
                <p className="font-semibold text-white text-xs">
                  Alasan Bergabung
                </p>
                <p className="text-neutral-400 leading-relaxed italic">
                  &ldquo;{selectedApp.reason_to_join}&rdquo;
                </p>
              </div>

              {selectedApp.rejection_reason && (
                <div className="p-4 bg-red-950/40 rounded-md border border-white/15 space-y-1">
                  <p className="font-semibold text-red-400 text-xs">
                    Catatan Penolakan / Revisi
                  </p>
                  <p className="text-red-200">{selectedApp.rejection_reason}</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-white/10 pt-4">
              <Button variant="outline" size="sm" onClick={() => setSelectedApp(null)}>
                Tutup
              </Button>
              {(selectedApp.status === "pending" || selectedApp.status === "revision_requested") && (
                <>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={actionProcessing}
                    onClick={() => handleReject(selectedApp.id)}
                  >
                    Tolak
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={actionProcessing}
                    onClick={() => handleRequestRevision(selectedApp.id)}
                  >
                    Minta Revisi
                  </Button>
                  <Button
                    variant="default"
                    size="sm"
                    disabled={actionProcessing}
                    onClick={() => handleApprove(selectedApp.id)}
                  >
                    Setujui & Terbitkan KTA
                  </Button>
                </>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
