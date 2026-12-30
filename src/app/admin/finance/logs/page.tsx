"use client";

import * as React from "react";
import { LoadError } from "@/components/ui/notice";
import { downloadCsv, todayForFilename } from "@/lib/download-csv";
import { Download, Filter, RefreshCw, Loader2, User, Eye, FileText, CreditCard, Trash2, Edit, CheckCircle2, XCircle } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, CloseButton, PageTitle } from "@/components/admin/ui";
import { lastAdminData, loadAdminData } from "@/lib/admin-data";
import { FinanceTabs } from "@/components/admin/finance-tabs";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/utils";

interface AuditLogItem {
  id: string;
  action: string;
  actionLabel: string;
  badgeVariant: "success" | "destructive" | "warning" | "outline" | "secondary";
  entityType: string;
  entityId: string;
  operatorName: string;
  oldData: any;
  newData: any;
  ipAddress: string;
  timestamp: string;
  rawTimestamp: string;
}

const DATA_URL = "/api/admin/finance/logs";

export default function AdminFinanceLogsPage() {
  const [logs, setLogs] = React.useState<AuditLogItem[]>(() => lastAdminData<AuditLogItem[]>(DATA_URL) ?? []);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [actionFilter, setActionFilter] = React.useState<string>("all");
  const [selectedLog, setSelectedLog] = React.useState<AuditLogItem | null>(null);

  const loadLogs = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const json = await loadAdminData<AuditLogItem[]>(DATA_URL);
      if (json.success && Array.isArray(json.data)) {
        setLogs(json.data);
        setLoadFailed(false);
      } else {
        setLoadFailed(true);
      }
    } catch (err) {
      console.error("Gagal memuat log keuangan:", err);
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filteredLogs = logs.filter((item) => {
    if (actionFilter !== "all" && item.action !== actionFilter) return false;
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();
      const newStr = JSON.stringify(item.newData || "").toLowerCase();
      const oldStr = JSON.stringify(item.oldData || "").toLowerCase();
      return (
        item.actionLabel.toLowerCase().includes(q) ||
        item.operatorName.toLowerCase().includes(q) ||
        item.ipAddress.toLowerCase().includes(q) ||
        newStr.includes(q) ||
        oldStr.includes(q)
      );
    }
    return true;
  });

  const handleExportCSV = () => {
    const headers = ["ID", "Waktu", "Aksi", "Operator", "Entitas", "IP Address", "Detail Perubahan"];
    const rows = filteredLogs.map((l) => [
      l.id,
      `"${l.timestamp}"`,
      `"${l.actionLabel}"`,
      `"${l.operatorName}"`,
      `"${l.entityType}"`,
      `"${l.ipAddress}"`,
      `"${JSON.stringify(l.newData || l.oldData || {}).replace(/"/g, '""')}"`,
    ]);

    downloadCsv(`log_keuangan_brotherhood_${todayForFilename()}.csv`, [headers.join(","), ...rows.map((e) => e.join(","))].join("\n"));
  };

  const getActionIcon = (action: string) => {
    switch (action) {
      case "CREATE_TRANSACTION":
        return <CreditCard className="h-4 w-4 text-emerald-400" />;
      case "UPDATE_TRANSACTION":
        return <Edit className="h-4 w-4 text-neutral-500" />;
      case "DELETE_TRANSACTION":
        return <Trash2 className="h-4 w-4 text-red-400" />;
      case "APPROVE_PAYMENT":
        return <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
      case "REJECT_PAYMENT":
        return <XCircle className="h-4 w-4 text-red-400" />;
      default:
        return <FileText className="h-4 w-4 text-neutral-500" />;
    }
  };

  return (
    <div className="space-y-6">
      {loadFailed && <LoadError what="log keuangan" onRetry={loadLogs} />}
      {/* Top Banner & Navigation Sub-Tabs */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Riwayat aktivitas kas">Setiap penambahan, perubahan, dan penghapusan catatan kas, beserta verifikasi transfer.</PageTitle>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={loadLogs}
            disabled={isLoading}
            title="Refresh Data"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Segarkan</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
          >
            <Download className="h-3.5 w-3.5 text-neutral-500" />
            <span>Ekspor Log (CSV)</span>
          </Button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <FinanceTabs />

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Input
            placeholder="Cari aksi, operator, IP, atau keterangan..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="text-sm sm:w-80 border-white/10"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          <Filter className="h-3.5 w-3.5 text-neutral-400 mr-1 shrink-0" />
          <button
            onClick={() => setActionFilter("all")}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${
              actionFilter === "all"
                ? "bg-white/10 font-bold"
                : "text-neutral-400 hover:text-white border border-white/5"
            }`}
          >
            Semua ({logs.length})
          </button>
          <button
            onClick={() => setActionFilter("CREATE_TRANSACTION")}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${
              actionFilter === "CREATE_TRANSACTION"
                ? "bg-emerald-600 text-white font-bold"
                : "text-neutral-400 hover:text-white border border-white/5"
            }`}
          >
            Pencatatan Kas
          </button>
          <button
            onClick={() => setActionFilter("UPDATE_TRANSACTION")}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${
              actionFilter === "UPDATE_TRANSACTION"
                ? "bg-amber-600 text-white font-bold"
                : "text-neutral-400 hover:text-white border border-white/5"
            }`}
          >
            Perubahan (Edit)
          </button>
          <button
            onClick={() => setActionFilter("DELETE_TRANSACTION")}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${
              actionFilter === "DELETE_TRANSACTION"
                ? "bg-red-600 text-white font-bold"
                : "text-neutral-400 hover:text-white border border-white/5"
            }`}
          >
            Penghapusan
          </button>
          <button
            onClick={() => setActionFilter("APPROVE_PAYMENT")}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${
              actionFilter === "APPROVE_PAYMENT"
                ? "bg-emerald-600 text-white font-bold"
                : "text-neutral-400 hover:text-white border border-white/5"
            }`}
          >
            Persetujuan Transfer
          </button>
        </div>
      </div>

      {/* Logs Table Card */}
      <Card className="border-white/10 overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <span>Daftar Log Audit Finansial</span>
            {isLoading && <Loader2 className="h-4 w-4 animate-spin text-neutral-500" />}
          </CardTitle>
          <span className="text-sm text-neutral-400">
            {filteredLogs.length} Catatan Aktivitas
          </span>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-neutral-400 tabular-nums text-xs">
                <tr>
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4">Jenis Aksi</th>
                  <th className="py-3 px-4">Operator</th>
                  <th className="py-3 px-4">Rincian Perubahan</th>
                  <th className="py-3 px-4">IP Address</th>
                  <th className="py-3 px-4 text-center">Opsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-white">
                {isLoading && logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-neutral-400">
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-neutral-500" />
                        <span>Memuat log aktivitas...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-neutral-400">
                      Belum ada catatan aktivitas keuangan yang sesuai kriteria pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((item) => {
                    const dataDesc =
                      item.newData?.description ||
                      item.oldData?.description ||
                      item.newData?.reason ||
                      item.oldData?.reason ||
                      item.newData?.note ||
                      "-";

                    const dataAmount =
                      item.newData?.amount || item.oldData?.amount || null;

                    return (
                      <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 px-4 tabular-nums text-neutral-400 whitespace-nowrap">
                          {item.timestamp}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            {getActionIcon(item.action)}
                            <Badge variant={item.badgeVariant}>
                              {item.actionLabel}
                            </Badge>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-medium text-white">
                          <div className="flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5 text-neutral-500" />
                            <span>{item.operatorName}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 max-w-sm">
                          <div className="text-white font-medium truncate">{dataDesc}</div>
                          {dataAmount && (
                            <div className="text-xs tabular-nums text-white">
                              Nominal: {formatRupiah(dataAmount)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 tabular-nums text-xs text-neutral-400 whitespace-nowrap">
                          {item.ipAddress}
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setSelectedLog(item)}
                          >
                            <Eye className="h-3 w-3" />
                            <span>Detail</span>
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* DETAIL MODAL */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <Badge variant={selectedLog.badgeVariant}>{selectedLog.actionLabel}</Badge>
                <h3 className="font-display font-bold uppercase text-base text-white mt-1">
                  Detail Audit Trail Keuangan
                </h3>
              </div>
              <CloseButton onClick={() => setSelectedLog(null)} />
            </div>

            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2 py-3 border-t border-white/10">
                <div>
                  <span className="text-neutral-400 block">Waktu Pencatatan:</span>
                  <span className="tabular-nums text-white font-bold">{selectedLog.timestamp}</span>
                </div>
                <div>
                  <span className="text-neutral-400 block">Operator:</span>
                  <span className="text-white font-bold">{selectedLog.operatorName}</span>
                </div>
                <div className="mt-1">
                  <span className="text-neutral-400 block">Entitas / ID:</span>
                  <span className="tabular-nums text-white text-xs truncate block">
                    {selectedLog.entityType} ({selectedLog.entityId})
                  </span>
                </div>
                <div className="mt-1">
                  <span className="text-neutral-400 block">IP Address:</span>
                  <span className="tabular-nums text-white text-xs">{selectedLog.ipAddress}</span>
                </div>
              </div>

              {/* Old Data vs New Data */}
              {selectedLog.oldData && (
                <div className="space-y-1">
                  <span className="font-bold text-red-400 block text-xs">
                    Data Sebelum Perubahan (Old Data):
                  </span>
                  <pre className="p-3 rounded-lg border border-white/15 text-white text-xs tabular-nums overflow-x-auto whitespace-pre-wrap">
                    {JSON.stringify(selectedLog.oldData, null, 2)}
                  </pre>
                </div>
              )}

              {selectedLog.newData && (
                <div className="space-y-1">
                  <span className="font-bold text-emerald-400 block text-xs">
                    Data Sesudah Perubahan (New Data):
                  </span>
                  <pre className="p-3 rounded-lg border border-white/15 text-white text-xs tabular-nums overflow-x-auto whitespace-pre-wrap">
                    {JSON.stringify(selectedLog.newData, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-white/10">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedLog(null)}
              >
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
