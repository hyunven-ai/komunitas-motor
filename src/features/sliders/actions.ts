"use server";

import { checkAccess } from "@/lib/permissions/require-staff";
import { readConfigRow, writeConfigRow } from "@/lib/config-row";
import { HeroSlide, DEFAULT_HERO_SLIDES } from "./types";
import { getHeroSlides } from "./queries";
import { withCheckedCredits } from "./photo-credit";
import fs from "fs";
import path from "path";
import { revalidatePath, updateTag } from "next/cache";

const LOCAL_BACKUP_PATH = path.join(process.cwd(), "src", "data", "hero-sliders.json");

/** Slides to change. A failed read throws, so defaults never replace the stored slides. */
async function loadSlidesForEdit(): Promise<HeroSlide[]> {
  const stored = await readConfigRow<HeroSlide[]>("__HERO_SLIDERS__");
  if (!stored?.length) return getHeroSlides();
  return stored.sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
}

/**
 * Persist slider array to both local JSON and Supabase
 */
export async function saveSlidersAction(
  input: HeroSlide[]
): Promise<{ success: boolean; message: string }> {
  const access = await checkAccess("publish_news");
  if ("refusal" in access) return access.refusal;

  try {
    const slides = withCheckedCredits(input);
    const serialized = JSON.stringify(slides, null, 2);

    // 1. Save to local JSON backup
    try {
      const dir = path.dirname(LOCAL_BACKUP_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(LOCAL_BACKUP_PATH, serialized, "utf-8");
    } catch (fsErr) {
      console.warn("Gagal menulis cadangan lokal hero-sliders.json:", fsErr);
    }

    // 2. Save to Supabase (announcements table key __HERO_SLIDERS__)
    await writeConfigRow("__HERO_SLIDERS__", slides);

    // Revalidate public homepage and admin page
    updateTag("hero_sliders");
    revalidatePath("/");
    revalidatePath("/admin/sliders");

    return { success: true, message: "Pengaturan slider berhasil disimpan!" };
  } catch (error) {
    console.error("Error saveSlidersAction:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Terjadi kesalahan saat menyimpan slider.",
    };
  }
}

/**
 * Add a new slide
 */
export async function addSlideAction(
  slideData: Omit<HeroSlide, "id" | "orderIndex">
): Promise<{ success: boolean; message: string; slide?: HeroSlide }> {
  const access = await checkAccess("publish_news");
  if ("refusal" in access) return access.refusal;

  try {
    const current = await loadSlidesForEdit();
    const newSlide: HeroSlide = {
      ...slideData,
      id: `slide-${Date.now()}`,
      orderIndex: current.length,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const updated = [...current, newSlide];
    const res = await saveSlidersAction(updated);
    if (!res.success) return res;

    return { success: true, message: "Slide baru berhasil ditambahkan!", slide: newSlide };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Gagal menambahkan slide baru.",
    };
  }
}

/**
 * Update an existing slide
 */
export async function updateSlideAction(
  id: string,
  slideData: Partial<HeroSlide>
): Promise<{ success: boolean; message: string }> {
  const access = await checkAccess("publish_news");
  if ("refusal" in access) return access.refusal;

  try {
    const current = await loadSlidesForEdit();
    const index = current.findIndex((s) => s.id === id);
    if (index === -1) {
      return { success: false, message: "Slide tidak ditemukan." };
    }

    current[index] = {
      ...current[index],
      ...slideData,
      updatedAt: new Date().toISOString(),
    };

    return await saveSlidersAction(current);
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Gagal memperbarui slide.",
    };
  }
}

/**
 * Delete a slide
 */
export async function deleteSlideAction(
  id: string
): Promise<{ success: boolean; message: string }> {
  const access = await checkAccess("publish_news");
  if ("refusal" in access) return access.refusal;

  try {
    const current = await loadSlidesForEdit();
    const filtered = current.filter((s) => s.id !== id);

    if (filtered.length === 0) {
      return {
        success: false,
        message: "Minimal harus ada 1 slide aktif untuk carousel hero.",
      };
    }

    // Re-index remaining slides
    const reindexed = filtered.map((s, idx) => ({ ...s, orderIndex: idx }));
    return await saveSlidersAction(reindexed);
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Gagal menghapus slide.",
    };
  }
}

/**
 * Toggle slide active status
 */
export async function toggleSlideActiveAction(
  id: string,
  isActive: boolean
): Promise<{ success: boolean; message: string }> {
  const access = await checkAccess("publish_news");
  if ("refusal" in access) return access.refusal;

  return await updateSlideAction(id, { isActive });
}

/**
 * Reorder slides by moving up or down
 */
export async function moveSlideAction(
  id: string,
  direction: "up" | "down"
): Promise<{ success: boolean; message: string }> {
  const access = await checkAccess("publish_news");
  if ("refusal" in access) return access.refusal;

  try {
    const current = await loadSlidesForEdit();
    const index = current.findIndex((s) => s.id === id);
    if (index === -1) return { success: false, message: "Slide tidak ditemukan." };

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= current.length) {
      return { success: false, message: "Urutan sudah di batas maksimal." };
    }

    // Swap
    const temp = current[index];
    current[index] = current[targetIndex];
    current[targetIndex] = temp;

    // Normalize orderIndex
    const normalized = current.map((s, idx) => ({ ...s, orderIndex: idx }));
    return await saveSlidersAction(normalized);
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Gagal mengubah urutan slide.",
    };
  }
}

/**
 * Reset slides to system defaults
 */
export async function resetSlidersToDefaultAction(): Promise<{
  success: boolean;
  message: string;
}> {
  const access = await checkAccess("publish_news");
  if ("refusal" in access) return access.refusal;

  return await saveSlidersAction(DEFAULT_HERO_SLIDES);
}
