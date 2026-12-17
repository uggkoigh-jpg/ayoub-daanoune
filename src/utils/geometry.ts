export interface ContainedImageRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Computes the exact rendered box of an `object-contain` image inside its container.
 * Used by the Optical Crystal Magnifying Loupe so it ONLY activates over rendered image bounds.
 */
export function getContainedImageRect(
  containerWidth: number,
  containerHeight: number,
  naturalWidth: number,
  naturalHeight: number,
  boxLeft = 0,
  boxTop = 0,
): ContainedImageRect {
  const cw = Math.max(1, containerWidth);
  const ch = Math.max(1, containerHeight);
  const nw = Math.max(1, naturalWidth || cw);
  const nh = Math.max(1, naturalHeight || ch);

  const scale = Math.min(cw / nw, ch / nh);
  const width = nw * scale;
  const height = nh * scale;
  const left = boxLeft + (cw - width) * 0.5;
  const top = boxTop + (ch - height) * 0.5;

  return { left, top, width, height };
}

export function isPointInsideRect(
  x: number,
  y: number,
  rect: ContainedImageRect,
  padRatioX = 0,
  padRatioY = 0,
): boolean {
  const insetX = rect.width * padRatioX;
  const insetY = rect.height * padRatioY;
  return (
    x >= rect.left + insetX &&
    x <= rect.left + rect.width - insetX &&
    y >= rect.top + insetY &&
    y <= rect.top + rect.height - insetY
  );
}
