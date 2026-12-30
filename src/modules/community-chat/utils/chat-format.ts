export function formatChatTimestamp(dateString: string): string {
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "";

    const now = new Date();
    // Days in WIB, so the server and every phone agree on what "Hari ini" is
    const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    const isToday = day(date) === day(now);
    const isYesterday = day(date) === day(new Date(now.getTime() - 86400000));

    const timeStr = date.toLocaleTimeString("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
    });

    if (isToday) {
      return `Hari ini pukul ${timeStr}`;
    }
    if (isYesterday) {
      return `Kemarin pukul ${timeStr}`;
    }

    const dateStr = date.toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      year: day(date).slice(0, 4) !== day(now).slice(0, 4) ? "numeric" : undefined,
    });

    return `${dateStr} pukul ${timeStr}`;
  } catch {
    return dateString;
  }
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function sanitizeChatText(content: string): string {
  if (!content) return "";
  return content.trim();
}

export function getInitials(name?: string): string {
  if (!name) return "BM";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

