export const SIDE_WIDTH_MIN = 220;
export const SIDE_WIDTH_MAX = 420;
export const SIDE_CONTENT_MIN = 320;

export function clampSideWidth(width, viewportWidth = globalThis.innerWidth || SIDE_WIDTH_MAX + SIDE_CONTENT_MIN) {
  const numeric = Number(width);
  if (!Number.isFinite(numeric)) return SIDE_WIDTH_MIN;
  const availableMaximum = Math.max(SIDE_WIDTH_MIN, Math.min(SIDE_WIDTH_MAX, viewportWidth - SIDE_CONTENT_MIN));
  return Math.min(availableMaximum, Math.max(SIDE_WIDTH_MIN, numeric));
}

export function readSideWidth(storage, viewportWidth) {
  try {
    const raw = storage?.getItem('hub-side-width');
    if (raw === null || raw === '') return null;
    const width = Number(raw);
    return Number.isFinite(width) ? clampSideWidth(width, viewportWidth) : null;
  } catch {
    return null;
  }
}

export function writeSideWidth(storage, width) {
  try {
    storage?.setItem('hub-side-width', String(width));
  } catch {
    // Private browsing or storage restrictions can make persistence unavailable.
  }
}
