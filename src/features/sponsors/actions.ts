"use server";

import { checkAccess } from "@/lib/permissions/require-staff";
import { auditStaff } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import { getSponsors, getSponsorInquiries } from "./queries";
import { loadListRecord, saveListRecord, type ListTitle } from "./list-store";
import { Sponsor, SponsorInquiry } from "./types";
import { SponsorFormInput, sponsorFormSchema, SponsorInquiryInput, sponsorInquirySchema } from "./schemas";
import fs from "fs";
import path from "path";

const SPONSORS_FILE_PATH = path.join(process.cwd(), "src", "data", "sponsors.json");
const INQUIRIES_FILE_PATH = path.join(process.cwd(), "src", "data", "sponsor-inquiries.json");

/**
 * Apply a change to a stored list. Returns false when it was not saved, so the caller can say so.
 * Without a real database (local mock setup) the JSON file is the store.
 */
async function updateList<T>(
  title: ListTitle,
  filePath: string,
  readCurrent: () => Promise<T[]>,
  change: (current: T[]) => T[]
): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const isMock = !url || url.includes("mock-project");

  try {
    if (isMock) {
      const updated = change(await readCurrent());
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(updated, null, 2), "utf-8");
      return true;
    }

    let supabase;
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const { createAdminClient } = await import("@/lib/supabase/admin");
      supabase = createAdminClient();
    } else {
      const { createClient } = await import("@/lib/supabase/server");
      supabase = await createClient();
    }

    const { rowId, items } = await loadListRecord<T>(supabase, title);
    // Nothing stored yet: start from what the site currently shows (the bundled file)
    await saveListRecord(supabase, title, rowId, change(items ?? (await readCurrent())));
    return true;
  } catch (err) {
    console.error(`Gagal menyimpan ${title}:`, err);
    return false;
  }
}

const updateSponsors = (change: (current: Sponsor[]) => Sponsor[]) =>
  updateList("__SPONSORS_DATA__", SPONSORS_FILE_PATH, getSponsors, change);

const updateInquiries = (change: (current: SponsorInquiry[]) => SponsorInquiry[]) =>
  updateList("__SPONSOR_INQUIRIES__", INQUIRIES_FILE_PATH, getSponsorInquiries, change);

const SAVE_FAILED = {
  success: false as const,
  message: "Perubahan belum tersimpan karena gangguan sistem. Silakan coba lagi.",
};

/**
 * Create or update a sponsor
 */
export async function saveSponsorAction(data: SponsorFormInput): Promise<{
  success: boolean;
  message: string;
  sponsor?: Sponsor;
}> {
  const access = await checkAccess("manage_sponsors");
  if ("refusal" in access) return access.refusal;

  const parsed = sponsorFormSchema.safeParse(data);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Validasi data sponsor gagal.",
    };
  }

  const input = parsed.data;
  const currentSponsors = await getSponsors();
  const now = new Date().toISOString();

  let savedItem: Sponsor;

  const memberPerk =
    input.memberPerkTitle || input.memberPerkDiscount
      ? {
          title: input.memberPerkTitle || "Promo Eksklusif Member",
          discountText: input.memberPerkDiscount || "Diskon Khusus",
          promoCode: input.memberPerkCode || undefined,
          terms: input.memberPerkTerms || undefined,
        }
      : undefined;

  if (input.id) {
    // Edit
    const index = currentSponsors.findIndex((s) => s.id === input.id);
    if (index === -1) {
      return { success: false, message: "Sponsor tidak ditemukan." };
    }

    savedItem = {
      ...currentSponsors[index],
      name: input.name,
      slug: input.slug,
      tier: input.tier,
      category: input.category,
      logoUrl: input.logoUrl,
      bannerUrl: input.bannerUrl || undefined,
      websiteUrl: input.websiteUrl || undefined,
      description: input.description,
      status: input.status,
      order: input.order,
      startDate: input.startDate || undefined,
      endDate: input.endDate || undefined,
      memberPerk,
      assignedEventIds: input.assignedEventIds || [],
      updatedAt: now,
    };

  } else {
    // Create new
    const id = `spon-${Date.now().toString(36)}`;
    savedItem = {
      id,
      name: input.name,
      slug: input.slug,
      tier: input.tier,
      category: input.category,
      logoUrl: input.logoUrl,
      bannerUrl: input.bannerUrl || undefined,
      websiteUrl: input.websiteUrl || undefined,
      description: input.description,
      status: input.status,
      order: input.order || currentSponsors.length + 1,
      startDate: input.startDate || undefined,
      endDate: input.endDate || undefined,
      memberPerk,
      assignedEventIds: input.assignedEventIds || [],
      clickCount: 0,
      createdAt: now,
      updatedAt: now,
    };

  }

  const saved = await updateSponsors((current) =>
    input.id
      ? current.map((s) =>
          s.id === input.id ? { ...savedItem, clickCount: s.clickCount } : s
        )
      : [...current, savedItem]
  );
  if (!saved) return SAVE_FAILED;

  revalidatePath("/");
  revalidatePath("/partners");
  revalidatePath("/admin/sponsors");
  revalidatePath("/member/perks");

  await auditStaff(input.id ? "UPDATE_SPONSOR" : "CREATE_SPONSOR", "sponsors", savedItem.id, savedItem.name);

  return {
    success: true,
    message: input.id ? "Data sponsor berhasil diperbarui." : "Sponsor baru berhasil ditambahkan.",
    sponsor: savedItem,
  };
}

