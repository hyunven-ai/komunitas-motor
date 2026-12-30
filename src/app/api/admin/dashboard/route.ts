import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Permission } from "@/lib/permissions/matrix";
import { checkAccess } from "@/lib/permissions/require-staff";
import { toMemberAnnouncement } from "@/lib/announcements";
import {
  pickUpcoming,
  summarizeCash,
  type AdminDashboard,
  type AdminDashboardEvent,
} from "@/features/dashboard/admin-summary";

export const dynamic = "force-dynamic";

const LIST_LIMIT = 3;

async function countActiveMembers(db: SupabaseClient): Promise<number> {
  const { count, error } = await db
    .from("members")
    .select("id", { count: "exact", head: true })
    .in("status", ["active", "honorary"]);
  if (error) throw error;
  return count ?? 0;
}

async function loadApplications(db: SupabaseClient): Promise<NonNullable<AdminDashboard["applications"]>> {
  const { data, count, error } = await db
    .from("membership_applications")
    .select("id, full_name, city, motorcycle_model, motorcycle_year, motorcycle_plate, created_at", { count: "exact" })
    .in("status", ["pending", "revision_requested"])
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) throw error;
  return {
    waiting: count ?? 0,
    latest: (data || []).map((a) => ({
      id: a.id,
      fullName: a.full_name,
      city: a.city,
      motorcycle: [a.motorcycle_model, a.motorcycle_year].filter(Boolean).join(" "),
      plate: a.motorcycle_plate,
      createdAt: a.created_at,
    })),
  };
}

async function countPendingPayments(db: SupabaseClient): Promise<number> {
  const { count, error } = await db
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");
  if (error) throw error;
  return count ?? 0;
}

async function loadCash(db: SupabaseClient) {
  const { data, error } = await db.from("finance_transactions").select("type, amount");
  if (error) throw error;
  return summarizeCash(data || []);
}

async function loadEvents(db: SupabaseClient): Promise<AdminDashboardEvent[]> {
  const { data, error } = await db
    .from("events")
    .select("id, title, location_name, start_time, end_time, capacity, fee")
    .eq("status", "published");
  if (error) throw error;

  const events = pickUpcoming(data || [], LIST_LIMIT);
  if (events.length === 0) return [];

  // A cancelled registration frees its slot
  const registrations = await db
    .from("event_registrations")
    .select("event_id")
    .in("event_id", events.map((e) => e.id))
    .neq("status", "cancelled");
  if (registrations.error) throw registrations.error;

  return events.map((e) => ({
    id: e.id,
    title: e.title,
    locationName: e.location_name,
    startTime: e.start_time,
    capacity: Number(e.capacity) || 0,
    registered: registrations.data.filter((r) => r.event_id === e.id).length,
    fee: Number(e.fee) || 0,
  }));
}

async function loadAnnouncements(db: SupabaseClient) {
  const { data, error } = await db
    .from("announcements")
    .select("id, title, content, priority, created_at")
    // Titles starting with "__" hold internal settings
    .not("title", "like", "\\_\\_%")
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) throw error;
  return (data || []).map(toMemberAnnouncement);
}

/** Everything the admin dashboard shows, in one small response. Parts the person has no access to are left out. */
export async function GET() {
  try {
    const access = await checkAccess("view_admin_dashboard");
    if ("refusal" in access) return NextResponse.json(access.refusal, { status: access.status });
    const may = <T,>(permission: Permission, load: () => Promise<T>) =>
      access.staff.permissions.includes(permission) ? load() : undefined;

    const db = createAdminClient();
    const orNull = async <T,>(part: string, load: Promise<T>): Promise<T | null> => {
      try {
        return await load;
      } catch (err) {
        console.error(`GET /api/admin/dashboard ${part} error:`, err);
        return null;
      }
    };

    const [activeMembers, applications, pendingPayments, cash, events, announcements] = await Promise.all([
      may("manage_members", () => orNull("members", countActiveMembers(db))),
      may("approve_applications", () => orNull("applications", loadApplications(db))),
      may("view_financial_reports", () => orNull("payments", countPendingPayments(db))),
      may("view_financial_reports", () => orNull("cash", loadCash(db))),
      orNull("events", loadEvents(db)),
      orNull("announcements", loadAnnouncements(db)),
    ]);

    const data: AdminDashboard = {
      activeMembers,
      applications,
      pendingPayments,
      cash,
      canCreateEvents: access.staff.permissions.includes("manage_events"),
      canPublish: access.staff.permissions.includes("publish_news"),
      events,
      announcements,
    };
    return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("GET /api/admin/dashboard catch:", err);
    return NextResponse.json({ success: false, message: "Dashboard belum bisa dimuat." }, { status: 500 });
  }
}
