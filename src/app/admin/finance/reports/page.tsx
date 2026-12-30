"use client";

import * as React from "react";
import { downloadCsv } from "@/lib/download-csv";
import { Download, CheckCircle2, RefreshCw, Loader2, ArrowUpRight, ArrowDownRight, PlusCircle, Pencil, Trash2, AlertTriangle, XCircle } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, CloseButton, PageTitle } from "@/components/admin/ui";
import { lastAdminData, loadAdminData, sendAdminChange } from "@/lib/admin-data";
import { ListPlaceholder } from "@/components/member/page-parts";
import { FinanceReadOnlyNote, FinanceTabs } from "@/components/admin/finance-tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatRupiah } from "@/lib/utils";

interface ExpenseItem {
  id: string;
  category: string;
  amount: number;
  notes: string;
  accountId?: string;
  accountName?: string;
  referenceNumber?: string;
}

interface EventFinancialReport {
  eventId: string;
  eventName: string;
  eventDate: string;
  participantsCount: number;
  ticketPrice: number;
  totalRegistrationIncome: number;
  sponsorshipIncome: number;
  sponsorships?: ExpenseItem[];
  totalIncome: number;
  expenses: ExpenseItem[];
  totalExpense: number;
  netSurplus: number;
  status: "completed" | "ongoing" | "planning";
}

interface FinanceAccount {
  id: string;
  name: string;
  account_number?: string | null;
  is_active: boolean;
}

const PRESET_EXPENSE_CATEGORIES = [
  "Villa & Penginapan Pantai/Gunung",
  "Konsumsi & BBQ Malam",
  "Kaos, Patch Bordir & Merchandise",
  "First Aid Kit & Logistik Medis",
  "Bantuan BBM Sweeper & Road Captain",
  "Sewa Cafe & Venue Kumpul",
  "Dokumentasi Foto & Video Cinematic",
  "Perijinan, Pengawalan & Parkir",
  "Doorprize & Souvenir",
  "Lain-lain / Operasional Umum",
];

interface ReportsData {
  canManage: boolean;
  reports: EventFinancialReport[];
  accounts: FinanceAccount[];
}

const DATA_URL = "/api/admin/finance/reports";

