"use server";

import { checkAccess, currentStaffId, STAFF_ONLY } from "@/lib/permissions/require-staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { auditStaff } from "@/lib/audit";
import { buildAlbumDescription } from "@/features/gallery/album-description";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  newsArticleSchema,
  type NewsArticleInput,
  galleryAlbumSchema,
  type GalleryAlbumInput,
} from "./schemas";

export interface CmsActionResult<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  errors?: Record<string, string[]>;
}

/** Readable message for a failed save */
function saveError(error: { code?: string; message: string }): string {
  return error.code === "23505"
    ? "Slug URL ini sudah dipakai. Ganti slug atau judulnya, lalu simpan lagi."
    : error.message;
}

/** Publish date to store: set the first time an article goes live and kept after that */
async function publishDate(supabase: SupabaseClient, articleId: string, status: string) {
  if (status !== "published") return {};
  const { data, error } = await supabase
    .from("news_articles")
    .select("published_at")
    .eq("id", articleId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.published_at ? {} : { published_at: new Date().toISOString() };
}

/**
 * Admin creates or publishes a new news article
 */
export async function createNewsArticleAction(
  data: NewsArticleInput
): Promise<CmsActionResult<{ articleId: string }>> {
  const access = await checkAccess("publish_news");
  if ("refusal" in access) return access.refusal;

  const validation = newsArticleSchema.safeParse(data);
  if (!validation.success) {
    return {
      success: false,
      message: `Data artikel belum benar: ${validation.error.issues[0].message}`,
      errors: validation.error.flatten().fieldErrors,
    };
  }

  const isMock =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.includes("mock-project");

  if (isMock) {
    return {
      success: true,
      message: "Artikel berita berhasil disimpan dan dipublikasikan!",
      data: { articleId: `art_${Date.now()}` },
    };
  }

  try {
    const supabase = createAdminClient();

    const authorId = await currentStaffId();
    if (!authorId) return STAFF_ONLY;

    const finalContent = `<!--CATEGORY:${validation.data.category}-->\n<!--AUTHOR:${validation.data.authorName}-->\n${validation.data.content}`;

    const { data: inserted, error } = await supabase
      .from("news_articles")
      .insert({
        title: validation.data.title,
        slug: validation.data.slug,
        summary: validation.data.summary,
        content: finalContent,
        cover_image_url: validation.data.coverImageUrl,
        status: validation.data.status,
        published_at: validation.data.status === "published" ? new Date().toISOString() : null,
        author_id: authorId,
      })
      .select("id")
      .single();

    if (error) {
      return { success: false, message: saveError(error) };
    }

    await auditStaff("CREATE_NEWS", "news_articles", inserted.id, validation.data.title);

    return {
      success: true,
      message: "Artikel berita berhasil disimpan!",
      data: { articleId: inserted.id },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan internal";
    return { success: false, message: msg };
  }
}

/**
 * Update an existing news article
 */
export async function updateNewsArticleAction(
  articleId: string,
  data: NewsArticleInput
): Promise<CmsActionResult<{ articleId: string }>> {
  const access = await checkAccess("publish_news");
  if ("refusal" in access) return access.refusal;

  const validation = newsArticleSchema.safeParse(data);
  if (!validation.success) {
    return {
      success: false,
      message: `Data artikel belum benar: ${validation.error.issues[0].message}`,
      errors: validation.error.flatten().fieldErrors,
    };
  }

  try {
    const supabase = createAdminClient();

    const finalContent = `<!--CATEGORY:${validation.data.category}-->\n<!--AUTHOR:${validation.data.authorName}-->\n${validation.data.content}`;

    const { error } = await supabase
      .from("news_articles")
      .update({
        title: validation.data.title,
        slug: validation.data.slug,
        summary: validation.data.summary,
        content: finalContent,
        cover_image_url: validation.data.coverImageUrl,
        status: validation.data.status,
        ...(await publishDate(supabase, articleId, validation.data.status)),
        updated_at: new Date().toISOString(),
      })
      .eq("id", articleId);

    if (error) {
      return { success: false, message: saveError(error) };
    }

    await auditStaff("UPDATE_NEWS", "news_articles", articleId, validation.data.title);

    return {
      success: true,
      message: "Perubahan artikel berhasil disimpan!",
      data: { articleId },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
    return { success: false, message: msg };
  }
}

/**
 * Toggle publish status of article
 */
export async function updateNewsArticleStatusAction(
  articleId: string,
  newStatus: "draft" | "published"
): Promise<CmsActionResult> {
  const access = await checkAccess("publish_news");
  if ("refusal" in access) return access.refusal;

  try {
    const supabase = createAdminClient();

    const { data: changed, error } = await supabase
      .from("news_articles")
      .update({
        status: newStatus,
        ...(await publishDate(supabase, articleId, newStatus)),
        updated_at: new Date().toISOString(),
      })
      .eq("id", articleId)
      .select("title");

    if (error) return { success: false, message: saveError(error) };
    if (!changed.length) return { success: false, message: "Artikel tidak ditemukan. Muat ulang halaman." };
    await auditStaff(newStatus === "published" ? "PUBLISH_NEWS" : "UNPUBLISH_NEWS", "news_articles", articleId, changed[0].title);
    return { success: true, message: `Status artikel diubah menjadi ${newStatus.toUpperCase()}.` };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
    return { success: false, message: msg };
  }
}

/**
 * Delete a news article
 */
export async function deleteNewsArticleAction(articleId: string): Promise<CmsActionResult> {
  const access = await checkAccess("publish_news");
  if ("refusal" in access) return access.refusal;

  try {
    const supabase = createAdminClient();

    const { data: removed, error } = await supabase
      .from("news_articles")
      .delete()
      .eq("id", articleId)
      .select("title");
    if (error) return { success: false, message: saveError(error) };
    if (removed.length) await auditStaff("DELETE_NEWS", "news_articles", articleId, removed[0].title);
    return { success: true, message: "Artikel berhasil dihapus." };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
    return { success: false, message: msg };
  }
}

/**
 * Admin creates a new gallery album
 */
export async function createGalleryAlbumAction(
  data: GalleryAlbumInput
): Promise<CmsActionResult<{ albumId: string }>> {
  const access = await checkAccess("manage_gallery");
  if ("refusal" in access) return access.refusal;

  const validation = galleryAlbumSchema.safeParse(data);
  if (!validation.success) {
    return {
      success: false,
      message: `Data album galeri belum benar: ${validation.error.issues[0].message}`,
      errors: validation.error.flatten().fieldErrors,
    };
  }

  const isMock =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.includes("mock-project");

  if (isMock) {
    return {
      success: true,
      message: "Album dokumentasi baru berhasil diterbitkan ke galeri!",
      data: { albumId: `alb_${Date.now()}` },
    };
  }

  try {
    const supabase = createAdminClient();
    const userId = await currentStaffId();
    if (!userId) return STAFF_ONLY;

    // Location, category, date and photos have no column of their own
    const finalDescription = buildAlbumDescription({
      description: validation.data.description,
      location: validation.data.location,
      category: validation.data.category,
      date: validation.data.date,
      photos: [
        { url: validation.data.coverImageUrl, caption: `${validation.data.title} - Foto Sampul` },
      ],
    });

    const payload = {
      title: validation.data.title,
      slug: validation.data.slug,
      description: finalDescription,
      cover_image_url: validation.data.coverImageUrl,
      is_public: validation.data.isPublic,
      created_by: userId,
    };

    const { data: inserted, error } = await supabase
      .from("gallery_albums")
      .insert(payload)
      .select("id")
      .single();

    if (error) {
      return { success: false, message: saveError(error) };
    }

    await auditStaff("CREATE_ALBUM", "gallery_albums", inserted.id, validation.data.title);

    return {
      success: true,
      message: "Album galeri berhasil dibuat dan tersimpan permanen!",
      data: { albumId: inserted.id },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan internal";
    return { success: false, message: msg };
  }
}

/**
 * Delete a gallery album
 */
export async function deleteGalleryAlbumAction(albumId: string): Promise<CmsActionResult> {
  const access = await checkAccess("manage_gallery");
  if ("refusal" in access) return access.refusal;

  try {
    const supabase = createAdminClient();

    // Photos linked in gallery_media are removed together with the album
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(albumId);
    const { data: deleted, error } = await supabase
      .from("gallery_albums")
      .delete()
      .eq(isUUID ? "id" : "slug", albumId)
      .select("id, title");

    if (error) return { success: false, message: error.message };
    if (!deleted.length) return { success: false, message: "Album tidak ditemukan. Muat ulang halaman." };

    await auditStaff("DELETE_ALBUM", "gallery_albums", deleted[0].id, deleted[0].title);
    return { success: true, message: "Album dokumentasi berhasil dihapus." };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan saat menghapus album";
    return { success: false, message: msg };
  }
}
