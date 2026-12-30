"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  FolderPlus,
  MapPin,
  Eye,
  Trash2,
  CheckCircle2,
  Globe,
  Loader2,
  UploadCloud,
  Image as ImageIcon,
  Copy,
  Check,
  X,
  ExternalLink,
  Layers,
  Sparkles,
  Plus,
  RefreshCw,
  CheckSquare,
  Square,
  AlertTriangle,
  AlertCircle,
  Pencil,
  LayoutGrid,
  List,
  ArrowUpDown,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Badge, Button, Card, CardContent, PageTitle } from "@/components/admin/ui";
import { lastAdminData, loadAdminData, sendAdminChange } from "@/lib/admin-data";
import { ListPlaceholder } from "@/components/member/page-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { galleryAlbumSchema, type GalleryAlbumInput } from "@/features/cms/schemas";
import { createGalleryAlbumAction } from "@/features/cms/actions";

interface AdminAlbum {
  id: string;
  slug: string;
  title: string;
  category?: string;
  location: string;
  date: string;
  photoCount: number;
  description: string;
  coverImageUrl: string;
  isPublic: boolean;
  photos?: { url: string; caption?: string; key?: string }[];
}

const CATEGORY_PRESETS = [
  "Touring Resmi",
  "Ekspedisi Gunung",
  "Jalur Pantai",
  "Lintas Pulau",
  "Bakti Sosial",
  "Sunmori & Morning Ride",
  "Kopdar & Gathering",
];

interface UploadedMediaItem {
  id: string;
  key?: string;
  url: string;
  filename: string;
  size: number;
  albumSlug?: string;
  caption?: string;
  uploadedAt: string;
  storage: "cloudflare-r2" | "local-storage";
}

interface FileToUpload {
  id: string;
  file: File;
  previewUrl: string;
  caption: string;
  status: "idle" | "uploading" | "success" | "error";
  uploadedUrl?: string;
  errorMsg?: string;
}

const ALBUMS_URL = "/api/admin/albums";
const MEDIA_URL = "/api/admin/media";

