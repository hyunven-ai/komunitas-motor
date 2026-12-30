"use client";

import * as React from "react";
import { CheckCircle2, XCircle, Eye, Loader2, Filter, RefreshCw, ExternalLink, ShieldCheck, Building2 } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, CloseButton, PageTitle } from "@/components/admin/ui";
import { lastAdminData, loadAdminData, sendAdminChange } from "@/lib/admin-data";
import { ListPlaceholder } from "@/components/member/page-parts";
import { FinanceReadOnlyNote, FinanceTabs } from "@/components/admin/finance-tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatRupiah } from "@/lib/utils";

interface PendingPayment {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  memberId: string;
  memberName: string;
  memberNumber: string;
  eventName: string;
  amount: number;
  invoiceAmount: number | null;
  bankName: string;
  accountName: string;
  proofUrl: string;
  submittedAt: string;
  status: "pending" | "approved" | "rejected";
  rejectionReason?: string;
}

interface FinanceAccount {
  id: string;
  name: string;
  account_number?: string | null;
  is_active: boolean;
}

interface FinanceData {
  canManage: boolean;
  payments: PendingPayment[];
  accounts: FinanceAccount[];
}

const DATA_URL = "/api/admin/finance";

/** Shown only when the transfer differs from the bill */
function AmountDifference({ payment }: { payment: PendingPayment }) {
  if (payment.invoiceAmount === null || payment.invoiceAmount === payment.amount) return null;
  return (
    <span className="text-amber-300">
      {" "}
      ({payment.amount < payment.invoiceAmount ? "kurang" : "lebih"} dari tagihan {formatRupiah(payment.invoiceAmount)})
    </span>
  );
}

