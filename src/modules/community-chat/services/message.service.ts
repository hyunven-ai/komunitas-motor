import { IS_MOCK_MODE } from "@/lib/mock-mode";
import { ChatAttachment, ChatMessage } from "../types/chat.types";

export const SAMPLE_MESSAGES: Record<string, ChatMessage[]> = {
  general: [
    {
      id: "msg-001",
      room_id: "room-gen-001",
      sender_id: "usr-admin-01",
      content: "Selamat datang di Community Chat resmi Borneo Brotherhood! Silakan perkenalkan diri dan patuhi safety riding rules saat diskusi.",
      message_type: "announcement",
      is_edited: false,
      is_pinned: true,
      is_deleted: false,
      created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
      updated_at: new Date(Date.now() - 3600000 * 2).toISOString(),
      sender: {
        id: "usr-admin-01",
        full_name: "Bambang Pamungkas",
        display_name: "Bambang (Ketua)",
        username: "bambang_rc",
        avatar_url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
        member_number: "BMC-2026-0001",
        role: "chairman",
        is_verified: true,
      },
      reactions: [
        { emoji: "🔥", count: 12, user_ids: ["u1", "u2"], has_reacted: false },
        { emoji: "🤝", count: 8, user_ids: ["u3"], has_reacted: true },
      ],
    },
    {
      id: "msg-002",
      room_id: "room-gen-001",
      sender_id: "usr-mem-02",
      content: "Siap Ketua! Izin gabung dari Chapter Pontianak Barat. Cuaca hari ini cerah untuk rolling sore.",
      message_type: "text",
      is_edited: false,
      is_pinned: false,
      is_deleted: false,
      created_at: new Date(Date.now() - 3600000 * 1.5).toISOString(),
      updated_at: new Date(Date.now() - 3600000 * 1.5).toISOString(),
      sender: {
        id: "usr-mem-02",
        full_name: "Dimas Arya",
        display_name: "Dimas",
        username: "dimas_ride",
        avatar_url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
        member_number: "BMC-2026-0042",
        role: "member",
        is_verified: true,
      },
      reactions: [
        { emoji: "🏍️", count: 5, user_ids: ["u1"], has_reacted: false },
      ],
    },
    {
      id: "msg-003",
      room_id: "room-gen-001",
      sender_id: "usr-road-03",
      content: "Jangan lupa cek tekanan ban dan kelengkapan protektor. Aspal Trans Kalimantan banyak jalur baru yang mulus tapi ada beberapa tikungan blind spot.",
      message_type: "text",
      is_edited: false,
      is_pinned: false,
      is_deleted: false,
      created_at: new Date(Date.now() - 3600000 * 0.5).toISOString(),
      updated_at: new Date(Date.now() - 3600000 * 0.5).toISOString(),
      sender: {
        id: "usr-road-03",
        full_name: "Kapten Hendra",
        display_name: "Kapten Hendra (RC)",
        username: "hendra_rc",
        avatar_url: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
        member_number: "BMC-2026-0005",
        role: "event_officer",
        is_verified: true,
      },
      reactions: [
        { emoji: "👍", count: 9, user_ids: ["u1", "u4"], has_reacted: false },
      ],
    },
  ],
  touring: [
    {
      id: "msg-tour-001",
      room_id: "room-tour-010",
      sender_id: "usr-road-03",
      content: "Briefing Etape 1: Pangandaran - Yogyakarta. Titik kumpul SPBU KM 12 pukul 05:00 WIB. Rolling Thunder jalan tepat 05:45 WIB. Tidak ada toleransi keterlambatan tanpa konfirmasi Sweeper.",
      message_type: "announcement",
      is_edited: false,
      is_pinned: true,
      is_deleted: false,
      created_at: new Date(Date.now() - 7200000).toISOString(),
      updated_at: new Date(Date.now() - 7200000).toISOString(),
      sender: {
        id: "usr-road-03",
        full_name: "Kapten Hendra",
        display_name: "Kapten Hendra (RC)",
        username: "hendra_rc",
        avatar_url: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
        member_number: "BMC-2026-0005",
        role: "event_officer",
        is_verified: true,
      },
      reactions: [
        { emoji: "⚡", count: 15, user_ids: ["u1"], has_reacted: true },
      ],
    },
  ],
};

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let json: { success?: boolean; message?: string; data?: T };
  try {
    const res = await fetch(url, { cache: "no-store", ...init });
    json = await res.json();
  } catch {
    throw new Error("Tidak bisa terhubung. Periksa koneksi internet Anda.");
  }
  if (!json.success) throw new Error(json.message || "Permintaan gagal. Silakan coba lagi.");
  return json.data as T;
}

const sendJson = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: body === undefined ? undefined : JSON.stringify(body),
});

/** The newest messages of a room, oldest first. */
export async function fetchMessagesByRoom(roomSlug: string, roomId: string): Promise<ChatMessage[]> {
  if (IS_MOCK_MODE) return SAMPLE_MESSAGES[roomSlug] || SAMPLE_MESSAGES.general;
  return request<ChatMessage[]>(`/api/chat/messages?roomId=${encodeURIComponent(roomId)}`);
}

export async function postMessage(message: {
  roomId: string;
  content: string;
  replyTo?: string | null;
  attachments: ChatAttachment[];
}): Promise<{ id: string; created_at: string; attachments: ChatAttachment[] }> {
  if (IS_MOCK_MODE) {
    return {
      id: `msg-${Date.now()}`,
      created_at: new Date().toISOString(),
      attachments: message.attachments,
    };
  }
  return request("/api/chat/messages", sendJson("POST", message));
}

export async function toggleMessageReaction(messageId: string, emoji: string): Promise<void> {
  if (IS_MOCK_MODE) return;
  await request(`/api/chat/messages/${messageId}`, sendJson("POST", { action: "react", emoji }));
}

export async function reportMessage(messageId: string, reason: string): Promise<void> {
  if (IS_MOCK_MODE) return;
  await request(`/api/chat/messages/${messageId}`, sendJson("POST", { action: "report", reason }));
}

export async function removeMessage(messageId: string): Promise<void> {
  if (IS_MOCK_MODE) return;
  await request(`/api/chat/messages/${messageId}`, sendJson("DELETE"));
}
