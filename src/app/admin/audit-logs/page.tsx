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
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AUDIT_CATEGORIES, type AuditCategory } from "@/features/audit/labels";
import { Button } from "@/components/ui/button";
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

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = React.useState<AuditLogEntry[]>([]);
  const [limit, setLimit] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const loadLogs = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/audit-logs");
      const json = await res.json();
      if (json.success) {
        setLogs(json.data);
        setLimit(json.limit);
      }
      setErrorMessage(json.success ? null : json.message);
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
          <Badge variant="destructive" className="font-mono text-[9px] gap-1">
            <Lock className="h-2.5 w-2.5" /> {action}
          </Badge>
        );
      case "FINANCE":
        return (
          <Badge variant="gold" className="font-mono text-[9px] gap-1">
            <CreditCard className="h-2.5 w-2.5" /> {action}
          </Badge>
        );
      case "MEMBERSHIP":
        return (
          <Badge variant="success" className="font-mono text-[9px] gap-1">
            <UserCheck className="h-2.5 w-2.5" /> {action}
          </Badge>
        );
      case "EVENT":
        return (
          <Badge variant="secondary" className="font-mono text-[9px] gap-1">
            <Calendar className="h-2.5 w-2.5" /> {action}
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="font-mono text-[9px]">
            {action}
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <Badge variant="gold">AUDIT TRAIL & KEAMANAN SISTEM</Badge>
          <h1 className="text-3xl font-serif font-black uppercase text-bone mt-1">
            Catatan Aktivitas Administratif
          </h1>
          <p className="text-xs text-bone-muted mt-0.5">
            Catatan tindakan pengurus di portal ini.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleExportCSV}
          disabled={filteredLogs.length === 0}
          className="text-xs font-bold gap-1.5 shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-muted-gold" />
          <span>Ekspor Audit Log (CSV)</span>
        </Button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-red-500/40 bg-red-950/40 p-4 text-sm text-red-200"
        >
          <span className="flex-1">{errorMessage}</span>
          <Button type="button" size="sm" variant="outline" onClick={loadLogs}>
            Coba Lagi
          </Button>
        </div>
      )}
      {limit > 0 && logs.length === limit && (
        <p className="text-xs text-bone-muted">Menampilkan {limit} catatan terbaru.</p>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <Input
          placeholder="Cari tindakan, operator, atau alamat IP..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="text-xs sm:w-80"
        />

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
          <Filter className="h-3.5 w-3.5 text-bone-muted mr-1 shrink-0" />
          {FILTERS.map(([cat, label]) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap transition-all ${
                categoryFilter === cat
                  ? "bg-muted-gold text-charcoal font-bold"
                  : "bg-asphalt text-bone-muted hover:text-bone border border-white/5"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <Card className="border-white/10 bg-asphalt/60 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-charcoal/80 text-[10px] uppercase tracking-wider text-muted-gold font-mono">
              <tr>
                <th className="py-3 px-4">Stempel Waktu</th>
                <th className="py-3 px-4">Tindakan Sistem</th>
                <th className="py-3 px-4">Entitas Terkait</th>
                <th className="py-3 px-4">Operator Pengurus</th>
                <th className="py-3 px-4">Alamat IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-bone">
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-bone-muted">{loading ? "Memuat catatan..." : errorMessage ? "Catatan belum bisa ditampilkan." : "Belum ada catatan untuk ditampilkan."}</td>
                </tr>
              )}
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-charcoal/40 transition-colors">
                  <td className="py-3 px-4 text-bone-muted font-mono whitespace-nowrap">
                    {log.timestamp}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {getActionBadge(log.category, log.action)}
                  </td>
                  <td className="py-3 px-4 font-medium max-w-xs">{log.entity}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div>
                      <strong className="text-bone">{log.performedBy}</strong>
                      <span className="block text-[10px] text-bone-muted font-mono">{log.operatorRole}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-bone-muted whitespace-nowrap">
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
