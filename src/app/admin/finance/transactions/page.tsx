"use client";

import * as React from "react";
import { downloadCsv, todayForFilename } from "@/lib/download-csv";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Wallet, ArrowUpRight, ArrowDownRight, PlusCircle, Download, Filter, CheckCircle2, Loader2, RefreshCw, Pencil, Trash2, AlertTriangle, XCircle } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, CloseButton, PageTitle } from "@/components/admin/ui";
import { lastAdminData, loadAdminData, sendAdminChange } from "@/lib/admin-data";
import { FinanceReadOnlyNote, FinanceTabs } from "@/components/admin/finance-tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatRupiah } from "@/lib/utils";
import { manualTransactionSchema, type ManualTransactionInput } from "@/features/finance/schemas";

interface TransactionEntry {
  id: string;
  type: "income" | "expense";
  accountId: string;
  accountName: string;
  category: string;
  description: string;
  referenceNumber?: string;
  amount: number;
  date: string;
  rawDate?: string;
  isFromPayment?: boolean;
  paymentId?: string;
}

interface FinanceAccount {
  id: string;
  name: string;
  account_number?: string | null;
  accountHolder?: string | null;
  is_active: boolean;
}

interface AccountBalance {
  id: string;
  name: string;
  accountNumber?: string | null;
  accountHolder?: string | null;
  balance: number;
  income: number;
  expense: number;
}

interface SummaryData {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  accountBalances: AccountBalance[];
}

interface TransactionsData {
  canManage: boolean;
  transactions: TransactionEntry[];
  accounts: FinanceAccount[];
  summary: SummaryData;
}

const NO_SUMMARY: SummaryData = { totalIncome: 0, totalExpense: 0, netBalance: 0, accountBalances: [] };

const DATA_URL = "/api/admin/finance/transactions";

