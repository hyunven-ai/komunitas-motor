"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Heart } from "lucide-react";
import { LoadError } from "@/components/ui/notice";
import { Modal } from "@/components/member/modal";
import {
  BackLink,
  Feedback,
  Field,
  ListPlaceholder,
  PageHeader,
  Section,
  TextArea,
  primaryButton,
  secondaryButton,
  textLink,
} from "@/components/member/page-parts";
import { replyPostSchema, type ReplyPostInput } from "@/features/forum/schemas";
import { useMember } from "@/context/member-context";
import { formatRelativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { clearMemberData } from "@/lib/member-data";

interface PostReply {
  id: string;
  author: string;
  authorNumber: string;
  authorRole: string;
  motorcycle: string;
  content: string;
  createdAt: string;
  likes: number;
  isLiked?: boolean;
}

interface TopicDetail {
  id: string;
  slug: string;
  title: string;
  content: string;
  category: string;
  categorySlug: string;
  isPinned: boolean;
  isLocked: boolean;
  viewCount: number;
  likes: number;
  isLiked: boolean;
  createdAt: string;
  author: {
    id: string;
    name: string;
    memberNumber: string;
    motorcycle: string;
    motorcycleYear: string | number;
    role: string;
  };
  replies: PostReply[];
}

function LikeButton({ liked, count, onClick }: { liked: boolean; count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={liked}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 text-sm font-medium transition-colors hover:text-white",
        liked ? "text-white" : "text-neutral-400"
      )}
    >
      <Heart aria-hidden="true" className={cn("h-4 w-4", liked && "fill-red-500 text-red-500")} />
      {count > 0 ? `${count} suka` : "Suka"}
    </button>
  );
}

