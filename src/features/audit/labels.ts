export type AuditCategory = "MEMBERSHIP" | "FINANCE" | "EVENT" | "CONTENT" | "MODERATION" | "SECURITY";

export const AUDIT_CATEGORIES: Record<AuditCategory, string> = {
  MEMBERSHIP: "Keanggotaan",
  FINANCE: "Keuangan",
  EVENT: "Event",
  CONTENT: "Konten & Pengaturan",
  MODERATION: "Moderasi",
  SECURITY: "Keamanan Akun",
};

const ACTIONS: Record<string, [AuditCategory, string]> = {
  APPROVE_APPLICATION: ["MEMBERSHIP", "Pendaftaran disetujui"],
  REJECT_APPLICATION: ["MEMBERSHIP", "Pendaftaran ditolak"],
  REQUEST_APPLICATION_REVISION: ["MEMBERSHIP", "Revisi pendaftaran diminta"],
  REOPEN_APPLICATION: ["MEMBERSHIP", "Pendaftaran ditinjau ulang"],
  UPDATE_MEMBER: ["MEMBERSHIP", "Data anggota diubah"],
  DELETE_MEMBER: ["MEMBERSHIP", "Anggota dihapus"],
  RESET_PASSWORD_DIRECT: ["SECURITY", "Kata sandi anggota diganti"],
  RESET_PASSWORD_EMAIL_SENT: ["SECURITY", "Tautan ganti kata sandi dikirim"],
  CREATE_TRANSACTION: ["FINANCE", "Transaksi kas dicatat"],
  UPDATE_TRANSACTION: ["FINANCE", "Transaksi kas diubah"],
  DELETE_TRANSACTION: ["FINANCE", "Transaksi kas dihapus"],
  APPROVE_PAYMENT: ["FINANCE", "Pembayaran disetujui"],
  REJECT_PAYMENT: ["FINANCE", "Pembayaran ditolak"],
  CREATE_EVENT_INCOME: ["FINANCE", "Pemasukan event dicatat"],
  CREATE_EVENT_EXPENSE: ["FINANCE", "Pengeluaran event dicatat"],
  UPDATE_EVENT_EXPENSE: ["FINANCE", "Catatan kas event diubah"],
  DELETE_EVENT_EXPENSE: ["FINANCE", "Catatan kas event dihapus"],
  CREATE_EVENT: ["EVENT", "Event dibuat"],
  UPDATE_EVENT: ["EVENT", "Event diubah"],
  DELETE_EVENT: ["EVENT", "Event dihapus"],
  CREATE_NEWS: ["CONTENT", "Berita dibuat"],
  UPDATE_NEWS: ["CONTENT", "Berita diubah"],
  PUBLISH_NEWS: ["CONTENT", "Berita diterbitkan"],
  UNPUBLISH_NEWS: ["CONTENT", "Berita dijadikan draf"],
  DELETE_NEWS: ["CONTENT", "Berita dihapus"],
  CREATE_ALBUM: ["CONTENT", "Album dibuat"],
  UPDATE_ALBUM: ["CONTENT", "Album diubah"],
  DELETE_ALBUM: ["CONTENT", "Album dihapus"],
  CREATE_ANNOUNCEMENT: ["CONTENT", "Pengumuman diterbitkan"],
  UPDATE_ANNOUNCEMENT: ["CONTENT", "Pengumuman diubah"],
  DELETE_ANNOUNCEMENT: ["CONTENT", "Pengumuman dihapus"],
  CREATE_SPONSOR: ["CONTENT", "Sponsor ditambahkan"],
  UPDATE_SPONSOR: ["CONTENT", "Sponsor diubah"],
  DELETE_SPONSOR: ["CONTENT", "Sponsor dihapus"],
  UPDATE_SPONSOR_INQUIRY: ["CONTENT", "Status pengajuan mitra diubah"],
  UPDATE_BANK_ACCOUNTS: ["FINANCE", "Rekening komunitas diubah"],
  UPDATE_ROLE_ACCESS: ["SECURITY", "Hak akses peran diubah"],
  CHANGE_STAFF_ROLE: ["SECURITY", "Peran pengurus diubah"],
  UPDATE_SETTINGS: ["CONTENT", "Pengaturan disimpan"],
  PIN_TOPIC: ["MODERATION", "Topik forum disematkan"],
  UNPIN_TOPIC: ["MODERATION", "Sematan topik dilepas"],
  LOCK_TOPIC: ["MODERATION", "Topik forum dikunci"],
  UNLOCK_TOPIC: ["MODERATION", "Kunci topik dibuka"],
  DELETE_TOPIC: ["MODERATION", "Topik forum dihapus"],
  DELETE_POST: ["MODERATION", "Balasan forum dihapus"],
  RESOLVE_FORUM_REPORT: ["MODERATION", "Laporan forum ditangani"],
  DELETE_CHAT_MESSAGE: ["MODERATION", "Pesan chat dihapus"],
  RESOLVE_CHAT_REPORT: ["MODERATION", "Laporan chat ditangani"],
  DISMISS_CHAT_REPORT: ["MODERATION", "Laporan chat ditolak"],
  MUTE_CHAT_MEMBER: ["MODERATION", "Anggota dibisukan di chat"],
  UNMUTE_CHAT_MEMBER: ["MODERATION", "Bisu chat dibuka"],
  CREATE_CHAT_ROOM: ["MODERATION", "Channel chat dibuat"],
  LOCK_CHAT_ROOM: ["MODERATION", "Channel chat dikunci"],
  UNLOCK_CHAT_ROOM: ["MODERATION", "Kunci channel dibuka"],
  DELETE_CHAT_ROOM: ["MODERATION", "Channel chat dihapus"],
};

export function describeAction(action: string): { category: AuditCategory; label: string } {
  const known = ACTIONS[action];
  return known
    ? { category: known[0], label: known[1] }
    : { category: "CONTENT", label: action.replace(/_/g, " ").toLowerCase() };
}

/** Name of the item an entry is about, from whatever the entry stored */
export function describeEntity(newData: unknown, oldData: unknown): string {
  for (const source of [newData, oldData]) {
    if (!source || typeof source !== "object") continue;
    const data = source as Record<string, unknown>;
    if (typeof data.label === "string") return data.label;
    const name = [data.member_number, data.member_name, data.description ?? data.title].filter(Boolean).join(" ");
    const amount = Number(data.amount);
    const money = amount ? `Rp ${amount.toLocaleString("id-ID")}` : "";
    const text = [name, money].filter(Boolean).join(", ");
    if (text) return text;
  }
  return "-";
}
