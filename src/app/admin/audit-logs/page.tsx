"use client";

import * as React from "react";
import { downloadCsv, todayForFilename } from "@/lib/download-csv";
import {
  Download,
  Filter,
  Lock,
  UserCheck,
  CreditCard,
  Calendar,
} from "lucide-react";
import { Badge, Button, Card, PageTitle } from "@/components/admin/ui";
import { lastAdminData, loadAdminData } from "@/lib/admin-data";
import { AUDIT_CATEGORIES, type AuditCategory } from "@/features/audit/labels";
import { Input } from "@/components/ui/input";

interface AuditLogEntry {
  id: string;
  action: string;
  category: AuditCategory;
  entity: string;
  performedBy: string;
  operatorRole: string;
  timestamp: string;
  ip: string;
}

const FILTERS: [string, string][] = [["ALL", "Semua"], ...Object.entries(AUDIT_CATEGORIES)];

/** One CSV cell. A leading "=", "+", "-" or "@" would run as a formula in a spreadsheet. */
const csvCell = (value: string) =>
  `"${(/^[=+\-@]/.test(value) && value !== "-" ? "'" + value : value).replace(/"/g, '""')}"`;

const DATA_URL = "/api/admin/audit-logs";

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = React.useState<AuditLogEntry[]>(() => lastAdminData<AuditLogEntry[]>(DATA_URL) ?? []);
  const [limit, setLimit] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const loadLogs = React.useCallback(async () => {
    setLoading(true);
    try {
      const json = await loadAdminData<AuditLogEntry[]>(DATA_URL);
      if (json.success) {
        setLogs(json.data ?? []);
        setLimit(json.limit ?? 0);
      }
      setErrorMessage(json.success ? null : json.message ?? "Gagal memuat audit log.");
    } catch {
      setErrorMessage("Gagal memuat audit log. Periksa koneksi lalu coba lagi.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("ALL");

  const filteredLogs = logs.filter((l) => {
    if (categoryFilter !== "ALL" && l.category !== categoryFilter) return false;
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();
      return (
        l.action.toLowerCase().includes(q) ||
        l.entity.toLowerCase().includes(q) ||
        l.performedBy.toLowerCase().includes(q) ||
        l.ip.includes(q)
      );
    }
    return true;
  });

  const handleExportCSV = () => {
    const headers = ["Waktu", "Tindakan", "Kategori", "Data Terkait", "Operator", "Role", "Alamat IP"];
    const rows = filteredLogs.map((l) =>
      [l.timestamp, l.action, AUDIT_CATEGORIES[l.category], l.entity, l.performedBy, l.operatorRole, l.ip].map(csvCell)
    );

    downloadCsv(`audit_logs_brotherhood_${todayForFilename()}.csv`, [headers.join(","), ...rows.map((e) => e.join(","))].join("\n"));
  };

  const getActionBadge = (category: AuditLogEntry["category"], action: string) => {
    switch (category) {
      case "SECURITY":
        return (
          <Badge variant="destructive">
            <Lock className="h-2.5 w-2.5" /> {action}
          </Badge>
        );
      case "FINANCE":
        return (
          <Badge variant="default">
            <CreditCard className="h-2.5 w-2.5" /> {action}
          </Badge>
        );
      case "MEMBERSHIP":
        return (
          <Badge variant="success">
            <UserCheck className="h-2.5 w-2.5" /> {action}
          </Badge>
        );
      case "EVENT":
        return (
          <Badge variant="secondary">
            <Calendar className="h-2.5 w-2.5" /> {action}
          </Badge>
        );
      default:
        return (
          <Badge variant="outline">
            {action}
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Audit log">Catatan tindakan pengurus di portal ini.</PageTitle>

        <Button
          variant="outline"
          size="sm"
          onClick={handleExportCSV}
          disabled={filteredLogs.length === 0}
          className="shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-neutral-500" />
          <span>Ekspor Audit Log (CSV)</span>
        </Button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center gap-3 border-l-2 border-red-500! bg-white/[0.04] p-4 text-sm text-red-200"
        >
          <span className="flex-1">{errorMessage}</span>
          <Button type="button" size="sm" variant="outline" onClick={loadLogs}>
            Coba Lagi
          </Button>
        </div>
      )}
      {limit > 0 && logs.length === limit && (
        <p className="text-sm text-neutral-400">Menampilkan {limit} catatan terbaru.</p>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <Input
          placeholder="Cari tindakan, operator, atau alamat IP..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="text-sm sm:w-80"
        />

        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
          <Filter className="h-3.5 w-3.5 text-neutral-400 mr-1 shrink-0" />
          {FILTERS.map(([cat, label]) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded text-sm font-medium whitespace-nowrap transition-all ${
                categoryFilter === cat
                  ? "bg-white/10 font-bold"
                  : "text-neutral-400 hover:text-white border border-white/5"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <Card className="border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs text-white tabular-nums">
              <tr>
                <th className="py-3 px-4">Stempel Waktu</th>
                <th className="py-3 px-4">Tindakan Sistem</th>
                <th className="py-3 px-4">Entitas Terkait</th>
                <th className="py-3 px-4">Operator Pengurus</th>
                <th className="py-3 px-4">Alamat IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-white">
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-neutral-400">{loading ? "Memuat catatan..." : errorMessage ? "Catatan belum bisa ditampilkan." : "Belum ada catatan untuk ditampilkan."}</td>
                </tr>
              )}
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-white/[0.03] transition-colors">
                  <td className="py-3 px-4 text-neutral-400 tabular-nums whitespace-nowrap">
                    {log.timestamp}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {getActionBadge(log.category, log.action)}
                  </td>
                  <td className="py-3 px-4 font-medium max-w-xs">{log.entity}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div>
                      <strong className="text-white">{log.performedBy}</strong>
                      <span className="block text-xs text-neutral-400 tabular-nums">{log.operatorRole}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 tabular-nums text-xs text-neutral-400 whitespace-nowrap">
                    {log.ip}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