export default function AdminFinanceReportsPage() {
  const [reports, setReports] = React.useState<EventFinancialReport[]>(
    () => lastAdminData<ReportsData>(DATA_URL)?.reports ?? []
  );
  const [accounts, setAccounts] = React.useState<FinanceAccount[]>(
    () => lastAdminData<ReportsData>(DATA_URL)?.accounts ?? []
  );
  const [selectedEvent, setSelectedEvent] = React.useState<EventFinancialReport | null>(
    () => lastAdminData<ReportsData>(DATA_URL)?.reports[0] ?? null
  );
  const [canManage, setCanManage] = React.useState(
    () => lastAdminData<ReportsData>(DATA_URL)?.canManage ?? false
  );
  const [isLoading, setIsLoading] = React.useState(true);

  // Modals for Expenses
  const [showAddExpenseModal, setShowAddExpenseModal] = React.useState(false);
  const [editingExpense, setEditingExpense] = React.useState<ExpenseItem | null>(null);
  const [deletingExpense, setDeletingExpense] = React.useState<ExpenseItem | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Form states
  const [formType, setFormType] = React.useState<"expense" | "income">("expense");
  const [formCategory, setFormCategory] = React.useState(PRESET_EXPENSE_CATEGORIES[0]);
  const [formCustomCategory, setFormCustomCategory] = React.useState("");
  const [formAmount, setFormAmount] = React.useState("");
  const [formAccountId, setFormAccountId] = React.useState("");
  const [formDescription, setFormDescription] = React.useState("");
  const [formReference, setFormReference] = React.useState("");

  // Notifications
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const loadReportsData = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const json = await loadAdminData<ReportsData>(DATA_URL);

      if (json.success && json.data) {
        const reportList = json.data.reports || [];
        const accountList = json.data.accounts || [];

        setCanManage(json.data.canManage);
        setReports(reportList);
        setAccounts(accountList);

        setFormAccountId((current) => current || accountList[0]?.id || "");

        if (reportList.length > 0) {
          setSelectedEvent((prev) => {
            if (prev) {
              const found = reportList.find((e: EventFinancialReport) => e.eventId === prev.eventId);
              return found || reportList[0];
            }
            return reportList[0];
          });
        }
      } else {
        setErrorMessage(json.message || "Gagal memuat laporan keuangan event.");
      }
    } catch (err: unknown) {
      console.error("Fetch reports error:", err);
      setErrorMessage("Gagal menghubungkan ke server laporan.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadReportsData();
  }, [loadReportsData]);

  // Open Add Modal
  const handleOpenAdd = (type: "expense" | "income" = "expense") => {
    setFormType(type);
    setFormCategory(type === "expense" ? PRESET_EXPENSE_CATEGORIES[0] : "Sponsorship & Donasi");
    setFormCustomCategory("");
    setFormAmount("");
    setFormDescription("");
    setFormReference("");
    if (accounts.length > 0) {
      setFormAccountId(accounts[0].id);
    }
    setShowAddExpenseModal(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (item: ExpenseItem, type: "expense" | "income" = "expense") => {
    setEditingExpense(item);
    setFormType(type);
    if (PRESET_EXPENSE_CATEGORIES.includes(item.category)) {
      setFormCategory(item.category);
      setFormCustomCategory("");
    } else {
      setFormCategory("custom");
      setFormCustomCategory(item.category);
    }
    setFormAmount(String(item.amount));
    setFormAccountId(item.accountId || (accounts[0]?.id || ""));
    setFormDescription(item.notes);
    setFormReference(item.referenceNumber || "");
  };

  // Submit Add Expense
  const handleSubmitAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;

    const finalCategory = formCategory === "custom" ? formCustomCategory : formCategory;
    if (!finalCategory || !finalCategory.trim()) {
      setErrorMessage("Kategori harus diisi.");
      return;
    }

    const numAmount = Number(formAmount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setErrorMessage("Nominal harus berupa angka lebih besar dari 0.");
      return;
    }

    if (!formDescription || formDescription.trim().length < 3) {
      setErrorMessage("Keterangan peruntukan pengeluaran minimal 3 karakter.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await sendAdminChange("/api/admin/finance/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: selectedEvent.eventId,
          accountId: formAccountId,
          type: formType,
          amount: numAmount,
          category: finalCategory.trim(),
          description: formDescription.trim(),
          referenceNumber: formReference.trim() || undefined,
        }),
      });

      const json = await res.json();

      if (json.success) {
        setSuccessMessage(json.message);
        setShowAddExpenseModal(false);
        await loadReportsData();
        window.dispatchEvent(new Event("finance-status-changed"));
        setTimeout(() => setSuccessMessage(null), 4000);
      } else {
        setErrorMessage(json.message || "Gagal mencatat pengeluaran event.");
      }
    } catch (err: unknown) {
      setErrorMessage(
        "Terjadi kesalahan saat menyimpan: " + (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Edit Expense
  const handleSubmitEditExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExpense) return;

    const finalCategory = formCategory === "custom" ? formCustomCategory : formCategory;
    if (!finalCategory || !finalCategory.trim()) {
      setErrorMessage("Kategori harus diisi.");
      return;
    }

    const numAmount = Number(formAmount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setErrorMessage("Nominal harus berupa angka lebih besar dari 0.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await sendAdminChange("/api/admin/finance/reports", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingExpense.id,
          accountId: formAccountId,
          type: formType,
          amount: numAmount,
          category: finalCategory.trim(),
          description: formDescription.trim(),
          referenceNumber: formReference.trim() || undefined,
        }),
      });

      const json = await res.json();

      if (json.success) {
        setSuccessMessage(json.message);
        setEditingExpense(null);
        await loadReportsData();
        window.dispatchEvent(new Event("finance-status-changed"));
        setTimeout(() => setSuccessMessage(null), 4000);
      } else {
        setErrorMessage(json.message || "Gagal memperbarui pengeluaran.");
      }
    } catch (err: unknown) {
      setErrorMessage(
        "Terjadi kesalahan saat memperbarui: " + (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Delete Expense
  const handleConfirmDelete = async () => {
    if (!deletingExpense) return;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await sendAdminChange(`/api/admin/finance/reports?id=${deletingExpense.id}`, {
        method: "DELETE",
      });

      const json = await res.json();

      if (json.success) {
        setSuccessMessage(json.message);
        setDeletingExpense(null);
        await loadReportsData();
        window.dispatchEvent(new Event("finance-status-changed"));
        setTimeout(() => setSuccessMessage(null), 4000);
      } else {
        setErrorMessage(json.message || "Gagal menghapus pengeluaran.");
      }
    } catch (err: unknown) {
      setErrorMessage(
        "Terjadi kesalahan saat menghapus: " + (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportCSV = (report: EventFinancialReport) => {
    const lines = [
      `LAPORAN KEUANGAN KEGIATAN EVENT`,
      `Event: ${report.eventName}`,
      `Tanggal: ${report.eventDate}`,
      `Peserta: ${report.participantsCount} Rider | HTM: ${report.ticketPrice}`,
      `Generated: ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}`,
      ``,
      `--- REKAP PENERIMAAN ---`,
      `Uraian,Nominal (IDR)`,
      `Iuran Registrasi Peserta,${report.totalRegistrationIncome}`,
      `Sponsorship & Bantuan Donasi,${report.sponsorshipIncome}`,
      `TOTAL PEMASUKAN,${report.totalIncome}`,
      ``,
      `--- RINCIAN PENGELUARAN LOGISTIK & OPERASIONAL ---`,
      `Kategori,Rekening,No. Nota,Nominal (IDR),Keterangan`,
      ...report.expenses.map(
        (e) => `"${e.category}","${e.accountName || "-"}","${e.referenceNumber || "-"} ",${e.amount},"${e.notes.replace(/"/g, '""')}"`
      ),
      `TOTAL PENGELUARAN,${report.totalExpense}`,
      ``,
      `--- HASIL AKHIR ---`,
      `SURPLUS / (DEFISIT),${report.netSurplus}`,
    ];

    downloadCsv(`laporan_keuangan_${report.eventName.toLowerCase().replace(/[^a-z0-9]/g, "_")}.csv`, lines.join("\n"));
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Navigation Sub-Tabs */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Laporan keuangan event">Pemasukan, pengeluaran, dan sisa kas untuk setiap event.</PageTitle>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={loadReportsData}
            disabled={isLoading}
            title="Refresh Data"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Segarkan</span>
          </Button>

          {selectedEvent && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExportCSV(selectedEvent)}
            >
              <Download className="h-3.5 w-3.5 text-neutral-500" />
              <span>Ekspor Laporan Event (CSV)</span>
            </Button>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <FinanceTabs />
      {!isLoading && !canManage && <FinanceReadOnlyNote />}

      {/* Success / Error Messages */}
      {successMessage && (
        <div className="flex items-center gap-2 p-4 rounded-lg bg-emerald-950/80 border border-white/15 text-emerald-200 text-sm animate-in fade-in">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div role="alert" className="fixed inset-x-4 top-4 z-[60] mx-auto max-w-xl flex items-center justify-between p-4 rounded-lg bg-red-950/80 border border-white/15 text-red-200 text-sm animate-in fade-in">
          <div className="flex items-center gap-2">
            <XCircle className="h-4 w-4 text-red-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="underline text-sm">
            Tutup
          </button>
        </div>
      )}

      {isLoading && reports.length === 0 ? (
        <ListPlaceholder label="Menghitung rekapitulasi keuangan event dari database..." rows={4} />
      ) : reports.length === 0 ? (
        <div className="p-12 text-center text-sm text-neutral-400 rounded-md border border-white/10">
          Belum ada data event atau transaksi keuangan yang tercatat.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Event Selector List */}
          <div className="space-y-3">
            <h2 className="text-sm tabular-nums text-neutral-400">Pilih Agenda Touring</h2>
            <div className="space-y-2">
              {reports.map((report) => (
                <div
                  key={report.eventId}
                  onClick={() => setSelectedEvent(report)}
                  className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                    selectedEvent?.eventId === report.eventId
                      ? "border-white/15"
                      : "border-white/5"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs tabular-nums text-white">
                      {report.eventDate}
                    </span>
                    <Badge
                      variant={report.status === "completed" ? "success" : "warning"}
                    >
                      {report.status === "completed" ? "Selesai" : "Belum selesai"}
                    </Badge>
                  </div>
                  <h3 className="font-bold text-white text-sm mt-1.5 line-clamp-2">
                    {report.eventName}
                  </h3>
                  <div className="mt-2.5 flex items-center justify-between text-xs pt-2 border-t border-white/5">
                    <span className="text-neutral-400">{report.participantsCount} Peserta</span>
                    <span
                      className={`tabular-nums font-bold ${
                        report.netSurplus >= 0 ? "text-emerald-400" : "text-red-400"
                      }`}
                    >
                      {report.netSurplus >= 0 ? "+" : ""}{formatRupiah(report.netSurplus)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Selected Event Financial Report Detail */}
          {selectedEvent && (
            <div className="lg:col-span-2 space-y-4">
              <Card className="border-white/10">
                <CardHeader className="border-b border-white/10 pb-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="text-sm tabular-nums text-white">
                        {selectedEvent.eventDate}
                      </span>
                      <CardTitle className="text-xl font-display font-bold uppercase text-white mt-1">
                        {selectedEvent.eventName}
                      </CardTitle>
                    </div>
                    <Badge
                      variant={selectedEvent.status === "completed" ? "success" : "warning"}
                      className="self-start sm:self-auto"
                    >
                      {selectedEvent.status === "completed" ? "Laporan akhir" : "Laporan sementara"}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-6 pt-5">
                  {/* Summary Metric Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="py-3 border-t border-white/10">
                      <span className="text-xs text-neutral-400 block">Total Pemasukan</span>
                      <span className="text-lg tabular-nums font-bold text-emerald-400 block mt-0.5">
                        {formatRupiah(selectedEvent.totalIncome)}
                      </span>
                      <span className="text-xs text-neutral-400">
                        Iuran &amp; Bantuan Sponsor
                      </span>
                    </div>

                    <div className="py-3 border-t border-white/10">
                      <span className="text-xs text-neutral-400 block">Total Pengeluaran</span>
                      <span className="text-lg tabular-nums font-bold text-red-400 block mt-0.5">
                        {formatRupiah(selectedEvent.totalExpense)}
                      </span>
                      <span className="text-xs text-neutral-400">
                        {selectedEvent.expenses.length} Pos Biaya Terdata
                      </span>
                    </div>

                    <div className="p-3 rounded-lg border border-white/15">
                      <span className="text-xs text-white block">Surplus / Sisa Kas</span>
                      <span
                        className={`text-lg tabular-nums font-bold block mt-0.5 ${
                          selectedEvent.netSurplus >= 0 ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {selectedEvent.netSurplus >= 0 ? "+" : ""}
                        {formatRupiah(selectedEvent.netSurplus)}
                      </span>
                      <span className="text-xs text-neutral-400">
                        {selectedEvent.netSurplus >= 0 ? "Kas surplus event" : "Defisit anggaran"}
                      </span>
                    </div>
                  </div>

                  {/* Revenue Breakdown */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm tabular-nums text-neutral-400 flex items-center gap-1.5">
                        <ArrowDownRight className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Rincian Penerimaan Event</span>
                      </h4>
                      {canManage && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleOpenAdd("income")}
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          <span>Tambah Sponsor/Donasi</span>
                        </Button>
                      )}
                    </div>

                    <div className="py-3 border-t border-white/10 space-y-2 text-sm">
                      <div className="flex justify-between items-center">
                        <span className="text-white">
                          Iuran Registrasi ({selectedEvent.participantsCount} Peserta Terkonfirmasi @ {formatRupiah(selectedEvent.ticketPrice)})
                        </span>
                        <span className="tabular-nums font-bold text-white">
                          {formatRupiah(selectedEvent.totalRegistrationIncome)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t border-white/5">
                        <span className="text-white">Sponsorship &amp; Dukungan Finansial Terdata</span>
                        <span className="tabular-nums font-bold text-white">
                          {formatRupiah(selectedEvent.sponsorshipIncome)}
                        </span>
                      </div>

                      {selectedEvent.sponsorships && selectedEvent.sponsorships.length > 0 && (
                        <div className="pt-2 border-t border-white/5 space-y-1.5">
                          {selectedEvent.sponsorships.map((s) => (
                            <div key={s.id} className="flex justify-between items-center text-xs text-neutral-400 pl-3">
                              <div>
                                <span>&bull; {s.notes} ({s.category})</span>
                                <span className="ml-1 text-xs text-white">via {s.accountName}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="tabular-nums text-emerald-400">+{formatRupiah(s.amount)}</span>
                                {canManage && (
                                  <button
                                    onClick={() => handleOpenEdit(s, "income")}
                                    className="text-white hover:text-white p-0.5"
                                    title="Edit Sponsor"
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </button>
                                )}
                                {canManage && (
                                  <button
                                    onClick={() => setDeletingExpense(s)}
                                    className="text-red-400 hover:text-red-200 p-0.5"
                                    title="Hapus Sponsor"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Expenses Section with Add/Edit/Delete Controls */}
                  <div className="space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <h4 className="text-sm tabular-nums text-neutral-400 flex items-center gap-1.5">
                        <ArrowUpRight className="h-3.5 w-3.5 text-red-400" />
                        <span>Rincian Pos Pengeluaran Logistik & Operasional</span>
                      </h4>
                      {canManage && (
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => handleOpenAdd("expense")}
                          className="self-start sm:self-auto"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          <span>Tambah pengeluaran</span>
                        </Button>
                      )}
                    </div>

                    {selectedEvent.expenses.length === 0 ? (
                      <div className="p-8 text-center rounded-lg border border-dashed border-white/10 space-y-3">
                        <p className="text-sm text-neutral-400">
                          Belum ada pos pengeluaran operasional yang dicatat untuk event ini.
                        </p>
                        {canManage && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenAdd("expense")}
                          >
                            <PlusCircle className="h-3.5 w-3.5 text-red-400" />
                            <span>Catat Pengeluaran Pertama</span>
                          </Button>
                        )}
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-lg border border-white/5">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-white/[0.02] border-b border-white/5 text-xs tabular-nums text-neutral-400">
                            <tr>
                              <th className="py-2.5 px-3">Kategori Pos</th>
                              <th className="py-2.5 px-3">Keterangan / Peruntukan</th>
                              <th className="py-2.5 px-3">Rekening Sumber</th>
                              <th className="py-2.5 px-3">No. Nota</th>
                              <th className="py-2.5 px-3 text-right">Nominal (IDR)</th>
                              {canManage && <th className="py-2.5 px-3 text-center">Aksi</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {selectedEvent.expenses.map((exp) => (
                              <tr key={exp.id} className="hover:bg-white/[0.02] transition-colors">
                                <td className="py-2.5 px-3 font-semibold text-white whitespace-nowrap">
                                  {exp.category}
                                </td>
                                <td className="py-2.5 px-3 text-neutral-400 text-xs max-w-xs">
                                  {exp.notes}
                                </td>
                                <td className="py-2.5 px-3 text-neutral-400 text-xs whitespace-nowrap">
                                  {exp.accountName || "Kas Komunitas"}
                                </td>
                                <td className="py-2.5 px-3 tabular-nums text-xs text-white whitespace-nowrap">
                                  {exp.referenceNumber || "-"}
                                </td>
                                <td className="py-2.5 px-3 text-right tabular-nums font-bold text-red-400 whitespace-nowrap">
                                  {formatRupiah(exp.amount)}
                                </td>
                                {canManage && (
                                  <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                    <div className="flex items-center justify-center gap-1">
                                      <button
                                        onClick={() => handleOpenEdit(exp, "expense")}
                                        className="p-1 rounded text-white hover:text-white hover:bg-white/5 transition-colors"
                                        title="Edit Pengeluaran"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        onClick={() => setDeletingExpense(exp)}
                                        className="p-1 rounded text-red-400 hover:text-red-200 hover:bg-red-950/40 transition-colors"
                                        title="Hapus Pengeluaran"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                          <tfoot className="bg-white/[0.02] border-t border-white/10 font-bold">
                            <tr>
                              <td colSpan={4} className="py-2.5 px-3 text-white text-right">
                                Total Pengeluaran Logistik &amp; Operasional:
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums text-red-400">
                                {formatRupiah(selectedEvent.totalExpense)}
                              </td>
                              {canManage && <td></td>}
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleExportCSV(selectedEvent)}
                    >
                      <Download className="h-3.5 w-3.5 text-neutral-500" />
                      <span>Unduh Berkas LPJ (.csv)</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* MODAL: ADD EXPENSE / SPONSOR */}
      {showAddExpenseModal && selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <Badge variant={formType === "expense" ? "destructive" : "warning"}>
                  {formType === "expense" ? "PENGELUARAN EVENT" : "PEMASUKAN EVENT"}
                </Badge>
                <h3 className="font-display font-bold uppercase text-lg text-white mt-1">
                  {formType === "expense" ? "Catat Pos Pengeluaran Event" : "Catat Dana Sponsor / Donasi"}
                </h3>
                <p className="text-sm text-neutral-400 mt-0.5 line-clamp-1">
                  Untuk event: <strong className="text-white">{selectedEvent.eventName}</strong>
                </p>
              </div>
              <CloseButton onClick={() => setShowAddExpenseModal(false)} />
            </div>

            <form onSubmit={handleSubmitAddExpense} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {/* Tipe / Sumber Rekening */}
                <div className="space-y-1.5">
                  <Label className="text-sm">Rekening Kas *</Label>
                  <select
                    value={formAccountId}
                    onChange={(e) => setFormAccountId(e.target.value)}
                    className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    {accounts.filter((acc) => acc.is_active).map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} {acc.account_number ? `(${acc.account_number})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Nominal */}
                <div className="space-y-1.5">
                  <Label className="text-sm">Nominal (Rupiah) *</Label>
                  <Input
                    type="number"
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    placeholder="Contoh: 1500000"
                    className="text-sm border-white/10 tabular-nums"
                    required
                  />
                </div>
              </div>

              {/* Kategori */}
              <div className="space-y-1.5">
                <Label className="text-sm">Kategori Pos *</Label>
                {formType === "expense" ? (
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    {PRESET_EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="custom">-- Masukkan Kategori Lainnya --</option>
                  </select>
                ) : (
                  <Input
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    placeholder="Contoh: Sponsor Oli, Donasi Road Captain"
                    className="text-sm border-white/10"
                    required
                  />
                )}

                {formCategory === "custom" && (
                  <Input
                    value={formCustomCategory}
                    onChange={(e) => setFormCustomCategory(e.target.value)}
                    placeholder="Ketik kategori pengeluaran kustom..."
                    className="text-sm border-white/10 mt-1.5"
                    required
                  />
                )}
              </div>

              {/* No. Bukti / Nota */}
              <div className="space-y-1.5">
                <Label className="text-sm">Nomor Bukti / Nota / Kwitansi (Opsional)</Label>
                <Input
                  value={formReference}
                  onChange={(e) => setFormReference(e.target.value)}
                  placeholder="Contoh: NOTA-VILLA-01, PO-MERCH-2026"
                  className="text-sm border-white/10 tabular-nums"
                />
              </div>

              {/* Keterangan */}
              <div className="space-y-1.5">
                <Label className="text-sm">Keterangan &amp; Rincian Peruntukan *</Label>
                <Textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Contoh: Booking 2 Villa tepi pantai Pangandaran untuk 40 orang peserta dan panitia..."
                  className="text-sm border-white/10"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={() => setShowAddExpenseModal(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Simpan ke Pengeluaran Event</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT EXPENSE / SPONSOR */}
      {editingExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <Badge variant="default">Edit pos keuangan</Badge>
                <h3 className="font-display font-bold uppercase text-lg text-white mt-1">
                  Ubah Rincian Pos Keuangan Event
                </h3>
              </div>
              <CloseButton onClick={() => setEditingExpense(null)} />
            </div>

            <form onSubmit={handleSubmitEditExpense} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-sm">Rekening Kas *</Label>
                  <select
                    value={formAccountId}
                    onChange={(e) => setFormAccountId(e.target.value)}
                    className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    {accounts.filter((acc) => acc.is_active || acc.id === editingExpense?.accountId).map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} {acc.account_number ? `(${acc.account_number})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-sm">Nominal (Rupiah) *</Label>
                  <Input
                    type="number"
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    className="text-sm border-white/10 tabular-nums"
                    required
                  />
                </div>
              </div>

              {/* Kategori */}
              <div className="space-y-1.5">
                <Label className="text-sm">Kategori Pos *</Label>
                {formType === "expense" ? (
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    {PRESET_EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="custom">-- Masukkan Kategori Lainnya --</option>
                  </select>
                ) : (
                  <Input
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="text-sm border-white/10"
                    required
                  />
                )}

                {formCategory === "custom" && (
                  <Input
                    value={formCustomCategory}
                    onChange={(e) => setFormCustomCategory(e.target.value)}
                    placeholder="Ketik kategori kustom..."
                    className="text-sm border-white/10 mt-1.5"
                    required
                  />
                )}
              </div>

              {/* No. Bukti / Nota */}
              <div className="space-y-1.5">
                <Label className="text-sm">Nomor Bukti / Nota / Kwitansi</Label>
                <Input
                  value={formReference}
                  onChange={(e) => setFormReference(e.target.value)}
                  className="text-sm border-white/10 tabular-nums"
                />
              </div>

              {/* Keterangan */}
              <div className="space-y-1.5">
                <Label className="text-sm">Keterangan &amp; Rincian Peruntukan *</Label>
                <Textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="text-sm border-white/10"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={() => setEditingExpense(null)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Simpan Perubahan</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DELETE CONFIRMATION */}
      {deletingExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="border-b border-white/10 pb-3">
              <Badge variant="destructive" className="w-fit">
                <AlertTriangle className="h-3 w-3" />
                <span>HAPUS POS KEUANGAN EVENT</span>
              </Badge>
              <h3 className="font-display font-bold uppercase text-lg text-white mt-1">
                Hapus Catatan Pos Ini?
              </h3>
              <p className="text-sm text-neutral-400 mt-0.5">
                Pos pengeluaran ini akan dihapus dari laporan event dan buku kas umum komunitas.
              </p>
            </div>

            <div className="py-3 border-t border-white/10 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-neutral-400">Kategori:</span>
                <span className="font-bold text-white">{deletingExpense.category}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Nominal:</span>
                <span className="tabular-nums font-bold text-red-400">
                  {formatRupiah(deletingExpense.amount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Keterangan:</span>
                <span className="text-white truncate max-w-[200px]">
                  {deletingExpense.notes}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
              <Button
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() => setDeletingExpense(null)}
              >
                Batal
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={isSubmitting}
                onClick={handleConfirmDelete}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Ya, Hapus Sekarang</span>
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
