import type { AlbumPhotoItem } from "./queries";

/** Album details that have no column of their own and are kept in the description */
export interface AlbumDetails {
  description: string;
  location: string;
  category: string;
  /** When the activity took place, as typed by staff */
  date: string;
  photos: AlbumPhotoItem[];
}

const tag = (name: string) => new RegExp(`<!--${name}:([\\s\\S]*?)-->`);

export function parseAlbumDescription(raw: string | null, title: string): AlbumDetails {
  let text = raw ?? "";
  const take = (name: string) => {
    const match = text.match(tag(name));
    if (match) text = text.replace(match[0], "").trim();
    return match?.[1].trim() ?? "";
  };
  const category = take("CATEGORY");
  const date = take("DATE");
  const photosJson = take("PHOTOS");

  let photos: AlbumPhotoItem[] = [];
  if (photosJson) {
    try {
      const parsed: unknown = JSON.parse(photosJson);
      if (Array.isArray(parsed)) {
        photos = parsed.map((p) => (typeof p === "string" ? { url: p, caption: title } : p));
      }
    } catch (err) {
      console.error(`Album photos unreadable (${title}):`, err);
    }
  }

  const located = text.match(/^\[(.*?)\]\s*([\s\S]*)$/);
  return {
    description: located ? located[2] : text,
    location: located ? located[1] : "",
    category: category || "Touring Resmi",
    date,
    photos,
  };
}

export function buildAlbumDescription(album: AlbumDetails): string {
  // "-->" inside a caption would end the comment early
  const photos = JSON.stringify(album.photos).replace(/-->/g, "--\\u003e");
  const clean = (value: string) => value.replace(/-->/g, "").trim();
  return [
    `${album.location ? `[${clean(album.location)}] ` : ""}${clean(album.description)}`,
    `<!--CATEGORY:${clean(album.category)}-->`,
    ...(album.date ? [`<!--DATE:${clean(album.date)}-->`] : []),
    `<!--PHOTOS:${photos}-->`,
  ].join("\n");
}
