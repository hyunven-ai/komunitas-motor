import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { toMemberAnnouncement } from "@/lib/announcements";
import { getSystemSettings } from "@/features/settings/queries";
import {
  summarizeInvoices,
  summarizeTouring,
  type DashboardTopic,
  type EventRow,
  type InvoiceRow,
  type MemberDashboard,
} from "@/features/dashboard/summary";

export const dynamic = "force-dynamic";

const TOPIC_LIMIT = 3;
const ANNOUNCEMENT_LIMIT = 4;

async function loadMemberActivity(
  db: SupabaseClient,
  userId: string
): Promise<Pick<MemberDashboard, "touring" | "invoices">> {
  const { data: member, error } = await db.from("members").select("id").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  if (!member) return { touring: { count: 0, next: null }, invoices: { unpaid: 0, submitted: 0 } };

  const [registrations, invoices] = await Promise.all([
    db.from("event_registrations").select("event_id").eq("member_id", member.id).neq("status", "cancelled"),
    db.from("event_invoices").select("id, event_id, status").eq("member_id", member.id),
  ]);
  const invoiceRows = (invoices.data || []) as InvoiceRow[];

  const eventIds = (registrations.data || []).map((r) => r.event_id);
  const events = eventIds.length
    ? await db.from("events").select("id, title, status, location_name, start_time, end_time, fee").in("id", eventIds)
    : { data: [], error: null };

  // The next event carries its payment status, so it needs the invoices as well
  const touringFailed = registrations.error || events.error || invoices.error;
  return {
    touring: touringFailed ? null : summarizeTouring((events.data || []) as EventRow[], invoiceRows),
    invoices: invoices.error ? null : summarizeInvoices(invoiceRows),
  };
}

async function loadLatestTopics(db: SupabaseClient): Promise<DashboardTopic[]> {
  const { data: topics, error } = await db
    .from("forum_topics")
    .select("id, title, author_id, created_at")
    .eq("is_hidden", false)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(TOPIC_LIMIT);
  if (error) throw error;
  if (!topics?.length) return [];

  const [profiles, posts] = await Promise.all([
    db.from("profiles").select("id, full_name, display_name").in("id", [...new Set(topics.map((t) => t.author_id))]),
    db.from("forum_posts").select("topic_id").in("topic_id", topics.map((t) => t.id)).eq("is_hidden", false),
  ]);

  return topics.map((t) => {
    const author = profiles.data?.find((p) => p.id === t.author_id);
    return {
      id: t.id,
      title: t.title,
      author: author?.full_name || author?.display_name || "Anggota",
      replies: (posts.data || []).filter((p) => p.topic_id === t.id).length,
      createdAt: t.created_at,
    };
  });
}

async function loadAnnouncements(db: SupabaseClient) {
  const { data, error } = await db
    .from("announcements")
    .select("id, title, content, priority, created_at")
    // Titles starting with "__" hold internal settings
    .not("title", "like", "\\_\\_%")
    .order("created_at", { ascending: false })
    .limit(ANNOUNCEMENT_LIMIT);
  if (error) throw error;
  return (data || []).map(toMemberAnnouncement);
}

/** Everything the member dashboard shows, in one small response. */
export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Sesi login tidak ditemukan. Silakan login kembali." },
        { status: 401 }
      );
    }

    const db = createAdminClient();
    const orNull = async <T,>(part: string, load: Promise<T>): Promise<T | null> => {
      try {
        return await load;
      } catch (err) {
        console.error(`GET /api/member/dashboard ${part} error:`, err);
        return null;
      }
    };

    const [activity, topics, announcements, settings] = await Promise.all([
      orNull("activity", loadMemberActivity(db, user.id)),
      orNull("topics", loadLatestTopics(db)),
      orNull("announcements", loadAnnouncements(db)),
      getSystemSettings(),
    ]);

    const data: MemberDashboard = {
      touring: activity?.touring ?? null,
      invoices: activity?.invoices ?? null,
      topics,
      announcements,
      adminWhatsApp: settings.adminWhatsApp.replace(/\D/g, ""),
    };
    return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch (err: unknown) {
    console.error("GET /api/member/dashboard catch:", err);
    return NextResponse.json({ success: false, message: "Dashboard belum bisa dimuat." }, { status: 500 });
  }
}
