"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoadError } from "@/components/ui/notice";
import { Modal } from "@/components/member/modal";
import {
  Feedback,
  Field,
  ListPlaceholder,
  PageHeader,
  TextArea,
  TextInput,
  primaryButton,
  secondaryButton,
} from "@/components/member/page-parts";
import { createTopicSchema, type CreateTopicInput } from "@/features/forum/schemas";
import { formatRelativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { clearMemberData, lastMemberData, loadMemberData } from "@/lib/member-data";

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string;
}

interface TopicItem {
  id: string;
  slug: string;
  title: string;
  categoryId: string;
  category: string;
  categorySlug: string;
  author: string;
  authorNumber: string;
  authorRole: string;
  replies: number;
  views: number;
  likes?: number;
  isPinned: boolean;
  isLocked: boolean;
  createdAt: string;
}

const FORUM_URL = "/api/member/forum";

interface ForumData {
  topics: TopicItem[];
  categories: CategoryItem[];
}

export default function MemberForumPage() {
  const [forum, setForum] = React.useState(() => lastMemberData<ForumData>(FORUM_URL));
  const topics = forum?.topics ?? [];
  const categories = forum?.categories ?? [];
  const [loading, setLoading] = React.useState(!forum);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [selectedCategory, setSelectedCategory] = React.useState<string>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [showCreateModal, setShowCreateModal] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successToast, setSuccessToast] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<CreateTopicInput>({
    resolver: zodResolver(createTopicSchema),
    defaultValues: {
      title: "",
      categoryId: "",
      content: "",
    },
  });

  const loadForumData = React.useCallback(async () => {
    try {
      setForum(await loadMemberData<ForumData>(FORUM_URL));
      setLoadFailed(false);
    } catch (err) {
      console.error("Error loading forum data:", err);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadForumData();
  }, [loadForumData]);

  // The form starts on the first category, also after a topic was sent
  React.useEffect(() => {
    const first = forum?.categories[0];
    if (first && !getValues("categoryId")) setValue("categoryId", first.id);
  }, [forum, getValues, setValue]);

  const filteredTopics = topics.filter((t) => {
    if (selectedCategory !== "all" && t.categoryId !== selectedCategory && t.categorySlug !== selectedCategory) {
      return false;
    }
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.author.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const onSubmit = async (data: CreateTopicInput) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/member/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal membuat topik diskusi.");
      }

      setShowCreateModal(false);
      reset();
      clearMemberData();
      await loadForumData();
      setSuccessToast("Topik Anda sudah terbit.");
      setTimeout(() => setSuccessToast(null), 4000);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Terjadi kesalahan sistem.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openCreateModal = () => {
    setErrorMessage(null);
    setShowCreateModal(true);
  };

  return (
    <div className="space-y-8 text-neutral-200">
      <PageHeader
        title="Forum anggota"
        description="Tanya jawab soal rute, motor, dan touring. Hanya anggota yang bisa membaca."
        action={
          <button type="button" onClick={openCreateModal} className={cn(primaryButton, "w-full sm:w-auto")}>
            Buat topik
          </button>
        }
      />

      {successToast && <Feedback type="success">{successToast}</Feedback>}

      <div className="space-y-3">
        <TextInput
          type="search"
          aria-label="Cari topik"
          placeholder="Cari topik atau nama anggota"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {categories.length > 0 && (
          <div role="group" aria-label="Kategori" className="flex gap-6 overflow-x-auto border-b border-white/15">
            {[{ id: "all", name: "Semua" }, ...categories].map((cat) => (
              <button
                key={cat.id}
                type="button"
                aria-pressed={selectedCategory === cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={cn(
                  "min-h-11 shrink-0 border-b-2 text-sm font-medium transition-colors",
                  selectedCategory === cat.id
                    ? "border-red-600! text-white"
                    : "border-transparent! text-neutral-400 hover:text-white"
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <ListPlaceholder label="Memuat topik" />
      ) : loadFailed ? (
        <LoadError what="forum" onRetry={loadForumData} />
      ) : filteredTopics.length === 0 ? (
        <div>
          <p className="text-lg font-semibold text-white">
            {topics.length === 0 ? "Belum ada topik." : "Tidak ada topik yang cocok."}
          </p>
          <p className="mt-1 text-sm text-neutral-400">
            {topics.length === 0
              ? "Mulai obrolan pertama lewat tombol Buat topik."
              : "Coba kata lain atau pilih kategori Semua."}
          </p>
        </div>
      ) : (
        <ul className="-mt-6 divide-y divide-white/10">
          {filteredTopics.map((topic) => (
            <li key={topic.id}>
              <Link
                href={`/member/forum/${topic.slug || topic.id}`}
                className="group flex flex-col gap-2 py-5 sm:flex-row sm:items-start sm:justify-between sm:gap-8"
              >
                <div className="min-w-0">
                  <h3 className="break-words font-semibold leading-snug text-white underline-offset-4 group-hover:underline">
                    {topic.title}
                  </h3>
                  <p className="mt-1 text-sm text-neutral-400">
                    {topic.author}, {formatRelativeTime(topic.createdAt)}
                  </p>
                  <p className="mt-1 text-sm text-neutral-400">
                    {[topic.isPinned && "Disematkan", topic.isLocked && "Dikunci", topic.category]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
                <p className="shrink-0 text-sm tabular-nums text-neutral-400">
                  <span className="font-semibold text-white">{topic.replies}</span> balasan, {topic.likes || 0} suka
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {showCreateModal && (
        <Modal title="Buat topik" busy={isSubmitting} onClose={() => setShowCreateModal(false)}>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <Field id="title" label="Judul" error={errors.title?.message}>
              <TextInput id="title" placeholder="Contoh: Rute touring yang aman saat musim hujan" {...register("title")} />
            </Field>
            <Field id="categoryId" label="Kategori" error={errors.categoryId?.message}>
              <select
                id="categoryId"
                {...register("categoryId")}
                className="h-11 w-full rounded-md border border-white/10 px-3 text-base md:text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="content" label="Isi" error={errors.content?.message}>
              <TextArea id="content" rows={6} {...register("content")} />
            </Field>
            {errorMessage && <Feedback type="error">{errorMessage}</Feedback>}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowCreateModal(false)}
                className={secondaryButton}
              >
                Batal
              </button>
              <button type="submit" disabled={isSubmitting} className={primaryButton}>
                {isSubmitting ? "Menerbitkan..." : "Terbitkan"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
