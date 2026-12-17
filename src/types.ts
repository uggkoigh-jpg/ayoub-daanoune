export type MalahfaView = 'strip' | 'unfolded' | 'folded' | 'wrapped';

export type SpotlightView = 'unfolded' | 'folded' | 'wrapped';

export type WoodThemeId = 'walnut' | 'oak' | 'ebony' | 'champagne';

export type RodMetalId = 'brass' | 'silver' | 'matte-black';

export type ArabicFontId = 'Tajawal' | 'Cairo' | 'Amiri';

export type HeaderAlign = 'right' | 'center' | 'left';

export type HeaderStyleId = 'floating-pill' | 'frosted-bar' | 'minimal';

export type BrandDisplayMode = 'logo' | 'name' | 'both';

export type AnimationPresetId = 'ios-spring' | 'snappy' | 'classic';

export type BackgroundPresetId =
  | 'sand-stone'
  | 'warm-linen'
  | 'desert-dune'
  | 'moroccan-zellige'
  | 'custom';

export type PolicyPageKey = 'about' | 'privacy' | 'terms' | 'contact';

export type AudioMode = 'quran' | 'ambient' | 'custom';

export interface MalahfaImages {
  strip?: string;
  unfolded?: string;
  folded?: string;
  wrapped?: string;
}

export interface StripCropState {
  /** Pixel crop rectangle produced by react-easy-crop or smart scanner */
  croppedAreaPixels?: { x: number; y: number; width: number; height: number };
  /** Horizontal focus offset (0..100%) when slicing full-width cloth photography */
  focusX?: number;
  /** Optional zoom & y-offset */
  zoom?: number;
  offsetY?: number;
  /** Chroma tolerance (10..70) used for studio margin cleanup */
  chromaTolerance?: number;
}

export interface Malahfa {
  id: string;
  name: string;
  /** Primary category filter id (matches a shelf/category id) */
  categoryId: string;
  /** Optional secondary tag ids for cross-filtering (e.g. المناسبات & المطروز) */
  tags?: string[];
  /** Physical rod shelf id where the Malahfa hangs in the full wardrobe */
  shelfId: string;
  /** Ordering index inside its shelf */
  order: number;
  fabricSubtype: string;
  lengthMeters: string;
  description: string;
  unitPrice: number;
  /** Real photographs for the 4 positions (strip, unfolded, folded, wrapped) */
  images: MalahfaImages;
  /** Smart auto-crop / interactive react-easy-crop alignment state */
  stripCrop?: StripCropState;
  /** Fallback subtle background tone matching the fabric */
  swatchColor: string;
  featured?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ShelfCategory {
  id: string;
  label: string;
  /** Rod grouping; if true, renders its own horizontal metallic rod in 'all' view */
  isRod: boolean;
  order: number;
  /** Subtitle shown discreetly inside Admin Studio */
  note?: string;
}

export interface AdSenseConfig {
  enabled: boolean;
  publisherId: string;
  belowWardrobeSlotId: string;
  desktopSidebarSlotId: string;
}

export interface PolicyPages {
  about: { title: string; content: string };
  privacy: { title: string; content: string };
  terms: { title: string; content: string };
  contact: { title: string; content: string; email: string; city: string };
}

export interface HeaderVisibilityConfig {
  search: boolean;
  audio: boolean;
  cart: boolean;
  login: boolean;
}

export interface PricingEngineConfig {
  tier1Qty: number;
  tier2Qty: number;
  tier2HiddenDiscountPct: number;
  tier3Qty: number;
  tier3HiddenDiscountPct: number;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  whatsappNumber: string;

  // Header & Logo Customizer
  brandLogoUrl?: string;
  logoHeightPx: number;
  brandDisplayMode: BrandDisplayMode;
  logoAlign: HeaderAlign;
  titleAlign: HeaderAlign;
  navAlign: HeaderAlign;
  headerStyle: HeaderStyleId;
  showHeaderIcons: HeaderVisibilityConfig;

  // Atmosphere & Page Background Engine
  backgroundPreset: BackgroundPresetId;
  backgroundImageUrl?: string;
  bgBlurPx: number;
  bgBrightnessPct: number;
  bgWarmTintPct: number;
  glassIntensityPct: number;

  // Wardrobe & Typography Controls
  woodTheme: WoodThemeId;
  rodMetal: RodMetalId;
  sandBg: string;
  goldAccent: string;
  columnsPerRow: number;
  stripHeightPx: number;
  stripGapPx: number;
  stripRadiusPx: number;
  arabicFont: ArabicFontId;
  textScalePct: number;

  // Live UX Engine Controls
  animationPreset: AnimationPresetId;
  hoverLiftScale: number;
  loupeZoom: number;
  loupeSizePx: number;
  spotlightStageRatioPct: number;
  defaultSpotlightView: SpotlightView;
  sfxEnabled: boolean;
  sfxVolumePct: number;

  // Pricing Bundles & Hidden Discounts
  pricingConfig: PricingEngineConfig;

  categories: ShelfCategory[];
  adsense: AdSenseConfig;
  policies: PolicyPages;
  /** Optional cloud-hosted store ambient audio track */
  storeAudioUrl?: string;
  storeAudioName?: string;
}

export type TierQuantity = number;

export interface PricingTier {
  slotIndex: 1 | 2 | 3;
  quantity: number;
  label: string;
  unitPrice: number;
  originalTotal: number;
  savings: number;
  finalTotal: number;
}

export interface CartItem {
  malahfaId: string;
  tier: TierQuantity;
  /** Number of selected packs (e.g. 1 pack of 5 pieces = 5 pieces) */
  packCount: number;
}

export interface AuthSession {
  role: 'guest' | 'admin' | 'member';
  email?: string;
  displayName?: string;
  authenticatedAt: number;
}

export type CloudSyncStatus = 'local-only' | 'connecting' | 'connected' | 'error';

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'gold' | 'ink' | 'error';
}

export interface ReciterOption {
  id: string;
  name: string;
  /** Base URL for 3-digit padded surah mp3s (e.g. https://server8.mp3quran.net/afs/) */
  serverUrl: string;
  /** Optional alquran.cloud edition id for fallback */
  editionId?: string;
}

export interface SurahOption {
  number: number;
  name: string;
  revelationType?: string;
}

export interface StoreBackupPayload {
  version: number;
  exportedAt: string;
  settings: StoreSettings;
  malahfas: Malahfa[];
}