export default function AdminGalleryPage() {
  const [activeTab, setActiveTab] = React.useState<"albums" | "media">("albums");
  const [albums, setAlbums] = React.useState<AdminAlbum[]>(() => lastAdminData<AdminAlbum[]>(ALBUMS_URL) ?? []);
  const [isLoadingAlbums, setIsLoadingAlbums] = React.useState<boolean>(true);
  const [mediaList, setMediaList] = React.useState<UploadedMediaItem[]>(
    () => lastAdminData<UploadedMediaItem[]>(MEDIA_URL) ?? []
  );
  const [isLoadingMedia, setIsLoadingMedia] = React.useState<boolean>(true);

  // Modals state
  const [showAddAlbumModal, setShowAddAlbumModal] = React.useState(false);
  const [showUploadModal, setShowUploadModal] = React.useState(false);
  const [itemToDelete, setItemToDelete] = React.useState<UploadedMediaItem | null>(null);
  const [albumToDelete, setAlbumToDelete] = React.useState<AdminAlbum | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  // EDIT ALBUM STATE
  const [showEditAlbumModal, setShowEditAlbumModal] = React.useState(false);
  const [editingAlbum, setEditingAlbum] = React.useState<AdminAlbum | null>(null);
  const [editTitle, setEditTitle] = React.useState("");
  const [editSlug, setEditSlug] = React.useState("");
  const [editCategory, setEditCategory] = React.useState("Touring Resmi");
  const [editLocation, setEditLocation] = React.useState("");
  const [editDate, setEditDate] = React.useState("");
  const [editDescription, setEditDescription] = React.useState("");
  const [editCoverImageUrl, setEditCoverImageUrl] = React.useState("");
  const [editIsPublic, setEditIsPublic] = React.useState(true);
  const [editPhotos, setEditPhotos] = React.useState<{ url: string; caption?: string; key?: string }[]>([]);
  const [isEditSubmitting, setIsEditSubmitting] = React.useState(false);
  const [editCoverUploadLoading, setEditCoverUploadLoading] = React.useState(false);
  const [editCoverMode, setEditCoverMode] = React.useState<"upload" | "url">("upload");

  // SORT, VIEW MODE (LIST/GRID), SEARCH & ITEMS PER PAGE (10, 20, 30, 50)
  const [albumViewMode, setAlbumViewMode] = React.useState<"grid" | "list">("grid");
  const [albumSortBy, setAlbumSortBy] = React.useState<string>("newest");
  const [albumItemsPerPage, setAlbumItemsPerPage] = React.useState<number>(10);
  const [albumCurrentPage, setAlbumCurrentPage] = React.useState<number>(1);
  const [albumSearchQuery, setAlbumSearchQuery] = React.useState<string>("");

  // Multi-selection state for batch delete
  const [selectedMediaKeys, setSelectedMediaKeys] = React.useState<string[]>([]);
  const [showBatchDeleteModal, setShowBatchDeleteModal] = React.useState(false);

  // Notifications
  const [notification, setNotification] = React.useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = React.useState<string | null>(null);

  // BULK UPLOAD QUEUE STATE (With live image preview & review)
  const [filesQueue, setFilesQueue] = React.useState<FileToUpload[]>([]);
  const [targetAlbum, setTargetAlbum] = React.useState<string>("");
  const [globalCaption, setGlobalCaption] = React.useState<string>("");
  const [isUploading, setIsUploading] = React.useState(false);
  const [currentUploadIndex, setCurrentUploadIndex] = React.useState<number>(0);

  // Upload state for Cover Image in Add Album modal
  const [coverUploadLoading, setCoverUploadLoading] = React.useState(false);
  const [coverMode, setCoverMode] = React.useState<"upload" | "url">("upload");

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // PERSISTENCE 1: Fetch live photos directly from Cloudflare R2 on mount & refresh
  const fetchMedia = React.useCallback(async () => {
    try {
      setIsLoadingMedia(true);
      const json = await loadAdminData<UploadedMediaItem[]>(MEDIA_URL);
      if (json.success && Array.isArray(json.data)) {
        setMediaList(json.data);
      } else {
        setNotification(json.message || "Gagal memuat daftar foto.");
      }
    } catch (err) {
      console.error("Gagal memuat daftar media Cloudflare R2:", err);
      setNotification("Gagal memuat daftar foto. Periksa koneksi lalu muat ulang.");
    } finally {
      setIsLoadingMedia(false);
    }
  }, []);

  // PERSISTENCE 2: Fetch real albums from Supabase database on mount & refresh
  const fetchAlbums = React.useCallback(async () => {
    try {
      setIsLoadingAlbums(true);
      const json = await loadAdminData<AdminAlbum[]>(ALBUMS_URL);
      if (json.success && Array.isArray(json.data)) {
        setAlbums(json.data);
      } else {
        setNotification(json.message || "Gagal memuat album.");
      }
    } catch (err) {
      console.error("Gagal memuat album galeri dari server:", err);
      setNotification("Gagal memuat album. Periksa koneksi lalu muat ulang.");
    } finally {
      setIsLoadingAlbums(false);
    }
  }, []);

  React.useEffect(() => {
    fetchMedia();
    fetchAlbums();
  }, [fetchMedia, fetchAlbums]);

  // React Hook Form for Add Album
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GalleryAlbumInput>({
    resolver: zodResolver(galleryAlbumSchema),
    defaultValues: {
      title: "",
      slug: "",
      category: "Touring Resmi",
      location: "",
      date: "November 2026",
      description: "",
      coverImageUrl:
        "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80",
      isPublic: true,
    },
  });

  const currentCoverUrl = watch("coverImageUrl");

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const titleVal = e.target.value;
    const generatedSlug = titleVal
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-");
    setValue("slug", generatedSlug);
  };

  // Upload single file for Album Cover
  const handleCoverFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCoverUploadLoading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "covers");

    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (data.success && data.data?.url) {
        setValue("coverImageUrl", data.data.url);
        setNotification("Foto sampul berhasil diunggah ke Cloudflare R2!");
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

  // Submit Album Form
  const onSubmitAlbum = async (data: GalleryAlbumInput) => {
    const res = await createGalleryAlbumAction(data);
    if (res.success) {
      // Re-fetch albums from Supabase to guarantee permanent persistence
      await fetchAlbums();
      setShowAddAlbumModal(false);
      reset();
      setNotification(res.message);
      setTimeout(() => setNotification(null), 4000);
    } else {
      alert(res.message || "Gagal membuat album.");
    }
  };

  // EDIT ALBUM HANDLERS
  const handleOpenEditModal = (album: AdminAlbum) => {
    setEditingAlbum(album);
    setEditTitle(album.title);
    setEditSlug(album.slug);
    setEditCategory(album.category || "Touring Resmi");
    setEditLocation(album.location);
    setEditDate(album.date || "Oktober 2026");
    setEditDescription(album.description);
    setEditCoverImageUrl(album.coverImageUrl);
    setEditIsPublic(album.isPublic);
    setEditPhotos(album.photos || []);
    setEditCoverMode("upload");
    setShowEditAlbumModal(true);
  };

  const handleEditCoverFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setEditCoverUploadLoading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "covers");

    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (data.success && data.data?.url) {
        setEditCoverImageUrl(data.data.url);
        setNotification("Foto sampul berhasil diunggah ke Cloudflare R2!");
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

  const handleSubmitEditAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAlbum) return;

    if (!editTitle.trim()) {
      alert("Judul album tidak boleh kosong.");
      return;
    }

    try {
      setIsEditSubmitting(true);
      const res = await sendAdminChange("/api/admin/albums", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "edit_album",
          albumId: editingAlbum.id,
          albumSlug: editingAlbum.slug,
          title: editTitle.trim(),
          newSlug: editSlug.trim() || editingAlbum.slug,
          category: editCategory.trim(),
          location: editLocation.trim(),
          date: editDate.trim(),
          description: editDescription.trim(),
          coverImageUrl: editCoverImageUrl,
          isPublic: editIsPublic,
          photos: editPhotos,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setNotification(data.message || "Perubahan album berhasil disimpan!");
        setTimeout(() => setNotification(null), 4000);
        setShowEditAlbumModal(false);
        setEditingAlbum(null);
        await fetchAlbums();
      } else {
        alert(data.message || "Gagal menyimpan perubahan album.");
      }
    } catch {
      alert("Terjadi kesalahan koneksi saat menyimpan perubahan album.");
    } finally {
      setIsEditSubmitting(false);
    }
  };

  // ALBUMS FILTERING, SORTING, AND PAGINATION
  const processedAlbums = React.useMemo(() => {
    let result = [...albums];
    if (albumSearchQuery.trim()) {
      const q = albumSearchQuery.toLowerCase();
      result = result.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.location.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q)
      );
    }
    switch (albumSortBy) {
      case "oldest":
        result.reverse();
        break;
      case "title_asc":
        result.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "title_desc":
        result.sort((a, b) => b.title.localeCompare(a.title));
        break;
      case "photos_desc":
        result.sort((a, b) => (b.photoCount || 0) - (a.photoCount || 0));
        break;
      case "photos_asc":
        result.sort((a, b) => (a.photoCount || 0) - (b.photoCount || 0));
        break;
      case "newest":
      default:
        // default order from API
        break;
    }
    return result;
  }, [albums, albumSearchQuery, albumSortBy]);

  const totalAlbumPages = Math.ceil(processedAlbums.length / albumItemsPerPage) || 1;
  const paginatedAlbums = React.useMemo(() => {
    const start = (albumCurrentPage - 1) * albumItemsPerPage;
    return processedAlbums.slice(start, start + albumItemsPerPage);
  }, [processedAlbums, albumCurrentPage, albumItemsPerPage]);

  // BULK FILE SELECTION WITH LIVE IMAGE PREVIEW (Review Sebelum Upload)
  const handleFilesSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;

    const newFiles = Array.from(e.target.files);
    const newQueueItems: FileToUpload[] = newFiles.map((file, idx) => ({
      id: `queue-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      caption: "",
      status: "idle",
    }));

    setFilesQueue((prev) => [...prev, ...newQueueItems]);

    // Reset input so user can pick again
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Drag & drop handlers
  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const newFiles = Array.from(e.dataTransfer.files).filter((f) =>
        f.type.startsWith("image/")
      );
      const newQueueItems: FileToUpload[] = newFiles.map((file, idx) => ({
        id: `queue-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        caption: "",
        status: "idle",
      }));
      setFilesQueue((prev) => [...prev, ...newQueueItems]);
    }
  };

  // Remove individual photo from queue before upload
  const handleRemoveFromQueue = (id: string) => {
    setFilesQueue((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  };

  // Clear all queued files
  const handleClearQueue = () => {
    filesQueue.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setFilesQueue([]);
  };

  // Update individual caption in queue
  const handleUpdateItemCaption = (id: string, caption: string) => {
    setFilesQueue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, caption } : item))
    );
  };

  // BULK UPLOAD EXECUTION
  const handleBulkUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (filesQueue.length === 0) {
      alert("Pilih minimal satu file gambar untuk diunggah.");
      return;
    }

    setIsUploading(true);
    const successfulItems: UploadedMediaItem[] = [];

    for (let i = 0; i < filesQueue.length; i++) {
      const item = filesQueue[i];

      // Mark this item as uploading
      setCurrentUploadIndex(i + 1);
      setFilesQueue((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, status: "uploading" } : it))
      );

      const fd = new FormData();
      fd.append("file", item.file);
      fd.append("folder", targetAlbum ? `gallery/${targetAlbum}` : "gallery");

      try {
        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: fd,
        });
        const result = await res.json();

        if (result.success && result.data?.url) {
          // Success
          setFilesQueue((prev) =>
            prev.map((it) =>
              it.id === item.id
                ? { ...it, status: "success", uploadedUrl: result.data.url }
                : it
            )
          );

          successfulItems.push({
            id: result.data.key || `med-${Date.now()}-${i}`,
            key: result.data.key,
            url: result.data.url,
            filename: item.file.name,
            size: item.file.size,
            albumSlug: targetAlbum || undefined,
            caption: item.caption || globalCaption || item.file.name,
            uploadedAt: "Hari ini",
            storage: result.data.storage || "cloudflare-r2",
          });
        } else {
          // Failure
          setFilesQueue((prev) =>
            prev.map((it) =>
              it.id === item.id
                ? {
                    ...it,
                    status: "error",
                    errorMsg: result.message || "Gagal mengunggah",
                  }
                : it
            )
          );
        }
      } catch (err: unknown) {
        setFilesQueue((prev) =>
          prev.map((it) =>
            it.id === item.id
              ? {
                  ...it,
                  status: "error",
                  errorMsg: err instanceof Error ? err.message : "Error koneksi",
                }
              : it
          )
        );
      }
    }

    let linkError = "";
    if (successfulItems.length > 0) {
      // Refresh media list directly from Cloudflare R2
      await fetchMedia();

      // If target album was chosen, link photos permanently to database album
      if (targetAlbum) {
        try {
          const res = await sendAdminChange("/api/admin/albums", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              albumSlug: targetAlbum,
              action: "add_photos",
              photoUrls: successfulItems.map((it) => it.url),
              captions: Object.fromEntries(successfulItems.map((it) => [it.url, it.caption])),
            }),
          });
          const linked = await res.json();
          if (!linked.success) linkError = linked.message || "Gagal menautkan foto ke album.";
        } catch (albumErr) {
          console.error("Gagal menautkan foto ke album:", albumErr);
          linkError = "Gagal menautkan foto ke album.";
        }
        // Refresh albums from database
        await fetchAlbums();
      }

      const failedCount = filesQueue.length - successfulItems.length;
      setNotification(
        linkError
          ? `Foto terunggah, tetapi belum masuk album: ${linkError}`
          : failedCount > 0
            ? `${successfulItems.length} foto terunggah, ${failedCount} gagal. Lihat daftar unggahan.`
            : `Sukses mengunggah ${successfulItems.length} foto ke Cloudflare R2 Storage!`
      );
      setTimeout(() => setNotification(null), 5000);

      if (failedCount > 0) {
        // Keep only the failed files, so sending again does not upload the others twice
        setFilesQueue((prev) => prev.filter((it) => it.status !== "success"));
      } else {
        setTimeout(() => {
          handleClearQueue();
          setGlobalCaption("");
          setShowUploadModal(false);
        }, 1200);
      }
    }

    setIsUploading(false);
  };

  // MULTI-SELECTION HANDLERS
  const toggleSelectMedia = (key: string) => {
    setSelectedMediaKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSelectAllMedia = () => {
    if (selectedMediaKeys.length === mediaList.length) {
      setSelectedMediaKeys([]);
    } else {
      setSelectedMediaKeys(mediaList.map((m) => m.key || m.id));
    }
  };

  // CONFIRM SINGLE PHOTO DELETE
  const handleConfirmSingleDelete = async () => {
    if (!itemToDelete) return;
    try {
      setIsDeleting(true);
      const res = await sendAdminChange("/api/admin/media", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: itemToDelete.key || itemToDelete.id,
          url: itemToDelete.url,
        }),
      });
      const data = await res.json();
      if (data.success) {
        const deletedKey = itemToDelete.key || itemToDelete.id;
        setMediaList((prev) =>
          prev.filter((m) => m.id !== itemToDelete.id && m.key !== deletedKey)
        );
        setSelectedMediaKeys((prev) => prev.filter((k) => k !== deletedKey));
        setItemToDelete(null);
        setNotification("Foto berhasil dihapus permanen dari Cloudflare R2.");
        setTimeout(() => setNotification(null), 3500);
      } else {
        alert(data.message || "Gagal menghapus foto.");
      }
    } catch {
      alert("Terjadi kesalahan jaringan saat menghapus foto.");
    } finally {
      setIsDeleting(false);
    }
  };

  // CONFIRM BATCH PHOTOS DELETE
  const handleConfirmBatchDelete = async () => {
    if (selectedMediaKeys.length === 0) return;
    try {
      setIsDeleting(true);
      const res = await sendAdminChange("/api/admin/media", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keys: selectedMediaKeys,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMediaList((prev) =>
          prev.filter((m) => !selectedMediaKeys.includes(m.key || m.id))
        );
        const count = selectedMediaKeys.length;
        setSelectedMediaKeys([]);
        setShowBatchDeleteModal(false);
        setNotification(`${count} foto berhasil dihapus permanen dari Cloudflare R2.`);
        setTimeout(() => setNotification(null), 3500);
      } else {
        alert(data.message || "Gagal menghapus foto terpilih.");
      }
    } catch {
      alert("Terjadi kesalahan jaringan saat menghapus foto terpilih.");
    } finally {
      setIsDeleting(false);
    }
  };

  // CONFIRM ALBUM DELETE
  const handleConfirmAlbumDelete = async () => {
    if (!albumToDelete) return;
    try {
      setIsDeleting(true);
      const res = await sendAdminChange("/api/admin/albums", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          albumId: albumToDelete.id,
          slug: albumToDelete.slug,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setAlbums((prev) =>
          prev.filter((a) => a.id !== albumToDelete.id && a.slug !== albumToDelete.slug)
        );
        setAlbumToDelete(null);
        setNotification(data.message || "Album dokumentasi berhasil dihapus.");
        setTimeout(() => setNotification(null), 3500);
        await fetchAlbums();
      } else {
        alert(data.message || "Gagal menghapus album.");
      }
    } catch {
      alert("Terjadi kesalahan saat menghapus album.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2500);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  };

  const totalQueueSize = filesQueue.reduce((acc, it) => acc + it.file.size, 0);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Galeri dan media">Unggah foto kegiatan, susun album, dan tampilkan di galeri publik.</PageTitle>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/gallery" target="_blank">
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
            >
              <Globe className="h-3.5 w-3.5 text-neutral-500" />
              <span>Lihat Galeri Publik</span>
              <ExternalLink className="h-3 w-3 text-neutral-400" />
            </Button>
          </Link>

          {/* Bulk Upload Button */}
          <Button
            size="sm"
            onClick={() => setShowUploadModal(true)}
            className="shrink-0"
          >
            <UploadCloud className="h-4 w-4" />
            <span>Unggah foto</span>
          </Button>

          {/* Buat Album Button */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowAddAlbumModal(true)}
            className="shrink-0"
          >
            <FolderPlus className="h-4 w-4" />
            <span>Buat Album Baru</span>
          </Button>

          {/* Sync Albums Button */}
          <Button
            size="sm"
            variant="outline"
            onClick={fetchAlbums}
            disabled={isLoadingAlbums}
            className="shrink-0"
            title="Sinkronkan Album dari Database Supabase"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoadingAlbums ? "animate-spin text-amber-300" : ""}`} />
            <span>Sync</span>
          </Button>
        </div>
      </div>

      {notification && (
        <div className="flex items-center gap-2 p-3.5 border-l-2 border-emerald-500! bg-white/[0.04] text-emerald-200 text-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{notification}</span>
        </div>
      )}

      {/* Tabs Switcher */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-2">
        <button
          onClick={() => setActiveTab("albums")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
            activeTab === "albums"
              ? "border-b-2 border-red-600! text-white"
              : "text-neutral-400 hover:text-white hover:bg-white/5"
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>Album ({albums.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("media")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
            activeTab === "media"
              ? "border-b-2 border-red-600! text-white"
              : "text-neutral-400 hover:text-white hover:bg-white/5"
          }`}
        >
          <ImageIcon className="h-3.5 w-3.5" />
          <span>Semua media ({mediaList.length})</span>
        </button>
      </div>

      {/* TAB 1: ALBUM SECTION WITH TOOLBAR, SORT, GRID/LIST & PAGINATION */}
      {activeTab === "albums" && (
        isLoadingAlbums && albums.length === 0 ? (
          <ListPlaceholder label="Memuat album..." rows={4} />
        ) : (
          <div className="space-y-4">
            {/* TOOLBAR: SEARCH, SORT, ITEMS PER PAGE, GRID/LIST VIEW TOGGLE */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 py-3 border-t border-white/10 text-sm">
              {/* Left: Search input */}
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400" />
                <Input
                  type="text"
                  placeholder="Cari album berdasarkan judul, lokasi..."
                  value={albumSearchQuery}
                  onChange={(e) => {
                    setAlbumSearchQuery(e.target.value);
                    setAlbumCurrentPage(1);
                  }}
                  className="pl-9 h-8 text-sm border-white/10"
                />
                {albumSearchQuery && (
                  <button
                    onClick={() => {
                      setAlbumSearchQuery("");
                      setAlbumCurrentPage(1);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Right controls: Sort, Items Per Page, Grid/List view toggle */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Sort Selector */}
                <div className="flex items-center gap-1.5">
                  <span className="text-neutral-400 font-medium shrink-0 flex items-center gap-1">
                    <ArrowUpDown className="h-3 w-3 text-neutral-500" />
                    <span>Urutkan:</span>
                  </span>
                  <select
                    value={albumSortBy}
                    onChange={(e) => {
                      setAlbumSortBy(e.target.value);
                      setAlbumCurrentPage(1);
                    }}
                    className="h-8 rounded-lg border border-white/10 px-2.5 text-sm text-white outline-none cursor-pointer"
                  >
                    <option value="newest">Terbaru (Default)</option>
                    <option value="oldest">Terlama</option>
                    <option value="title_asc">Judul (A - Z)</option>
                    <option value="title_desc">Judul (Z - A)</option>
                    <option value="photos_desc">Foto Terbanyak</option>
                    <option value="photos_asc">Foto Tersedikit</option>
                  </select>
                </div>

                {/* Per-Page Selector (10, 20, 30, 50) */}
                <div className="flex items-center gap-1.5">
                  <span className="text-neutral-400 font-medium shrink-0">Tampilkan:</span>
                  <select
                    value={albumItemsPerPage}
                    onChange={(e) => {
                      setAlbumItemsPerPage(Number(e.target.value));
                      setAlbumCurrentPage(1);
                    }}
                    className="h-8 rounded-lg border border-white/10 px-2 text-sm text-white outline-none cursor-pointer"
                  >
                    <option value={10}>10 item</option>
                    <option value={20}>20 item</option>
                    <option value={30}>30 item</option>
                    <option value={50}>50 item</option>
                  </select>
                </div>

                {/* List / Grid Toggle */}
                <div className="flex items-center p-0.5 rounded-lg border border-white/10 bg-white/5">
                  <button
                    type="button"
                    onClick={() => setAlbumViewMode("grid")}
                    className={`p-1.5 rounded-md transition-all flex items-center gap-1 text-sm ${
                      albumViewMode === "grid"
                        ? "font-bold"
                        : "text-neutral-400 hover:text-white"
                    }`}
                    title="Tampilan Kotak Grid"
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Grid</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlbumViewMode("list")}
                    className={`p-1.5 rounded-md transition-all flex items-center gap-1 text-sm ${
                      albumViewMode === "list"
                        ? "font-bold"
                        : "text-neutral-400 hover:text-white"
                    }`}
                    title="Tampilan Tabel List"
                  >
                    <List className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">List</span>
                  </button>
                </div>
              </div>
            </div>

            {/* EMPTY STATE */}
            {processedAlbums.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-14 rounded-md border border-dashed border-white/15 space-y-3 text-center">
                <Layers className="h-10 w-10 text-neutral-500" />
                <h4 className="font-display font-bold text-base text-white">
                  Tidak Ada Album Ditemukan
                </h4>
                <p className="text-sm text-neutral-400 max-w-sm">
                  {albumSearchQuery
                    ? `Tidak ada album yang cocok dengan kata kunci "${albumSearchQuery}".`
                    : "Belum ada album dokumentasi yang dibuat."}
                </p>
                {albumSearchQuery ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setAlbumSearchQuery("");
                      setAlbumCurrentPage(1);
                    }}
                  >
                    Reset Pencarian
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => setShowAddAlbumModal(true)}
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    <span>Buat Album Sekarang</span>
                  </Button>
                )}
              </div>
            ) : albumViewMode === "grid" ? (
              /* GRID VIEW */
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {paginatedAlbums.map((album) => (
                  <Card
                    key={album.id}
                    className="border-white/10 overflow-hidden flex flex-col justify-between transition-colors"
                  >
                    <div>
                      <div className="h-48 overflow-hidden relative group">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={album.coverImageUrl}
                          alt={album.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-black/50 pointer-events-none" />
                        <Badge
                          variant="default"
                          className="absolute top-3 left-3"
                        >
                          {album.photoCount} FOTO
                        </Badge>
                        <Badge
                          variant="outline"
                          className="absolute top-3 right-3"
                        >
                          {album.category || "TOURING RESMI"}
                        </Badge>
                      </div>

                      <CardContent className="p-4 space-y-2">
                        <div className="flex items-center justify-between text-xs text-neutral-400 tabular-nums">
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-neutral-500" />
                            {album.location}
                          </span>
                          <span>{album.date}</span>
                        </div>

                        <h4 className="font-display font-bold text-base text-white leading-snug">
                          {album.title}
                        </h4>

                        <p className="text-sm text-neutral-400 line-clamp-2 leading-relaxed">
                          {album.description}
                        </p>
                      </CardContent>
                    </div>

                    <div className="p-4 pt-0 border-t border-white/5 flex items-center justify-between text-sm mt-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setTargetAlbum(album.slug);
                          setShowUploadModal(true);
                        }}
                      >
                        <UploadCloud className="h-3.5 w-3.5" />
                        <span>Tambah Foto</span>
                      </Button>

                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleOpenEditModal(album)}
                          title="Edit Album"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </Button>

                        <Link
                          href={`/gallery`}
                          target="_blank"
                          className="text-sm text-neutral-400 hover:text-white flex items-center gap-1 p-1"
                          title="Lihat di Galeri Publik"
                        >
                          <Eye className="h-3 w-3" />
                          <span>Lihat</span>
                        </Link>

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setAlbumToDelete(album)}
                          className="w-7"
                          title="Hapus Album"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              /* LIST / TABLE VIEW */
              <div className="overflow-x-auto rounded-md border border-white/10">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-white/10 bg-black/40 text-neutral-400 tabular-nums text-xs">
                      <th className="py-3 px-4">Sampul</th>
                      <th className="py-3 px-4">Informasi Album</th>
                      <th className="py-3 px-4">Lokasi & Waktu</th>
                      <th className="py-3 px-4 text-center">Jumlah Foto</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {paginatedAlbums.map((album) => (
                      <tr key={album.id} className="hover:bg-white/5 transition-colors group">
                        <td className="py-3 px-4">
                          <div className="h-14 w-20 rounded-lg overflow-hidden border border-white/15 relative shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={album.coverImageUrl}
                              alt={album.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4 max-w-sm">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-display font-bold text-sm text-white group-hover:text-amber-400 transition-colors">
                              {album.title}
                            </p>
                            <Badge
                              variant="outline"
                              className="shrink-0"
                            >
                              {album.category || "TOURING RESMI"}
                            </Badge>
                          </div>
                          <p className="text-xs text-neutral-400 line-clamp-1 mt-0.5">
                            {album.description}
                          </p>
                          <span className="text-xs tabular-nums text-white">
                            slug: {album.slug}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1 text-white">
                            <MapPin className="h-3 w-3 text-neutral-500 shrink-0" />
                            <span>{album.location}</span>
                          </div>
                          <span className="text-xs text-neutral-400 tabular-nums">{album.date}</span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Badge variant="default">
                            {album.photoCount} FOTO
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Badge
                            variant={album.isPublic ? "success" : "outline"}
                          >
                            {album.isPublic ? "PUBLIK" : "INTERNAL"}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setTargetAlbum(album.slug);
                                setShowUploadModal(true);
                              }}
                              title="Tambah Foto ke Album"
                            >
                              <UploadCloud className="h-3.5 w-3.5" />
                              <span className="hidden lg:inline">Tambah Foto</span>
                            </Button>

                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleOpenEditModal(album)}
                              title="Edit Album"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </Button>

                            <Link
                              href={`/gallery`}
                              target="_blank"
                              className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-white/5 transition-colors"
                              title="Lihat di Galeri Publik"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Link>

                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setAlbumToDelete(album)}
                              className="w-7"
                              title="Hapus Album"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* PAGINATION BAR */}
            {processedAlbums.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/10 text-sm text-neutral-400">
                <div>
                  Menampilkan{" "}
                  <span className="font-bold text-white">
                    {(albumCurrentPage - 1) * albumItemsPerPage + 1}
                  </span>{" "}
                  -{" "}
                  <span className="font-bold text-white">
                    {Math.min(albumCurrentPage * albumItemsPerPage, processedAlbums.length)}
                  </span>{" "}
                  dari <span className="font-bold text-white">{processedAlbums.length}</span> album
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={albumCurrentPage <= 1}
                    onClick={() => setAlbumCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Sebelumnya</span>
                  </Button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalAlbumPages }).map((_, i) => {
                      const pageNum = i + 1;
                      return (
                        <button
                          key={pageNum}
                          onClick={() => setAlbumCurrentPage(pageNum)}
                          className={`h-7 w-7 rounded-md tabular-nums text-sm transition-colors ${
                            pageNum === albumCurrentPage
                              ? "font-bold"
                              : "border border-white/10 hover:bg-white/10 text-white"
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    disabled={albumCurrentPage >= totalAlbumPages}
                    onClick={() => setAlbumCurrentPage((p) => Math.min(totalAlbumPages, p + 1))}
                    className="h-7 px-2 text-sm gap-1 border-white/15 disabled:opacity-40"
                  >
                    <span>Selanjutnya</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )
      )}

      {/* TAB 2: MEDIA LIBRARY GRID */}
      {activeTab === "media" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-t border-white/10 text-sm">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-neutral-500 shrink-0" />
              <span className="text-neutral-400">
                Foto yang diunggah tersimpan permanen di Cloudflare R2 Storage (otomatis tersinkronisasi saat halaman dimuat ulang).
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {mediaList.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSelectAllMedia}
                >
                  {selectedMediaKeys.length === mediaList.length ? (
                    <>
                      <CheckSquare className="h-3.5 w-3.5 text-neutral-500" />
                      <span>Batal Pilih Semua</span>
                    </>
                  ) : (
                    <>
                      <Square className="h-3.5 w-3.5" />
                      <span>Pilih Semua ({mediaList.length})</span>
                    </>
                  )}
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={fetchMedia}
                disabled={isLoadingMedia}
                title="Muat Ulang dari Cloudflare R2"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoadingMedia ? "animate-spin text-amber-300" : ""}`} />
                <span>Refresh</span>
              </Button>
              <Button
                size="sm"
                onClick={() => setShowUploadModal(true)}
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>Upload Gambar (Bulk)</span>
              </Button>
            </div>
          </div>

          {/* FLOATING ACTION BAR FOR SELECTED PHOTOS */}
          {selectedMediaKeys.length > 0 && (
            <div className="sticky top-20 z-30 flex items-center justify-between p-3.5 px-4 rounded-md border border-white/15">
              <div className="flex items-center gap-2.5">
                <span className="flex h-2.5 w-2.5 rounded-full bg-red-400" />
                <span className="text-sm font-bold text-white">
                  {selectedMediaKeys.length} foto dipilih
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedMediaKeys([])}
                >
                  Batal
                </Button>
                <Button
                  size="sm"
                  onClick={() => setShowBatchDeleteModal(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus ({selectedMediaKeys.length}) Terpilih</span>
                </Button>
              </div>
            </div>
          )}

          {isLoadingMedia && mediaList.length === 0 ? (
            <ListPlaceholder label="Memuat galeri dari Cloudflare R2 Storage..." rows={4} />
          ) : mediaList.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-16 rounded-md border border-dashed border-white/15 space-y-3 text-center">
              <ImageIcon className="h-10 w-10 text-neutral-500" />
              <h4 className="font-display font-bold text-base text-white">Belum Ada Foto Tersimpan</h4>
              <p className="text-sm text-neutral-400 max-w-sm">
                Unggah foto dokumentasi touring pertama Anda langsung ke Cloudflare R2 Storage.
              </p>
              <Button
                size="sm"
                onClick={() => setShowUploadModal(true)}
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>Upload Sekarang</span>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {mediaList.map((item) => {
                const itemKey = item.key || item.id;
                const isSelected = selectedMediaKeys.includes(itemKey);

                return (
                  <Card
                    key={item.id}
                    className={`overflow-hidden flex flex-col justify-between group transition-all duration-200 ${
                      isSelected
                        ? "border-white/15 ring-2 ring-red-500/40 bg-red-950/20"
                        : "border-white/10"
                    }`}
                  >
                    <div>
                      <div className="h-40 relative overflow-hidden bg-black/80">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.url}
                          alt={item.caption || item.filename}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />

                        {/* Top Left: Checkbox Selector */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSelectMedia(itemKey);
                          }}
                          className={`absolute top-2 left-2 h-7 w-7 rounded-lg flex items-center justify-center transition-all ${
                            isSelected
                              ? "bg-red-500 text-white"
                              : "bg-black/60 text-white/70 hover:text-white hover:bg-black/90 border border-white/20"
                          }`}
                          title={isSelected ? "Batalkan pilihan" : "Pilih untuk dihapus masal"}
                        >
                          {isSelected ? (
                            <CheckSquare className="h-4 w-4" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>

                        {/* Storage Badge */}
                        <Badge
                          variant="default"
                          className="absolute top-2 right-2"
                        >
                          {item.storage === "cloudflare-r2" ? "CLOUDFLARE R2" : "LOCAL"}
                        </Badge>

                        {/* Size Badge */}
                        <Badge
                          variant="outline"
                          className="absolute bottom-2 left-2"
                        >
                          {formatFileSize(item.size)}
                        </Badge>
                      </div>

                      <CardContent className="p-3 space-y-1">
                        <p
                          className="text-sm font-semibold text-white truncate"
                          title={item.filename}
                        >
                          {item.filename}
                        </p>
                        {item.caption && (
                          <p className="text-xs text-neutral-400 line-clamp-1 italic">
                            {item.caption}
                          </p>
                        )}
                        <p className="text-xs text-neutral-400 tabular-nums">
                          {item.uploadedAt}
                        </p>
                      </CardContent>
                    </div>

                    <div className="p-3 pt-0 border-t border-white/5 flex items-center justify-between text-sm mt-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleCopyUrl(item.url)}
                      >
                        {copiedUrl === item.url ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            <span className="text-emerald-400">Tersalin!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Salin URL</span>
                          </>
                        )}
                      </Button>

                      <div className="flex items-center gap-1.5">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 text-neutral-400 hover:text-white rounded hover:bg-white/5 transition-colors"
                          title="Lihat Gambar di Tab Baru"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setItemToDelete(item);
                          }}
                          className="h-7 px-2 text-xs rounded bg-red-500/10 text-red-400 hover:bg-red-500/25 hover:text-red-300 flex items-center gap-1 transition-all border border-white/15"
                          title="Hapus foto dari Cloudflare R2"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span className="font-medium">Hapus</span>
                        </button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: BULK UPLOAD DENGAN LIVE IMAGE REVIEW (REVIEW SEBELUM UPLOAD)   */}
      {/* ========================================================================= */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <Badge variant="default">Cloudflare r2 bulk uploader</Badge>
                <h3 className="font-display font-extrabold text-xl text-white mt-1">
                  Upload Foto & Galeri Touring
                </h3>
                <p className="text-sm text-neutral-400 mt-0.5">
                  Tinjau foto sebelum diunggah ke storage Cloudflare R2, atur keterangan, dan hapus foto yang tidak diinginkan.
                </p>
              </div>
              <button
                onClick={() => {
                  if (!isUploading) {
                    handleClearQueue();
                    setShowUploadModal(false);
                  }
                }}
                disabled={isUploading}
                className="h-8 w-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleBulkUploadSubmit} className="space-y-4">
              {/* Drag & Drop Upload Zone */}
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                className="flex flex-col items-center justify-center w-full h-32 px-4 transition bg-black/50 border-2 border-dashed border-white/15 rounded-md cursor-pointer group"
              >
                <div className="flex flex-col items-center justify-center text-center">
                  <UploadCloud className="w-8 h-8 mb-2 text-neutral-500 group-hover:scale-110 transition-transform" />
                  <p className="text-sm text-white">
                    <span className="font-bold text-amber-300">Pilih file gambar</span> atau tarik beberapa file ke sini
                  </p>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Mendukung JPG, PNG, WEBP, AVIF (Bisa pilih puluhan foto sekaligus)
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleFilesSelect}
                  className="hidden"
                />
              </label>

              {/* REVIEW GRID: Pratinjau Foto Sebelum Diunggah */}
              {filesQueue.length > 0 && (
                <div className="space-y-3 p-4 rounded-md bg-black/60 border border-white/10">
                  <div className="flex items-center justify-between text-sm border-b border-white/10 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-amber-300">
                        Review Sebelum Upload ({filesQueue.length} Foto)
                      </span>
                      <span className="text-xs text-neutral-400 tabular-nums">
                        Total: {formatFileSize(totalQueueSize)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold text-amber-300 hover:text-amber-300 cursor-pointer flex items-center gap-1">
                        <Plus className="h-3.5 w-3.5" />
                        <span>Tambah Foto</span>
                        <input
                          type="file"
                          multiple
                          accept="image/*"
                          onChange={handleFilesSelect}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={handleClearQueue}
                        disabled={isUploading}
                        className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Hapus Semua</span>
                      </button>
                    </div>
                  </div>

                  {/* Thumbnail Cards Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-60 overflow-y-auto pr-1">
                    {filesQueue.map((item, idx) => (
                      <div
                        key={item.id}
                        className={`relative rounded-lg overflow-hidden border flex flex-col justify-between group transition-all ${
                          item.status === "uploading"
                            ? "border-white/15"
                            : item.status === "success"
                            ? "border-white/15"
                            : item.status === "error"
                            ? "border-white/15"
                            : "border-white/10"
                        }`}
                      >
                        <div className="h-28 relative overflow-hidden bg-black">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.previewUrl}
                            alt={item.file.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />

                          {/* Index badge */}
                          <Badge
                            variant="outline"
                            className="absolute top-1.5 left-1.5"
                          >
                            #{idx + 1}
                          </Badge>

                          {/* Status overlay */}
                          {item.status === "uploading" && (
                            <div className="absolute inset-0 bg-black/70 flex items-center justify-center text-amber-300 text-sm font-bold gap-1.5">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Mengunggah...</span>
                            </div>
                          )}

                          {item.status === "success" && (
                            <div className="absolute inset-0 bg-emerald-950/70 flex items-center justify-center text-emerald-300 text-sm font-bold gap-1">
                              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                              <span>Tersimpan</span>
                            </div>
                          )}

                          {item.status === "error" && (
                            <div className="absolute inset-0 bg-red-950/80 p-2 flex flex-col items-center justify-center text-red-200 text-xs text-center">
                              <AlertCircle className="h-4 w-4 text-red-400 mb-1" />
                              <span className="line-clamp-2">{item.errorMsg}</span>
                            </div>
                          )}

                          {/* Remove button (Only if not uploading) */}
                          {!isUploading && item.status !== "success" && (
                            <button
                              type="button"
                              onClick={() => handleRemoveFromQueue(item.id)}
                              className="absolute top-1.5 right-1.5 h-6 w-6 rounded-full bg-black/80 hover:bg-red-600 text-white flex items-center justify-center transition-colors"
                              title="Hapus foto ini dari antrean"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        {/* File detail & individual caption */}
                        <div className="p-2 space-y-1">
                          <div className="flex items-center justify-between text-xs text-neutral-400 tabular-nums">
                            <span className="truncate max-w-[100px]" title={item.file.name}>
                              {item.file.name}
                            </span>
                            <span>{formatFileSize(item.file.size)}</span>
                          </div>

                          <input
                            type="text"
                            placeholder="Keterangan foto ini..."
                            value={item.caption}
                            disabled={isUploading}
                            onChange={(e) =>
                              handleUpdateItemCaption(item.id, e.target.value)
                            }
                            className="w-full bg-black/50 border border-white/10 rounded px-1.5 py-0.5 text-xs text-white placeholder:text-bone-muted/50 focus:outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Target Album Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="targetAlbum" className="text-sm">
                    Tautkan ke Album Touring
                  </Label>
                  <select
                    id="targetAlbum"
                    value={targetAlbum}
                    disabled={isUploading}
                    onChange={(e) => setTargetAlbum(e.target.value)}
                    className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    <option value="">-- Tanpa Album (Foto Bebas / Umum) --</option>
                    {albums.map((alb) => (
                      <option key={alb.id} value={alb.slug}>
                        {alb.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Global Caption for All Photos */}
                <div className="space-y-1.5">
                  <Label htmlFor="globalCaption" className="text-sm">
                    Keterangan Masal (Berlaku untuk semua foto)
                  </Label>
                  <Input
                    id="globalCaption"
                    placeholder="Contoh: Barisan konvoi etape 1..."
                    value={globalCaption}
                    disabled={isUploading}
                    onChange={(e) => setGlobalCaption(e.target.value)}
                    className="text-sm"
                  />
                </div>
              </div>

              {/* Bulk Progress Bar */}
              {isUploading && (
                <div className="space-y-1.5 p-3 rounded-lg border border-white/15">
                  <div className="flex items-center justify-between text-sm text-amber-300 font-bold">
                    <span>
                      Mengunggah ({currentUploadIndex} dari {filesQueue.length} foto)...
                    </span>
                    <span className="tabular-nums">
                      {Math.round((currentUploadIndex / filesQueue.length) * 100)}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-black/60 rounded-full overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${(currentUploadIndex / filesQueue.length) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-white/10">
                <span className="text-xs text-neutral-400 tabular-nums">
                  {filesQueue.length > 0
                    ? `${filesQueue.length} foto siap diunggah ke Cloudflare R2`
                    : "Pilih foto untuk memulai"}
                </span>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isUploading}
                    onClick={() => {
                      handleClearQueue();
                      setShowUploadModal(false);
                    }}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    disabled={isUploading || filesQueue.length === 0}
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Mengunggah Massal...</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="h-3.5 w-3.5" />
                        <span>Unggah {filesQueue.length > 0 ? `(${filesQueue.length}) Foto` : "Foto"}</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: BUAT ALBUM BARU (DENGAN DIRECT IMAGE UPLOAD)                    */}
      {/* ========================================================================= */}
      {showAddAlbumModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <Badge variant="default">Album foto baru</Badge>
                <h3 className="font-display font-extrabold text-lg text-white mt-1">
                  Buat Album Dokumentasi Touring
                </h3>
              </div>
              <button
                onClick={() => setShowAddAlbumModal(false)}
                className="h-8 w-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmitAlbum)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="title" className="text-sm">
                  Judul Album Kegiatan *
                </Label>
                <Input
                  id="title"
                  placeholder="Contoh: Touring Jalur Selatan Jawa: Pangandaran - Yogyakarta"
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

              {/* Kategori Album */}
              <div className="space-y-1.5">
                <Label htmlFor="category" className="text-sm">
                  Kategori Album *
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    onChange={(e) => {
                      if (e.target.value !== "Kustom") {
                        setValue("category", e.target.value);
                      }
                    }}
                    className="h-9 rounded-lg border border-white/10 px-2.5 text-sm text-white outline-none cursor-pointer"
                  >
                    {CATEGORY_PRESETS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="Kustom">Kustom / Ketik Sendiri...</option>
                  </select>
                  <Input
                    id="category"
                    placeholder="Contoh: Ekspedisi Gunung / Sunmori"
                    {...register("category")}
                    className="text-sm"
                  />
                </div>
                {errors.category && (
                  <p className="text-sm text-red-400">{errors.category.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="location" className="text-sm">
                    Lokasi / Destinasi *
                  </Label>
                  <Input
                    id="location"
                    placeholder="Pangandaran - Yogyakarta"
                    {...register("location")}
                    className="text-sm"
                  />
                  {errors.location && (
                    <p className="text-sm text-red-400">{errors.location.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="date" className="text-sm">
                    Waktu Kegiatan *
                  </Label>
                  <Input
                    id="date"
                    placeholder="November 2026"
                    {...register("date")}
                    className="text-sm"
                  />
                  {errors.date && (
                    <p className="text-sm text-red-400">{errors.date.message}</p>
                  )}
                </div>
              </div>

              {/* Cover Image Uploader Mode */}
              <div className="space-y-2 p-3.5 rounded-md border border-white/10 bg-black/40">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-bold text-white">Foto Sampul Album *</Label>
                  <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-md border border-white/10">
                    <button
                      type="button"
                      onClick={() => setCoverMode("upload")}
                      className={`px-2 py-0.5 text-xs rounded font-bold transition-all ${
                        coverMode === "upload"
                          ? ""
                          : "text-neutral-400 hover:text-white"
                      }`}
                    >
                      Upload File
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoverMode("url")}
                      className={`px-2 py-0.5 text-xs rounded font-bold transition-all ${
                        coverMode === "url"
                          ? ""
                          : "text-neutral-400 hover:text-white"
                      }`}
                    >
                      URL Link
                    </button>
                  </div>
                </div>

                {coverMode === "upload" ? (
                  <div className="space-y-2">
                    <label className="flex items-center justify-center gap-2 w-full py-3 px-4 bg-white/5 hover:bg-white/10 border border-dashed border-white/15 rounded-lg cursor-pointer transition text-sm text-amber-300">
                      {coverUploadLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Mengunggah foto sampul ke Cloudflare R2...</span>
                        </>
                      ) : (
                        <>
                          <UploadCloud className="h-4 w-4" />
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
                    id="coverImageUrl"
                    placeholder="https://images.unsplash.com/photo-..."
                    {...register("coverImageUrl")}
                    className="text-sm tabular-nums"
                  />
                )}

                {/* Cover Image Thumbnail Preview */}
                {currentCoverUrl && (
                  <div className="flex items-center gap-3 pt-1">
                    <div className="h-16 w-24 rounded-lg overflow-hidden border border-white/20 shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={currentCoverUrl}
                        alt="Preview Sampul"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="text-xs text-neutral-400 truncate">
                      <p className="font-semibold text-white">Preview Sampul Terpilih</p>
                      <p className="truncate tabular-nums text-xs">{currentCoverUrl}</p>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="space-y-1.5">
                  <Label htmlFor="isPublic" className="text-sm">
                    Visibilitas Album *
                  </Label>
                  <select
                    id="isPublic"
                    onChange={(e) => setValue("isPublic", e.target.value === "true")}
                    className="w-full rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    <option value="true">Publik (Bisa Dilihat Semua)</option>
                    <option value="false">Khusus Anggota (Member Only)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description" className="text-sm">
                  Deskripsi Singkat Album *
                </Label>
                <Textarea
                  id="description"
                  rows={3}
                  placeholder="Ceritakan gambaran singkat ekspedisi atau momen berkesan di album ini..."
                  {...register("description")}
                  className="text-sm"
                />
                {errors.description && (
                  <p className="text-sm text-red-400">{errors.description.message}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddAlbumModal(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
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
                      <span>Simpan Album</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: CONFIRM SINGLE PHOTO DELETE FROM CLOUDFLARE R2                   */}
      {/* ========================================================================= */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3 border-b border-white/10 pb-3">
              <div className="h-10 w-10 rounded-md bg-red-500/20 text-red-400 flex items-center justify-center border border-white/15">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-white">
                  Hapus Foto Permanen?
                </h3>
                <p className="text-xs text-neutral-400">
                  Cloudflare R2 Bucket: 3kabrotherbikers
                </p>
              </div>
            </div>

            {/* Thumbnail Preview */}
            <div className="relative rounded-md overflow-hidden border border-white/15 bg-black h-48">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={itemToDelete.url}
                alt={itemToDelete.filename}
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-2 left-2 right-2 p-2 rounded-lg bg-black/80 border border-white/10 text-xs space-y-0.5 tabular-nums">
                <p className="text-white font-semibold truncate">{itemToDelete.filename}</p>
                <div className="flex items-center justify-between text-neutral-400 text-xs">
                  <span>{formatFileSize(itemToDelete.size)}</span>
                  <span>{itemToDelete.uploadedAt}</span>
                </div>
              </div>
            </div>

            {/* Warning Text */}
            <div className="p-3 rounded-md bg-red-950/40 border border-white/15 text-sm text-red-200 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-red-400">
                <AlertTriangle className="h-4 w-4" />
                <span>Peringatan Hapus Permanen</span>
              </div>
              <p className="text-xs leading-relaxed text-red-200/90">
                Foto ini akan dihapus secara permanen dari server penyimpanan Cloudflare R2 dan tidak dapat dipulihkan kembali.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDeleting}
                onClick={() => setItemToDelete(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isDeleting}
                onClick={handleConfirmSingleDelete}
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Ya, Hapus Permanen</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: CONFIRM BATCH PHOTOS DELETE                                     */}
      {/* ========================================================================= */}
      {showBatchDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3 border-b border-white/10 pb-3">
              <div className="h-10 w-10 rounded-md bg-red-500/20 text-red-400 flex items-center justify-center border border-white/15">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-white">
                  Hapus {selectedMediaKeys.length} Foto Terpilih?
                </h3>
                <p className="text-xs text-neutral-400">
                  Pembersihan masal dari Cloudflare R2 Storage
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-md bg-red-950/40 border border-white/15 text-sm text-red-200 space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-red-400">
                <AlertTriangle className="h-4 w-4" />
                <span>Konfirmasi Penghapusan Masal</span>
              </div>
              <p className="text-xs leading-relaxed text-red-200/90">
                Sebanyak <strong className="text-white underline">{selectedMediaKeys.length} foto</strong> yang Anda pilih akan dihapus secara permanen dari Cloudflare R2 Storage. Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDeleting}
                onClick={() => setShowBatchDeleteModal(false)}
              >
                Batal
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isDeleting}
                onClick={handleConfirmBatchDelete}
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Menghapus {selectedMediaKeys.length} Foto...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Ya, Hapus Semua Terpilih</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: CONFIRM ALBUM DELETE                                             */}
      {/* ========================================================================= */}
      {albumToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3 border-b border-white/10 pb-3">
              <div className="h-10 w-10 rounded-md bg-red-500/20 text-red-400 flex items-center justify-center border border-white/15">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-white">
                  Hapus Album Dokumentasi?
                </h3>
                <p className="text-xs text-neutral-400 truncate max-w-[260px]">
                  {albumToDelete.title}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-md bg-red-950/40 border border-white/15 text-sm text-red-200 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-red-400">
                <AlertTriangle className="h-4 w-4" />
                <span>Konfirmasi Hapus Album</span>
              </div>
              <p className="text-xs leading-relaxed text-red-200/90">
                Album ini akan dihapus dari portal galeri. Foto-foto individual tetap aman di storage media Cloudflare R2.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDeleting}
                onClick={() => setAlbumToDelete(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isDeleting}
                onClick={handleConfirmAlbumDelete}
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Ya, Hapus Album</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: EDIT ALBUM DOKUMENTASI                                           */}
      {/* ========================================================================= */}
      {showEditAlbumModal && editingAlbum && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <Badge variant="default">Edit album</Badge>
                <h3 className="font-display font-extrabold text-lg text-white mt-1">
                  Ubah Album Dokumentasi
                </h3>
                <p className="text-sm text-neutral-400 mt-0.5">
                  Perbarui judul, lokasi, waktu kegiatan, deskripsi, atau foto sampul album.
                </p>
              </div>
              <button
                onClick={() => {
                  if (!isEditSubmitting) {
                    setShowEditAlbumModal(false);
                    setEditingAlbum(null);
                  }
                }}
                disabled={isEditSubmitting}
                className="h-8 w-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitEditAlbum} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="edit-title" className="text-sm">
                  Judul Album Kegiatan *
                </Label>
                <Input
                  id="edit-title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="text-sm"
                  required
                />
              </div>

              {/* Kategori Album */}
              <div className="space-y-1.5">
                <Label htmlFor="edit-category" className="text-sm font-semibold text-white">
                  Kategori Album *
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={CATEGORY_PRESETS.includes(editCategory) ? editCategory : "Kustom"}
                    onChange={(e) => {
                      if (e.target.value !== "Kustom") {
                        setEditCategory(e.target.value);
                      }
                    }}
                    className="h-9 rounded-lg border border-white/10 px-2.5 text-sm text-white outline-none cursor-pointer"
                  >
                    {CATEGORY_PRESETS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="Kustom">Kustom / Ketik Sendiri...</option>
                  </select>
                  <Input
                    id="edit-category"
                    placeholder="Ketik kategori..."
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-location" className="text-sm">
                    Lokasi / Destinasi *
                  </Label>
                  <Input
                    id="edit-location"
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    className="text-sm"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-date" className="text-sm">
                    Waktu Kegiatan *
                  </Label>
                  <Input
                    id="edit-date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="text-sm"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-slug" className="text-sm">
                  URL Slug
                </Label>
                <Input
                  id="edit-slug"
                  value={editSlug}
                  onChange={(e) => setEditSlug(e.target.value)}
                  className="text-sm tabular-nums"
                />
              </div>

              {/* Cover Image Uploader Mode */}
              <div className="space-y-2 p-3.5 rounded-md border border-white/10 bg-black/40">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-bold text-white">Foto Sampul Album *</Label>
                  <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-md border border-white/10">
                    <button
                      type="button"
                      onClick={() => setEditCoverMode("upload")}
                      className={`px-2 py-0.5 text-xs rounded font-bold transition-all ${
                        editCoverMode === "upload"
                          ? ""
                          : "text-neutral-400 hover:text-white"
                      }`}
                    >
                      Upload File
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditCoverMode("url")}
                      className={`px-2 py-0.5 text-xs rounded font-bold transition-all ${
                        editCoverMode === "url"
                          ? ""
                          : "text-neutral-400 hover:text-white"
                      }`}
                    >
                      URL Link
                    </button>
                  </div>
                </div>

                {editCoverMode === "upload" ? (
                  <div className="space-y-2">
                    <label className="flex items-center justify-center gap-2 w-full py-3 px-4 bg-white/5 hover:bg-white/10 border border-dashed border-white/15 rounded-lg cursor-pointer transition text-sm text-amber-300">
                      {editCoverUploadLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Mengunggah foto sampul ke Cloudflare R2...</span>
                        </>
                      ) : (
                        <>
                          <UploadCloud className="h-4 w-4" />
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
                    id="editCoverImageUrl"
                    value={editCoverImageUrl}
                    onChange={(e) => setEditCoverImageUrl(e.target.value)}
                    placeholder="https://images.unsplash.com/photo-..."
                    className="text-sm tabular-nums"
                  />
                )}

                {/* Cover Image Thumbnail Preview */}
                {editCoverImageUrl && (
                  <div className="flex items-center gap-3 pt-1">
                    <div className="h-16 w-24 rounded-lg overflow-hidden border border-white/20 shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={editCoverImageUrl}
                        alt="Preview Sampul"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="text-xs text-neutral-400 space-y-0.5 truncate flex-1">
                      <p className="font-bold text-amber-300">Sampul Terpilih</p>
                      <p className="truncate tabular-nums">{editCoverImageUrl}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-description" className="text-sm">
                  Ringkasan / Catatan Ekspedisi *
                </Label>
                <Textarea
                  id="edit-description"
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="text-sm"
                  required
                />
              </div>

              {/* KELOLA & HAPUS FOTO DALAM ALBUM */}
              <div className="space-y-2 pt-3 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm font-bold text-white flex items-center gap-1.5">
                      <ImageIcon className="h-3.5 w-3.5 text-neutral-500" />
                      Foto dalam Album ({editPhotos.length} Foto)
                    </Label>
                    <p className="text-xs text-neutral-400">
                      Arahkan kursor ke foto lalu klik tombol hapus (tempat sampah merah) untuk menghapus foto atau foto rusak dari album ini.
                    </p>
                  </div>
                  {editPhotos.length > 0 && (
                    <span className="text-xs text-amber-400/90 tabular-nums">
                      {editPhotos.length} foto aktif
                    </span>
                  )}
                </div>

                {editPhotos.length === 0 ? (
                  <div className="p-4 rounded-md border border-dashed border-white/15 text-center text-sm text-neutral-400 bg-black/30">
                    Belum ada foto yang tertaut khusus ke album ini.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 max-h-56 overflow-y-auto p-2.5 bg-black/40 rounded-md border border-white/10">
                    {editPhotos.map((photo, idx) => (
                      <div
                        key={idx}
                        className="group relative rounded-lg overflow-hidden border border-white/15 aspect-square flex items-center justify-center transition-all"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.url}
                          alt={photo.caption || `Foto ${idx + 1}`}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src =
                              "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=400&q=80";
                          }}
                        />

                        {/* Top badge index */}
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded text-xs font-bold bg-black/80 text-white border border-white/10">
                          #{idx + 1}
                        </span>

                        {/* Overlay with Delete Button */}
                        <div className="absolute inset-0 bg-black/75 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 p-1 z-10">
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Hapus foto #${idx + 1} ini dari album "${editTitle}"?`)) {
                                setEditPhotos((prev) => prev.filter((_, i) => i !== idx));
                              }
                            }}
                            className="p-1.5 rounded-full bg-red-600 text-white hover:bg-red-500 transition-all transform"
                            title="Hapus foto dari album ini"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                          <span className="text-xs text-red-200 font-semibold text-center leading-tight">
                            Hapus Foto
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="edit-isPublic"
                  checked={editIsPublic}
                  onChange={(e) => setEditIsPublic(e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 text-amber-300 focus:ring-amber-400"
                />
                <Label htmlFor="edit-isPublic" className="text-sm cursor-pointer font-medium text-white">
                  Publikasikan album ke galeri umum website
                </Label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isEditSubmitting}
                  onClick={() => {
                    setShowEditAlbumModal(false);
                    setEditingAlbum(null);
                  }}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={isEditSubmitting || editCoverUploadLoading}
                >
                  {isEditSubmitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Menyimpan Perubahan...</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Simpan Perubahan</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
