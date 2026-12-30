export interface AnnouncementRow {
  id: string;
  title: string;
  content: string;
  priority: string | null;
  created_at: string;
}

export interface MemberAnnouncement {
  id: string;
  title: string;
  content: string;
  division: string;
  priority: string;
  badgeColor: string;
  createdAt: string;
}

/** Announcements are stored either as plain text or as JSON with a division and badge colour. */
export function toMemberAnnouncement(row: AnnouncementRow): MemberAnnouncement {
  const isHighPriority = row.priority === "urgent" || row.priority === "high";
  let text = row.content;
  let division = "Sekretariat Pengurus";
  let badgeColor = isHighPriority ? "gold" : "emerald";

  try {
    const parsed = JSON.parse(row.content);
    if (parsed && typeof parsed === "object") {
      text = parsed.text || row.content;
      division = parsed.division || division;
      badgeColor = parsed.badgeColor || badgeColor;
    }
  } catch {
    // Plain text
  }

  return {
    id: row.id,
    title: row.title,
    content: text,
    division,
    priority: row.priority || "normal",
    badgeColor,
    createdAt: row.created_at,
  };
}
