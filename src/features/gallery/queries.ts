import { createClient } from "@/lib/supabase/server";
import { parseAlbumDescription } from "./album-description";
import { listR2Objects, getR2PublicUrl } from "@/lib/storage/r2";

export interface AlbumPhotoItem {
  url: string;
  caption?: string;
  key?: string;
}

export interface GalleryAlbumItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  location: string;
  date: string;
  photoCount: number;
  description: string;
  coverImageUrl: string;
  isPublic: boolean;
  photos: AlbumPhotoItem[];
  createdAt?: string;
}

/**
 * Fetch all gallery albums from Supabase and Cloudflare R2
 * Runs on server (SSR & API routes). Pass publicOnly on visitor pages to leave out private albums.
 */
export async function fetchGalleryAlbumsList({ publicOnly = false } = {}): Promise<GalleryAlbumItem[]> {
  try {
    let supabase;
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const { createAdminClient } = await import("@/lib/supabase/admin");
      supabase = createAdminClient();
    } else {
      supabase = await createClient();
    }

    // 1. Fetch real objects from Cloudflare R2 (strictly gallery folder)
    let allR2Photos: AlbumPhotoItem[] = [];
    try {
      const r2Objects = await listR2Objects("gallery");
      allR2Photos = r2Objects
        .filter(
          (o) =>
            o.Key &&
            o.Key.startsWith("gallery/") &&
            !o.Key.endsWith("/") &&
            /\.(jpe?g|png|webp|avif|gif)$/i.test(o.Key) &&
            (o.Size === undefined || o.Size > 100)
        )
        .map((o) => ({
          url: getR2PublicUrl(o.Key!),
          key: o.Key,
          caption: o.Key?.split("/").pop() || "Dokumentasi Touring",
        }));
    } catch (r2Err) {
      console.warn("Could not list R2 objects for albums:", r2Err);
    }

    // 2. Fetch database albums from Supabase
    let albumsQuery = supabase
      .from("gallery_albums")
      .select("*")
      .order("created_at", { ascending: false });
    if (publicOnly) albumsQuery = albumsQuery.eq("is_public", true);

    const { data: dbRows, error } = await albumsQuery;

    if (error) {
      console.error("fetchGalleryAlbumsList Supabase error:", error);
      return [];
    }

    const fetchedAlbums: GalleryAlbumItem[] = (dbRows || []).map((row) => {
      const { category, date, description: desc, location: loc, photos: storedPhotos } =
        parseAlbumDescription(row.description, row.title);
      let photos = storedPhotos;

      // If no explicit photos, link only R2 photos strictly matching this album's slug
      if (photos.length === 0) {
        const matchingSlugPhotos = allR2Photos.filter(
          (p) => p.key && p.key.toLowerCase().includes(row.slug.toLowerCase())
        );

        if (matchingSlugPhotos.length > 0) {
          photos = matchingSlugPhotos;
        }
      }

      // Ensure cover_image_url is included in the photos array
      if (row.cover_image_url) {
        const hasCover = photos.some((p) => p.url === row.cover_image_url);
        if (!hasCover) {
          photos = [
            { url: row.cover_image_url, caption: `${row.title} - Foto Sampul` },
            ...photos,
          ];
        } else {
          // Move cover photo to first position if found
          const coverItem = photos.find((p) => p.url === row.cover_image_url);
          photos = [
            coverItem!,
            ...photos.filter((p) => p.url !== row.cover_image_url),
          ];
        }
      }

      // Fallback if still empty
      if (photos.length === 0 && row.cover_image_url) {
        photos = [{ url: row.cover_image_url, caption: row.title }];
      }

      const dateStr = row.created_at
        ? new Date(row.created_at).toLocaleDateString("id-ID", {
            timeZone: "Asia/Jakarta",
            month: "long",
            year: "numeric",
          })
        : "Oktober 2026";

      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        category,
        location: loc || "Indonesia",
        date: date || dateStr,
        photoCount: photos.length || 1,
        description: desc,
        coverImageUrl:
          row.cover_image_url ||
          (photos[0]?.url ??
            "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80"),
        isPublic: row.is_public ?? true,
        photos,
        createdAt: row.created_at,
      };
    });

    // Database is source of truth. If DB is queried successfully, return fetchedAlbums directly
    return fetchedAlbums;
  } catch (err: unknown) {
    console.error("fetchGalleryAlbumsList error:", err);
    return [];
  }
}
