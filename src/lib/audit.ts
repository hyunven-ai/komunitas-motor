import { headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { currentStaffId } from "@/lib/permissions/require-staff";
import { createAdminClient } from "@/lib/supabase/admin";

export interface AuditEntry {
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  oldData?: unknown;
  newData?: unknown;
}

/**
 * Record a staff action. The action itself has already happened, so a failed write is logged
 * on the server and does not turn it into an error for the person.
 */
export async function writeAudit(supabase: SupabaseClient, entry: AuditEntry): Promise<void> {
  const forwarded = (await headers()).get("x-forwarded-for");
  const { error } = await supabase.from("audit_logs").insert({
    user_id: entry.userId,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId,
    old_data: entry.oldData ?? null,
    new_data: entry.newData ?? null,
    ip_address: forwarded?.split(",")[0].trim() || null,
  });
  if (error) console.error(`Audit log ${entry.action} failed:`, error);
}

/** Record what the signed-in staff member did. The label names the item for people. */
export async function auditStaff(
  action: string,
  entityType: string,
  entityId: string,
  label: string
): Promise<void> {
  const userId = await currentStaffId();
  if (!userId) return;
  await writeAudit(createAdminClient(), { userId, action, entityType, entityId, newData: { label } });
}
