/** Member photo on the KTA. The size keeps the 4:5 shape of the photo frame on the card. */
export const PHOTO_WIDTH = 640;
export const PHOTO_HEIGHT = 800;
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

export interface CropPosition {
  /** 1 shows as much of the picture as fits the frame */
  zoom: number;
  /** 0 is the left or top edge of the picture, 1 the right or bottom edge */
  x: number;
  y: number;
}

/** The part of a picture that lands in the photo frame, in pixels of that picture */
export function cropArea(imageWidth: number, imageHeight: number, { zoom, x, y }: CropPosition) {
  const ratio = PHOTO_WIDTH / PHOTO_HEIGHT;
  const width = Math.min(imageWidth, imageHeight * ratio) / zoom;
  const height = width / ratio;
  return { left: (imageWidth - width) * x, top: (imageHeight - height) * y, width, height };
}

/** Move the crop by a share of the frame, so the picture follows the finger */
export function moveCrop(
  imageWidth: number,
  imageHeight: number,
  position: CropPosition,
  dragX: number,
  dragY: number
): CropPosition {
  const { width, height } = cropArea(imageWidth, imageHeight, position);
  const shift = (current: number, drag: number, size: number, slack: number) =>
    slack < 1 ? current : Math.min(1, Math.max(0, current - (drag * size) / slack));
  return {
    zoom: position.zoom,
    x: shift(position.x, dragX, width, imageWidth - width),
    y: shift(position.y, dragY, height, imageHeight - height),
  };
}

export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/** Every member has an own folder, so one member can never replace or delete another's photo */
export const photoFolder = (userId: string) => `member-photos/${userId}/`;

/** Storage key of a photo this member uploaded, or null when the address is anything else */
export function ownPhotoKey(url: string | null | undefined, userId: string, publicUrl: (key: string) => string) {
  const folder = photoFolder(userId);
  const base = publicUrl(folder);
  if (!url?.startsWith(base)) return null;
  const name = url.slice(base.length);
  return /^[a-z0-9-]+\.jpg$/.test(name) ? folder + name : null;
}