/**
 * Delete a sponsor
 */
export async function deleteSponsorAction(id: string): Promise<{ success: boolean; message: string }> {
  const access = await checkAccess("manage_sponsors");
  if ("refusal" in access) return access.refusal;

  const currentSponsors = await getSponsors();
  if (!currentSponsors.some((s) => s.id === id)) {
    return { success: false, message: "Sponsor tidak ditemukan." };
  }

  const saved = await updateSponsors((current) => current.filter((s) => s.id !== id));
  if (!saved) return SAVE_FAILED;

  revalidatePath("/");
  revalidatePath("/partners");
  revalidatePath("/admin/sponsors");
  revalidatePath("/member/perks");

  await auditStaff("DELETE_SPONSOR", "sponsors", id, currentSponsors.find((s) => s.id === id)?.name ?? id);

  return { success: true, message: "Sponsor berhasil dihapus." };
}

/**
 * Toggle active/inactive
 */
export async function toggleSponsorStatusAction(
  id: string
): Promise<{ success: boolean; message: string; newStatus?: string }> {
  const access = await checkAccess("manage_sponsors");
  if ("refusal" in access) return access.refusal;

  const currentSponsors = await getSponsors();
  const item = currentSponsors.find((s) => s.id === id);

  if (!item) {
    return { success: false, message: "Sponsor tidak ditemukan." };
  }

  const newStatus = item.status === "active" ? "inactive" : "active";
  const updatedAt = new Date().toISOString();

  const saved = await updateSponsors((current) =>
    current.map((s) => (s.id === id ? { ...s, status: newStatus, updatedAt } : s))
  );
  if (!saved) return SAVE_FAILED;

  revalidatePath("/");
  revalidatePath("/partners");
  revalidatePath("/admin/sponsors");
  revalidatePath("/member/perks");

  await auditStaff("UPDATE_SPONSOR", "sponsors", id, `${item.name}: ${newStatus === "active" ? "Aktif" : "Non-Aktif"}`);

  return {
    success: true,
    message: `Status sponsor diubah menjadi ${newStatus === "active" ? "Aktif" : "Non-Aktif"}.`,
    newStatus,
  };
}

/**
 * Submit public partnership inquiry
 */
export async function submitSponsorInquiryAction(
  data: SponsorInquiryInput
): Promise<{ success: boolean; message: string }> {
  const parsed = sponsorInquirySchema.safeParse(data);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Validasi formulir pengajuan gagal.",
    };
  }

  const input = parsed.data;

  const newInquiry: SponsorInquiry = {
    id: `inq-${Date.now().toString(36)}`,
    companyName: input.companyName,
    contactPerson: input.contactPerson,
    email: input.email,
    phone: input.phone,
    tierInterest: input.tierInterest,
    category: input.category,
    message: input.message,
    status: "new",
    createdAt: new Date().toISOString(),
  };

  const saved = await updateInquiries((current) => [newInquiry, ...current]);
  if (!saved) {
    return {
      success: false,
      message:
        "Maaf, pengajuan Anda belum tersimpan karena gangguan di sistem kami. Isian Anda masih ada di formulir, silakan coba kirim lagi beberapa saat lagi atau hubungi kami lewat nomor hotline di bagian bawah halaman.",
    };
  }

  revalidatePath("/admin/sponsors");

  return {
    success: true,
    message: "Terima kasih! Pengajuan kemitraan sponsorship Anda telah diterima. Tim Humas Brotherhood MC akan segera menghubungi Anda.",
  };
}

/**
 * Update inquiry status (admin)
 */
export async function updateInquiryStatusAction(
  id: string,
  status: SponsorInquiry["status"]
): Promise<{ success: boolean; message: string }> {
  const access = await checkAccess("manage_sponsors");
  if ("refusal" in access) return access.refusal;

  const currentInquiries = await getSponsorInquiries();
  const inquiry = currentInquiries.find((i) => i.id === id);

  if (!inquiry) {
    return { success: false, message: "Pengajuan tidak ditemukan." };
  }

  const saved = await updateInquiries((current) =>
    current.map((i) => (i.id === id ? { ...i, status } : i))
  );
  if (!saved) {
    return { success: false, message: "Status belum tersimpan karena gangguan sistem. Silakan coba lagi." };
  }

  revalidatePath("/admin/sponsors");

  await auditStaff("UPDATE_SPONSOR_INQUIRY", "sponsors", id, `Pengajuan kemitraan: ${status}`);

  return {
    success: true,
    message: `Status prospek berhasil diperbarui menjadi ${status}.`,
  };
}

/**
 * Record click on sponsor link
 */
export async function recordSponsorClickAction(id: string): Promise<void> {
  // An unknown id leaves the stored list as it is
  const sponsors = await getSponsors();
  if (!sponsors.some((s) => s.id === id)) return;

  await updateSponsors((current) =>
    current.map((s) => (s.id === id ? { ...s, clickCount: (s.clickCount || 0) + 1 } : s))
  );
}
