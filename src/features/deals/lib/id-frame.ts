/** A Philippine ID card's shape: the standard ID-1 card, 85.6 × 54 mm. */
export const ID_CARD_RATIO = 85.6 / 54;

/**
 * Where the ID frame sits in a camera picture `width` × `height` pixels: centred, as large as
 * fits with a margin, in the card's shape. In whole pixels, so the crop is exact.
 */
export function idFrame(width: number, height: number, margin = 0.08) {
  const fit = Math.min(width * (1 - 2 * margin), height * (1 - 2 * margin) * ID_CARD_RATIO);
  const frameWidth = Math.round(fit);
  const frameHeight = Math.round(fit / ID_CARD_RATIO);
  return {
    x: Math.round((width - frameWidth) / 2),
    y: Math.round((height - frameHeight) / 2),
    width: frameWidth,
    height: frameHeight,
  };
}
