import { ChatReportItem } from "../types/chat.types";

export const SAMPLE_REPORTS: ChatReportItem[] = [
  {
    id: "rep-001",
    message_id: "msg-999",
    message_content: "Jual knalpot brong tidak standar di room #general",
    reporter_id: "usr-mem-02",
    reporter_name: "Dimas Arya",
    target_user_id: "usr-spam-01",
    target_user_name: "Bikers_Spam_99",
    room_name: "general",
    reason: "Promosi spam / tidak mematuhi SOP komunitas",
    status: "pending",
    created_at: new Date(Date.now() - 3600000 * 3).toISOString(),
  },
];

