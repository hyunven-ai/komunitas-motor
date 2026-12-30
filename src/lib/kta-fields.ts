/**
 * Where the member's details go on /images/kta-template.webp, in pixels of that 1024x682 picture.
 * Each box is the inside of a field, clear of its slanted ends, so text centred in it sits right.
 */
export const KTA_WIDTH = 1024;
export const KTA_HEIGHT = 682;

export interface KtaBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const KTA_FIELDS = {
  name: { left: 319, top: 243, width: 333, height: 41 },
  number: { left: 319, top: 334, width: 333, height: 41 },
  nrta: { left: 319, top: 421, width: 165, height: 37 },
  plate: { left: 547, top: 421, width: 165, height: 37 },
  validUntil: { left: 361, top: 513, width: 365, height: 42 },
  validity: { left: 210, top: 580, width: 176, height: 28 },
  joined: { left: 184, top: 611, width: 169, height: 27 },
} satisfies Record<string, KtaBox>;

/** Height of a capital letter, in em, which is what has to be centred in a field */
export const NAME_CAPITAL = 0.81;
export const MONO_CAPITAL = 0.71;
/** Every letter of the monospaced font is this wide, in em */
const MONO_ADVANCE = 0.6;
/** Letter spacing of the name, in em */
export const NAME_SPACING = 0.05;
const NAME_SIZE = 29;
const NAME_SMALLEST_ONE_LINE = 18;
const NAME_TWO_LINES = 16;

/** Font size in card pixels: the wanted size, or smaller when the text would leave its field */
export function monoSize(text: string, box: KtaBox, wanted: number): number {
  return Math.min(wanted, box.width / (Math.max(text.length, 1) * MONO_ADVANCE));
}

/** Baseline that puts capitals of this size in the middle of a field */
export function baseline(box: KtaBox, size: number, capital: number): number {
  return box.top + (box.height + size * capital) / 2;
}

/** Upper bound for the width of an upper-case name in the display font, in em */
export function nameWidth(name: string): number {
  return Array.from(name).reduce((sum, letter) => {
    const width = /[MW]/.test(letter) ? 0.7 : /[I .,'’-]/.test(letter) ? 0.32 : 0.61;
    return sum + width + NAME_SPACING;
  }, 0);
}

/** A name shrinks to fit one line, and goes on two lines when it would become too small to read */
export function nameLayout(fullName: string): { size: number; lines: string[] } {
  const name = fullName.trim().replace(/\s+/g, " ").toUpperCase();
  const fit = (lines: string[], wanted: number) =>
    Math.min(wanted, KTA_FIELDS.name.width / Math.max(...lines.map(nameWidth), 1));

  const oneLine = fit([name], NAME_SIZE);
  const words = name.split(" ");
  if (oneLine >= NAME_SMALLEST_ONE_LINE || words.length === 1) return { size: oneLine, lines: [name] };

  // Break where the longer of the two lines is shortest
  const breaks = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  const lines = breaks.reduce((best, next) => (fit(next, Infinity) > fit(best, Infinity) ? next : best));
  return { size: fit(lines, NAME_TWO_LINES), lines };
}
