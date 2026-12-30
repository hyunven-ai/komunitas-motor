"use client";

import * as React from "react";
import Link from "next/link";
import { PlusCircle, Users, QrCode, Calendar, MapPin, Clock, Search, Pencil, Trash2, X, Upload, Image as ImageIcon, CheckCircle2, AlertCircle, ExternalLink, RefreshCw, Navigation, Shirt, Shield, Plus } from "lucide-react";
import { Badge, Button, Card, CardContent, PageTitle } from "@/components/admin/ui";
import { lastAdminData, loadAdminData, sendAdminChange } from "@/lib/admin-data";
import { Input } from "@/components/ui/input";
import { formatRupiah, formatDate } from "@/lib/utils";
import type { EventItem, ItineraryItem } from "@/features/events/queries";

const CATEGORIES = [
  "Touring Akbar",
  "Sunmori & Morning Ride",
  "Workshop & Edukasi",
  "Anniversary Gathering",
  "Bakti Sosial",
  "Ekspedisi Gunung",
  "Jelajah Pantai",
];

const COMMON_FACILITIES = [
  "Mobil Sweeper & Tim Medis Darurat",
  "Konsumsi & Makan Bersama",
  "Official T-Shirt & Emblem Touring",
  "Sticker Pack & Pin Logam Komunitas",
  "Tiket Masuk Objek Wisata",
  "Dokumentasi Foto & Video Cinematic",
  "Penginapan Hotel (Shared Twin)",
  "Pengawalan & Barisan Safety Officer",
];

const COMMON_GEARS = [
  "Helm Full Face / Modular Standar SNI / DOT",
  "Jaket riding dengan protektor siku & bahu",
  "Sarung tangan kulit / tekstil full finger",
  "Sepatu riding kokoh menutup mata kaki",
  "Surat kendaraan lengkap (STNK & SIM C aktif)",
  "Jas hujan berkualitas (two-piece)",
];

interface FormState {
  id?: string;
  title: string;
  slug: string;
  category: string;
  description: string;
  coverImageUrl: string;
  locationName: string;
  locationAddress: string;
  mapLink: string;
  startTime: string;
  endTime: string;
  hasRegistrationDeadline: boolean;
  registrationDeadline: string;
  capacity: number;
  fee: number;
  status: "draft" | "published" | "cancelled" | "completed";
  itinerary: ItineraryItem[];
  includes: string[];
  mandatoryGears: string[];
}

const INITIAL_FORM: FormState = {
  title: "",
  slug: "",
  category: "Touring Akbar",
  description: "",
  coverImageUrl: "",
  locationName: "",
  locationAddress: "",
  mapLink: "",
  startTime: "",
  endTime: "",
  hasRegistrationDeadline: true,
  registrationDeadline: "",
  capacity: 50,
  fee: 0,
  status: "published",
  itinerary: [
    { time: "06.00 WIB", title: "Kumpul & Briefing Safety", note: "Pengecekan perlengkapan riding, pembagian formasi konvoi, dan doa bersama." },
    { time: "07.00 WIB", title: "Rolling Thunder Start", note: "Konvoi teratur dengan panduan Road Captain dan pengawalan Sweeper." },
    { time: "11.30 WIB", title: "Tiba di Lokasi Tujuan", note: "Makan siang bersama, ramah tamah persaudaraan, dan sesi foto bersama." },
    { time: "15.00 WIB", title: "Perjalanan Kembali", note: "Konvoi pulang atau pelepasan bebas sesuai domisili masing-masing." },
  ],
  includes: [
    "Mobil Sweeper & Tim Medis Darurat",
    "Konsumsi & Makan Bersama",
    "Sticker Pack Komunitas",
    "Dokumentasi Foto & Video Cinematic",
  ],
  mandatoryGears: [
    "Helm Full Face / Modular Standar SNI / DOT",
    "Jaket riding dengan protektor siku & bahu",
    "Sarung tangan kulit / tekstil full finger",
    "Sepatu riding kokoh menutup mata kaki",
    "Surat kendaraan lengkap (STNK & SIM C aktif)",
    "Jas hujan berkualitas (two-piece)",
  ],
};

const DATA_URL = "/api/admin/events";

const EVENT_STATUS: Record<string, { label: string; tone: "success" | "secondary" | "destructive" | "warning" }> = {
  published: { label: "Tayang", tone: "success" },
  completed: { label: "Selesai", tone: "secondary" },
  cancelled: { label: "Dibatalkan", tone: "destructive" },
  draft: { label: "Draf", tone: "warning" },
};

