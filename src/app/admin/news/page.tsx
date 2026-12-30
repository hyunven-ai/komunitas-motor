"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { PlusCircle, CheckCircle2, Eye, Trash2, Globe, Loader2, Pencil, UploadCloud, Image as ImageIcon, Search, ChevronLeft, ChevronRight, ArrowUpDown, X, AlertTriangle, RefreshCw, Sparkles } from "lucide-react";
import { Badge, Button, Card, PageTitle } from "@/components/admin/ui";
import { lastAdminData, loadAdminData, sendAdminChange } from "@/lib/admin-data";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { newsArticleSchema, type NewsArticleInput } from "@/features/cms/schemas";
import type { NewsArticleItem } from "@/features/cms/queries";
import { WordPressEditor } from "@/components/admin/wordpress-editor";

const DATA_URL = "/api/admin/news";

export default function AdminNewsPage() {
  const [articles, setArticles] = React.useState<NewsArticleItem[]>(() => lastAdminData<NewsArticleItem[]>(DATA_URL) ?? []);
  const [isLoading, setIsLoading] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState<"all" | "published" | "draft">("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sortBy, setSortBy] = React.useState<"newest" | "oldest" | "title">("newest");
  const [itemsPerPage, setItemsPerPage] = React.useState<number>(10);
  const [currentPage, setCurrentPage] = React.useState<number>(1);

  // Notifications
  const [notification, setNotification] = React.useState<string | null>(null);

  // Modal 1: Create
  const [showCreateModal, setShowCreateModal] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [coverUploadLoading, setCoverUploadLoading] = React.useState(false);
  const [coverMode, setCoverMode] = React.useState<"upload" | "url">("upload");

  // Modal 2: Edit
  const [showEditModal, setShowEditModal] = React.useState(false);
  const [editingArticle, setEditingArticle] = React.useState<NewsArticleItem | null>(null);
  const [isEditSubmitting, setIsEditSubmitting] = React.useState(false);
  const [editCoverUploadLoading, setEditCoverUploadLoading] = React.useState(false);
  const [editCoverMode, setEditCoverMode] = React.useState<"upload" | "url">("upload");

  // Modal 3: Delete
  const [articleToDelete, setArticleToDelete] = React.useState<NewsArticleItem | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  // Form for Create Article
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<NewsArticleInput>({
    resolver: zodResolver(newsArticleSchema),
    defaultValues: {
      title: "",
      slug: "",
      category: "Ekspedisi & Touring",
      summary: "",
      content: "",
      coverImageUrl:
        "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=1200&q=80",
      status: "published",
      authorName: "Divisi Humas Brotherhood",
    },
  });

  const watchCoverImageUrl = watch("coverImageUrl");
  const watchContent = watch("content");

  // Form for Edit Article
  const {
    register: registerEdit,
    handleSubmit: handleSubmitEdit,
    setValue: setValueEdit,
    watch: watchEdit,
    reset: resetEdit,
    formState: { errors: errorsEdit },
  } = useForm<NewsArticleInput>({
    resolver: zodResolver(newsArticleSchema),
  });

  const watchEditCoverImageUrl = watchEdit("coverImageUrl");
  const watchEditContent = watchEdit("content");

  // FETCH ARTICLES FROM DATABASE
  const fetchArticles = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const json = await loadAdminData<NewsArticleItem[]>(DATA_URL);
      if (json.success && Array.isArray(json.data)) {
        setArticles(json.data);
      } else {
        alert(json.message || "Gagal memuat artikel.");
      }
    } catch (err) {
      alert("Gagal memuat artikel. Periksa koneksi lalu muat ulang halaman.");
      console.error("Gagal memuat berita dari server:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchArticles();
  }, [fetchArticles]);

  // Title change slug generator for Create
  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const titleVal = e.target.value;
    const generatedSlug = titleVal
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s-]+/g, "-")
      .replace(/^-|-$/g, "");
    setValue("slug", generatedSlug);
  };

  // Title change slug generator for Edit
  const handleEditTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const titleVal = e.target.value;
    const generatedSlug = titleVal
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s-]+/g, "-")
      .replace(/^-|-$/g, "");
    setValueEdit("slug", generatedSlug);
  };

  // COVER UPLOAD FOR CREATE MODAL
  const handleCoverFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCoverUploadLoading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "news");

    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (data.success && data.data?.url) {
        setValue("coverImageUrl", data.data.url);
        setNotification("Foto sampul artikel berhasil diunggah ke Cloudflare R2!");
        setTimeout(() => setNotification(null), 3500);
      } else {
        alert(data.message || "Gagal mengunggah foto sampul.");
      }
    } catch {
      alert("Terjadi kesalahan koneksi saat mengunggah foto.");
    } finally {
      setCoverUploadLoading(false);
    }
  };

  // COVER UPLOAD FOR EDIT MODAL
  const handleEditCoverFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setEditCoverUploadLoading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "news");

    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (data.success && data.data?.url) {
        setValueEdit("coverImageUrl", data.data.url);
        setNotification("Foto sampul artikel berhasil diunggah ke Cloudflare R2!");
        setTimeout(() => setNotification(null), 3500);
      } else {
        alert(data.message || "Gagal mengunggah foto sampul.");
      }
    } catch {
      alert("Terjadi kesalahan koneksi saat mengunggah foto.");
    } finally {
      setEditCoverUploadLoading(false);
    }
  };

  // SUBMIT CREATE ARTICLE
  const onSubmit = async (data: NewsArticleInput) => {
    setIsSubmitting(true);
    try {
      const res = await sendAdminChange("/api/admin/news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (json.success) {
        setShowCreateModal(false);
        reset();
        setNotification(json.message || "Artikel berita berhasil disimpan!");
        setTimeout(() => setNotification(null), 4000);
        await fetchArticles();
      } else {
        alert(json.message || "Gagal menyimpan artikel.");
      }
    } catch {
      alert("Terjadi kesalahan saat menyimpan artikel.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // OPEN EDIT MODAL
  const handleOpenEdit = (art: NewsArticleItem) => {
    setEditingArticle(art);
    resetEdit({
      title: art.title,
      slug: art.slug,
      category: art.category,
      authorName: art.authorName,
      summary: art.summary,
      content: art.content,
      coverImageUrl: art.coverImageUrl || "",
      status: art.status,
    });
    setEditCoverMode("upload");
    setShowEditModal(true);
  };

  // SUBMIT EDIT ARTICLE
  const onSubmitEdit = async (data: NewsArticleInput) => {
    if (!editingArticle) return;
    setIsEditSubmitting(true);
    try {
      const res = await sendAdminChange("/api/admin/news", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          articleId: editingArticle.id,
          ...data,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setShowEditModal(false);
        setEditingArticle(null);
        resetEdit();
        setNotification(json.message || "Perubahan artikel berhasil disimpan!");
        setTimeout(() => setNotification(null), 4000);
        await fetchArticles();
      } else {
        const detail = json.errors ? Object.values(json.errors).flat().join(", ") : "";
        alert((json.message || "Gagal menyimpan perubahan artikel.") + (detail ? `\nDetail: ${detail}` : ""));
      }
    } catch {
      alert("Terjadi kesalahan koneksi saat memperbarui artikel.");
    } finally {
      setIsEditSubmitting(false);
    }
  };

  // TOGGLE STATUS
  const handleToggleStatus = async (articleId: string, currentStatus: "published" | "draft") => {
    const nextStatus = currentStatus === "published" ? "draft" : "published";
    try {
      const res = await sendAdminChange("/api/admin/news", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_status",
          articleId,
          status: nextStatus,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setArticles((prev) =>
          prev.map((a) => (a.id === articleId ? { ...a, status: nextStatus } : a))
        );
        setNotification(json.message || `Status artikel diubah menjadi ${nextStatus.toUpperCase()}`);
        setTimeout(() => setNotification(null), 3000);
      } else {
        alert(json.message || "Gagal mengubah status artikel.");
      }
    } catch {
      alert("Terjadi kesalahan saat mengubah status artikel.");
    }
  };

  // CONFIRM DELETE ARTICLE
  const handleConfirmDelete = async () => {
    if (!articleToDelete) return;
    try {
      setIsDeleting(true);
      const res = await sendAdminChange("/api/admin/news", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleId: articleToDelete.id }),
      });
      const json = await res.json();
      if (json.success) {
        setArticles((prev) => prev.filter((a) => a.id !== articleToDelete.id));
        setArticleToDelete(null);
        setNotification(json.message || "Artikel berhasil dihapus.");
        setTimeout(() => setNotification(null), 3500);
        await fetchArticles();
      } else {
        alert(json.message || "Gagal menghapus artikel.");
      }
    } catch {
      alert("Terjadi kesalahan saat menghapus artikel.");
    } finally {
      setIsDeleting(false);
    }
  };

  // FILTER, SEARCH & SORT LOGIC
  const filteredAndSorted = React.useMemo(() => {
    let result = articles.filter((a) => {
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (searchQuery.trim() !== "") {
        const q = searchQuery.toLowerCase();
        return (
          a.title.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.authorName.toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q)
        );
      }
      return true;
    });

    result.sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "oldest") {
        return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
      }
      // default newest
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });

    return result;
  }, [articles, statusFilter, searchQuery, sortBy]);

  // PAGINATION
  const totalPages = Math.ceil(filteredAndSorted.length / itemsPerPage) || 1;
  const paginatedArticles = React.useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredAndSorted.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredAndSorted, currentPage, itemsPerPage]);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Berita dan artikel">Tulis dan terbitkan berita untuk situs publik.</PageTitle>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchArticles}
            disabled={isLoading}
            title="Sinkronkan Berita dari Database"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin text-amber-300" : ""}`} />
            <span>Sinkron</span>
          </Button>
          <Link href="/news" target="_blank">
            <Button variant="outline" size="sm" className="shrink-0">
              <Globe className="h-3.5 w-3.5 text-neutral-500" />
              <span>Lihat Halaman Publik</span>
            </Button>
          </Link>
          <Button
            size="sm"
            variant="default"
            onClick={() => {
              reset();
              setCoverMode("upload");
              setShowCreateModal(true);
            }}
            className="shrink-0"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Tulis Artikel Baru</span>
          </Button>
        </div>
      </div>

      {notification && (
        <div className="flex items-center gap-2 p-3.5 border-l-2 border-emerald-500! bg-white/[0.04] text-emerald-200 text-sm animate-in fade-in">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{notification}</span>
        </div>
      )}

      {/* Filter and Search Toolbar */}
      <div className="flex flex-col md:flex-row gap-3 items-center justify-between p-3 rounded-md border border-white/10">
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400" />
          <Input
            placeholder="Cari judul, kategori, atau penulis..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="text-sm pl-9 border-white/10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
          {/* Status Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-lg border border-white/10 text-sm">
            <button
              onClick={() => {
                setStatusFilter("all");
                setCurrentPage(1);
              }}
              className={`px-3 py-1 rounded transition-all font-medium ${
                statusFilter === "all"
                  ? "font-bold"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              Semua ({articles.length})
            </button>
            <button
              onClick={() => {
                setStatusFilter("published");
                setCurrentPage(1);
              }}
              className={`px-3 py-1 rounded transition-all font-medium ${
                statusFilter === "published"
                  ? "bg-emerald-500 font-bold"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              Published ({articles.filter((a) => a.status === "published").length})
            </button>
            <button
              onClick={() => {
                setStatusFilter("draft");
                setCurrentPage(1);
              }}
              className={`px-3 py-1 rounded transition-all font-medium ${
                statusFilter === "draft"
                  ? "font-bold"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              Draft ({articles.filter((a) => a.status === "draft").length})
            </button>
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg border border-white/10 text-sm text-neutral-400">
            <ArrowUpDown className="h-3 w-3 text-neutral-500" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent text-sm text-white focus:outline-none cursor-pointer"
            >
              <option value="newest">Terbaru</option>
              <option value="oldest">Terlama</option>
              <option value="title">Judul (A-Z)</option>
            </select>
          </div>

          {/* Items Per Page */}
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg border border-white/10 text-sm text-neutral-400">
            <span>Tampil:</span>
            <select
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="bg-transparent text-sm text-white focus:outline-none cursor-pointer"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={30}>30</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>
      </div>

      {/* Articles Table */}
      <Card className="border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="text-neutral-400 text-xs border-b border-white/10">
              <tr>
                <th className="py-3.5 px-4">Artikel & Sampul</th>
                <th className="py-3.5 px-4">Kategori</th>
                <th className="py-3.5 px-4">Penulis</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4">Tanggal Rilis</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-white">
              {isLoading && articles.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-neutral-400">
                    <p className="text-sm">Memuat artikel...</p>
                  </td>
                </tr>
              ) : paginatedArticles.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-neutral-400">
                    <p className="text-sm font-medium">Tidak ada artikel berita ditemukan.</p>
                    <p className="text-sm text-neutral-400 mt-1">Coba sesuaikan pencarian atau klik &apos;Tulis Artikel Baru&apos;.</p>
                  </td>
                </tr>
              ) : (
                paginatedArticles.map((art) => (
                  <tr key={art.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-3.5 px-4 max-w-md">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-16 rounded-lg overflow-hidden border border-white/15 shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={art.coverImageUrl}
                            alt={art.title}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src =
                                "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=200&q=80";
                            }}
                          />
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          <Link
                            href={`/news/${art.slug}`}
                            target="_blank"
                            title={art.title}
                            className="hover:text-amber-400 font-bold text-sm text-white line-clamp-2 block transition-colors leading-snug"
                          >
                            {art.title}
                          </Link>
                          <span className="tabular-nums text-xs text-neutral-400 block truncate">
                            /news/{art.slug}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <Badge variant="outline">
                        {art.category}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-neutral-400 font-medium">
                      {art.authorName}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      {art.status === "published" ? (
                        <Badge variant="success">
                          Published
                        </Badge>
                      ) : (
                        <Badge variant="outline">
                          Draft
                        </Badge>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-neutral-400 tabular-nums text-xs">
                      {art.publishedAt}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleToggleStatus(art.id, art.status)}
                          title={art.status === "published" ? "Kembalikan ke Draft" : "Publikasikan ke Publik"}
                        >
                          {art.status === "published" ? "Unpublish" : "Publish"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleOpenEdit(art)}
                          title="Edit Artikel"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Link href={`/news/${art.slug}`} target="_blank">
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Pratinjau Halaman Publik"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setArticleToDelete(art)}
                          title="Hapus Artikel"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {filteredAndSorted.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-t border-white/10 text-sm text-neutral-400">
            <span>
              Menampilkan {(currentPage - 1) * itemsPerPage + 1} -{" "}
              {Math.min(currentPage * itemsPerPage, filteredAndSorted.length)} dari{" "}
              {filteredAndSorted.length} artikel
            </span>
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="outline"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Sebelumnya</span>
              </Button>
              <span className="px-2 tabular-nums text-white font-bold">
                {currentPage} / {totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="h-7 px-2 text-sm border-white/10"
              >
                <span>Selanjutnya</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* ========================================================================= */}
      {/* MODAL 1: TULIS ARTIKEL BARU                                              */}
      {/* ========================================================================= */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] ">
            {/* Header (Sticky / Fixed) */}
            <div className="shrink-0 flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div>
                <Badge variant="default">Editor artikel resmi</Badge>
                <h3 className="font-display font-bold uppercase text-lg text-white mt-1">
                  Tulis Artikel & Warta Komunitas Baru
                </h3>
                <p className="text-sm text-neutral-400 mt-0.5">
                  Artikel yang dipublikasikan akan langsung tampil di portal publik website Brotherhood.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                disabled={isSubmitting}
                className="h-8 w-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-neutral-400 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form with Scrollable Body and Fixed Footer */}
            <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col overflow-hidden min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="title" className="text-sm font-semibold text-white">
                    Judul Artikel *
                  </Label>
                <Input
                  id="title"
                  placeholder="Contoh: Ekspedisi Lintas Jawa-Bali: Menguji Daya Tahan Rider dan Mesin"
                  {...register("title")}
                  onChange={(e) => {
                    register("title").onChange(e);
                    handleTitleChange(e);
                  }}
                  className="text-sm"
                />
                {errors.title && (
                  <p className="text-sm text-red-400">{errors.title.message}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="slug" className="text-sm">
                    Slug URL *
                  </Label>
                  <Input
                    id="slug"
                    placeholder="ekspedisi-lintas-jawa-bali"
                    {...register("slug")}
                    className="text-sm tabular-nums"
                  />
                  {errors.slug && (
                    <p className="text-sm text-red-400">{errors.slug.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="category" className="text-sm">
                    Kategori Artikel *
                  </Label>
                  <select
                    id="category"
                    {...register("category")}
                    className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    <option value="Ekspedisi & Touring">Ekspedisi & Touring</option>
                    <option value="Sosialisasi Safety">Sosialisasi Safety</option>
                    <option value="Organisasi">Organisasi & Musyawarah</option>
                    <option value="Bakti Sosial">Bakti Sosial</option>
                    <option value="Tips & Modifikasi">Tips & Modifikasi</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="authorName" className="text-sm">
                    Nama Penulis / Redaksi *
                  </Label>
                  <Input
                    id="authorName"
                    placeholder="Divisi Humas & Media"
                    {...register("authorName")}
                    className="text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="status" className="text-sm">
                    Status Publikasi *
                  </Label>
                  <select
                    id="status"
                    {...register("status")}
                    className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    <option value="published">Langsung Publikasikan (Live)</option>
                    <option value="draft">Simpan Sebagai Draft</option>
                  </select>
                </div>
              </div>

              {/* COVER IMAGE WITH R2 UPLOADER */}
              <div className="space-y-2 p-3 rounded-md border border-white/10 bg-black/40">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold text-white flex items-center gap-1.5">
                    <ImageIcon className="h-3.5 w-3.5 text-neutral-500" />
                    Foto Sampul Berita (Cover Image) *
                  </Label>
                  <div className="flex items-center gap-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setCoverMode("upload")}
                      className={`px-2 py-0.5 rounded transition ${
                        coverMode === "upload"
                          ? "font-bold"
                          : "text-neutral-400 hover:text-white"
                      }`}
                    >
                      Upload File (R2)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoverMode("url")}
                      className={`px-2 py-0.5 rounded transition ${
                        coverMode === "url"
                          ? "font-bold"
                          : "text-neutral-400 hover:text-white"
                      }`}
                    >
                      Input URL
                    </button>
                  </div>
                </div>

                <input type="hidden" {...register("coverImageUrl")} />
                {coverMode === "upload" ? (
                  <div className="flex items-center gap-3">
                    <label className="flex items-center justify-center gap-2 px-3 py-2 border border-dashed border-white/15 rounded-lg cursor-pointer bg-black/30 text-sm text-white hover:text-amber-400 transition w-full">
                      {coverUploadLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-neutral-500" />
                          <span>Mengunggah ke Cloudflare R2...</span>
                        </>
                      ) : (
                        <>
                          <UploadCloud className="h-4 w-4 text-neutral-500" />
                          <span>Pilih foto dari komputer</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={coverUploadLoading}
                        onChange={handleCoverFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                ) : (
                  <Input
                    placeholder="https://images.unsplash.com/..."
                    value={watchCoverImageUrl || ""}
                    onChange={(e) =>
                      setValue("coverImageUrl", e.target.value, { shouldValidate: true })
                    }
                    className="text-sm tabular-nums"
                  />
                )}
                {errors.coverImageUrl && (
                  <p className="text-sm text-red-400">{errors.coverImageUrl.message}</p>
                )}

                {watchCoverImageUrl && (
                  <div className="flex items-center gap-3 pt-1">
                    <div className="h-16 w-24 rounded-lg overflow-hidden border border-white/20 shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={watchCoverImageUrl}
                        alt="Preview Sampul"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="text-xs text-neutral-400 space-y-0.5 truncate flex-1">
                      <p className="font-bold text-amber-300">Sampul Terpilih</p>
                      <p className="truncate tabular-nums">{watchCoverImageUrl}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="summary" className="text-sm">
                  Ringkasan Artikel (Cuplikan) *
                </Label>
                <Textarea
                  id="summary"
                  rows={2}
                  placeholder="Tulis 1-2 kalimat ringkasan yang menarik untuk cuplikan berita..."
                  {...register("summary")}
                  className="text-sm"
                />
                {errors.summary && (
                  <p className="text-sm text-red-400">{errors.summary.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="content" className="text-sm font-semibold flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-neutral-500" />
                    <span>Isi Lengkap Artikel (WordPress Rich Editor) *</span>
                  </Label>
                  <span className="text-xs tabular-nums text-neutral-400">
                    Format H2, H3, Bold, Kutipan & List
                  </span>
                </div>
                <input type="hidden" {...register("content")} />
                <WordPressEditor
                  value={watchContent || ""}
                  onChange={(val) => setValue("content", val, { shouldValidate: true })}
                  placeholder="Tuliskan isi lengkap artikel narasi di sini. Gunakan tombol H2 & H3 di atas untuk membuat sub-judul..."
                  minHeight="240px"
                />
                {errors.content && (
                  <p className="text-sm text-red-400">{errors.content.message}</p>
                )}
              </div>
              </div>

              {/* Footer (Sticky / Fixed at bottom of modal) */}
              <div className="shrink-0 flex items-center justify-end gap-2 px-6 py-3.5 border-t border-white/10">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCreateModal(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmitting || coverUploadLoading}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Menyimpan Artikel...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Simpan Artikel</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: EDIT ARTIKEL BERITA                                              */}
      {/* ========================================================================= */}
      {showEditModal && editingArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] ">
            {/* Header (Sticky / Fixed) */}
            <div className="shrink-0 flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div>
                <Badge variant="default">Edit artikel berita</Badge>
                <h3 className="font-display font-bold uppercase text-lg text-white mt-1">
                  Ubah Konten & Publikasi Artikel
                </h3>
                <p className="text-sm text-neutral-400 mt-0.5">
                  Perbarui judul, foto sampul, kategori, isi narasi, atau status publikasi artikel.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                disabled={isEditSubmitting}
                className="h-8 w-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-neutral-400 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form with Scrollable Body and Fixed Footer */}
            <form
              onSubmit={handleSubmitEdit(onSubmitEdit, (errors) => {
                console.warn("Edit modal validation errors:", errors);
              })}
              className="flex-1 flex flex-col overflow-hidden min-h-0"
            >
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-title" className="text-sm font-semibold text-white">
                    Judul Artikel *
                  </Label>
                <Input
                  id="edit-title"
                  {...registerEdit("title")}
                  onChange={(e) => {
                    registerEdit("title").onChange(e);
                    handleEditTitleChange(e);
                  }}
                  className="text-sm"
                />
                {errorsEdit.title && (
                  <p className="text-sm text-red-400">{errorsEdit.title.message}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-slug" className="text-sm">
                    Slug URL *
                  </Label>
                  <Input
                    id="edit-slug"
                    {...registerEdit("slug")}
                    className="text-sm tabular-nums"
                  />
                  {errorsEdit.slug && (
                    <p className="text-sm text-red-400">{errorsEdit.slug.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-category" className="text-sm">
                    Kategori Artikel *
                  </Label>
                  <select
                    id="edit-category"
                    {...registerEdit("category")}
                    className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    <option value="Ekspedisi & Touring">Ekspedisi & Touring</option>
                    <option value="Sosialisasi Safety">Sosialisasi Safety</option>
                    <option value="Organisasi">Organisasi & Musyawarah</option>
                    <option value="Bakti Sosial">Bakti Sosial</option>
                    <option value="Tips & Modifikasi">Tips & Modifikasi</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-authorName" className="text-sm">
                    Nama Penulis / Redaksi *
                  </Label>
                  <Input
                    id="edit-authorName"
                    {...registerEdit("authorName")}
                    className="text-sm"
                  />
                  {errorsEdit.authorName && (
                    <p className="text-sm text-red-400">{errorsEdit.authorName.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-status" className="text-sm">
                    Status Publikasi *
                  </Label>
                  <select
                    id="edit-status"
                    {...registerEdit("status")}
                    className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    <option value="published">Langsung Publikasikan (Live)</option>
                    <option value="draft">Simpan Sebagai Draft</option>
                  </select>
                </div>
              </div>

              {/* COVER IMAGE EDIT */}
              <div className="space-y-2 p-3 rounded-md border border-white/10 bg-black/40">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold text-white flex items-center gap-1.5">
                    <ImageIcon className="h-3.5 w-3.5 text-neutral-500" />
                    Foto Sampul Berita (Cover Image) *
                  </Label>
                  <div className="flex items-center gap-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setEditCoverMode("upload")}
                      className={`px-2 py-0.5 rounded transition ${
                        editCoverMode === "upload"
                          ? "font-bold"
                          : "text-neutral-400 hover:text-white"
                      }`}
                    >
                      Upload File (R2)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditCoverMode("url")}
                      className={`px-2 py-0.5 rounded transition ${
                        editCoverMode === "url"
                          ? "font-bold"
                          : "text-neutral-400 hover:text-white"
                      }`}
                    >
                      Input URL
                    </button>
                  </div>
                </div>

                <input type="hidden" {...registerEdit("coverImageUrl")} />
                {editCoverMode === "upload" ? (
                  <div className="flex items-center gap-3">
                    <label className="flex items-center justify-center gap-2 px-3 py-2 border border-dashed border-white/15 rounded-lg cursor-pointer bg-black/30 text-sm text-white hover:text-amber-400 transition w-full">
                      {editCoverUploadLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-neutral-500" />
                          <span>Mengunggah ke Cloudflare R2...</span>
                        </>
                      ) : (
                        <>
                          <UploadCloud className="h-4 w-4 text-neutral-500" />
                          <span>Pilih foto baru dari komputer</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={editCoverUploadLoading}
                        onChange={handleEditCoverFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                ) : (
                  <Input
                    placeholder="https://images.unsplash.com/..."
                    value={watchEditCoverImageUrl || ""}
                    onChange={(e) =>
                      setValueEdit("coverImageUrl", e.target.value, { shouldValidate: true })
                    }
                    className="text-sm tabular-nums"
                  />
                )}
                {errorsEdit.coverImageUrl && (
                  <p className="text-sm text-red-400">{errorsEdit.coverImageUrl.message}</p>
                )}

                {watchEditCoverImageUrl && (
                  <div className="flex items-center gap-3 pt-1">
                    <div className="h-16 w-24 rounded-lg overflow-hidden border border-white/20 shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={watchEditCoverImageUrl}
                        alt="Preview Sampul"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="text-xs text-neutral-400 space-y-0.5 truncate flex-1">
                      <p className="font-bold text-amber-300">Sampul Terpilih</p>
                      <p className="truncate tabular-nums">{watchEditCoverImageUrl}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-summary" className="text-sm">
                  Ringkasan Artikel (Cuplikan) *
                </Label>
                <Textarea
                  id="edit-summary"
                  rows={2}
                  {...registerEdit("summary")}
                  className="text-sm"
                />
                {errorsEdit.summary && (
                  <p className="text-sm text-red-400">{errorsEdit.summary.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="edit-content" className="text-sm font-semibold flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-neutral-500" />
                    <span>Isi Lengkap Artikel (WordPress Rich Editor) *</span>
                  </Label>
                  <span className="text-xs tabular-nums text-neutral-400">
                    Format H2, H3, Bold, Kutipan & List
                  </span>
                </div>
                <input type="hidden" {...registerEdit("content")} />
                <WordPressEditor
                  value={watchEditContent || ""}
                  onChange={(val) => setValueEdit("content", val, { shouldValidate: true })}
                  placeholder="Perbarui narasi artikel di sini. Gunakan tombol H2 & H3 di atas untuk membuat sub-judul..."
                  minHeight="260px"
                />
                {errorsEdit.content && (
                  <p className="text-sm text-red-400">{errorsEdit.content.message}</p>
                )}
              </div>
              </div>

              {/* Footer (Sticky / Fixed at bottom of modal) */}
              <div className="shrink-0 flex items-center justify-end gap-2 px-6 py-3.5 border-t border-white/10">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowEditModal(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isEditSubmitting || editCoverUploadLoading}
                >
                  {isEditSubmitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Menyimpan Perubahan...</span>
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

      {/* ========================================================================= */}
      {/* MODAL 3: KONFIRMASI HAPUS ARTIKEL                                         */}
      {/* ========================================================================= */}
      {articleToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3 border-b border-white/10 pb-3">
              <div className="h-10 w-10 rounded-md bg-red-500/20 text-red-400 flex items-center justify-center border border-white/15">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display font-bold uppercase text-base text-white">
                  Hapus Artikel Berita?
                </h3>
                <p className="text-xs text-neutral-400 truncate max-w-[260px]">
                  {articleToDelete.title}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-md bg-red-950/40 border border-white/15 text-sm text-red-200 space-y-1">
              <p className="font-semibold flex items-center gap-1.5 text-red-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Tindakan ini permanen
              </p>
              <p className="text-xs text-red-200/80 leading-relaxed">
                Artikel akan dihapus dari portal publik Brotherhood.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDeleting}
                onClick={() => setArticleToDelete(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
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
                    <span>Ya, Hapus Artikel</span>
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
