import type { Malahfa, StoreSettings } from '../types';

export interface SupabaseMalahfaRow {
  id: string;
  title: string;
  category: string;
  subtype: string;
  price: number;
  info: string;
  length_meters: string;
  tags: string[];
  closet_url: string | null;
  unfolded_url: string | null;
  folded_url: string | null;
  wrapped_url: string | null;
  crop_zoom: number;
  crop_y: number;
  crop_focus_x: number;
  crop_tolerance: number;
  crop_area: { x: number; y: number; width: number; height: number } | null;
  swatch_color: string;
  featured: boolean;
  sort_order: number;
  created_at: number;
  updated_at: number;
}

export function isBase64DataUrl(value?: string | null): value is string {
  return typeof value === 'string' && value.startsWith('data:');
}

export function isLocalOnlyMediaUrl(value?: string | null): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim().toLowerCase();
  return trimmed.startsWith('data:') || trimmed.startsWith('blob:');
}

export function buildAsciiStoragePath(
  folder: string,
  ext = 'jpg',
  timestamp = Date.now(),
  rand = Math.random().toString(36).slice(2, 8),
): string {
  const cleanFolder = folder
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9/_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/\/+/g, '/')
    .replace(/^[/-]+|[/-]+$/g, '') || 'uploads';
  const cleanExt = ext.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const cleanRand = (rand.replace(/[^a-zA-Z0-9]/g, '') || 'img').slice(0, 8);
  return `${cleanFolder}/${timestamp}-${cleanRand}.${cleanExt}`;
}

export function appendCacheBust(url: string, version?: number): string {
  if (!url || !version || !/^https?:\/\//i.test(url)) {
    return url;
  }
  try {
    const parsed = new URL(url);
    parsed.searchParams.set('v', String(version));
    return parsed.toString();
  } catch {
    const clean = url.replace(/([?&])v=[^&]*/g, '$1').replace(/[?&]$/, '');
    const sep = clean.includes('?') ? '&' : '?';
    return `${clean}${sep}v=${version}`;
  }
}

export function shouldAcceptIndexedDbHydration(cloudAlreadyResolved: boolean): boolean {
  return !cloudAlreadyResolved;
}

export function mapMalahfaToRow(item: Malahfa): SupabaseMalahfaRow {
  const rawPrice = Math.round(Number(item.unitPrice) || 350);
  return {
    id: item.id,
    title: item.name,
    category: item.shelfId || item.categoryId || 'gaz',
    subtype: item.fabricSubtype,
    price: Math.max(1, rawPrice),
    info: item.description || '',
    length_meters: item.lengthMeters || '4.5',
    tags: Array.isArray(item.tags) ? item.tags : [],
    closet_url:
      item.images?.strip && !isLocalOnlyMediaUrl(item.images.strip) ? item.images.strip : null,
    unfolded_url:
      item.images?.unfolded && !isLocalOnlyMediaUrl(item.images.unfolded)
        ? item.images.unfolded
        : null,
    folded_url:
      item.images?.folded && !isLocalOnlyMediaUrl(item.images.folded)
        ? item.images.folded
        : null,
    wrapped_url:
      item.images?.wrapped && !isLocalOnlyMediaUrl(item.images.wrapped)
        ? item.images.wrapped
        : null,
    crop_zoom: Number(item.stripCrop?.zoom ?? 1),
    crop_y: Number(item.stripCrop?.offsetY ?? 0),
    crop_focus_x: Number(item.stripCrop?.focusX ?? 50),
    crop_tolerance: Number(item.stripCrop?.chromaTolerance ?? 24),
    crop_area: item.stripCrop?.croppedAreaPixels ?? null,
    swatch_color: item.swatchColor || '#EAE6DF',
    featured: Boolean(item.featured),
    sort_order: Number(item.order ?? 0),
    created_at: Number(item.createdAt || Date.now()),
    updated_at: Number(item.updatedAt || Date.now()),
  };
}

export function mapRowToMalahfa(row: SupabaseMalahfaRow): Malahfa {
  return {
    id: String(row.id),
    name: String(row.title || ''),
    categoryId: String(row.category || 'gaz'),
    shelfId: String(row.category || 'gaz'),
    tags: Array.isArray(row.tags) ? row.tags : [],
    order: Number(row.sort_order ?? 0),
    fabricSubtype: String(row.subtype || 'كاز طبيعي ناصع'),
    lengthMeters: String(row.length_meters || '4.5'),
    description: String(row.info || ''),
    unitPrice: Number(row.price || 350),
    images: {
      ...(row.closet_url ? { strip: row.closet_url } : {}),
      ...(row.unfolded_url ? { unfolded: row.unfolded_url } : {}),
      ...(row.folded_url ? { folded: row.folded_url } : {}),
      ...(row.wrapped_url ? { wrapped: row.wrapped_url } : {}),
    },
    stripCrop: {
      focusX: Number(row.crop_focus_x ?? 50),
      zoom: Number(row.crop_zoom ?? 1),
      offsetY: Number(row.crop_y ?? 0),
      chromaTolerance: Number(row.crop_tolerance ?? 24),
      ...(row.crop_area ? { croppedAreaPixels: row.crop_area } : {}),
    },
    swatchColor: String(row.swatch_color || '#EAE6DF'),
    featured: Boolean(row.featured),
    createdAt: Number(row.created_at || Date.now()),
    updatedAt: Number(row.updated_at || Date.now()),
  };
}

export function sanitizeSettingsForCloud(settings: StoreSettings): StoreSettings {
  const clean: Record<string, unknown> = { ...settings };
  delete clean.adminPasscodeHash;
  return {
    ...(clean as unknown as StoreSettings),
    brandLogoUrl: isLocalOnlyMediaUrl(settings.brandLogoUrl) ? undefined : settings.brandLogoUrl,
    backgroundImageUrl: isLocalOnlyMediaUrl(settings.backgroundImageUrl)
      ? undefined
      : settings.backgroundImageUrl,
    storeAudioUrl: isLocalOnlyMediaUrl(settings.storeAudioUrl) ? undefined : settings.storeAudioUrl,
  };
}