export default function AdminEventsPage() {
  const [events, setEvents] = React.useState<EventItem[]>(() => lastAdminData<EventItem[]>(DATA_URL) ?? []);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);

  // Search & Filters
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedCategory, setSelectedCategory] = React.useState("ALL");
  const [selectedStatus, setSelectedStatus] = React.useState("ALL");

  // Dynamic categories combined from defaults + existing events
  const allAvailableCategories = React.useMemo(() => {
    const set = new Set(CATEGORIES);
    events.forEach((ev) => {
      if (ev.category && ev.category.trim()) {
        set.add(ev.category.trim());
      }
    });
    return Array.from(set);
  }, [events]);

  // Modal State
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [isEditing, setIsEditing] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [formData, setFormData] = React.useState<FormState>(INITIAL_FORM);

  // Custom category input state
  const [isCustomCategory, setIsCustomCategory] = React.useState(false);
  const [customCategoryInput, setCustomCategoryInput] = React.useState("");

  // Optional registration deadline toggle state
  const [hasRegistrationDeadline, setHasRegistrationDeadline] = React.useState(true);

  // Custom facility & gear input state
  const [newFacilityInput, setNewFacilityInput] = React.useState("");
  const [newGearInput, setNewGearInput] = React.useState("");

  // Image Upload State
  const [uploadingImage, setUploadingImage] = React.useState(false);
  const [imagePreview, setImagePreview] = React.useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Delete Confirmation State
  const [deleteEventTarget, setDeleteEventTarget] = React.useState<EventItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  // Toast State
  const [toastMessage, setToastMessage] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // 1. Fetch Events
  const fetchEvents = React.useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const json = await loadAdminData<EventItem[]>(DATA_URL);
      if (json.success && Array.isArray(json.data)) {
        setEvents(json.data);
      } else {
        showToast(json.message || "Gagal memuat event dari server", "error");
      }
    } catch (err) {
      console.error("Gagal mengambil event:", err);
      showToast("Gagal memuat event dari server", "error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  // Helper to convert ISO string to datetime-local input format (YYYY-MM-DDTHH:mm) in Asia/Jakarta (WIB)
  const toDateTimeLocal = (isoString?: string) => {
    if (!isoString) return "";
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return "";
      const formatter = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      return formatter.format(d).replace(" ", "T");
    } catch {
      return "";
    }
  };

  // Helper to convert datetime-local input string (YYYY-MM-DDTHH:mm) to ISO string in Asia/Jakarta (WIB, +07:00)
  const toWibIsoString = (val?: string) => {
    if (!val) return "";
    try {
      if (val.includes("Z") || val.includes("+") || val.lastIndexOf("-") > 7) {
        return new Date(val).toISOString();
      }
      const [datePart, timePart] = val.split("T");
      if (datePart && timePart) {
        const timeSegments = timePart.split(":");
        const hh = (timeSegments[0] || "00").padStart(2, "0");
        const mm = (timeSegments[1] || "00").padStart(2, "0");
        const ss = (timeSegments[2] || "00").padStart(2, "0");
        return new Date(`${datePart}T${hh}:${mm}:${ss}+07:00`).toISOString();
      }
      return new Date(val).toISOString();
    } catch {
      return new Date(val).toISOString();
    }
  };

  // Helper to slugify title
  const slugify = (text: string) => {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    setIsEditing(false);
    setFormError(null);
    setImagePreview(null);
    setShowUrlInput(false);
    setNewFacilityInput("");
    setNewGearInput("");
    setIsCustomCategory(false);
    setCustomCategoryInput("");
    setHasRegistrationDeadline(true);

    const now = new Date();
    const start = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    start.setHours(6, 0, 0, 0);
    const end = new Date(start.getTime() + 2 * 24 * 60 * 60 * 1000);
    end.setHours(18, 0, 0, 0);
    const deadline = new Date(start.getTime() - 3 * 24 * 60 * 60 * 1000);
    deadline.setHours(23, 59, 0, 0);

    setFormData({
      ...INITIAL_FORM,
      hasRegistrationDeadline: true,
      startTime: toDateTimeLocal(start.toISOString()),
      endTime: toDateTimeLocal(end.toISOString()),
      registrationDeadline: toDateTimeLocal(deadline.toISOString()),
    });
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (event: EventItem) => {
    setIsEditing(true);
    setFormError(null);
    setImagePreview(event.cover_image_url || null);
    setShowUrlInput(false);
    setNewFacilityInput("");
    setNewGearInput("");

    const isCustom = Boolean(event.category && !CATEGORIES.includes(event.category));
    setIsCustomCategory(isCustom);
    setCustomCategoryInput(event.category || "");

    const deadlineActive = event.has_registration_deadline !== false;
    setHasRegistrationDeadline(deadlineActive);

    setFormData({
      id: event.id,
      title: event.title,
      slug: event.slug,
      category: event.category || "Touring Akbar",
      description: event.description,
      coverImageUrl: event.cover_image_url || "",
      locationName: event.location_name,
      locationAddress: event.location_address || "",
      mapLink: event.map_link || "",
      startTime: toDateTimeLocal(event.start_time),
      endTime: toDateTimeLocal(event.end_time),
      hasRegistrationDeadline: deadlineActive,
      registrationDeadline: toDateTimeLocal(event.registration_deadline),
      capacity: event.capacity,
      fee: event.fee,
      status: event.status,
      itinerary: event.itinerary && event.itinerary.length > 0 ? event.itinerary : INITIAL_FORM.itinerary,
      includes: event.includes && event.includes.length > 0 ? event.includes : INITIAL_FORM.includes,
      mandatoryGears: event.mandatoryGears && event.mandatoryGears.length > 0 ? event.mandatoryGears : INITIAL_FORM.mandatoryGears,
    });
    setIsModalOpen(true);
  };

  // Handle Itinerary Row Changes
  const handleItineraryChange = (index: number, field: keyof ItineraryItem, value: string) => {
    setFormData((prev) => {
      const updated = [...prev.itinerary];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, itinerary: updated };
    });
  };

  const handleAddItineraryRow = () => {
    setFormData((prev) => ({
      ...prev,
      itinerary: [
        ...prev.itinerary,
        { time: "12.00 WIB", title: "Agenda Baru", note: "Keterangan agenda..." },
      ],
    }));
  };

  const handleRemoveItineraryRow = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      itinerary: prev.itinerary.filter((_, i) => i !== index),
    }));
  };

  // Itinerary Templates
  const applySunmoriTemplate = () => {
    setFormData((prev) => ({
      ...prev,
      itinerary: [
        { time: "05.30 WIB", title: "Kumpul & Briefing di Titik Start", note: "Pengecekan kelengkapan motor, briefing rute, dan pembagian formasi konvoi." },
        { time: "06.15 WIB", title: "Rolling Thunder Menuju Titik Tujuan", note: "Konvoi santai menikmati aspal pagi hari dengan pengawalan Road Captain." },
        { time: "09.00 WIB", title: "Tiba di Objek Tujuan / Rest Area", note: "Ngopi pagi bersama, ramah tamah antar member, dan sesi foto dokumentasi." },
        { time: "11.30 WIB", title: "Selesai & Konvoi Perjalanan Pulang", note: "Persiapan konvoi balik atau pelepasan bebas sesuai rute domisili masing-masing." },
      ],
    }));
    showToast("Template Sunmori berhasil diterapkan ke jadwal!");
  };

  const applyTouringTemplate = () => {
    setFormData((prev) => ({
      ...prev,
      itinerary: [
        { time: "Hari 1 - 05.30 WIB", title: "Start Basecamp & Etape 1", note: "Briefing safety riding, pembagian regu konvoi, dan start rolling thunder." },
        { time: "Hari 1 - 16.00 WIB", title: "Tiba di Kota Tujuan & Check-in", note: "Check-in penginapan, istirahat, dan makan malam persaudaraan." },
        { time: "Hari 2 - 08.00 WIB", title: "Etape 2: Jelajah Wisata & Baksos", note: "Menyusuri rute panorama alam dan penyerahan santunan bakti sosial." },
        { time: "Hari 2 - 19.00 WIB", title: "Gala Dinner & Api Unggun", note: "Malam ramah tamah persaudaraan, penyerahan pin plakat, dan games." },
        { time: "Hari 3 - 09.00 WIB", title: "Perjalanan Kembali", note: "Pelepasan konvoi pulang menuju domisili masing-masing." },
      ],
    }));
    showToast("Template Touring Multi-Hari berhasil diterapkan ke jadwal!");
  };

  // Handle Facilities (Includes)
  const handleAddFacility = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (formData.includes.includes(trimmed)) return;
    setFormData((prev) => ({ ...prev, includes: [...prev.includes, trimmed] }));
    setNewFacilityInput("");
  };

  const handleRemoveFacility = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      includes: prev.includes.filter((_, i) => i !== index),
    }));
  };

  // Handle Safety Gears
  const handleAddGear = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (formData.mandatoryGears.includes(trimmed)) return;
    setFormData((prev) => ({ ...prev, mandatoryGears: [...prev.mandatoryGears, trimmed] }));
    setNewGearInput("");
  };

  const handleRemoveGear = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      mandatoryGears: prev.mandatoryGears.filter((_, i) => i !== index),
    }));
  };

  // Handle Image File Selection & Upload
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const localUrl = URL.createObjectURL(file);
    setImagePreview(localUrl);
    setUploadingImage(true);
    setFormError(null);

    try {
      const uploadFormData = new FormData();
      uploadFormData.append("file", file);
      uploadFormData.append("folder", "events");

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: uploadFormData,
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal mengunggah foto ke storage");
      }

      const uploadedUrl = json.data?.url || localUrl;
      setFormData((prev) => ({ ...prev, coverImageUrl: uploadedUrl }));
      setImagePreview(uploadedUrl);
      showToast("Foto utama event berhasil diunggah!");
    } catch (err: unknown) {
      console.error("Upload error:", err);
      const msg = err instanceof Error ? err.message : "Gagal mengunggah foto.";
      setFormError(msg);
      showToast(msg, "error");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveImage = () => {
    setImagePreview(null);
    setFormData((prev) => ({ ...prev, coverImageUrl: "" }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Handle Form Submit
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.title.trim() || formData.title.length < 5) {
      setFormError("Judul event minimal 5 karakter.");
      return;
    }
    if (!formData.slug.trim()) {
      setFormError("Slug event wajib diisi.");
      return;
    }
    if (!formData.category.trim()) {
      setFormError("Kategori kegiatan wajib diisi atau dipilih.");
      return;
    }
    if (!formData.locationName.trim()) {
      setFormError("Nama lokasi titik kumpul wajib diisi.");
      return;
    }
    if (!formData.startTime || !formData.endTime) {
      setFormError("Waktu mulai dan waktu selesai event wajib ditentukan.");
      return;
    }
    if (hasRegistrationDeadline && !formData.registrationDeadline) {
      setFormError("Batas registrasi aktif, silakan tentukan tanggal dan jam batas akhir pendaftaran.");
      return;
    }
    const startIso = toWibIsoString(formData.startTime);
    const endIso = toWibIsoString(formData.endTime);
    const deadlineIso = hasRegistrationDeadline && formData.registrationDeadline
      ? toWibIsoString(formData.registrationDeadline)
      : endIso;

    if (new Date(startIso) >= new Date(endIso)) {
      setFormError("Waktu selesai event harus lebih lama daripada waktu mulai.");
      return;
    }
    if (hasRegistrationDeadline && new Date(deadlineIso) > new Date(endIso)) {
      setFormError("Batas registrasi tidak boleh melebihi waktu selesai kegiatan.");
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        id: formData.id,
        title: formData.title,
        slug: formData.slug,
        category: formData.category.trim(),
        description: formData.description || `Kegiatan resmi ${formData.title}`,
        coverImageUrl: formData.coverImageUrl || null,
        locationName: formData.locationName,
        locationAddress: formData.locationAddress || null,
        mapLink: formData.mapLink || null,
        startTime: startIso,
        endTime: endIso,
        hasRegistrationDeadline,
        registrationDeadline: deadlineIso,
        capacity: Number(formData.capacity) || 50,
        fee: Number(formData.fee) || 0,
        status: formData.status,
        itinerary: formData.itinerary,
        includes: formData.includes,
        mandatoryGears: formData.mandatoryGears,
      };

      const method = isEditing ? "PUT" : "POST";
      const res = await sendAdminChange("/api/admin/events", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal menyimpan event");
      }

      showToast(
        isEditing
          ? "Event berhasil diperbarui beserta jadwal & fasilitas!"
          : "Event baru berhasil diterbitkan dan siap diakses publik!"
      );
      setIsModalOpen(false);
      await fetchEvents();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      setFormError(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Delete Event
  const handleDeleteConfirm = async () => {
    if (!deleteEventTarget) return;
    setDeleting(true);

    try {
      const res = await sendAdminChange(`/api/admin/events?id=${deleteEventTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal menghapus event");
      }

      showToast(`Event "${deleteEventTarget.title}" berhasil dihapus.`);
      setDeleteEventTarget(null);
      await fetchEvents();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal menghapus event";
      showToast(msg, "error");
    } finally {
      setDeleting(false);
    }
  };

  // Filtered Events
  const filteredEvents = React.useMemo(() => {
    return events.filter((ev) => {
      const matchSearch =
        searchQuery === "" ||
        ev.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ev.location_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ev.description.toLowerCase().includes(searchQuery.toLowerCase());

      const matchCat =
        selectedCategory === "ALL" || ev.category === selectedCategory;

      const matchStatus =
        selectedStatus === "ALL" || ev.status === selectedStatus;

      return matchSearch && matchCat && matchStatus;
    });
  }, [events, searchQuery, selectedCategory, selectedStatus]);

  // Aggregate Stats
  const totalEvents = events.length;
  const activeEvents = events.filter((e) => e.status === "published").length;
  const totalCapacity = events.reduce((sum, e) => sum + e.capacity, 0);
  const totalRegistered = events.reduce((sum, e) => sum + e.registeredCount, 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-md border transition-all duration-300 animate-in fade-in slide-in-from-bottom-5 ${
            toastMessage.type === "success"
              ? "bg-emerald-950/90 text-emerald-200 border-white/15"
              : "bg-red-950/90 text-red-200 border-white/15"
          }`}
        >
          {toastMessage.type === "success" ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="h-5 w-5 text-red-400 shrink-0" />
          )}
          <span className="text-sm font-medium">{toastMessage.text}</span>
        </div>
      )}

      {/* HEADER SECTION */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <PageTitle title="Manajemen event">Terbitkan agenda, atur kuota dan rundown, lalu pantau pendaftaran dan presensi.</PageTitle>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            size="sm"
            variant="outline"
            onClick={() => fetchEvents(true)}
            disabled={refreshing}
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${refreshing ? "animate-spin text-white" : ""}`} />
            <span>Sinkron</span>
          </Button>

          <Button
            size="sm"
            variant="default"
            onClick={handleOpenCreate}
          >
            <PlusCircle className="h-4 w-4" />
            <span>Buat Event Baru</span>
          </Button>
        </div>
      </div>

      {/* METRIC OVERVIEW CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="border-white/10">
          <CardContent className="p-4 sm:p-5">
            <span className="text-xs tabular-nums text-neutral-400 block">Total Event</span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl sm:text-3xl font-display font-bold text-white">{totalEvents}</span>
              <Calendar className="h-5 w-5 text-neutral-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-white/10">
          <CardContent className="p-4 sm:p-5">
            <span className="text-xs tabular-nums text-neutral-400 block">Event Aktif</span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl sm:text-3xl font-display font-bold text-white">{activeEvents}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-white/10">
          <CardContent className="p-4 sm:p-5">
            <span className="text-xs tabular-nums text-neutral-400 block">Akumulasi Kuota</span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl sm:text-3xl font-display font-bold text-white">{totalCapacity} <span className="text-sm text-neutral-400 font-sans font-normal">rider</span></span>
              <Users className="h-5 w-5 text-neutral-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-white/10">
          <CardContent className="p-4 sm:p-5">
            <span className="text-xs tabular-nums text-neutral-400 block">Peserta Terdaftar</span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl sm:text-3xl font-display font-bold text-white">{totalRegistered}</span>
              <span className="text-sm tabular-nums text-white">
                {totalCapacity > 0 ? `${Math.round((totalRegistered / totalCapacity) * 100)}%` : "0%"}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 py-3 border-t border-white/10">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari event berdasarkan judul, lokasi, atau deskripsi..."
            className="pl-9 border-white/10 text-sm text-white placeholder:text-bone-muted/60"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Filter Kategori Event"
            className="h-9 px-3 text-sm border border-white/10 rounded-md text-white focus:outline-none"
          >
            <option value="ALL">Semua Kategori</option>
            {allAvailableCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            aria-label="Filter Status Event"
            className="h-9 px-3 text-sm border border-white/10 rounded-md text-white focus:outline-none"
          >
            <option value="ALL">Semua Status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          {(searchQuery || selectedCategory !== "ALL" || selectedStatus !== "ALL") && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("ALL");
                setSelectedStatus("ALL");
              }}
            >
              Reset Filter
            </Button>
          )}
        </div>
      </div>

      {/* EVENT LIST */}
      {loading && events.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
          <RefreshCw className="h-8 w-8 text-neutral-500 animate-spin" />
          <p className="text-sm text-neutral-400">Memuat data agenda touring...</p>
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="border border-dashed border-white/15 rounded-md p-12 text-center space-y-3">
          <Calendar className="h-10 w-10 text-neutral-400 mx-auto" />
          <h3 className="text-base font-display font-bold text-white">Tidak Ada Event Ditemukan</h3>
          <p className="text-sm text-neutral-400 max-w-sm mx-auto">
            Tidak ada event yang sesuai dengan pencarian atau filter yang dipilih. Silakan atur filter atau buat event baru.
          </p>
          <Button
            size="sm"
            onClick={handleOpenCreate}
            className="mt-2"
          >
            <PlusCircle className="h-4 w-4 mr-1.5" />
            <span>Buat Event Pertama</span>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {filteredEvents.map((event) => {
            const fillPercentage = Math.min(
              100,
              Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100)
            );

            return (
              <Card
                key={event.id}
                className="border-white/10 transition-all duration-300 overflow-hidden group"
              >
                <div className="flex flex-col md:flex-row">
                  {/* FEATURED IMAGE BANNER / THUMBNAIL */}
                  <div className="relative w-full md:w-72 lg:w-80 h-52 md:h-auto shrink-0 overflow-hidden">
                    {event.cover_image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={event.cover_image_url}
                        alt={event.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-neutral-400">
                        <ImageIcon className="h-12 w-12 mb-2 stroke-[1.5]" />
                        <span className="text-xs tabular-nums">Belum ada foto</span>
                      </div>
                    )}

                    </div>

                  {/* EVENT DETAILS CONTENT */}
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <Badge variant={EVENT_STATUS[event.status]?.tone ?? "secondary"}>
                            {EVENT_STATUS[event.status]?.label ?? event.status}
                          </Badge>
                          <span className="text-sm text-neutral-400">{event.category || "Touring Akbar"}</span>
                          <span className="text-sm text-neutral-400">
                            {event.fee > 0 ? formatRupiah(event.fee) : "Gratis"}
                          </span>
                          <span className={`text-sm tabular-nums ${fillPercentage >= 100 ? "text-amber-300" : "text-neutral-400"}`}>
                            {event.registeredCount} dari {event.capacity} tempat terisi
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/events/${event.slug}`}
                            target="_blank"
                            className="text-sm text-neutral-400 hover:text-white transition-colors inline-flex items-center gap-1"
                          >
                            <span>Lihat Publik</span>
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>

                      <h3 className="text-xl sm:text-2xl font-display font-bold text-white leading-snug group-hover:text-white transition-colors">
                        {event.title}
                      </h3>

                      <p className="text-sm text-neutral-400 line-clamp-2 leading-relaxed">
                        {event.description}
                      </p>

                      {/* INFO CHIPS */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-neutral-400 pt-2 border-t border-white/5 tabular-nums">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                          <span className="truncate">
                            {formatDate(event.start_time)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <MapPin className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                          <span className="truncate" title={event.location_address || event.location_name}>
                            {event.location_name}
                          </span>
                        </div>
                      </div>

                      {/* HIGHLIGHT: JADWAL & FASILITAS BADGES */}
                      <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-neutral-400 tabular-nums">
                        <span className="flex items-center gap-1 text-white">
                          <Navigation className="h-3 w-3" />
                          {event.itinerary?.length || 0} Etape Jadwal
                        </span>
                        <span className="text-white/20">&bull;</span>
                        <span className="flex items-center gap-1">
                          <Shirt className="h-3 w-3" />
                          {event.includes?.length || 0} Paket Fasilitas
                        </span>
                        <span className="text-white/20">&bull;</span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3 text-neutral-500" />
                          {event.has_registration_deadline === false ? (
                            <span >Tanpa batas pendaftaran</span>
                          ) : (
                            <span>Batas: {formatDate(event.registration_deadline)}</span>
                          )}
                        </span>
                      </div>

                      {/* CAPACITY PROGRESS BAR */}
                      <div className="pt-2">
                        <div className="h-1 w-full overflow-hidden bg-white/10">
                          <div
                            className={fillPercentage >= 100 ? "h-1 bg-amber-300" : "h-1 bg-white"}
                            style={{ width: `${fillPercentage}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* ACTION BUTTONS */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/admin/events/${event.id}/registrations`}>
                          <Button variant="outline" size="sm">
                            <Users className="h-3.5 w-3.5 text-neutral-500" />
                            <span>Daftar Peserta ({event.registeredCount})</span>
                          </Button>
                        </Link>

                        <Link href={`/admin/events/${event.id}/attendance`}>
                          <Button
                            variant="outline"
                            size="sm"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            <span>Presensi QR</span>
                          </Button>
                        </Link>
                      </div>

                      <div className="flex items-center gap-1.5 ml-auto">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(event)}
                          title="Edit Event, Jadwal & Fasilitas"
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1" />
                          <span>Edit</span>
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteEventTarget(event)}
                          title="Hapus Event"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: BUAT EVENT BARU / EDIT EVENT                      */}
      {/* ======================================================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] ">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <div>
                <Badge variant="default">
                  {isEditing ? "EDIT DATA EVENT" : "FORM EVENT BARU"}
                </Badge>
                <h2 className="text-2xl font-display font-bold text-white mt-1">
                  {isEditing ? "Edit Informasi Event Touring" : "Publikasi Event Touring Baru"}
                </h2>
                <p className="text-sm text-neutral-400 mt-0.5">
                  Lengkapi data kegiatan, foto featured image, rundown rute, fasilitas paket, dan safety gear wajib.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-neutral-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitForm} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {formError && (
                <div className="p-3.5 rounded-lg bg-red-950/60 border border-white/15 text-red-200 text-sm flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                  <span>{formError}</span>
                </div>
              )}

              {/* 1. FEATURED IMAGE */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm tabular-nums font-bold text-white flex items-center gap-1.5">
                    <ImageIcon className="h-4 w-4" />
                    <span>Featured Image (Foto Utama Event)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowUrlInput(!showUrlInput)}
                    className="text-xs text-neutral-400 hover:text-white underline tabular-nums"
                  >
                    {showUrlInput ? "Gunakan Upload File" : "Atau Masukkan URL Gambar"}
                  </button>
                </div>

                {imagePreview ? (
                  <div className="relative aspect-[16/9] w-full rounded-md overflow-hidden border-2 border-white/15 group">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imagePreview}
                      alt="Preview Foto Event"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload className="h-3.5 w-3.5 text-neutral-500" />
                        Ganti Foto
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={handleRemoveImage}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus Foto
                      </Button>
                    </div>

                    <div className="absolute bottom-3 left-3 bg-black/80 px-2.5 py-1 rounded text-xs tabular-nums text-emerald-400 border border-white/15 flex items-center gap-1.5">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Featured Image Siap Digunakan</span>
                    </div>
                  </div>
                ) : (
                  <div>
                    {!showUrlInput ? (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className={`border-2 border-dashed rounded-md p-8 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-2 ${
                          uploadingImage
                            ? "border-white/15"
                            : "border-white/20 hover:bg-white/[0.02]"
                        }`}
                      >
                        {uploadingImage ? (
                          <>
                            <RefreshCw className="h-8 w-8 text-neutral-500 animate-spin" />
                            <p className="text-sm font-medium text-white">Mengunggah foto ke Cloudflare R2...</p>
                            <span className="text-xs text-neutral-400">Harap tunggu beberapa detik</span>
                          </>
                        ) : (
                          <>
                            <div className="w-12 h-12 rounded-full flex items-center justify-center text-white mb-1">
                              <Upload className="h-6 w-6" />
                            </div>
                            <p className="text-sm font-semibold text-white">
                              Klik untuk memilih 1 Foto Utama Event
                            </p>
                            <p className="text-sm text-neutral-400 max-w-sm">
                              Format: JPG, PNG, WEBP, atau AVIF (Maks. 10MB). Foto akan tersimpan di Cloudflare R2 Storage.
                            </p>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <Input
                          type="url"
                          placeholder="https://example.com/foto-touring.jpg"
                          value={formData.coverImageUrl}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormData((prev) => ({ ...prev, coverImageUrl: val }));
                            setImagePreview(val || null);
                          }}
                          className="border-white/10 text-sm text-white"
                        />
                        <span className="text-xs text-neutral-400 block">
                          Masukkan URL gambar publik langsung (CDN / Unsplash / Storage).
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                  onChange={handleImageFileChange}
                  className="hidden"
                />
              </div>

              {/* 2. INFORMASI UTAMA */}
              <div className="space-y-4 pt-3 border-t border-white/10">
                <span className="text-sm tabular-nums font-bold text-white block">
                  Informasi Utama Event
                </span>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-sm font-medium text-white">
                      Judul Event <span className="text-red-400">*</span>
                    </label>
                    <Input
                      required
                      value={formData.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormData((prev) => ({
                          ...prev,
                          title: val,
                          slug: isEditing ? prev.slug : slugify(val),
                        }));
                      }}
                      placeholder="Contoh: Touring Jalur Selatan Jawa: Pangandaran - Yogyakarta"
                      className="border-white/10 text-sm text-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-white">
                      Slug URL <span className="text-red-400">*</span>
                    </label>
                    <Input
                      required
                      value={formData.slug}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, slug: slugify(e.target.value) }))
                      }
                      placeholder="touring-jalur-selatan-2026"
                      className="border-white/10 text-sm tabular-nums text-white"
                    />
                    <span className="text-xs text-neutral-400">
                      Akan diakses melalui /events/{formData.slug || "slug-event"}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-white">
                        Kategori Kegiatan <span className="text-red-400">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const nextState = !isCustomCategory;
                          setIsCustomCategory(nextState);
                          if (nextState) {
                            setCustomCategoryInput(formData.category);
                          } else if (allAvailableCategories.length > 0) {
                            const fallbackCat = allAvailableCategories.includes(formData.category)
                              ? formData.category
                              : allAvailableCategories[0];
                            setFormData((prev) => ({ ...prev, category: fallbackCat }));
                          }
                        }}
                        className="text-xs text-white hover:underline tabular-nums"
                      >
                        {isCustomCategory ? "Pilih dari Kategori Tersedia" : "+ Kategori Kustom Baru"}
                      </button>
                    </div>

                    {!isCustomCategory ? (
                      <select
                        value={formData.category}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "__CUSTOM__") {
                            setIsCustomCategory(true);
                            setCustomCategoryInput("");
                            setFormData((prev) => ({ ...prev, category: "" }));
                          } else {
                            setFormData((prev) => ({ ...prev, category: val }));
                          }
                        }}
                        className="w-full h-9 px-3 text-sm border border-white/10 rounded-md text-white focus:outline-none"
                      >
                        {allAvailableCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                        <option value="__CUSTOM__" className="text-white font-bold">
                          + Tambah Kategori Kustom...
                        </option>
                      </select>
                    ) : (
                      <div className="space-y-1">
                        <Input
                          required
                          value={customCategoryInput}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCustomCategoryInput(val);
                            setFormData((prev) => ({ ...prev, category: val }));
                          }}
                          placeholder="Ketik nama kategori kustom (contoh: Night Ride / Rolling Thunder)"
                          className="border-white/15 text-sm text-white"
                        />
                        <span className="text-xs text-neutral-400 block">
                          Kategori kustom akan otomatis tersimpan dan tersedia pada filter event.
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* 3. LOKASI & TITIK KUMPUL */}
              <div className="space-y-4 pt-3 border-t border-white/10">
                <span className="text-sm tabular-nums font-bold text-white block">
                  Lokasi & Titik Kumpul
                </span>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-white">
                      Nama Titik Kumpul / Lokasi <span className="text-red-400">*</span>
                    </label>
                    <Input
                      required
                      value={formData.locationName}
                      onChange={(e) => setFormData((prev) => ({ ...prev, locationName: e.target.value }))}
                      placeholder="Contoh: Basecamp Puncak, Bogor"
                      className="border-white/10 text-sm text-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-white">
                      Link Google Maps (Opsional)
                    </label>
                    <Input
                      type="url"
                      value={formData.mapLink}
                      onChange={(e) => setFormData((prev) => ({ ...prev, mapLink: e.target.value }))}
                      placeholder="https://maps.google.com/?q=..."
                      className="border-white/10 text-sm text-white"
                    />
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-sm font-medium text-white">
                      Alamat Lengkap / Catatan Titik Kumpul
                    </label>
                    <Input
                      value={formData.locationAddress}
                      onChange={(e) => setFormData((prev) => ({ ...prev, locationAddress: e.target.value }))}
                      placeholder="Jl. Raya Puncak KM 77, Cisarua, Bogor (Kumpul 05.00 WIB)"
                      className="border-white/10 text-sm text-white"
                    />
                  </div>
                </div>
              </div>

              {/* 4. WAKTU & JADWAL */}
              <div className="space-y-4 pt-3 border-t border-white/10">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-sm tabular-nums font-bold text-white block">
                    Waktu & Batas Pendaftaran
                  </span>

                  {/* Toggle Aktifkan Batas Registrasi */}
                  <label className="flex items-center gap-2 cursor-pointer select-none px-2.5 py-1 rounded border border-white/10 transition-colors">
                    <input
                      type="checkbox"
                      checked={hasRegistrationDeadline}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setHasRegistrationDeadline(checked);
                        if (checked && !formData.registrationDeadline) {
                          try {
                            const start = formData.startTime ? new Date(formData.startTime) : new Date();
                            const dl = new Date(start.getTime() - 2 * 24 * 60 * 60 * 1000);
                            dl.setHours(23, 59, 0, 0);
                            setFormData((prev) => ({
                              ...prev,
                              registrationDeadline: toDateTimeLocal(dl.toISOString()),
                            }));
                          } catch {}
                        }
                      }}
                      className="h-3.5 w-3.5 rounded border-white/20 accent-red-600 cursor-pointer"
                    />
                    <span className="text-xs font-medium text-white flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-neutral-500" />
                      <span>Aktifkan Batas Waktu Registrasi</span>
                    </span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-white">
                      Waktu Mulai <span className="text-red-400">*</span>
                    </label>
                    <Input
                      type="datetime-local"
                      required
                      value={formData.startTime}
                      onChange={(e) => setFormData((prev) => ({ ...prev, startTime: e.target.value }))}
                      className="border-white/10 text-sm tabular-nums text-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-white">
                      Waktu Selesai <span className="text-red-400">*</span>
                    </label>
                    <Input
                      type="datetime-local"
                      required
                      value={formData.endTime}
                      onChange={(e) => setFormData((prev) => ({ ...prev, endTime: e.target.value }))}
                      className="border-white/10 text-sm tabular-nums text-white"
                    />
                  </div>

                  {hasRegistrationDeadline ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-white">
                          Batas Registrasi <span className="text-red-400">*</span>
                        </label>
                        <span className="text-xs text-red-400 tabular-nums font-semibold">Aktif</span>
                      </div>
                      <Input
                        type="datetime-local"
                        required
                        value={formData.registrationDeadline}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, registrationDeadline: e.target.value }))
                        }
                        className="border-white/15 text-sm tabular-nums text-white"
                      />
                      <span className="text-xs text-neutral-400 block">
                        Pendaftaran ditutup otomatis pada tanggal & jam ini.
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-white">
                          Batas Registrasi
                        </label>
                        <span className="text-xs text-emerald-400 tabular-nums font-bold">Nonaktif (Opsional)</span>
                      </div>
                      <div className="h-9 px-3 rounded-md bg-white/[0.03] border border-dashed border-white/15 flex items-center text-xs text-emerald-400 tabular-nums">
                        <span>Terbuka hingga hari-H</span>
                      </div>
                      <span className="text-xs text-neutral-400 block">
                        Centang opsi di atas bila ingin menetapkan batas waktu akhir pendaftaran.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* 5. KAPASITAS, BIAYA & STATUS */}
              <div className="space-y-4 pt-3 border-t border-white/10">
                <span className="text-sm tabular-nums font-bold text-white block">
                  Kapasitas, Biaya & Status Publikasi
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-white">
                      Kapasitas Kuota (Rider) <span className="text-red-400">*</span>
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={1000}
                      required
                      value={formData.capacity}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, capacity: parseInt(e.target.value) || 0 }))
                      }
                      className="border-white/10 text-sm tabular-nums text-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-white">
                      Biaya Pendaftaran (Rp)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      step={5000}
                      value={formData.fee}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, fee: parseInt(e.target.value) || 0 }))
                      }
                      className="border-white/10 text-sm tabular-nums text-white"
                    />
                    <span className="text-xs text-neutral-400 tabular-nums">
                      {formData.fee > 0 ? formatRupiah(formData.fee) : "0 = Gratis (Khusus Member)"}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-white">
                      Status Publikasi <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          status: e.target.value as FormState["status"],
                        }))
                      }
                      className="w-full h-9 px-3 text-sm border border-white/10 rounded-md text-white focus:outline-none"
                    >
                      <option value="published">Published (Tayang Publik)</option>
                      <option value="draft">Draft (Disimpan Internal)</option>
                      <option value="completed">Completed (Selesai)</option>
                      <option value="cancelled">Cancelled (Dibatalkan)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 6. DESKRIPSI EVENT */}
              <div className="space-y-1.5 pt-3 border-t border-white/10">
                <label className="text-sm font-medium text-white">
                  Deskripsi Lengkap Event
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Deskripsikan agenda kegiatan, latar belakang, dan tujuan ekspedisi..."
                  className="w-full py-3 border-t border-white/10 text-sm text-white focus:outline-none resize-y"
                />
              </div>

              {/* 7. JADWAL & RUNDOWN EKSPEDISI (ITINERARY) */}
              <div className="space-y-4 pt-4 border-t border-white/10">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <label className="text-sm tabular-nums font-bold text-white flex items-center gap-1.5">
                      <Navigation className="h-4 w-4" />
                      <span>Jadwal & Rundown Ekspedisi (Itinerary)</span>
                    </label>
                    <p className="text-xs text-neutral-400">
                      Rincian jam, agenda, dan catatan penting per etape konvoi.
                    </p>
                  </div>

                  {/* Preset Template Buttons */}
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={applySunmoriTemplate}
                    >
                      Template Sunmori
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={applyTouringTemplate}
                    >
                      Template Touring 3 Hari
                    </Button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {formData.itinerary.map((step, idx) => (
                    <div
                      key={idx}
                      className="py-3 border-t border-white/10 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs tabular-nums text-white font-bold">
                          Etape #{idx + 1}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveItineraryRow(idx)}
                          className="w-6"
                          title="Hapus Etape"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="text-xs text-neutral-400 block mb-1">
                            Waktu / Jam
                          </label>
                          <Input
                            value={step.time}
                            onChange={(e) => handleItineraryChange(idx, "time", e.target.value)}
                            placeholder="Contoh: 05.30 WIB"
                            className="h-8 text-sm border-white/10 tabular-nums text-white"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="text-xs text-neutral-400 block mb-1">
                            Judul Agenda / Titik Singgah
                          </label>
                          <Input
                            value={step.title}
                            onChange={(e) => handleItineraryChange(idx, "title", e.target.value)}
                            placeholder="Contoh: Start Basecamp & Briefing Safety"
                            className="h-8 text-sm border-white/10 font-medium text-white"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label className="text-xs text-neutral-400 block mb-1">
                            Catatan / Keterangan Etape
                          </label>
                          <Input
                            value={step.note}
                            onChange={(e) => handleItineraryChange(idx, "note", e.target.value)}
                            placeholder="Contoh: Briefing rute, doa bersama, dan pembagian formasi konvoi..."
                            className="h-8 text-sm border-white/10 text-neutral-400"
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddItineraryRow}
                    className="w-full"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    <span>Tambah Etape / Jadwal Rundown</span>
                  </Button>
                </div>
              </div>

              {/* 8. FASILITAS & PAKET PESERTA */}
              <div className="space-y-3 pt-4 border-t border-white/10">
                <div>
                  <label className="text-sm tabular-nums font-bold text-white flex items-center gap-1.5">
                    <Shirt className="h-4 w-4" />
                    <span>Fasilitas & Paket Peserta</span>
                  </label>
                  <p className="text-xs text-neutral-400">
                    Fasilitas yang diperoleh member saat mengikuti kegiatan ini.
                  </p>
                </div>

                {/* CURRENT FACILITIES TAGS */}
                <div className="flex flex-wrap gap-2 min-h-10 py-3 border-t border-white/10">
                  {formData.includes.length === 0 ? (
                    <span className="text-sm text-neutral-400 italic">Belum ada fasilitas ditambahkan.</span>
                  ) : (
                    formData.includes.map((item, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 text-sm bg-emerald-950/60 border border-white/15 text-emerald-300 px-2.5 py-1 rounded-lg"
                      >
                        <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
                        <span>{item}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveFacility(idx)}
                          className="hover:text-red-300 ml-1"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>

                {/* ADD CUSTOM FACILITY INPUT */}
                <div className="flex gap-2">
                  <Input
                    value={newFacilityInput}
                    onChange={(e) => setNewFacilityInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddFacility(newFacilityInput);
                      }
                    }}
                    placeholder="Ketik fasilitas baru (contoh: Makan Siang Pesisir Pantai)..."
                    className="h-8 text-sm border-white/10 text-white"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleAddFacility(newFacilityInput)}
                    className="shrink-0"
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    <span>Tambah</span>
                  </Button>
                </div>

                {/* QUICK PRESET CHIPS */}
                <div className="space-y-1">
                  <span className="text-xs tabular-nums text-neutral-400 block">Klik untuk menambahkan fasilitas populer:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {COMMON_FACILITIES.map((fac) => (
                      <button
                        key={fac}
                        type="button"
                        onClick={() => handleAddFacility(fac)}
                        disabled={formData.includes.includes(fac)}
                        className="text-xs px-2 py-0.5 rounded border border-white/10 text-neutral-400 hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors"
                      >
                        + {fac}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 9. STANDAR PERLENGKAPAN WAJIB (SAFETY GEAR) */}
              <div className="space-y-3 pt-4 border-t border-white/10">
                <div>
                  <label className="text-sm tabular-nums font-bold text-white flex items-center gap-1.5">
                    <Shield className="h-4 w-4" />
                    <span>Standar Perlengkapan Wajib (Safety Gear)</span>
                  </label>
                  <p className="text-xs text-neutral-400">
                    Peralatan riding keselamatan yang wajib dikenakan rider selama touring.
                  </p>
                </div>

                {/* CURRENT GEARS TAGS */}
                <div className="flex flex-wrap gap-2 min-h-10 py-3 border-t border-white/10">
                  {formData.mandatoryGears.length === 0 ? (
                    <span className="text-sm text-neutral-400 italic">Belum ada standar perlengkapan.</span>
                  ) : (
                    formData.mandatoryGears.map((item, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 text-sm border border-white/15 text-metallic-gold px-2.5 py-1 rounded-lg"
                      >
                        <CheckCircle2 className="h-3 w-3 text-neutral-500 shrink-0" />
                        <span>{item}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveGear(idx)}
                          className="hover:text-red-300 ml-1"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>

                {/* ADD CUSTOM GEAR INPUT */}
                <div className="flex gap-2">
                  <Input
                    value={newGearInput}
                    onChange={(e) => setNewGearInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddGear(newGearInput);
                      }
                    }}
                    placeholder="Ketik perlengkapan wajib baru..."
                    className="h-8 text-sm border-white/10 text-white"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleAddGear(newGearInput)}
                    className="shrink-0"
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    <span>Tambah</span>
                  </Button>
                </div>

                {/* QUICK GEAR PRESETS */}
                <div className="space-y-1">
                  <span className="text-xs tabular-nums text-neutral-400 block">Klik untuk menambahkan standar gear:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {COMMON_GEARS.map((gear) => (
                      <button
                        key={gear}
                        type="button"
                        onClick={() => handleAddGear(gear)}
                        disabled={formData.mandatoryGears.includes(gear)}
                        className="text-xs px-2 py-0.5 rounded border border-white/10 text-neutral-400 hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors"
                      >
                        + {gear}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* MODAL FOOTER */}
              <div className="flex items-center justify-end gap-3 pt-5 border-t border-white/10">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                  disabled={submitting}
                >
                  Batal
                </Button>

                <Button
                  type="submit"
                  disabled={submitting || uploadingImage}
                >
                  {submitting ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>{isEditing ? "Simpan Perubahan & Fasilitas" : "Publikasikan Event Lengkap"}</span>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* DIALOG: KONFIRMASI HAPUS EVENT                           */}
      {/* ======================================================== */}
      {deleteEventTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-white/10 bg-[#131724] p-5 sm:p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-950/60 border border-white/15 flex items-center justify-center text-red-400">
              <Trash2 className="h-6 w-6" />
            </div>

            <div>
              <h3 className="text-lg font-display font-bold text-white">Hapus Event Touring?</h3>
              <p className="text-sm text-neutral-400 mt-1 leading-relaxed">
                Apakah Anda yakin ingin menghapus event{" "}
                <strong className="text-white font-medium">&ldquo;{deleteEventTarget.title}&rdquo;</strong>?
                Data pendaftaran dan presensi terkait juga akan dihapus dari sistem.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteEventTarget(null)}
                disabled={deleting}
              >
                Batal
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleDeleteConfirm}
                disabled={deleting}
              >
                {deleting ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Hapus Permanen</span>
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
