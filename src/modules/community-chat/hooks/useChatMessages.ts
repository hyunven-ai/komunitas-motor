"use client";

import * as React from "react";
import { ChatAttachment, ChatMessage, ChatReactionGroup, ChatSenderProfile } from "../types/chat.types";
import {
  fetchMessagesByRoom,
  postMessage,
  removeMessage,
  toggleMessageReaction,
} from "../services/message.service";
import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

const UNKNOWN_SENDER = "Anggota";

/** Row of chat_messages as sent by Supabase Realtime. */
type MessageRecord = Omit<ChatMessage, "sender" | "attachments" | "reactions" | "reply_message">;

function toggleInGroups(
  groups: ChatReactionGroup[],
  emoji: string,
  userId: string,
  viewerId?: string
): ChatReactionGroup[] {
  const existing = groups.find((r) => r.emoji === emoji);
  const userIds = !existing
    ? [userId]
    : existing.user_ids.includes(userId)
      ? existing.user_ids.filter((uid) => uid !== userId)
      : [...existing.user_ids, userId];
  const next: ChatReactionGroup = {
    emoji,
    count: userIds.length,
    user_ids: userIds,
    has_reacted: !!viewerId && userIds.includes(viewerId),
  };

  if (!existing) return [...groups, next];
  if (userIds.length === 0) return groups.filter((r) => r.emoji !== emoji);
  return groups.map((r) => (r.emoji === emoji ? next : r));
}

