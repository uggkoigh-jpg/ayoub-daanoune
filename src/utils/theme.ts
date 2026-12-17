import type {
  AnimationPresetId,
  ArabicFontId,
  BackgroundPresetId,
  RodMetalId,
  StoreSettings,
  WoodThemeId,
} from '../types';

export interface WoodPalette {
  id: WoodThemeId;
  label: string;
  preview: string;
  frame: string;
  frameDeep: string;
  wallLight: string;
  wallMid: string;
  wallDark: string;
  backTop: string;
  backBottom: string;
  ink: string;
  inkSoft: string;
}

export const WOOD_PALETTES: Record<WoodThemeId, WoodPalette> = {
  walnut: {
    id: 'walnut',
    label: 'جوز داكن',
    preview: '#4A3122',
    frame: '#3D2B20',
    frameDeep: '#22150D',
    wallLight: '#75533A',
    wallMid: '#4E3524',
    wallDark: '#2A1B12',
    backTop: '#352317',
    backBottom: '#1B110B',
    ink: '#3D2B20',
    inkSoft: '#6E5849',
  },
  oak: {
    id: 'oak',
    label: 'بلوط فاتح',
    preview: '#9B7650',
    frame: '#7D5B3B',
    frameDeep: '#4F3722',
    wallLight: '#B89066',
    wallMid: '#8F6A46',
    wallDark: '#593F27',
    backTop: '#6A4D33',
    backBottom: '#3D2A1A',
    ink: '#3B2B1E',
    inkSoft: '#6F5A48',
  },
  ebony: {
    id: 'ebony',
    label: 'أبنوس داكن',
    preview: '#221E1C',
    frame: '#1E1A18',
    frameDeep: '#0E0C0B',
    wallLight: '#3F3834',
    wallMid: '#292421',
    wallDark: '#13100F',
    backTop: '#201C1A',
    backBottom: '#0B0908',
    ink: '#241E1B',
    inkSoft: '#5F544E',
  },
  champagne: {
    id: 'champagne',
    label: 'شمبانيا فاخر',
    preview: '#CBB89D',
    frame: '#9D886C',
    frameDeep: '#6A5842',
    wallLight: '#DFD0B9',
    wallMid: '#B9A387',
    wallDark: '#7C6850',
    backTop: '#8C785F',
    backBottom: '#574836',
    ink: '#3A2C22',
    inkSoft: '#6B5A4D',
  },
};

export interface RodMetalSpec {
  id: RodMetalId;
  label: string;
  gradient: string;
  bracketGradient: string;
  swatch: string;
}

export const ROD_METALS: Record<RodMetalId, RodMetalSpec> = {
  brass: {
    id: 'brass',
    label: 'نحاس مصقول',
    swatch: '#C59B4D',
    gradient:
      'linear-gradient(180deg, #5f4519 0%, #8e6c2e 14%, #e7c982 36%, #fff0c2 46%, #c59b4d 62%, #6d501d 84%, #36260b 100%)',
    bracketGradient:
      'radial-gradient(circle at 35% 30%, #fff1c7 0%, #e7c982 26%, #c59b4d 58%, #5a4116 100%)',
  },
  silver: {
    id: 'silver',
    label: 'فضة مصقولة',
    swatch: '#C5CBD3',
    gradient:
      'linear-gradient(180deg, #5a6068 0%, #8b929c 14%, #e6eaf0 36%, #ffffff 47%, #bcc3cc 64%, #6a717a 84%, #353940 100%)',
    bracketGradient:
      'radial-gradient(circle at 35% 30%, #ffffff 0%, #e6eaf0 28%, #b2b9c2 60%, #555b63 100%)',
  },
  'matte-black': {
    id: 'matte-black',
    label: 'أسود مطفي',
    swatch: '#262423',
    gradient:
      'linear-gradient(180deg, #100f0f 0%, #242120 18%, #474240 38%, #595350 48%, #262322 66%, #141212 86%, #070606 100%)',
    bracketGradient:
      'radial-gradient(circle at 35% 30%, #595350 0%, #332f2d 38%, #1a1817 75%, #090808 100%)',
  },
};

export interface BackgroundPresetSpec {
  id: BackgroundPresetId;
  label: string;
  cssBackground: string;
}

