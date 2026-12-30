import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { auditStaff } from "@/lib/audit";
import { fetchGalleryAlbumsList, type AlbumPhotoItem } from "@/features/gallery/queries";
import { buildAlbumDescription, parseAlbumDescription } from "@/features/gallery/album-description";
import { deleteGalleryAlbumAction } from "@/features/cms/actions";
import { checkAccess } from "@/lib/permissions/require-staff";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const access = await checkAccess("manage_gallery");
    if ("refusal" in access) return NextResponse.json(access.refusal, { status: access.status });
    const albums = await fetchGalleryAlbumsList();
    return NextResponse.json({
      success: true,
      data: albums,
    });
  } catch (err: unknown) {
    console.error("GET /api/admin/albums error:", err);
    return NextResponse.json({ success: false, message: "Gagal memuat album galeri." }, { status: 500 });
  }
}

/**
 * PUT /api/admin/albums: edit an album ("edit_album") or link uploaded photos ("add_photos")
 */
export async function PUT(req: NextRequest) {
  try {
    const access = await checkAccess("manage_gallery");
    if ("refusal" in access) return NextResponse.json(access.refusal, { status: access.status });
    const body = await req.json();
    const { albumSlug, albumId, action, photoUrls } = body;

    if (!albumSlug && !albumId) {
      return NextResponse.json(
        { success: false, message: "Slug atau ID album wajib diberikan." },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: album, error: findError } = await supabase
      .from("gallery_albums")
      .select("*")
      .eq(albumId ? "id" : "slug", albumId || albumSlug)
      .maybeSingle();

    if (findError) throw new Error(findError.message);
    if (!album) {
      return NextResponse.json(
        { success: false, message: "Album tidak ditemukan di database." },
        { status: 404 }
      );
    }

    const current = parseAlbumDescription(album.description, album.title);
    let update: Record<string, unknown>;
    let message: string;

    if (action === "edit_album") {
      update = {
        title: body.title || album.title,
        slug: body.newSlug || album.slug,
        cover_image_url: body.coverImageUrl || album.cover_image_url,
        is_public: body.isPublic ?? album.is_public,
        description: buildAlbumDescription({
          description: body.description ?? current.description,
          location: body.location ?? current.location,
          category: body.category || current.category,
          date: body.date ?? current.date,
          photos: Array.isArray(body.photos) ? body.photos : current.photos,
        }),
      };
      message = "Perubahan album berhasil disimpan!";
    } else if (action === "add_photos" && Array.isArray(photoUrls)) {
      const photos: AlbumPhotoItem[] = [...current.photos];
      if (album.cover_image_url && !photos.some((p) => p.url === album.cover_image_url)) {
        photos.unshift({ url: album.cover_image_url, caption: album.title });
      }
      const captions: Record<string, string> = body.captions ?? {};
      for (const url of photoUrls) {
        if (typeof url === "string" && url && !photos.some((p) => p.url === url)) {
          photos.push({ url, caption: captions[url] || album.title });
        }
      }
      update = { description: buildAlbumDescription({ ...current, photos }) };
      message = `${photoUrls.length} foto berhasil ditautkan ke album.`;
    } else {
      return NextResponse.json({ success: false, message: "Aksi tidak dikenali." }, { status: 400 });
    }

    const { error } = await supabase.from("gallery_albums").update(update).eq("id", album.id);
    if (error) {
      const taken = error.code === "23505";
      return NextResponse.json(
        { success: false, message: taken ? "Slug URL ini sudah dipakai album lain." : error.message },
        { status: taken ? 409 : 500 }
      );
    }

    await auditStaff("UPDATE_ALBUM", "gallery_albums", album.id, album.title);

    return NextResponse.json({ success: true, message });
  } catch (err: unknown) {
    console.error("PUT /api/admin/albums error:", err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Terjadi kesalahan server.",
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/albums: Delete album and associated media
 */
export async function DELETE(req: NextRequest) {
  try {
    const access = await checkAccess("manage_gallery");
    if ("refusal" in access) return NextResponse.json(access.refusal, { status: access.status });
    const body = await req.json().catch(() => ({}));
    const { albumId, id, slug } = body;
    const target = id || albumId || slug;

    if (!target) {
      return NextResponse.json(
        { success: false, message: "ID atau slug album wajib disertakan." },
        { status: 400 }
      );
    }

    const result = await deleteGalleryAlbumAction(target);
    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  } catch (err: unknown) {
    console.error("DELETE /api/admin/albums error:", err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Gagal menghapus album.",
      },
      { status: 500 }
    );
  }
}