export default function AdminTransactionsPage() {
  const [transactions, setTransactions] = React.useState<TransactionEntry[]>(
    () => lastAdminData<TransactionsData>(DATA_URL)?.transactions ?? []
  );
  const [accounts, setAccounts] = React.useState<FinanceAccount[]>(
    () => lastAdminData<TransactionsData>(DATA_URL)?.accounts ?? []
  );
  const [summary, setSummary] = React.useState<SummaryData>(
    () => lastAdminData<TransactionsData>(DATA_URL)?.summary ?? NO_SUMMARY
  );
  const [canManage, setCanManage] = React.useState(
    () => lastAdminData<TransactionsData>(DATA_URL)?.canManage ?? false
  );
  const [isLoading, setIsLoading] = React.useState(true);
  const [typeFilter, setTypeFilter] = React.useState<"all" | "income" | "expense">("all");
  const [searchQuery, setSearchQuery] = React.useState("");

  // Modals state
  const [showAddModal, setShowAddModal] = React.useState(false);
  const [editingTransaction, setEditingTransaction] = React.useState<TransactionEntry | null>(null);
  const [deletingTransaction, setDeletingTransaction] = React.useState<TransactionEntry | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);

  // Notifications
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Form for Add
  const {
    register: registerAdd,
    handleSubmit: handleSubmitAdd,
    reset: resetAdd,
    setValue: setValueAdd,
    getValues: getValuesAdd,
    formState: { errors: errorsAdd },
  } = useForm<ManualTransactionInput>({
    resolver: zodResolver(manualTransactionSchema),
    defaultValues: {
      type: "expense",
      accountId: "",
      category: "Logistik & Akomodasi",
      amount: 150000,
      description: "",
      referenceNumber: "",
    },
  });

  // Form for Edit
  const {
    register: registerEdit,
    handleSubmit: handleSubmitEdit,
    reset: resetEdit,
    setValue: setValueEdit,
    formState: { errors: errorsEdit },
  } = useForm<ManualTransactionInput>({
    resolver: zodResolver(manualTransactionSchema),
  });

  const loadTransactionsData = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const json = await loadAdminData<TransactionsData>(DATA_URL);

      if (json.success && json.data) {
        setCanManage(json.data.canManage);
        setTransactions(json.data.transactions || []);
        setAccounts(json.data.accounts || []);
        if (json.data.summary) {
          setSummary(json.data.summary);
        }
        // Keep the account that was already chosen in an open form
        if (json.data.accounts?.length && !getValuesAdd("accountId")) {
          setValueAdd("accountId", json.data.accounts[0].id);
        }
      } else {
        setErrorMessage(json.message || "Gagal memuat daftar buku kas.");
      }
    } catch (err: unknown) {
      console.error("Fetch transactions error:", err);
      setErrorMessage("Gagal menghubungkan ke server kas & transaksi.");
    } finally {
      setIsLoading(false);
    }
  }, [setValueAdd, getValuesAdd]);

  React.useEffect(() => {
    loadTransactionsData();
  }, [loadTransactionsData]);

  const filtered = transactions.filter((t) => {
    if (typeFilter !== "all" && t.type !== typeFilter) return false;
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();
      return (
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.accountName.toLowerCase().includes(q) ||
        (t.referenceNumber && t.referenceNumber.toLowerCase().includes(q))
      );
    }
    return true;
  });

  // Submit Add
  const onSubmitTransaction = async (data: ManualTransactionInput) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await sendAdminChange("/api/admin/finance/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const json = await res.json();

      if (json.success) {
        setSuccessMessage("Transaksi kas berhasil dicatat di buku kas!");
        setShowAddModal(false);
        resetAdd({
          type: "expense",
          accountId: accounts.length > 0 ? accounts[0].id : "",
          category: "Logistik & Akomodasi",
          amount: 150000,
          description: "",
          referenceNumber: "",
        });
        await loadTransactionsData();
        window.dispatchEvent(new Event("finance-status-changed"));
        setTimeout(() => setSuccessMessage(null), 4000);
      } else {
        setErrorMessage(json.message || "Gagal menyimpan transaksi.");
      }
    } catch (err: unknown) {
      setErrorMessage(
        "Terjadi kesalahan saat menyimpan transaksi: " +
          (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Edit Modal
  const handleStartEdit = (t: TransactionEntry) => {
    setEditingTransaction(t);
    setValueEdit("type", t.type);
    setValueEdit("accountId", t.accountId);
    setValueEdit("category", t.category);
    setValueEdit("amount", t.amount);
    setValueEdit("description", t.description);
    setValueEdit("referenceNumber", t.referenceNumber || "");
  };

  // Submit Edit
  const onSubmitEdit = async (data: ManualTransactionInput) => {
    if (!editingTransaction) return;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await sendAdminChange("/api/admin/finance/transactions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingTransaction.id,
          ...data,
        }),
      });

      const json = await res.json();

      if (json.success) {
        setSuccessMessage("Transaksi kas berhasil diperbarui!");
        setEditingTransaction(null);
        await loadTransactionsData();
        window.dispatchEvent(new Event("finance-status-changed"));
        setTimeout(() => setSuccessMessage(null), 4000);
      } else {
        setErrorMessage(json.message || "Gagal mengubah transaksi.");
      }
    } catch (err: unknown) {
      setErrorMessage(
        "Terjadi kesalahan saat memperbarui transaksi: " +
          (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Delete
  const handleConfirmDelete = async () => {
    if (!deletingTransaction) return;
    setIsDeleting(true);
    setErrorMessage(null);

    try {
      const res = await sendAdminChange(
        `/api/admin/finance/transactions?id=${deletingTransaction.id}`,
        { method: "DELETE" }
      );

      const json = await res.json();

      if (json.success) {
        setSuccessMessage("Transaksi kas berhasil dihapus dari buku kas!");
        setDeletingTransaction(null);
        await loadTransactionsData();
        window.dispatchEvent(new Event("finance-status-changed"));
        setTimeout(() => setSuccessMessage(null), 4000);
      } else {
        setErrorMessage(json.message || "Gagal menghapus transaksi.");
      }
    } catch (err: unknown) {
      setErrorMessage(
        "Terjadi kesalahan saat menghapus transaksi: " +
          (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportCSV = () => {
    const headers = [
      "ID",
      "Tanggal",
      "Tipe",
      "Rekening Kas",
      "Kategori",
      "Deskripsi",
      "Referensi / Nota",
      "Nominal (IDR)",
    ];
    const rows = filtered.map((t) => [
      t.id,
      t.date,
      t.type === "income" ? "KAS MASUK" : "KAS KELUAR",
      `"${t.accountName}"`,
      `"${t.category}"`,
      `"${t.description.replace(/"/g, '""')}"`,
      `"${t.referenceNumber || "-"}"`,
      t.amount,
    ]);

    downloadCsv(`buku_kas_brotherhood_${todayForFilename()}.csv`, [headers.join(","), ...rows.map((e) => e.join(","))].join("\n"));
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Sub-Tabs */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Buku kas">Semua uang masuk dan keluar komunitas.</PageTitle>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={loadTransactionsData}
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
            <span>Ekspor CSV</span>
          </Button>
          {canManage && (
            <Button
              variant="default"
              size="sm"
              onClick={() => setShowAddModal(true)}
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Catat Transaksi Manual</span>
            </Button>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <FinanceTabs />
      {!isLoading && !canManage && <FinanceReadOnlyNote />}

      {/* Success / Error Toast */}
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

      {/* Balance Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Total Kas Masuk */}
        <Card className="border-white/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm tabular-nums text-neutral-400 flex items-center justify-between">
              <span>Total Kas Masuk</span>
              <ArrowDownRight className="h-4 w-4 text-emerald-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl tabular-nums font-bold text-emerald-400">
              {formatRupiah(summary.totalIncome)}
            </div>
            <p className="text-xs text-neutral-400 mt-1">
              Dari iuran pendaftaran event & sponsor
            </p>
          </CardContent>
        </Card>

        {/* Total Kas Keluar */}
        <Card className="border-white/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm tabular-nums text-neutral-400 flex items-center justify-between">
              <span>Total Kas Keluar</span>
              <ArrowUpRight className="h-4 w-4 text-red-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl tabular-nums font-bold text-red-400">
              {formatRupiah(summary.totalExpense)}
            </div>
            <p className="text-xs text-neutral-400 mt-1">
              Logistik, akomodasi, & operasional
            </p>
          </CardContent>
        </Card>

        {/* Saldo Bersih Kas Komunitas */}
        <Card className="border-white/15">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm tabular-nums text-white flex items-center justify-between">
              <span>Saldo Kas Komunitas</span>
              <Wallet className="h-4 w-4 text-neutral-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl tabular-nums font-bold text-white">
              {formatRupiah(summary.netBalance)}
            </div>
            <p className="text-xs text-neutral-400 mt-1">
              Total saldo likuid saat ini
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Account Balances Breakdown */}
      {summary.accountBalances && summary.accountBalances.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {summary.accountBalances.map((acc) => (
            <div
              key={acc.id}
              className="py-3 border-t border-white/10 flex items-center justify-between"
            >
              <div className="space-y-0.5">
                <span className="text-sm font-bold text-white block">{acc.name}</span>
                <span className="text-xs tabular-nums text-neutral-400">
                  {acc.accountNumber
                    ? `${acc.accountNumber}${acc.accountHolder ? ` • a.n. ${acc.accountHolder}` : ""}`
                    : "Kas Tunai Fisik (HQ)"}
                </span>
              </div>
              <div className="text-right">
                <span
                  className={`text-sm tabular-nums font-bold block ${
                    acc.balance >= 0 ? "text-white" : "text-red-400"
                  }`}
                >
                  {formatRupiah(acc.balance)}
                </span>
                <span className="text-xs text-neutral-400">Saldo Akun</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Input
            placeholder="Cari deskripsi, kategori, rekening, nomor nota..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="text-sm sm:w-80 border-white/10"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          <Filter className="h-3.5 w-3.5 text-neutral-400 mr-1 shrink-0" />
          <button
            onClick={() => setTypeFilter("all")}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${
              typeFilter === "all"
                ? "bg-white/10 font-bold"
                : "text-neutral-400 hover:text-white border border-white/5"
            }`}
          >
            Semua ({transactions.length})
          </button>
          <button
            onClick={() => setTypeFilter("income")}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${
              typeFilter === "income"
                ? "bg-emerald-600 text-white font-bold"
                : "text-neutral-400 hover:text-white border border-white/5"
            }`}
          >
            Kas Masuk
          </button>
          <button
            onClick={() => setTypeFilter("expense")}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${
              typeFilter === "expense"
                ? "bg-red-600 text-white font-bold"
                : "text-neutral-400 hover:text-white border border-white/5"
            }`}
          >
            Kas Keluar
          </button>
        </div>
      </div>

      {/* Transactions Table Card */}
      <Card className="border-white/10 overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <span>Rincian Mutasi Buku Kas</span>
            {isLoading && <Loader2 className="h-4 w-4 animate-spin text-neutral-500" />}
          </CardTitle>
          <span className="text-sm text-neutral-400">
            {filtered.length} Transaksi Tercatat
          </span>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-neutral-400 tabular-nums text-xs">
                <tr>
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4">Tipe</th>
                  <th className="py-3 px-4">Rekening</th>
                  <th className="py-3 px-4">Kategori & Keterangan</th>
                  <th className="py-3 px-4">No. Referensi</th>
                  <th className="py-3 px-4 text-right">Nominal (IDR)</th>
                  {canManage && <th className="py-3 px-4 text-center">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-white">
                {isLoading && transactions.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 7 : 6} className="py-12 text-center text-neutral-400">
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-neutral-500" />
                        <span>Memuat buku kas...</span>
                      </div>
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 7 : 6} className="py-12 text-center text-neutral-400">
                      Tidak ada transaksi kas yang sesuai dengan pencarian filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((t) => (
                    <tr key={t.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-4 tabular-nums text-neutral-400 whitespace-nowrap">
                        {t.date}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {t.type === "income" ? (
                          <Badge variant="success">
                            <ArrowDownRight className="h-3 w-3" />
                            <span>Masuk</span>
                          </Badge>
                        ) : (
                          <Badge variant="destructive">
                            <ArrowUpRight className="h-3 w-3" />
                            <span>Keluar</span>
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-4 text-white font-medium whitespace-nowrap">
                        {t.accountName}
                      </td>
                      <td className="py-3 px-4 max-w-md">
                        <div className="font-semibold text-white">{t.category}</div>
                        <div className="text-neutral-400 text-xs line-clamp-2">
                          {t.description}
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums text-xs text-white whitespace-nowrap">
                        {t.referenceNumber || "-"}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold whitespace-nowrap">
                        <span
                          className={t.type === "income" ? "text-emerald-400" : "text-red-400"}
                        >
                          {t.type === "income" ? "+" : "-"} {formatRupiah(t.amount)}
                        </span>
                      </td>
                      {canManage && (
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleStartEdit(t)}
                              className="w-7"
                              title="Edit Transaksi"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDeletingTransaction(t)}
                              className="w-7"
                              title="Hapus Transaksi"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* MODAL: ADD MANUAL TRANSACTION */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <Badge variant="default">Entri buku kas</Badge>
                <h3 className="font-display font-bold uppercase text-lg text-white mt-1">
                  Catat Transaksi Manual
                </h3>
              </div>
              <CloseButton onClick={() => setShowAddModal(false)} />
            </div>

            <form onSubmit={handleSubmitAdd(onSubmitTransaction)} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {/* Tipe Transaksi */}
                <div className="space-y-1.5">
                  <Label className="text-sm">Jenis Arus Kas *</Label>
                  <select
                    {...registerAdd("type")}
                    className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    <option value="expense">Kas Keluar (Pengeluaran)</option>
                    <option value="income">Kas Masuk (Penerimaan)</option>
                  </select>
                </div>

                {/* Rekening Kas */}
                <div className="space-y-1.5">
                  <Label className="text-sm">Rekening Kas *</Label>
                  <select
                    {...registerAdd("accountId")}
                    className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    {accounts.filter((acc) => acc.is_active).map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} {acc.account_number ? `(${acc.account_number}${acc.accountHolder ? ` a.n. ${acc.accountHolder}` : ""})` : ""}
                      </option>
                    ))}
                  </select>
                  {errorsAdd.accountId && (
                    <p className="text-xs text-red-400">{errorsAdd.accountId.message}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Kategori */}
                <div className="space-y-1.5">
                  <Label className="text-sm">Kategori Transaksi *</Label>
                  <Input
                    {...registerAdd("category")}
                    placeholder="Contoh: Logistik, Konsumsi, Bensin"
                    className="text-sm border-white/10"
                  />
                  {errorsAdd.category && (
                    <p className="text-xs text-red-400">{errorsAdd.category.message}</p>
                  )}
                </div>

                {/* Nominal */}
                <div className="space-y-1.5">
                  <Label className="text-sm">Nominal (Rupiah) *</Label>
                  <Input
                    type="number"
                    {...registerAdd("amount", { valueAsNumber: true })}
                    placeholder="150000"
                    className="text-sm border-white/10 tabular-nums"
                  />
                  {errorsAdd.amount && (
                    <p className="text-xs text-red-400">{errorsAdd.amount.message}</p>
                  )}
                </div>
              </div>

              {/* No. Referensi / Nota */}
              <div className="space-y-1.5">
                <Label className="text-sm">Nomor Referensi / Nota / Invoice (Opsional)</Label>
                <Input
                  {...registerAdd("referenceNumber")}
                  placeholder="Contoh: NOTA-0812, PO-KAOS-2026, SPON-CASTROL"
                  className="text-sm border-white/10 tabular-nums"
                />
              </div>

              {/* Deskripsi */}
              <div className="space-y-1.5">
                <Label className="text-sm">Deskripsi & Rincian Pengeluaran/Penerimaan *</Label>
                <Textarea
                  rows={3}
                  {...registerAdd("description")}
                  placeholder="Jelaskan peruntukan dana secara lengkap dan dapat dipertanggungjawabkan..."
                  className="text-sm border-white/10"
                />
                {errorsAdd.description && (
                  <p className="text-xs text-red-400">{errorsAdd.description.message}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={() => setShowAddModal(false)}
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
                      <span>Simpan ke Buku Kas</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT TRANSACTION */}
      {editingTransaction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <Badge variant="default">Perubahan transaksi</Badge>
                <h3 className="font-display font-bold uppercase text-lg text-white mt-1">
                  Edit Transaksi Kas
                </h3>
              </div>
              <CloseButton onClick={() => setEditingTransaction(null)} />
            </div>

            <form onSubmit={handleSubmitEdit(onSubmitEdit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {/* Tipe Transaksi */}
                <div className="space-y-1.5">
                  <Label className="text-sm">Jenis Arus Kas *</Label>
                  <select
                    {...registerEdit("type")}
                    className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    <option value="expense">Kas Keluar (Pengeluaran)</option>
                    <option value="income">Kas Masuk (Penerimaan)</option>
                  </select>
                </div>

                {/* Rekening Kas */}
                <div className="space-y-1.5">
                  <Label className="text-sm">Rekening Kas *</Label>
                  <select
                    {...registerEdit("accountId")}
                    className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    {accounts.filter((acc) => acc.is_active || acc.id === editingTransaction?.accountId).map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} {acc.account_number ? `(${acc.account_number}${acc.accountHolder ? ` a.n. ${acc.accountHolder}` : ""})` : ""}
                      </option>
                    ))}
                  </select>
                  {errorsEdit.accountId && (
                    <p className="text-xs text-red-400">{errorsEdit.accountId.message}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Kategori */}
                <div className="space-y-1.5">
                  <Label className="text-sm">Kategori Transaksi *</Label>
                  <Input
                    {...registerEdit("category")}
                    placeholder="Contoh: Logistik, Konsumsi, Bensin"
                    className="text-sm border-white/10"
                  />
                  {errorsEdit.category && (
                    <p className="text-xs text-red-400">{errorsEdit.category.message}</p>
                  )}
                </div>

                {/* Nominal */}
                <div className="space-y-1.5">
                  <Label className="text-sm">Nominal (Rupiah) *</Label>
                  <Input
                    type="number"
                    {...registerEdit("amount", { valueAsNumber: true })}
                    placeholder="150000"
                    className="text-sm border-white/10 tabular-nums"
                  />
                  {errorsEdit.amount && (
                    <p className="text-xs text-red-400">{errorsEdit.amount.message}</p>
                  )}
                </div>
              </div>

              {/* No. Referensi / Nota */}
              <div className="space-y-1.5">
                <Label className="text-sm">Nomor Referensi / Nota / Invoice (Opsional)</Label>
                <Input
                  {...registerEdit("referenceNumber")}
                  placeholder="Contoh: NOTA-0812, PO-KAOS-2026, SPON-CASTROL"
                  className="text-sm border-white/10 tabular-nums"
                />
              </div>

              {/* Deskripsi */}
              <div className="space-y-1.5">
                <Label className="text-sm">Deskripsi & Rincian Transaksi *</Label>
                <Textarea
                  rows={3}
                  {...registerEdit("description")}
                  placeholder="Jelaskan peruntukan dana..."
                  className="text-sm border-white/10"
                />
                {errorsEdit.description && (
                  <p className="text-xs text-red-400">{errorsEdit.description.message}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={() => setEditingTransaction(null)}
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
      {deletingTransaction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="border-b border-white/10 pb-3">
              <Badge variant="destructive" className="w-fit">
                <AlertTriangle className="h-3 w-3" />
                <span>KONFIRMASI PENGHAPUSAN</span>
              </Badge>
              <h3 className="font-display font-bold uppercase text-lg text-white mt-1">
                Hapus Transaksi Kas?
              </h3>
              <p className="text-sm text-neutral-400 mt-0.5">
                Tindakan ini akan menghapus catatan transaksi dari buku kas dan menyesuaikan saldo akun kas secara otomatis. Riwayat penghapusan akan dicatat pada audit log.
              </p>
            </div>

            <div className="py-3 border-t border-white/10 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-neutral-400">Kategori:</span>
                <span className="font-bold text-white">{deletingTransaction.category}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Nominal:</span>
                <span className="tabular-nums font-bold text-red-400">
                  {formatRupiah(deletingTransaction.amount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Rekening:</span>
                <span className="font-medium text-white">{deletingTransaction.accountName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Deskripsi:</span>
                <span className="text-white truncate max-w-[200px]">
                  {deletingTransaction.description}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
              <Button
                variant="outline"
                size="sm"
                disabled={isDeleting}
                onClick={() => setDeletingTransaction(null)}
              >
                Batal
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Ya, Hapus Transaksi</span>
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
