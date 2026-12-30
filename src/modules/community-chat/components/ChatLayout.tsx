"use client";

import * as React from "react";
import { ChatRoom, ChatSenderProfile, ChatMemberPresence, ChatMessage } from "../types/chat.types";
import { useChatRooms } from "../hooks/useChatRooms";
import { useChatMessages } from "../hooks/useChatMessages";
import { useChatPresence } from "../hooks/useChatPresence";
import { useChatTyping } from "../hooks/useChatTyping";
import { ChatSidebar } from "./ChatSidebar";
import { ChatHeader } from "./ChatHeader";
import { MessageList } from "./MessageList";
import { MessageInput } from "./MessageInput";
import { MemberSidebar } from "./MemberSidebar";
import { MemberProfileModal } from "./MemberProfile";
import { TypingIndicator } from "./TypingIndicator";
import { reportMessage } from "../services/message.service";
import { playMessageSound } from "../utils/chat-sound";
import { LoadError } from "@/components/ui/notice";

export function ChatLayout({
  initialSlug = "general",
  currentUser,
  initialRooms,
  initialMessages,
}: {
  initialSlug?: string;
  currentUser?: ChatSenderProfile | null;
  initialRooms?: ChatRoom[];
  /** Messages of the room that opens first */
  initialMessages?: { roomId: string; messages: ChatMessage[] };
}) {
  const [showMembers, setShowMembers] = React.useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [inspectedMember, setInspectedMember] = React.useState<ChatSenderProfile | ChatMemberPresence | null>(null);

  // Hook 1: Rooms & categories
  const {
    groupedRooms,
    activeRoom,
    activeSlug,
    setActiveSlug,
    loading: roomsLoading,
    searchQuery,
    setSearchQuery,
  } = useChatRooms(initialSlug, initialRooms);

  // Hook 2: Messages in active room
  const {
    messages,
    loading,
    loadFailed,
    reload,
    actionError,
    clearActionError,
    sendMessage,
    toggleReaction,
    deleteMessage,
    replyingTo,
    setReplyingTo,
    isRealtimeConnected,
  } = useChatMessages({
    roomSlug: activeSlug,
    // The rooms shown while loading are placeholders
    roomId: roomsLoading ? undefined : activeRoom?.id,
    currentUser,
    initialMessages,
    onIncoming: soundEnabled ? playMessageSound : undefined,
  });

  // Hook 3: Realtime presence
  const { members, onlineCount } = useChatPresence(currentUser);

  // Hook 4: Typing indicator
  const { typingLabel, sendTyping } = useChatTyping(
    activeSlug,
    currentUser?.display_name || currentUser?.full_name
  );

  const handleSelectRoom = (slug: string) => {
    setActiveSlug(slug);
    setMobileSidebarOpen(false);
  };

  const handleDelete = (messageId: string) => {
    if (window.confirm("Hapus pesan ini? Pesan yang dihapus tidak bisa dikembalikan.")) {
      deleteMessage(messageId);
    }
  };

  const handleReport = async (msg: ChatMessage) => {
    const reason = window.prompt("Alasan melaporkan pesan ini ke moderator:");
    if (!reason || !reason.trim() || !currentUser) return;

    try {
      await reportMessage(msg.id, reason);
      alert("Laporan sudah dikirim ke pengurus.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Laporan belum terkirim. Silakan coba lagi.");
    }
  };

  if (!activeRoom) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#0B0D12] text-bone-muted text-sm">
        Memuat ruang obrolan...
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-[#07080C] text-bone flex overflow-hidden font-sans select-text">
      {/* 1. Left Channel Sidebar (Desktop & Mobile Drawer) */}
      <div
        className={`${
          mobileSidebarOpen ? "fixed inset-0 z-40 flex" : "hidden md:flex shrink-0"
        }`}
      >
        {mobileSidebarOpen && (
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}
        <div className="relative z-50 h-full">
          <ChatSidebar
            groupedRooms={groupedRooms}
            activeSlug={activeSlug}
            onSelectRoom={handleSelectRoom}
            currentUser={currentUser}
            onlineCount={onlineCount}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled(!soundEnabled)}
          />
        </div>
      </div>

      {/* 2. Center Column: Chat Stream & Composer */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#0B0D12] relative">
        <ChatHeader
          room={activeRoom}
          showMembers={showMembers}
          onToggleMembers={() => setShowMembers(!showMembers)}
          onToggleMobileSidebar={() => setMobileSidebarOpen(true)}
          pinnedCount={messages.filter((m) => m.is_pinned).length}
          isRealtimeConnected={isRealtimeConnected}
        />

        {loadFailed && (
          <div className="px-4 pt-4">
            <LoadError what="percakapan" onRetry={reload} />
          </div>
        )}

        <MessageList
          room={activeRoom}
          loading={loading}
          loadFailed={loadFailed}
          messages={messages}
          currentUser={currentUser}
          onReply={(msg) => setReplyingTo(msg)}
          onReact={toggleReaction}
          onDelete={handleDelete}
          onReport={handleReport}
          onInspectMember={(sender) => setInspectedMember(sender)}
        />

        {/* Realtime Typing Indicator */}
        <div className="px-4">
          <TypingIndicator label={typingLabel} />
        </div>

        {actionError && (
          <div
            role="alert"
            className="mx-4 mb-2 flex items-center gap-3 rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-200"
          >
            <span className="flex-1">{actionError}</span>
            <button type="button" onClick={clearActionError} className="font-semibold hover:underline">
              Tutup
            </button>
          </div>
        )}

        {/* Composer Input */}
        <MessageInput
          room={activeRoom}
          currentUser={currentUser}
          replyingTo={replyingTo}
          onCancelReply={() => setReplyingTo(null)}
          onSendMessage={sendMessage}
          onTyping={sendTyping}
        />
      </div>

      {/* 3. Right Column: Members Presence Sidebar */}
      {showMembers && (
        <div className="hidden lg:flex shrink-0">
          <MemberSidebar
            members={members}
            onSelectMember={(m) => setInspectedMember(m)}
          />
        </div>
      )}

      {/* Member Profile Modal */}
      {inspectedMember && (
        <MemberProfileModal
          member={inspectedMember}
          onClose={() => setInspectedMember(null)}
        />
      )}
    </div>
  );
}

