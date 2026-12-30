import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SlidePhotoCredit } from "@/components/home/slide-photo-credit";
import { parsePhotoCredit, withCheckedCredits } from "@/features/sliders/photo-credit";
import { DEFAULT_HERO_SLIDES } from "@/features/sliders/types";

const credit = {
  author: "Wadaihangit",
  license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
  sourceUrl: "https://commons.wikimedia.org/wiki/File:Gerbang_Cap_Go_Meh_Singkawang.jpg",
};
const html = (c?: typeof credit) => renderToStaticMarkup(createElement(SlidePhotoCredit, { credit: c }));

describe("slide photo credit", () => {
  it("keeps a full credit and drops an empty one", () => {
    expect(parsePhotoCredit(credit)).toEqual(credit);
    expect(parsePhotoCredit({ author: " ", license: "", licenseUrl: "", sourceUrl: "" })).toBeUndefined();
    expect(parsePhotoCredit(undefined)).toBeUndefined();
  });

  it("only accepts https links and needs a photographer", () => {
    expect(() => parsePhotoCredit({ ...credit, sourceUrl: "javascript:alert(1)" })).toThrow("https://");
    expect(() => parsePhotoCredit({ ...credit, licenseUrl: "http://example.com" })).toThrow("https://");
    expect(() => parsePhotoCredit({ ...credit, author: "" })).toThrow("fotografer");
    expect(() => parsePhotoCredit({ ...credit, license: "" })).toThrow("lisensi");
  });

  it("leaves slides without a credit as they were", () => {
    expect(withCheckedCredits(DEFAULT_HERO_SLIDES)).toEqual(DEFAULT_HERO_SLIDES);
  });

  it("links the source and license, and shows nothing without a credit", () => {
    expect(html(credit)).toContain(`href="${credit.sourceUrl}"`);
    expect(html(credit)).toContain(`href="${credit.licenseUrl}"`);
    expect(html()).toBe("");
    expect(html({ ...credit, sourceUrl: "javascript:alert(1)" })).not.toContain("javascript");
  });
});