export default function AdminFinancePage() {
  const [payments, setPayments] = React.useState<PendingPayment[]>(
    () => lastAdminData<FinanceData>(DATA_URL)?.payments ?? []
  );
  const [accounts, setAccounts] = React.useState<FinanceAccount[]>(
    () => lastAdminData<FinanceData>(DATA_URL)?.accounts ?? []
  );
  const [canManage, setCanManage] = React.useState(
    () => lastAdminData<FinanceData>(DATA_URL)?.canManage ?? false
  );
  const [isLoading, setIsLoading] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [searchQuery, setSearchQuery] = React.useState("");

  // Modals
  const [previewPayment, setPreviewPayment] = React.useState<PendingPayment | null>(null);
  const [rejectingPayment, setRejectingPayment] = React.useState<PendingPayment | null>(null);
  const [rejectReason, setRejectReason] = React.useState("");
  const [approvingPayment, setApprovingPayment] = React.useState<PendingPayment | null>(null);
  const [selectedAccount, setSelectedAccount] = React.useState("");
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [notification, setNotification] = React.useState<{ type: "success" | "error"; message: string } | null>(null);

  // Fetch data from backend
  const loadFinanceData = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const json = await loadAdminData<FinanceData>(DATA_URL);

      if (json.success && json.data) {
        setCanManage(json.data.canManage);
        setPayments(json.data.payments || []);
        setAccounts((json.data.accounts || []).filter((a) => a.is_active));
      } else {
        setNotification({
          type: "error",
          message: json.message || "Gagal memuat data kas & verifikasi pembayaran.",
        });
      }
    } catch (err: unknown) {
      console.error("Fetch finance error:", err);
      setNotification({
        type: "error",
        message: "Gagal menghubungkan ke server keuangan.",
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadFinanceData();
  }, [loadFinanceData]);

  // Ensure default selected account when accounts load
  React.useEffect(() => {
    if (accounts.length > 0 && !selectedAccount) {
      setSelectedAccount(accounts[0].id);
    }
  }, [accounts, selectedAccount]);

  const filteredPayments = payments.filter((item) => {
    if (statusFilter !== "all" && item.status !== statusFilter) return false;
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();
      return (
        item.memberName.toLowerCase().includes(q) ||
        item.memberNumber.toLowerCase().includes(q) ||
        item.invoiceNumber.toLowerCase().includes(q) ||
        item.eventName.toLowerCase().includes(q) ||
        item.bankName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const pendingCount = payments.filter((p) => p.status === "pending").length;
  const approvedCount = payments.filter((p) => p.status === "approved").length;
  const rejectedCount = payments.filter((p) => p.status === "rejected").length;

  const handleApprove = async () => {
    if (!approvingPayment) return;
    if (!selectedAccount) {
      setNotification({ type: "error", message: "Pilih rekening tujuan kas terlebih dahulu." });
      return;
    }

    setIsProcessing(true);
    try {
      const res = await sendAdminChange("/api/admin/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approve",
          paymentId: approvingPayment.id,
          accountId: selectedAccount,
        }),
      });

      const json = await res.json();

      if (json.success) {
        setNotification({ type: "success", message: json.message });
        setApprovingPayment(null);
        if (previewPayment?.id === approvingPayment.id) setPreviewPayment(null);
        window.dispatchEvent(new Event("finance-status-changed"));
        await loadFinanceData();
      } else {
        setNotification({ type: "error", message: json.message || "Gagal menyetujui pembayaran." });
      }
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message: "Terjadi kesalahan saat memproses persetujuan: " + (err instanceof Error ? err.message : String(err)),
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!rejectingPayment) return;
    if (!rejectReason || rejectReason.trim().length < 5) {
      setNotification({ type: "error", message: "Masukkan alasan penolakan minimal 5 karakter." });
      return;
    }

    setIsProcessing(true);
    try {
      const res = await sendAdminChange("/api/admin/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reject",
          paymentId: rejectingPayment.id,
          reason: rejectReason,
        }),
      });

      const json = await res.json();

      if (json.success) {
        setNotification({ type: "success", message: json.message });
        setRejectingPayment(null);
        setRejectReason("");
        if (previewPayment?.id === rejectingPayment.id) setPreviewPayment(null);
        window.dispatchEvent(new Event("finance-status-changed"));
        await loadFinanceData();
      } else {
        setNotification({ type: "error", message: json.message || "Gagal menolak pembayaran." });
      }
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message: "Terjadi kesalahan saat menolak pembayaran: " + (err instanceof Error ? err.message : String(err)),
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Navigation Sub-Tabs */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Verifikasi pembayaran">Cocokkan bukti transfer anggota dengan mutasi bank, lalu bukukan ke kas.</PageTitle>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={loadFinanceData}
            disabled={isLoading}
            title="Refresh Data"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Segarkan</span>
          </Button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <FinanceTabs />
      {!isLoading && !canManage && <FinanceReadOnlyNote />}

      {/* Notification Toast */}
      {notification && (
        <div
          className={`flex items-center justify-between p-4 rounded-lg border text-sm animate-in fade-in duration-200 ${
            notification.type === "success"
              ? "bg-emerald-950/80 border-white/15 text-emerald-200"
              : "fixed inset-x-4 top-4 z-[60] mx-auto max-w-xl bg-red-950/95 border-white/15 text-red-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 text-red-400 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-neutral-400 hover:text-white text-sm underline ml-4"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Input
            placeholder="Cari anggota, nomor KTA, invoice, bank..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="text-sm sm:w-72 border-white/10"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          <Filter className="h-3.5 w-3.5 text-neutral-400 mr-1 shrink-0" />
          <button
            onClick={() => setStatusFilter("pending")}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${
              statusFilter === "pending"
                ? "bg-white/10 font-bold"
                : "text-neutral-400 hover:text-white border border-white/5"
            }`}
          >
            Menunggu ({pendingCount})
          </button>
          <button
            onClick={() => setStatusFilter("approved")}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${
              statusFilter === "approved"
                ? "bg-white/10 font-bold"
                : "text-neutral-400 hover:text-white border border-white/5"
            }`}
          >
            Lunas / Disetujui ({approvedCount})
          </button>
          <button
            onClick={() => setStatusFilter("rejected")}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${
              statusFilter === "rejected"
                ? "bg-white/10 font-bold"
                : "text-neutral-400 hover:text-white border border-white/5"
            }`}
          >
            Ditolak ({rejectedCount})
          </button>
          <button
            onClick={() => setStatusFilter("all")}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${
              statusFilter === "all"
                ? "bg-white/10 font-bold"
                : "text-neutral-400 hover:text-white border border-white/5"
            }`}
          >
            Semua ({payments.length})
          </button>
        </div>
      </div>

      {/* Payment Queue List */}
      <Card className="border-white/10">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <span>Antrean Verifikasi Bukti Transfer Manual</span>
            {isLoading && <Loader2 className="h-4 w-4 animate-spin text-neutral-500" />}
          </CardTitle>
          <span className="text-sm text-neutral-400">
            Total {filteredPayments.length} Pembayaran Ditampilkan
          </span>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading && payments.length === 0 ? (
            <ListPlaceholder label="Menghubungkan ke database kas dan memuat antrean pembayaran..." rows={4} />
          ) : filteredPayments.length === 0 ? (
            <div className="text-center py-12 text-neutral-400 text-sm">
              Tidak ada data pembayaran yang sesuai dengan kriteria filter saat ini.
            </div>
          ) : (
            filteredPayments.map((p) => (
              <div
                key={p.id}
                className="py-3 border-t border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white text-sm">{p.memberName}</span>
                    <Badge variant="default">
                      {p.memberNumber}
                    </Badge>
                    <span className="text-sm tabular-nums text-white">{p.invoiceNumber}</span>
                    {p.status === "pending" && (
                      <Badge variant="warning">
                        Menunggu verifikasi
                      </Badge>
                    )}
                    {p.status === "approved" && (
                      <Badge variant="success">
                        Lunas & tercatat di kas
                      </Badge>
                    )}
                    {p.status === "rejected" && (
                      <Badge variant="destructive">
                        Ditolak
                      </Badge>
                    )}
                  </div>

                  <p className="text-sm text-neutral-400">
                    Event: <strong className="text-white">{p.eventName}</strong> &bull; Nominal:{" "}
                    <strong className="text-white tabular-nums text-sm">{formatRupiah(p.amount)}</strong>
                    <AmountDifference payment={p} />
                  </p>

                  <p className="text-xs text-neutral-400">
                    Pengirim: <strong className="text-white">{p.bankName}</strong> a.n.{" "}
                    <strong className="text-white">{p.accountName}</strong> &bull; Waktu: {p.submittedAt}
                  </p>

                  {p.rejectionReason && (
                    <p className="text-sm text-red-400 bg-red-950/40 p-2.5 rounded border border-white/15">
                      <strong>Alasan Penolakan:</strong> {p.rejectionReason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPreviewPayment(p)}
                  >
                    <Eye className="h-3.5 w-3.5 text-neutral-500" />
                    <span>Lihat Bukti Struk</span>
                  </Button>

                  {canManage && p.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        variant="default"
                        onClick={() => setApprovingPayment(p)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Setujui</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setRejectingPayment(p)}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Tolak</span>
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* MODAL: VIEW PROOF / STRUK */}
      {previewPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display font-bold uppercase text-base text-white">
                  Bukti Pembayaran Transfer
                </h3>
                <span className="tabular-nums text-sm text-white">
                  {previewPayment.invoiceNumber}
                </span>
              </div>
              <CloseButton onClick={() => setPreviewPayment(null)} />
            </div>

            <div className="space-y-3">
              <div className="rounded-lg border border-white/10 p-2 flex flex-col items-center justify-center">
                {previewPayment.proofUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewPayment.proofUrl}
                    alt="Bukti Transfer"
                    className="max-h-80 w-auto rounded object-contain"
                  />
                ) : (
                  <div className="py-12 text-center text-sm text-neutral-400">
                    Tidak ada gambar bukti struk terlampir.
                  </div>
                )}
                {previewPayment.proofUrl && (
                  <a
                    href={previewPayment.proofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 text-xs text-white hover:underline flex items-center gap-1"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>Buka Gambar Asli Resolusi Penuh</span>
                  </a>
                )}
              </div>

              <div className="py-3 border-t border-white/10 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-neutral-400">Nama Anggota:</span>
                  <span className="font-bold text-white">
                    {previewPayment.memberName} ({previewPayment.memberNumber})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Event:</span>
                  <span className="font-bold text-white">{previewPayment.eventName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Bank Pengirim:</span>
                  <span className="font-bold text-white">{previewPayment.bankName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Atas Nama:</span>
                  <span className="font-bold text-white">{previewPayment.accountName}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-white/5">
                  <span className="text-neutral-400">Nominal:</span>
                  <span className="tabular-nums font-bold text-sm text-white">
                    {formatRupiah(previewPayment.amount)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPreviewPayment(null)}
              >
                Tutup
              </Button>
              {canManage && previewPayment.status === "pending" && (
                <>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      setRejectingPayment(previewPayment);
                    }}
                  >
                    Tolak
                  </Button>
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => {
                      setApprovingPayment(previewPayment);
                    }}
                  >
                    Setujui & Bukukan Kas
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: APPROVE PAYMENT */}
      {approvingPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="border-b border-white/10 pb-3">
              <Badge variant="default">Verifikasi & bukukan kas</Badge>
              <h3 className="font-display font-bold uppercase text-lg text-white mt-1">
                Persetujuan Pembayaran
              </h3>
              <p className="text-sm text-neutral-400 mt-0.5">
                Konfirmasi bahwa dana telah masuk mutasi bank. Entri kas masuk akan dibukukan secara atomik ke buku kas organisasi.
              </p>
            </div>

            <div className="py-3 border-t border-white/10 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-neutral-400">Anggota:</span>
                <span className="font-bold text-white">{approvingPayment.memberName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Nominal:</span>
                <span className="tabular-nums font-bold text-white">
                  {formatRupiah(approvingPayment.amount)}
                  <AmountDifference payment={approvingPayment} />
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Invoice:</span>
                <span className="tabular-nums text-white">{approvingPayment.invoiceNumber}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="accountDestination" className="text-sm flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-neutral-500" />
                <span>Tujuan Rekening Kas Komunitas *</span>
              </Label>
              <select
                id="accountDestination"
                value={selectedAccount}
                onChange={(e) => setSelectedAccount(e.target.value)}
                className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
              >
                {accounts.length > 0 ? (
                  accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} {acc.account_number ? `(${acc.account_number})` : ""}
                    </option>
                  ))
                ) : (
                  <option value="">Memuat rekening kas...</option>
                )}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
              <Button
                variant="outline"
                size="sm"
                disabled={isProcessing}
                onClick={() => setApprovingPayment(null)}
              >
                Batal
              </Button>
              <Button
                variant="default"
                size="sm"
                disabled={isProcessing}
                onClick={handleApprove}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Konfirmasi & Bukukan Kas</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REJECT PAYMENT */}
      {rejectingPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="border-b border-white/10 pb-3">
              <Badge variant="destructive">Tolak pembayaran</Badge>
              <h3 className="font-display font-bold uppercase text-lg text-white mt-1">
                Alasan Penolakan Pembayaran
              </h3>
              <p className="text-sm text-neutral-400 mt-0.5">
                Alasan ini akan disimpan di sistem dan diteruskan kepada anggota untuk perbaikan struk atau transfer ulang.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rejectReason" className="text-sm">
                Catatan / Alasan Penolakan *
              </Label>
              <Textarea
                id="rejectReason"
                rows={3}
                placeholder="Contoh: Nominal transfer tidak sesuai tagihan (kurang Rp 50.000) atau foto struk buram/terpotong."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="text-sm border-white/10"
              />
              <p className="text-xs text-neutral-400">Minimal 5 karakter.</p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
              <Button
                variant="outline"
                size="sm"
                disabled={isProcessing}
                onClick={() => {
                  setRejectingPayment(null);
                  setRejectReason("");
                }}
              >
                Batal
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={isProcessing}
                onClick={handleReject}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Tolak Pembayaran</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