export const BACKGROUND_PRESETS: BackgroundPresetSpec[] = [
  {
    id: 'sand-stone',
    label: 'رمل الحجر الدافئ',
    cssBackground:
      'radial-gradient(ellipse at 18% 12%, #FAF6F0 0%, #F4EDE1 48%, #EADFCF 100%)',
  },
  {
    id: 'warm-linen',
    label: 'كتان عاجي ناعم',
    cssBackground:
      'linear-gradient(160deg, #FCF9F4 0%, #F2EADF 54%, #E8DDD0 100%)',
  },
  {
    id: 'desert-dune',
    label: 'كثبان الصحراء الذهبية',
    cssBackground:
      'radial-gradient(circle at 78% 18%, rgba(212, 179, 120, 0.22) 0%, transparent 48%), linear-gradient(175deg, #F8F2E8 0%, #EFE3D0 58%, #E5D4BC 100%)',
  },
  {
    id: 'moroccan-zellige',
    label: 'زليج صحراوي هندسي',
    cssBackground:
      'repeating-linear-gradient(60deg, rgba(197, 155, 77, 0.045) 0px, rgba(197, 155, 77, 0.045) 1px, transparent 1px, transparent 28px), repeating-linear-gradient(-60deg, rgba(61, 43, 32, 0.035) 0px, rgba(61, 43, 32, 0.035) 1px, transparent 1px, transparent 28px), linear-gradient(180deg, #F9F4EC 0%, #EFE6D6 100%)',
  },
];

export const ARABIC_FONTS: Array<{ id: ArabicFontId; label: string; cssFamily: string }> = [
  { id: 'Tajawal', label: 'تجوال العصري (Tajawal)', cssFamily: "'Tajawal', 'Segoe UI', sans-serif" },
  { id: 'Cairo', label: 'القاهرة الهندسي (Cairo)', cssFamily: "'Cairo', 'Segoe UI', sans-serif" },
  { id: 'Amiri', label: 'الأميري الكلاسيكي (Amiri)', cssFamily: "'Amiri', Georgia, serif" },
];

export const ANIMATION_PRESETS: Array<{
  id: AnimationPresetId;
  label: string;
  stiffness: number;
  damping: number;
}> = [
  { id: 'ios-spring', label: 'iOS Spring ناعم', stiffness: 320, damping: 28 },
  { id: 'snappy', label: 'سريع وخاطف', stiffness: 460, damping: 32 },
  { id: 'classic', label: 'كلاسيكي هادئ', stiffness: 210, damping: 26 },
];

export const SAND_PRESETS = [
  { label: 'رمل الصحراء', value: '#F6F1E9' },
  { label: 'عاجي دافئ', value: '#FAF6F0' },
  { label: 'حجر الحجاز', value: '#EFE6D8' },
  { label: 'لؤلؤ ناعم', value: '#F7F4EF' },
];

export const GOLD_PRESETS = [
  { label: 'نحاس مصقول', value: '#C59B4D' },
  { label: 'ذهب عتيق', value: '#B48838' },
  { label: 'شمبانيا فاخر', value: '#CFA968' },
  { label: 'برونز دافئ', value: '#A87A44' },
];

function adjustHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function getSpringTransition(presetId: AnimationPresetId) {
  const found = ANIMATION_PRESETS.find((p) => p.id === presetId) ?? ANIMATION_PRESETS[0];
  return {
    type: 'spring' as const,
    stiffness: found.stiffness,
    damping: found.damping,
    mass: 0.9,
  };
}

export function buildThemeCssVars(settings: StoreSettings): Record<string, string> {
  const wood = WOOD_PALETTES[settings.woodTheme] ?? WOOD_PALETTES.walnut;
  const rod = ROD_METALS[settings.rodMetal] ?? ROD_METALS.brass;
  const gold = settings.goldAccent || '#C59B4D';
  const sand = settings.sandBg || '#F6F1E9';
  const fontSpec =
    ARABIC_FONTS.find((f) => f.id === settings.arabicFont) ?? ARABIC_FONTS[0];

  const intensity = Math.max(25, Math.min(100, settings.glassIntensityPct ?? 78)) / 100;
  const glassBlurPx = Math.round(12 + intensity * 16); // 16px - 28px
  const glassOpacity = (0.58 + intensity * 0.3).toFixed(2); // 0.65 - 0.88
  const glassBorderOpacity = (0.35 + intensity * 0.35).toFixed(2);
  const scaleFactor = ((settings.textScalePct ?? 100) / 100).toFixed(2);

  return {
    '--sand-bg': sand,
    '--sand-card': adjustHex(sand, 5),
    '--sand-muted': adjustHex(sand, -9),
    '--sand-border': adjustHex(sand, -24),
    '--ink': wood.ink,
    '--ink-soft': wood.inkSoft,
    '--gold': gold,
    '--gold-light': adjustHex(gold, 42),
    '--gold-dark': adjustHex(gold, -44),
    '--wood-frame': wood.frame,
    '--wood-frame-deep': wood.frameDeep,
    '--wood-wall-light': wood.wallLight,
    '--wood-wall-mid': wood.wallMid,
    '--wood-wall-dark': wood.wallDark,
    '--wood-back-top': wood.backTop,
    '--wood-back-bottom': wood.backBottom,
    '--rod-gradient': rod.gradient,
    '--rod-bracket': rod.bracketGradient,
    '--font-active-body': fontSpec.cssFamily,
    '--glass-blur': `${glassBlurPx}px`,
    '--glass-bg-alpha': glassOpacity,
    '--glass-border-alpha': glassBorderOpacity,
    '--ui-text-scale': scaleFactor,
  };
}