export default function MemberTopicDetailPage() {
  const { member } = useMember();
  const params = useParams();
  const topicId = (params?.id as string) || "";

  const [loading, setLoading] = React.useState(true);
  const [topic, setTopic] = React.useState<TopicDetail | null>(null);
  const [replies, setReplies] = React.useState<PostReply[]>([]);
  const [topicLikes, setTopicLikes] = React.useState<number>(0);
  const [isTopicLiked, setIsTopicLiked] = React.useState<boolean>(false);
  const [likedPosts, setLikedPosts] = React.useState<Record<string, boolean>>({});

  const [showReportModal, setShowReportModal] = React.useState(false);
  const [reportReason, setReportReason] = React.useState("");
  const [isReporting, setIsReporting] = React.useState(false);
  const [reportError, setReportError] = React.useState<string | null>(null);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [reportSuccess, setReportSuccess] = React.useState(false);

  const [isSubmittingReply, setIsSubmittingReply] = React.useState(false);
  const [replyError, setReplyError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ReplyPostInput>({
    resolver: zodResolver(replyPostSchema),
    defaultValues: {
      topicId: topicId,
      content: "",
    },
  });

  const loadTopicDetail = React.useCallback(async () => {
    if (!topicId) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/member/forum/${encodeURIComponent(topicId)}`, {
        cache: "no-store",
      });
      const json = await res.json();
      setLoadFailed(!json.success && res.status !== 404);
      if (json.success && json.data) {
        const d: TopicDetail = json.data;
        setTopic(d);
        setTopicLikes(d.likes || 0);
        setIsTopicLiked(Boolean(d.isLiked));
        setReplies(d.replies || []);

        const initialLikesMap: Record<string, boolean> = {};
        (d.replies || []).forEach((r) => {
          if (r.isLiked) {
            initialLikesMap[r.id] = true;
          }
        });
        setLikedPosts(initialLikesMap);
      }
    } catch (err) {
      console.error("Error loading topic detail:", err);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [topicId]);

  React.useEffect(() => {
    loadTopicDetail();
  }, [loadTopicDetail]);

  // Toggle Topic Like with database persistence
  const toggleTopicLike = async () => {
    if (!topic) return;

    // Optimistic UI update
    const nextLikedState = !isTopicLiked;
    setIsTopicLiked(nextLikedState);
    setTopicLikes((prev) => (nextLikedState ? prev + 1 : Math.max(0, prev - 1)));

    try {
      const res = await fetch(`/api/member/forum/${topic.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "like",
          targetType: "topic",
          targetId: topic.id,
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setIsTopicLiked(json.data.isLiked);
        setTopicLikes(json.data.likeCount);
      } else {
        throw new Error(json.message);
      }
    } catch (err) {
      console.error("Error toggling topic like:", err);
      // Revert if error
      setIsTopicLiked(!nextLikedState);
      setTopicLikes((prev) => (nextLikedState ? Math.max(0, prev - 1) : prev + 1));
    }
  };

  // Toggle Reply Post Like with database persistence
  const togglePostLike = async (postId: string) => {
    if (!topic) return;

    const currentlyLiked = !!likedPosts[postId];
    const nextState = !currentlyLiked;

    // Optimistic UI update
    setLikedPosts((prev) => ({ ...prev, [postId]: nextState }));
    setReplies((rList) =>
      rList.map((r) =>
        r.id === postId ? { ...r, likes: nextState ? r.likes + 1 : Math.max(0, r.likes - 1) } : r
      )
    );

    try {
      const res = await fetch(`/api/member/forum/${topic.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "like",
          targetType: "post",
          targetId: postId,
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setLikedPosts((prev) => ({ ...prev, [postId]: json.data.isLiked }));
        setReplies((rList) =>
          rList.map((r) =>
            r.id === postId ? { ...r, likes: json.data.likeCount } : r
          )
        );
      } else {
        throw new Error(json.message);
      }
    } catch (err) {
      console.error("Error toggling post like:", err);
      // Revert if error
      setLikedPosts((prev) => ({ ...prev, [postId]: currentlyLiked }));
      setReplies((rList) =>
        rList.map((r) =>
          r.id === postId
            ? { ...r, likes: currentlyLiked ? r.likes + 1 : Math.max(0, r.likes - 1) }
            : r
        )
      );
    }
  };

  const onSubmitReply = async (data: ReplyPostInput) => {
    if (!topic) return;
    setIsSubmittingReply(true);
    setReplyError(null);

    try {
      const res = await fetch(`/api/member/forum/${topic.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: data.content }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal mengirim balasan.");
      }

      clearMemberData();
      const newReply: PostReply = {
        id: json.data?.id || `rep-${Date.now()}`,
        author: member?.fullName || "Anggota Brotherhood",
        authorNumber: member?.memberNumber || "BMC-MEMBER",
        authorRole: "Member",
        motorcycle: member?.motorcycleModel ? `${member.motorcycleModel} (${member.motorcycleYear || ""})` : "Motor Member",
        content: data.content,
        createdAt: new Date().toISOString(),
        likes: 0,
        isLiked: false,
      };

      setReplies((prev) => [...prev, newReply]);
      reset({ topicId: topic.id, content: "" });
    } catch (err: unknown) {
      setReplyError(err instanceof Error ? err.message : "Terjadi kesalahan sistem.");
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleSendReport = async () => {
    if (!topic || !reportReason || reportReason.trim().length < 5) return;
    setIsReporting(true);
    setReportError(null);
    try {
      const res = await fetch(`/api/member/forum/${topic.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "report", reason: reportReason }),
      });
      const json = await res.json();
      if (json.success) {
        setReportSuccess(true);
        setTimeout(() => {
          setReportSuccess(false);
          setShowReportModal(false);
          setReportReason("");
        }, 2000);
      } else {
        setReportError(json.message || "Laporan belum terkirim. Silakan coba lagi.");
      }
    } catch (err) {
      console.error("Report error:", err);
      setReportError("Laporan belum terkirim. Periksa koneksi internet Anda.");
    } finally {
      setIsReporting(false);
    }
  };

  if (loading) return <ListPlaceholder label="Memuat topik" />;

  if (loadFailed) {
    return <LoadError what="topik diskusi" onRetry={loadTopicDetail} />;
  }

  if (!topic) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Topik tidak ditemukan"
          description="Topiknya mungkin sudah dihapus moderator, atau tautannya salah."
        />
        <Link href="/member/forum" className={secondaryButton}>
          Kembali ke forum
        </Link>
      </div>
    );
  }

  const isStaff = (role: string) => role !== "Member";

  return (
    <div className="max-w-3xl space-y-10 text-neutral-200">
      <article>
        <BackLink href="/member/forum">Forum</BackLink>
        <h2 className="mt-3 break-words text-2xl font-bold leading-snug text-white sm:text-3xl">{topic.title}</h2>
        <p className="mt-3 text-sm text-neutral-400">
          <span className="font-semibold text-white">{topic.author.name}</span>
          {isStaff(topic.author.role) && <span className="text-red-400"> {topic.author.role}</span>}
          {/* "Motor Member" is what the server sends when no motorcycle is known */}
          {topic.author.motorcycle !== "Motor Member" && `, ${topic.author.motorcycle}`}
        </p>
        <p className="mt-1 text-sm text-neutral-400">
          {[
            formatRelativeTime(topic.createdAt),
            topic.category,
            topic.isPinned && "disematkan",
            topic.isLocked && "dikunci",
          ]
            .filter(Boolean)
            .join(", ")}
        </p>

        <div className="mt-6 whitespace-pre-line break-words text-base leading-relaxed text-neutral-100">
          {topic.content}
        </div>

        <div className="mt-6 flex items-center justify-between gap-6 border-t border-white/10 pt-2">
          <div className="flex items-center gap-6">
            <LikeButton liked={isTopicLiked} count={topicLikes} onClick={toggleTopicLike} />
            <span className="text-sm text-neutral-400">{topic.viewCount} kali dilihat</span>
          </div>
          <button type="button" onClick={() => setShowReportModal(true)} className={textLink}>
            Laporkan
          </button>
        </div>
      </article>

      <Section title={replies.length > 0 ? `${replies.length} balasan` : "Balasan"}>
        {replies.length === 0 ? (
          <p className="py-5 text-sm text-neutral-400">Belum ada balasan.</p>
        ) : (
          <ul className="divide-y divide-white/10">
            {replies.map((reply) => (
              <li key={reply.id} className="pb-2 pt-5">
                <p className="text-sm text-neutral-400">
                  <span className="font-semibold text-white">{reply.author}</span>
                  {isStaff(reply.authorRole) && <span className="text-red-400"> {reply.authorRole}</span>},{" "}
                  {formatRelativeTime(reply.createdAt)}
                </p>
                <p className="mt-2 whitespace-pre-line break-words leading-relaxed text-neutral-100">
                  {reply.content}
                </p>
                <LikeButton
                  liked={!!likedPosts[reply.id]}
                  count={reply.likes}
                  onClick={() => togglePostLike(reply.id)}
                />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {topic.isLocked ? (
        <p className="border-y border-white/10 py-5 text-sm text-neutral-300">
          Moderator mengunci topik ini, jadi balasan baru tidak bisa dikirim.
        </p>
      ) : (
        <form onSubmit={handleSubmit(onSubmitReply)} className="space-y-4">
          <Field id="reply" label="Balasan Anda" error={errors.content?.message}>
            <TextArea id="reply" rows={4} {...register("content")} />
          </Field>
          {replyError && <Feedback type="error">{replyError}</Feedback>}
          <button type="submit" disabled={isSubmittingReply} className={cn(primaryButton, "w-full sm:w-auto")}>
            {isSubmittingReply ? "Mengirim..." : "Kirim balasan"}
          </button>
        </form>
      )}

      {showReportModal && (
        <Modal title="Laporkan topik" busy={isReporting} onClose={() => setShowReportModal(false)}>
          {reportSuccess ? (
            <Feedback type="success">Laporan terkirim. Moderator akan memeriksanya.</Feedback>
          ) : (
            <div className="space-y-5">
              <Field id="reportReason" label="Apa masalahnya?" hint="Minimal 5 huruf.">
                <TextArea
                  id="reportReason"
                  rows={4}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                />
              </Field>
              {reportError && <Feedback type="error">{reportError}</Feedback>}
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isReporting}
                  onClick={() => setShowReportModal(false)}
                  className={secondaryButton}
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isReporting || reportReason.trim().length < 5}
                  onClick={handleSendReport}
                  className={primaryButton}
                >
                  {isReporting ? "Mengirim..." : "Kirim laporan"}
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
