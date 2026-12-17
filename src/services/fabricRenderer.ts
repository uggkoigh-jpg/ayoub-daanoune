import type { Malahfa, MalahfaImages, MalahfaView } from '../types';
import { appendCacheBust } from '../utils/cloudMappers';
import {
  autoExtractFabricCrop,
  cropStripFromAreaPixels,
  type PixelBoundingBox,
} from './smartCrop';

export const REFERENCE_MALAHFA_PHOTOS: Record<MalahfaView, string> = {
  strip: '/assets/aistudio/__________________9d77e07d_4b759955.jpg',
  unfolded: '/assets/aistudio/___________9b8ba2d8_c4cc3ac1.jpg',
  folded: '/assets/aistudio/__________9aa011fd_313b11b7.jpg',
  wrapped: '/assets/aistudio/___________6cbd5719_0a84a8e4.jpg',
};

const stripExtractCache = new Map<string, string>();
const stripPendingMap = new Map<string, Promise<string>>();

/**
 * Returns the real photograph URL for a given Malahfa view.
 * Appends ?v=<updatedAt> cache-busting to HTTP/HTTPS cloud CDN URLs so newly uploaded photos load immediately.
 */
export function getMalahfaImageUrl(malahfa: Malahfa, view: MalahfaView): string {
  const custom = malahfa.images?.[view];
  if (custom) {
    if (view === 'strip' && custom.startsWith('/assets/')) {
      const cacheKey = `${malahfa.id}:${custom}:${malahfa.stripCrop?.focusX ?? 50}`;
      return stripExtractCache.get(cacheKey) || custom;
    }
    if (/^https?:\/\//i.test(custom)) {
      return appendCacheBust(custom, malahfa.updatedAt);
    }
    return custom;
  }
  return REFERENCE_MALAHFA_PHOTOS[view] || '';
}

/**
 * Lazily runs the Canvas Pixel Bounding-Box Scanner (`autoExtractFabricCrop`)
 * strictly for raw local `/assets/` reference studio images.
 * Already cropped cloud CDN (`https://...`) and `data:` strips are returned directly.
 */
export async function resolveSmartClosetStrip(malahfa: Malahfa): Promise<string> {
  const raw = malahfa.images?.strip || REFERENCE_MALAHFA_PHOTOS.strip;
  if (!raw || !raw.startsWith('/assets/')) {
    return /^https?:\/\//i.test(raw) ? appendCacheBust(raw, malahfa.updatedAt) : raw;
  }
  const focusSlice = Math.round(((malahfa.stripCrop?.focusX ?? 50) / 100) * 6);
  const cacheKey = `${malahfa.id}:${raw}:${malahfa.stripCrop?.focusX ?? 50}`;
  const cached = stripExtractCache.get(cacheKey);
  if (cached) return cached;

  const existingPromise = stripPendingMap.get(cacheKey);
  if (existingPromise) return existingPromise;

  const promise = autoExtractFabricCrop(raw, {
    tolerance: malahfa.stripCrop?.chromaTolerance ?? 24,
    sliceIndex: focusSlice,
    totalSlices: 7,
  })
    .then(({ dataUrl }) => {
      stripExtractCache.set(cacheKey, dataUrl);
      stripPendingMap.delete(cacheKey);
      return dataUrl;
    })
    .catch(() => {
      stripPendingMap.delete(cacheKey);
      return raw;
    });

  stripPendingMap.set(cacheKey, promise);
  return promise;
}

export function clearMalahfaRenderCache(malahfaId?: string): void {
  if (!malahfaId) {
    stripExtractCache.clear();
    return;
  }
  for (const key of Array.from(stripExtractCache.keys())) {
    if (key.startsWith(`${malahfaId}:`)) {
      stripExtractCache.delete(key);
    }
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });
}

export async function compressUploadedImage(file: File, maxDim = 1200): Promise<string> {
  const raw = await readFileAsDataUrl(file);
  const img = await loadImage(raw);
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return raw;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/webp', 0.9);
}

/**
 * Re-crops a strip photograph from react-easy-crop pixel coordinates.
 */
export async function composeStripFromCropArea(
  src: string,
  croppedAreaPixels: PixelBoundingBox,
): Promise<string> {
  return cropStripFromAreaPixels(src, croppedAreaPixels, 180, 468);
}

/**
 * Populates a full 4-view MalahfaImages record from a single real uploaded photograph
 * using programmatic Smart Fabric Auto-Crop (`autoExtractFabricCrop`) for the closet strip
 * while keeping the full authentic photograph crisp for showcase views.
 */
export async function generateDerivedViewsFromPhoto(
  fileOrDataUrl: File | string,
  tolerance = 24,
): Promise<{ images: MalahfaImages; bbox: PixelBoundingBox }> {
  const src =
    typeof fileOrDataUrl === 'string'
      ? fileOrDataUrl
      : await compressUploadedImage(fileOrDataUrl, 1200);
  const { dataUrl: strip, bbox } = await autoExtractFabricCrop(src, { tolerance });

  return {
    images: {
      strip,
      unfolded: src,
      folded: src,
      wrapped: src,
    },
    bbox,
  };
}
