import { isEventPast } from "@/lib/event-schedule";
import type { MemberAnnouncement } from "@/lib/announcements";

export type InvoiceStatus = "unpaid" | "submitted" | "paid" | "rejected" | "cancelled";

export interface DashboardEvent {
  id: string;
  title: string;
  locationName: string | null;
  startTime: string;
  isCancelled: boolean;
  fee: number;
  invoiceId: string | null;
  invoiceStatus: InvoiceStatus | null;
}

export interface DashboardTopic {
  id: string;
  title: string;
  author: string;
  replies: number;
  createdAt: string;
}

/** A part is null when it could not be loaded, so the page never shows "none" for a failure. */
export interface MemberDashboard {
  touring: { count: number; next: DashboardEvent | null } | null;
  invoices: { unpaid: number; submitted: number } | null;
  topics: DashboardTopic[] | null;
  announcements: MemberAnnouncement[] | null;
  adminWhatsApp: string;
}

export interface EventRow {
  id: string;
  title: string;
  status: string;
  location_name: string | null;
  start_time: string;
  end_time: string | null;
  fee: number | null;
}

export interface InvoiceRow {
  id: string;
  event_id: string;
  status: InvoiceStatus;
}

/** Upcoming events the member is registered for. Cancelled ones are not counted but still shown. */
export function summarizeTouring(events: EventRow[], invoices: InvoiceRow[], now: Date = new Date()) {
  const upcoming = events
    .filter((e) => ["published", "completed", "cancelled"].includes(e.status) && !isEventPast(e, now))
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());
  const first = upcoming[0];
  const invoice = first && invoices.find((i) => i.event_id === first.id);

  return {
    count: upcoming.filter((e) => e.status !== "cancelled").length,
    next: first
      ? {
          id: first.id,
          title: first.title,
          locationName: first.location_name,
          startTime: first.start_time,
          isCancelled: first.status === "cancelled",
          fee: Number(first.fee) || 0,
          invoiceId: invoice?.id ?? null,
          invoiceStatus: invoice?.status ?? null,
        }
      : null,
  };
}

/** A rejected payment proof has to be sent again, so it still counts as unpaid. */
export function summarizeInvoices(invoices: InvoiceRow[]) {
  return {
    unpaid: invoices.filter((i) => i.status === "unpaid" || i.status === "rejected").length,
    submitted: invoices.filter((i) => i.status === "submitted").length,
  };
}
