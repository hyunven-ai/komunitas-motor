import { isEventPast } from "@/lib/event-schedule";
import type { MemberAnnouncement } from "@/lib/announcements";

export interface PendingApplicant {
  id: string;
  fullName: string;
  city: string;
  motorcycle: string;
  plate: string;
  createdAt: string;
}

export interface AdminDashboardEvent {
  id: string;
  title: string;
  locationName: string | null;
  startTime: string;
  capacity: number;
  registered: number;
  fee: number;
}

/**
 * A part is null when it could not be loaded, so the page never shows zero for a failure.
 * It is left out when the person has no access to it.
 */
export interface AdminDashboard {
  activeMembers?: number | null;
  applications?: { waiting: number; latest: PendingApplicant[] } | null;
  pendingPayments?: number | null;
  cash?: { income: number; expense: number; balance: number } | null;
  canCreateEvents: boolean;
  canPublish: boolean;
  events: AdminDashboardEvent[] | null;
  announcements: MemberAnnouncement[] | null;
}

export function summarizeCash(rows: { type: string; amount: number | string | null }[]) {
  const total = (type: string) =>
    rows.filter((r) => r.type === type).reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  const income = total("income");
  const expense = total("expense");
  return { income, expense, balance: income - expense };
}

/** The soonest events that are not over yet. */
export function pickUpcoming<T extends { start_time: string; end_time: string | null }>(
  events: T[],
  limit: number,
  now: Date = new Date()
): T[] {
  return events
    .filter((e) => !isEventPast(e, now))
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
    .slice(0, limit);
}
