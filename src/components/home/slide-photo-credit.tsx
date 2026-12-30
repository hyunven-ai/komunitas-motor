import { isHttpsUrl } from "@/features/sliders/photo-credit";
import type { PhotoCredit } from "@/features/sliders/types";

const LINK = "underline decoration-white/40 underline-offset-2 hover:text-white hover:decoration-white";

function CreditText({ text, href }: { text: string; href?: string }) {
  if (!isHttpsUrl(href)) return <>{text}</>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={LINK}>
      {text}
    </a>
  );
}

/** Photographer and license of the photo on screen. Shows nothing for a photo without a credit. */
export function SlidePhotoCredit({ credit }: { credit?: PhotoCredit }) {
  if (!credit?.author) return null;
  return (
    <p className="min-w-0 text-xs leading-5 text-neutral-300">
      Foto: <CreditText text={credit.author} href={credit.sourceUrl} />
      {credit.license && (
        <>
          , <span className="whitespace-nowrap"><CreditText text={credit.license} href={credit.licenseUrl} /></span>
        </>
      )}
    </p>
  );
}
