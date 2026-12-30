import { z } from "zod";
import type { HeroSlide, PhotoCredit } from "./types";

const httpsLink = (label: string) =>
  z
    .string()
    .trim()
    .max(500, `${label} terlalu panjang.`)
    .refine((v) => v === "" || isHttpsUrl(v), `${label} harus berupa alamat lengkap yang diawali https://`)
    .optional();

const photoCreditSchema = z
  .object({
    author: z.string().trim().max(120, "Nama fotografer terlalu panjang."),
    license: z.string().trim().max(60, "Nama lisensi terlalu panjang.").optional(),
    licenseUrl: httpsLink("Tautan lisensi"),
    sourceUrl: httpsLink("Tautan sumber foto"),
  })
  .refine((c) => c.author || !(c.license || c.licenseUrl || c.sourceUrl), "Isi nama fotografer untuk kredit foto.")
  .refine((c) => c.license || !c.licenseUrl, "Isi nama lisensi untuk tautan lisensi.");

export function isHttpsUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

/** Checked credit, or undefined when every field is empty. Throws a message for the form when it is not valid. */
export function parsePhotoCredit(credit: PhotoCredit | null | undefined): PhotoCredit | undefined {
  if (!credit) return undefined;
  const result = photoCreditSchema.safeParse(credit);
  if (!result.success) throw new Error(result.error.issues[0].message);
  const { author, license, licenseUrl, sourceUrl } = result.data;
  if (!author) return undefined;
  return {
    author,
    ...(license && { license }),
    ...(licenseUrl && { licenseUrl }),
    ...(sourceUrl && { sourceUrl }),
  };
}

/** Slides ready to store: credits checked, and left out where there is none */
export function withCheckedCredits(slides: HeroSlide[]): HeroSlide[] {
  return slides.map(({ photoCredit, ...slide }) => {
    const credit = parsePhotoCredit(photoCredit);
    return credit ? { ...slide, photoCredit: credit } : slide;
  });
}
