export interface PixelBoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SmartCropOptions {
  /** Color distance tolerance (10-70) from studio wall background */
  tolerance?: number;
  /** Optional slice index (0..totalSlices-1) to showcase varied vertical drape folds across a wide photograph */
  sliceIndex?: number;
  totalSlices?: number;
  /** Target strip width/height ratio (default 170 / 480) */
  targetWidth?: number;
  targetHeight?: number;
}

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number {
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

/**
 * Pure Canvas Pixel Bounding-Box Scanner:
 * Analyzes an RGBA image buffer (e.g. a Malahfa studio photograph on #FAF6F0 / white),
 * locates uniform wall margins + any horizontal top brass bar gap,
 * and returns a clean cloth-only crop rectangle so zero wall edges or duplicate rods appear inside the strip.
 */
export function computeFabricBoundingBoxFromPixels(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = 24,
): PixelBoundingBox {
  if (width <= 8 || height <= 8 || pixels.length < width * height * 4) {
    return { x: 0, y: 0, width: Math.max(1, width), height: Math.max(1, height) };
  }

  // Sample average outer background color from top-left and top-right corners
  const cornerSamples: Array<[number, number]> = [
    [2, 2],
    [Math.max(0, width - 3), 2],
    [2, Math.floor(height * 0.25)],
    [Math.max(0, width - 3), Math.floor(height * 0.25)],
  ];
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (const [sx, sy] of cornerSamples) {
    const idx = (sy * width + sx) * 4;
    sumR += pixels[idx];
    sumG += pixels[idx + 1];
    sumB += pixels[idx + 2];
  }
  const bgR = sumR / cornerSamples.length;
  const bgG = sumG / cornerSamples.length;
  const bgB = sumB / cornerSamples.length;

  const safeTol = Math.max(8, Math.min(80, tolerance));

  // Measure non-background density per column & row (plus local luminance contrast so bright white cotton over cream wall still registers)
  const rowActive = new Float32Array(height);
  const rowContrast = new Float32Array(height);
  const colActive = new Float32Array(width);
  const rowBrassGold = new Float32Array(height);

  for (let y = 0; y < height; y += 1) {
    let activeCount = 0;
    let contrastSum = 0;
    let brassCount = 0;
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      const d = colorDist(r, g, b, bgR, bgG, bgB);

      // Horizontal gradient detects woven texture & cloth edge folds even when white fabric sits over cream wall
      let grad = 0;
      if (x > 0) {
        const prev = idx - 4;
        grad =
          Math.abs(r - pixels[prev]) +
          Math.abs(g - pixels[prev + 1]) +
          Math.abs(b - pixels[prev + 2]);
      }

      if (d > safeTol || grad > safeTol * 0.85) {
        activeCount += 1;
        colActive[x] += 1;
      }
      contrastSum += grad;

      // Detect brushed brass / dark metallic rod pixels in the upper section (warm yellow/brown hue: R > G > B with strong delta)
      if (y < height * 0.3 && r - b > 34 && r > 65 && d > safeTol * 0.9) {
        brassCount += 1;
      }
    }
    rowActive[y] = activeCount / width;
    rowContrast[y] = contrastSum / width;
    rowBrassGold[y] = brassCount / width;
  }

  // Find horizontal fabric bounds where at least 14% of column pixels are cloth/textured
  let left = 0;
  while (left < width * 0.4 && colActive[left] / height < 0.14) left += 1;

  let right = width - 1;
  while (right > width * 0.6 && colActive[right] / height < 0.14) right -= 1;

  // Find top & bottom edges
  let top = 0;
  while (top < height * 0.35 && rowActive[top] < 0.08 && rowContrast[top] < 6) top += 1;

  // Detect any horizontal top brass rod bar & skip strictly below it so no second rod appears in strip
  let rodBottomY = top;
  let sawRodBand = false;
  const maxRodScanY = Math.floor(height * 0.28);
  for (let y = top; y < maxRodScanY; y += 1) {
    if (rowBrassGold[y] > 0.07) {
      sawRodBand = true;
      rodBottomY = y + 1;
    } else if (sawRodBand && y > rodBottomY + 4) {
      break;
    }
  }
  if (sawRodBand) {
    top = Math.min(Math.floor(height * 0.32), rodBottomY + Math.max(4, Math.round(height * 0.025)));
  } else if (top > 0) {
    top = Math.min(Math.floor(height * 0.32), top + Math.max(2, Math.round(height * 0.015)));
  }

  let bottom = height - 1;
  while (bottom > top + height * 0.35 && rowActive[bottom] < 0.1 && rowContrast[bottom] < 6) {
    bottom -= 1;
  }

  // Apply gentle inward safety trim (2%) so studio wall slivers at left/right/bottom hems never leak in
  const rawW = Math.max(1, right - left + 1);
  const rawH = Math.max(1, bottom - top + 1);
  const trimX = Math.round(rawW * 0.025);
  const trimBottom = Math.round(rawH * 0.02);

  const finalX = Math.max(0, Math.min(width - 2, left + trimX));
  const finalY = Math.max(0, Math.min(height - 2, top));
  const finalW = Math.max(Math.round(width * 0.2), rawW - trimX * 2);
  const finalH = Math.max(Math.round(height * 0.35), rawH - trimBottom);

  return {
    x: finalX,
    y: finalY,
    width: Math.min(width - finalX, finalW),
    height: Math.min(height - finalY, finalH),
  };
}

const smartCropCache = new Map<string, string>();

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Crops an exact rectangle (or react-easy-crop pixel area) into a pure edge-to-edge vertical wardrobe strip.
 */
