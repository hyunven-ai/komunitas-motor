import { readConfigRow } from "@/lib/config-row";
import { MAX_UPLOAD_MB } from "@/modules/community-chat/utils/chat-limits";

export const MAX_SLOW_MODE_SECONDS = 3600;

export interface ChatSettings {
  maxUploadMb: number;
  /** Seconds a member has to wait between two messages in a channel; 0 turns it off */
  slowModeSeconds: number;
}

export async function getChatSettings(): Promise<ChatSettings> {
  const stored = await readConfigRow<Partial<ChatSettings>>("__CHAT_SETTINGS__");
  return {
    maxUploadMb: Math.min(stored?.maxUploadMb ?? MAX_UPLOAD_MB, MAX_UPLOAD_MB),
    slowModeSeconds: stored?.slowModeSeconds ?? 0,
  };
}