export function useChatMessages({
  roomSlug,
  roomId,
  currentUser,
  initialMessages,
  onIncoming,
}: {
  roomSlug: string;
  roomId?: string;
  currentUser?: ChatSenderProfile | null;
  /** Messages of one room that the server already read */
  initialMessages?: { roomId: string; messages: ChatMessage[] };
  /** Called when somebody else's message arrives. */
  onIncoming?: () => void;
}) {
  const [messages, setMessages] = React.useState<ChatMessage[]>(initialMessages?.messages ?? []);
  const [loading, setLoading] = React.useState<boolean>(!initialMessages);
  // Last history of each opened room, shown at once while the newest is fetched
  const historyRef = React.useRef(
    new Map<string, ChatMessage[]>(initialMessages && [[initialMessages.roomId, initialMessages.messages]])
  );
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [replyingTo, setReplyingTo] = React.useState<ChatMessage | null>(null);
  const [isRealtimeConnected, setIsRealtimeConnected] = React.useState<boolean>(false);
  const [reloadKey, setReloadKey] = React.useState(0);
  const channelRef = React.useRef<RealtimeChannel | null>(null);
  const userId = currentUser?.id;

  const onIncomingRef = React.useRef(onIncoming);
  React.useEffect(() => {
    onIncomingRef.current = onIncoming;
  }, [onIncoming]);

  // 1. Initial load of messages
  React.useEffect(() => {
    let mounted = true;
    async function load() {
      const known = roomId ? historyRef.current.get(roomId) : undefined;
      setLoading(!known);
      setLoadFailed(false);
      setActionError(null);
      setReplyingTo(null);
      setMessages(known ?? []);
      if (!userId) setLoading(false);
      if (!userId || !roomId) return;
      try {
        const data = await fetchMessagesByRoom(roomSlug, roomId);
        if (!mounted) return;
        historyRef.current.set(roomId, data);
        // Keep messages that arrived live while the history was loading. Known ones that are
        // no longer in the history were deleted.
        const settled = new Set([...(known ?? []), ...data].map((m) => m.id));
        setMessages((live) => [...data, ...live.filter((m) => !settled.has(m.id))]);
      } catch (err) {
        console.error("[useChatMessages] load:", err);
        if (mounted) setLoadFailed(true);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [roomSlug, roomId, userId, reloadKey]);

  // 2. Realtime: broadcast between open chats, plus changes read from the database
  React.useEffect(() => {
    const supabase = createBrowserSupabase();
    const channel = supabase.channel(`community_chat_${roomSlug || roomId || "general"}`, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;

    channel
      .on("broadcast", { event: "new_message" }, ({ payload }: { payload: ChatMessage }) => {
        if (!payload?.id) return;
        setMessages((prev) =>
          prev.some((m) => m.id === payload.id)
            ? // The database event came first and does not know the sender or the attachments
              prev.map((m) => (m.id === payload.id ? { ...payload, reactions: m.reactions } : m))
            : [...prev, payload]
        );
        onIncomingRef.current?.();
      })
      .on(
        "broadcast",
        { event: "message_reaction" },
        ({ payload }: { payload: { messageId?: string; emoji?: string; userId?: string } }) => {
          const { messageId, emoji, userId: reactorId } = payload || {};
          if (!messageId || !emoji || !reactorId) return;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === messageId
                ? { ...m, reactions: toggleInGroups(m.reactions || [], emoji, reactorId, userId) }
                : m
            )
          );
        }
      )
      .on("broadcast", { event: "message_deleted" }, ({ payload }: { payload: { messageId?: string } }) => {
        if (payload?.messageId) {
          setMessages((prev) => prev.filter((m) => m.id !== payload.messageId));
        }
      });

    if (roomId) {
      const source = { schema: "public", table: "chat_messages", filter: `room_id=eq.${roomId}` };
      channel
        .on("postgres_changes", { event: "INSERT", ...source }, (payload: { new: unknown }) => {
          const record = payload.new as MessageRecord;
          // Own messages are added by sendMessage
          if (!record?.id || record.sender_id === userId) return;
          setMessages((prev) =>
            prev.some((m) => m.id === record.id)
              ? prev
              : [
                  ...prev,
                  {
                    ...record,
                    sender: {
                      id: record.sender_id,
                      full_name: UNKNOWN_SENDER,
                      display_name: UNKNOWN_SENDER,
                      role: "member",
                    },
                    attachments: [],
                    reactions: [],
                  },
                ]
          );
        })
        .on("postgres_changes", { event: "UPDATE", ...source }, (payload: { new: unknown }) => {
          const updated = payload.new as MessageRecord;
          setMessages((prev) =>
            updated.is_deleted
              ? prev.filter((m) => m.id !== updated.id)
              : prev.map((m) =>
                  m.id === updated.id
                    ? {
                        ...m,
                        content: updated.content,
                        is_edited: updated.is_edited,
                        is_pinned: updated.is_pinned,
                      }
                    : m
                )
          );
        });
    }

    channel.subscribe((status: string) => {
      if (status === "SUBSCRIBED") {
        setIsRealtimeConnected(true);
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        setIsRealtimeConnected(false);
      }
    });

    return () => {
      setIsRealtimeConnected(false);
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [roomSlug, roomId, userId]);

  const broadcast = (event: string, payload: object) => {
    channelRef.current?.send({ type: "broadcast", event, payload });
  };

  // 3. Send a message. Resolves to false when it was not saved, so the composer can keep the text.
  const sendMessage = React.useCallback(
    async (content: string, attachments: ChatAttachment[] = []): Promise<boolean> => {
      const text = content.trim();
      if (!text || !currentUser || !roomId) return false;

      const tempId = `msg_tmp_${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      const draft: ChatMessage = {
        id: tempId,
        room_id: roomId,
        sender_id: currentUser.id,
        content: text,
        reply_to: replyingTo?.id || null,
        reply_message: replyingTo
          ? {
              id: replyingTo.id,
              sender_name: replyingTo.sender.display_name,
              content: replyingTo.content,
            }
          : null,
        message_type: attachments.length ? "attachment" : "text",
        is_edited: false,
        is_pinned: false,
        is_deleted: false,
        created_at: now,
        updated_at: now,
        sender: currentUser,
        attachments,
        reactions: [],
      };

      setActionError(null);
      setMessages((prev) => [...prev, draft]);
      setReplyingTo(null);

      try {
        const saved = await postMessage({ roomId, content: text, replyTo: draft.reply_to, attachments });
        const message: ChatMessage = { ...draft, ...saved };
        setMessages((prev) => prev.map((m) => (m.id === tempId ? message : m)));
        broadcast("new_message", message);
        return true;
      } catch (err) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setReplyingTo((current) => current ?? replyingTo);
        setActionError(err instanceof Error ? err.message : "Pesan belum terkirim.");
        return false;
      }
    },
    [roomId, currentUser, replyingTo]
  );

  // 4. Add or remove an emoji reaction
  const toggleReaction = React.useCallback(
    async (messageId: string, emoji: string) => {
      if (!userId || messageId.startsWith("msg_tmp_")) return;
      const apply = () =>
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? { ...m, reactions: toggleInGroups(m.reactions || [], emoji, userId, userId) }
              : m
          )
        );

      setActionError(null);
      apply();
      try {
        await toggleMessageReaction(messageId, emoji);
        broadcast("message_reaction", { messageId, emoji, userId });
      } catch (err) {
        apply();
        setActionError(err instanceof Error ? err.message : "Reaksi belum tersimpan.");
      }
    },
    [userId]
  );

  // 5. Delete a message
  const deleteMessage = React.useCallback(async (messageId: string) => {
    if (messageId.startsWith("msg_tmp_")) return;
    setActionError(null);
    try {
      await removeMessage(messageId);
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      broadcast("message_deleted", { messageId });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Pesan belum terhapus.");
    }
  }, []);

  return {
    messages,
    loading,
    loadFailed,
    reload: () => setReloadKey((k) => k + 1),
    actionError,
    clearActionError: () => setActionError(null),
    isRealtimeConnected,
    sendMessage,
    toggleReaction,
    deleteMessage,
    replyingTo,
    setReplyingTo,
  };
}