export async function cropStripFromAreaPixels(
  imageSrc: string,
  area: PixelBoundingBox,
  targetWidth = 180,
  targetHeight = 468,
): Promise<string> {
  const img = await loadImageElement(imageSrc);
  const sw = img.naturalWidth || 1;
  const sh = img.naturalHeight || 1;

  const sx = Math.max(0, Math.min(sw - 1, area.x));
  const sy = Math.max(0, Math.min(sh - 1, area.y));
  const sWidth = Math.max(1, Math.min(sw - sx, area.width));
  const sHeight = Math.max(1, Math.min(sh - sy, area.height));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return imageSrc;

  // object-cover fill from the exact cropped region so zero gaps or wall margins exist
  const scale = Math.max(targetWidth / sWidth, targetHeight / sHeight);
  const drawW = sWidth * scale;
  const drawH = sHeight * scale;
  const dx = (targetWidth - drawW) * 0.5;
  const dy = (targetHeight - drawH) * 0.5;

  // Draw cropped image region through an intermediate canvas to strictly honor area bounds
  const sliceCanvas = document.createElement('canvas');
  sliceCanvas.width = Math.max(1, Math.round(sWidth));
  sliceCanvas.height = Math.max(1, Math.round(sHeight));
  const sctx = sliceCanvas.getContext('2d');
  if (!sctx) return imageSrc;
  sctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, sliceCanvas.width, sliceCanvas.height);

  ctx.drawImage(sliceCanvas, dx, dy, drawW, drawH);

  // Subtle side-seam depth shading for adjacent strips inside the cabinet
  const sideDepth = ctx.createLinearGradient(0, 0, targetWidth, 0);
  sideDepth.addColorStop(0, 'rgba(0,0,0,0.22)');
  sideDepth.addColorStop(0.08, 'rgba(255,255,255,0.04)');
  sideDepth.addColorStop(0.92, 'rgba(0,0,0,0.03)');
  sideDepth.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = sideDepth;
  ctx.fillRect(0, 0, targetWidth, targetHeight);

  return canvas.toDataURL('image/webp', 0.9);
}

/**
 * Full Smart Fabric Auto-Cropper:
 * Scans uploaded photo pixels, strips outer studio wall margins & top brass rod,
 * and outputs a crisp vertical wardrobe strip (`object-cover`) ready for the continuous rod.
 */
export async function autoExtractFabricCrop(
  imageSrc: string,
  options: SmartCropOptions = {},
): Promise<{ dataUrl: string; bbox: PixelBoundingBox }> {
  const tolerance = options.tolerance ?? 24;
  const sliceIndex = options.sliceIndex ?? 0;
  const totalSlices = Math.max(1, options.totalSlices ?? 1);
  const targetWidth = options.targetWidth ?? 180;
  const targetHeight = options.targetHeight ?? 468;

  const cacheKey = `${imageSrc.slice(0, 120)}|${tolerance}|${sliceIndex}|${totalSlices}`;
  const cached = smartCropCache.get(cacheKey);

  const img = await loadImageElement(imageSrc);
  const natW = img.naturalWidth || 600;
  const natH = img.naturalHeight || 800;

  const scanMax = 320;
  const scanScale = Math.min(1, scanMax / Math.max(natW, natH));
  const scanW = Math.max(16, Math.round(natW * scanScale));
  const scanH = Math.max(16, Math.round(natH * scanScale));

  const scanCanvas = document.createElement('canvas');
  scanCanvas.width = scanW;
  scanCanvas.height = scanH;
  const scanCtx = scanCanvas.getContext('2d');
  if (!scanCtx) {
    return {
      dataUrl: imageSrc,
      bbox: { x: 0, y: 0, width: natW, height: natH },
    };
  }
  scanCtx.drawImage(img, 0, 0, scanW, scanH);
  const imgData = scanCtx.getImageData(0, 0, scanW, scanH);
  const smallBox = computeFabricBoundingBoxFromPixels(imgData.data, scanW, scanH, tolerance);

  const fullBox: PixelBoundingBox = {
    x: Math.round(smallBox.x / scanScale),
    y: Math.round(smallBox.y / scanScale),
    width: Math.max(16, Math.round(smallBox.width / scanScale)),
    height: Math.max(16, Math.round(smallBox.height / scanScale)),
  };

  // Optional natural vertical-fold slice when extracting multiple wardrobe pieces from a wide close-up photo
  let slicedBox = fullBox;
  if (totalSlices > 1) {
    const sliceW = Math.max(Math.round(fullBox.width * 0.34), Math.round(fullBox.height * (targetWidth / targetHeight)));
    const travel = Math.max(0, fullBox.width - sliceW);
    const ratio = (sliceIndex % totalSlices) / Math.max(1, totalSlices - 1);
    slicedBox = {
      x: Math.round(fullBox.x + travel * ratio),
      y: fullBox.y,
      width: Math.min(sliceW, fullBox.width),
      height: fullBox.height,
    };
  } else {
    // Center crop strictly matching vertical strip aspect ratio inside detected cloth bounds
    const desiredW = Math.min(fullBox.width, Math.round(fullBox.height * (targetWidth / targetHeight) * 1.15));
    slicedBox = {
      x: Math.round(fullBox.x + (fullBox.width - desiredW) * 0.5),
      y: fullBox.y,
      width: desiredW,
      height: fullBox.height,
    };
  }

  if (cached) {
    return { dataUrl: cached, bbox: slicedBox };
  }

  const dataUrl = await cropStripFromAreaPixels(imageSrc, slicedBox, targetWidth, targetHeight);
  smartCropCache.set(cacheKey, dataUrl);
  return { dataUrl, bbox: slicedBox };
}
