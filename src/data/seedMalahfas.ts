import type { Malahfa, ReciterOption, ShelfCategory, StoreSettings, SurahOption } from '../types';
import { DEFAULT_PRICING_CONFIG } from '../utils/pricing';
import { REFERENCE_MALAHFA_PHOTOS } from '../services/fabricRenderer';

export const FABRIC_SUBTYPES = [
  'كاز طبيعي ناصع',
  'شاش قطني أصيل',
  'كاز سويسري بارد',
  'توب أبيض فاخر',
  'شاش عرائسي مطروز',
  'كاز تركي أصلي',
  'كاز إيراني',
  'كاز جابوني ناعم',
  'كاز غليظ',
  'نيلة حرة',
  'نيلة بيضاء حرة',
];

export const DEFAULT_CATEGORIES: ShelfCategory[] = [
  { id: 'gaz', label: 'الكاز القطني', isRod: true, order: 0, note: 'الرف الرئيسي — شاش وكاز قطني أصيل' },
  { id: 'occasions', label: 'المناسبات', isRod: true, order: 1, note: 'الرف الثاني — ملاحف الأعراس والاستقبال' },
  { id: 'nila', label: 'البياض الحر', isRod: true, order: 2, note: 'الرف الثالث — خامات باردة خالصة' },
  { id: 'embroidered', label: 'المختارات', isRod: false, order: 3, note: 'تصفية سريعة لأبرز القطع' },
];

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'خزانة الملاحف',
  tagline: 'أناقة الملحفة الصحراوية الأصيلة — أقمشة قطنية منتقاة بعدسة واقعية وجودة عالية',
  whatsappNumber: '+212600000000',

  // Header & Logo Customizer defaults
  brandLogoUrl: undefined,
  logoHeightPx: 38,
  brandDisplayMode: 'name',
  logoAlign: 'right',
  titleAlign: 'right',
  navAlign: 'left',
  headerStyle: 'frosted-bar',
  showHeaderIcons: {
    search: true,
    audio: true,
    cart: true,
    login: true,
  },

  // Atmosphere & Page Background Engine defaults
  backgroundPreset: 'sand-stone',
  backgroundImageUrl: undefined,
  bgBlurPx: 0,
  bgBrightnessPct: 100,
  bgWarmTintPct: 10,
  glassIntensityPct: 78,

  // Wardrobe & Typography Controls defaults
  woodTheme: 'walnut',
  rodMetal: 'brass',
  sandBg: '#F6F1E9',
  goldAccent: '#C59B4D',
  columnsPerRow: 10,
  stripHeightPx: 186,
  stripGapPx: 0,
  stripRadiusPx: 3,
  arabicFont: 'Tajawal',
  textScalePct: 100,

  // Live UX Engine defaults
  animationPreset: 'ios-spring',
  hoverLiftScale: 1.06,
  loupeZoom: 2.2,
  loupeSizePx: 138,
  spotlightStageRatioPct: 50,
  defaultSpotlightView: 'unfolded',
  sfxEnabled: true,
  sfxVolumePct: 85,

  // Pricing bundles & hidden discounts (percentages are NEVER exposed to buyers)
  pricingConfig: { ...DEFAULT_PRICING_CONFIG },

  categories: DEFAULT_CATEGORIES,
  adsense: {
    enabled: false,
    publisherId: '',
    belowWardrobeSlotId: '',
    desktopSidebarSlotId: '',
  },
  policies: {
    about: {
      title: 'من نحن',
      content:
        'مرحباً بكِ في «خزانة الملاحف»، بوتيك رقمي متخصص في عرض أرقى الملاحف الصحراوية المصوّرة بواقعية عالية وتفاصيل نسيج دقيقة.\n\nننتقي كل قطعة بعناية من أجود أقمشة الكاز والشاش القطني الناعم الخفيف والبارد على البشرة، مع توفير تجربة معاينة تفاعلية قريبة قبل الطلب المباشر عبر واتساب.',
    },
    privacy: {
      title: 'سياسة الخصوصية',
      content:
        'نحترم خصوصيتكِ في «خزانة الملاحف» ونلتزم بحماية بياناتكِ أثناء تصفح الموقع.\n\n1. إعلانات Google AdSense:\nقد نستخدم خدمة Google AdSense لعرض إعلانات غير مزعجة وفق سياسات الخصوصية المعتمدة.\n\n2. طلبات واتساب والتواصل:\nيتم توجيه طلباتكِ مباشرة إلى تطبيق واتساب دون حفظ بياناتكِ البنكية.\n\n3. التخزين المحلي (IndexedDB):\nتُحفظ إعدادات المعرض وسلة المشتريات محلياً في متصفحكِ لتجربة أسرع.',
    },
    terms: {
      title: 'شروط الاستخدام',
      content:
        'باستخدامكِ لموقع «خزانة الملاحف»، فإنكِ توافقين على الشروط التالية:\n\n• دقة العرض: جميع الصور المعروضة هي تصوير واقعي للنسيج الفعلي.\n• المقاسات والأسعار: الطول القياسي موضح في بطاقة كل قطعة بالدرهم المغربي.\n• تأكيد الطلب: يُؤكد الطلب عبر محادثة واتساب المباشرة.',
    },
    contact: {
      title: 'اتصل بنا',
      content:
        'يسعدنا تواصلكِ معنا للاستفسار عن توفر القطع، تفاصيل الأقمشة، طلبات العرائس، أو عروض الجملة.\n\nنرد يومياً من 9:00 صباحاً إلى 10:00 مساءً بتوقيت المغرب.',
      email: 'daanon77@gmail.com',
      city: 'العيون — الأقاليم الجنوبية، المملكة المغربية',
    },
  },
};

const NOW = 1765800000000;

/**
 * Initial showcase catalog wired STRICTLY using the 4 real attached Malahfa studio photographs.
 * Zero fake procedural Canvas blobs. Varied horizontal focus slices showcase natural fabric folds across shelves,
 * including 12 items on Shelf 1 (10 + 2 right-aligned partial row) proving automatic downward expansion.
 */
export function createSeedMalahfas(): Malahfa[] {
  const realImages = {
    strip: REFERENCE_MALAHFA_PHOTOS.strip,
    unfolded: REFERENCE_MALAHFA_PHOTOS.unfolded,
    folded: REFERENCE_MALAHFA_PHOTOS.folded,
    wrapped: REFERENCE_MALAHFA_PHOTOS.wrapped,
  };

  const gazEntries: Array<{
    name: string;
    subtype: string;
    price: number;
    desc: string;
    focusX: number;
    featured?: boolean;
    tags?: string[];
  }> = [
    {
      name: 'ملحفة شاش أبيض أصيل',
      subtype: 'كاز طبيعي ناصع',
      price: 350,
      desc: 'شاش قطني أبيض خفيف وبارد بنسيج متماسك وانسياب فاخر لجميع الفصول.',
      focusX: 16,
      featured: true,
      tags: ['embroidered'],
    },
    {
      name: 'ملحفة نسمة الصباح القطنية',
      subtype: 'شاش قطني أصيل',
      price: 340,
      desc: 'خامة قطنية مسامية مريحة بطيات ناعمة ولمسة حريرية طبيعية.',
      focusX: 30,
    },
    {
      name: 'ملحفة كاز سويسري فاخر',
      subtype: 'كاز سويسري بارد',
      price: 380,
      desc: 'نسيج قطني عالي الجودة بثنيات ثابتة ومظهر ناصع لا يشف.',
      focusX: 46,
      tags: ['embroidered'],
    },
    {
      name: 'ملحفة ضياء اللؤلؤ',
      subtype: 'توب أبيض فاخر',
      price: 390,
      desc: 'بياض لؤلؤي دافئ منسوج بعناية لسهرات الصيف والاستقبالات الهادئة.',
      focusX: 60,
    },
    {
      name: 'ملحفة كاز نسيم الواحة',
      subtype: 'كاز تركي أصلي',
      price: 330,
      desc: 'خفة فائقة وتهوية مثالية مع حاشية محبوكة بدقة متناهية.',
      focusX: 74,
    },
    {
      name: 'ملحفة طيات الحرير القطني',
      subtype: 'كاز جابوني ناعم',
      price: 360,
      desc: 'ملمس ناعم رقيق ينسدل بسهولة ويحافظ على أناقته طوال اليوم.',
      focusX: 86,
      tags: ['embroidered'],
    },
    {
      name: 'ملحفة قطن الصحراء النقي',
      subtype: 'شاش قطني أصيل',
      price: 320,
      desc: 'نسيج يومي عملي وأنيق من القطن الخالص بتشطيب متقن.',
      focusX: 22,
    },
    {
      name: 'ملحفة كاز الفجر الأبيض',
      subtype: 'كاز طبيعي ناصع',
      price: 355,
      desc: 'طيات متناغمة ولمعة قطنية طبيعية تحت إضاءة النهار والمساء.',
      focusX: 38,
    },
    {
      name: 'ملحفة شاش الواحات الفاخر',
      subtype: 'كاز سويسري بارد',
      price: 375,
      desc: 'قماش متوازن السماكة يجمع بين النعومة الفائقة والثبات عند اللف.',
      focusX: 52,
    },
    {
      name: 'ملحفة كاز البياض الراقي',
      subtype: 'توب أبيض فاخر',
      price: 410,
      desc: 'خيار راقٍ لعاشقات البساطة الفاخرة والنسيج القطني الطبيعي.',
      focusX: 68,
      tags: ['embroidered'],
    },
    {
      name: 'ملحفة غيم العيون البيضاء',
      subtype: 'كاز طبيعي ناصع',
      price: 365,
      desc: 'انسيابية عالية وراحة استثنائية بفضل خيوط القطن المشطوب.',
      focusX: 80,
    },
    {
      name: 'ملحفة رمال العاج الهادئة',
      subtype: 'كاز جابوني ناعم',
      price: 345,
      desc: 'نسيج بارد ومريح بلمسة كلاسيكية تناسب الإطلالات اليومية الراقية.',
      focusX: 12,
    },
  ];

  const occasionEntries: Array<{
    name: string;
    subtype: string;
    price: number;
    desc: string;
    focusX: number;
    tags?: string[];
  }> = [
    {
      name: 'ملحفة العروس العاجية الفاخرة',
      subtype: 'شاش عرائسي مطروز',
      price: 540,
      desc: 'تصميم ملكي ناصع مخصص للعرائس والمناسبات الكبرى بطيات راقية.',
      focusX: 44,
      tags: ['embroidered'],
    },
    {
      name: 'ملحفة قمر المناسبات البيضاء',
      subtype: 'توب أبيض فاخر',
      price: 520,
      desc: 'قطن طبيعي مختار بعناية لإطلالة مضيئة في الأعراس والحفلات.',
      focusX: 58,
      tags: ['embroidered'],
    },
    {
      name: 'ملحفة ليالي الفرح السكرية',
      subtype: 'شاش عرائسي مطروز',
      price: 560,
      desc: 'نسيج مزدوج النعومة يعكس الفخامة والوقار في كل التفاف.',
      focusX: 28,
      tags: ['embroidered'],
    },
    {
      name: 'ملحفة تاج البياض الملكي',
      subtype: 'كاز سويسري بارد',
      price: 590,
      desc: 'قطعة حصرية منسوجة بخيوط فائقة الدقة لمناسبات الاستقبال.',
      focusX: 72,
    },
  ];

  const nilaEntries: Array<{
    name: string;
    subtype: string;
    price: number;
    desc: string;
    focusX: number;
  }> = [
    {
      name: 'ملحفة البياض الحر الصحراوية',
      subtype: 'نيلة بيضاء حرة',
      price: 420,
      desc: 'خامة تراثية أصيلة بنسيج قطني نقي يجمع بين الأصالة والراحة.',
      focusX: 34,
    },
    {
      name: 'ملحفة سمارة القطنية النقية',
      subtype: 'نيلة بيضاء حرة',
      price: 410,
      desc: 'ملمس بارد وانسياب سلس يناسب الأجواء الصحراوية الدافئة.',
      focusX: 50,
    },
    {
      name: 'ملحفة الداخلة البيضاء الأصيلة',
      subtype: 'كاز طبيعي ناصع',
      price: 430,
      desc: 'حبكة متماسكة ومتانة عالية مع نعومة واضحة من اللمسة الأولى.',
      focusX: 66,
    },
    {
      name: 'ملحفة نسيم المحيط القطنية',
      subtype: 'شاش قطني أصيل',
      price: 395,
      desc: 'قطن خفيف التهوية بطيات منظمة وشكل متناسق على الكتف.',
      focusX: 82,
    },
  ];

  const items: Malahfa[] = [];
  let seq = 1;

  gazEntries.forEach((entry, idx) => {
    items.push({
      id: `gaz-${idx + 1}`,
      name: entry.name,
      categoryId: 'gaz',
      shelfId: 'gaz',
      tags: entry.tags,
      order: idx,
      fabricSubtype: entry.subtype,
      lengthMeters: '4.5',
      description: entry.desc,
      unitPrice: entry.price,
      images: { ...realImages },
      stripCrop: { focusX: entry.focusX, zoom: 1, offsetY: 0, chromaTolerance: 24 },
      swatchColor: '#EAE6DF',
      featured: entry.featured,
      createdAt: NOW + seq,
      updatedAt: NOW + seq,
    });
    seq += 1;
  });

  occasionEntries.forEach((entry, idx) => {
    items.push({
      id: `occ-${idx + 1}`,
      name: entry.name,
      categoryId: 'occasions',
      shelfId: 'occasions',
      tags: entry.tags,
      order: idx,
      fabricSubtype: entry.subtype,
      lengthMeters: '4.5',
      description: entry.desc,
      unitPrice: entry.price,
      images: { ...realImages },
      stripCrop: { focusX: entry.focusX, zoom: 1, offsetY: 0, chromaTolerance: 24 },
      swatchColor: '#ECE7DF',
      createdAt: NOW + seq,
      updatedAt: NOW + seq,
    });
    seq += 1;
  });

  nilaEntries.forEach((entry, idx) => {
    items.push({
      id: `nila-${idx + 1}`,
      name: entry.name,
      categoryId: 'nila',
      shelfId: 'nila',
      order: idx,
      fabricSubtype: entry.subtype,
      lengthMeters: '4.5',
      description: entry.desc,
      unitPrice: entry.price,
      images: { ...realImages },
      stripCrop: { focusX: entry.focusX, zoom: 1, offsetY: 0, chromaTolerance: 24 },
      swatchColor: '#E8E3DC',
      createdAt: NOW + seq,
      updatedAt: NOW + seq,
    });
    seq += 1;
  });

  return items;
}

export const FALLBACK_RECITERS: ReciterOption[] = [
  {
    id: 'alafasy',
    name: 'مشاري راشد العفاسي',
    serverUrl: 'https://server8.mp3quran.net/afs/',
    editionId: 'ar.alafasy',
  },
  {
    id: 'abdulbasit',
    name: 'عبد الباسط عبد الصمد',
    serverUrl: 'https://server7.mp3quran.net/basit/',
    editionId: 'ar.abdulbasitmurattal',
  },
  {
    id: 'maher',
    name: 'ماهر المعيقلي',
    serverUrl: 'https://server12.mp3quran.net/maher/',
    editionId: 'ar.mahermuaiqly',
  },
  {
    id: 'sudais',
    name: 'عبد الرحمن السديس',
    serverUrl: 'https://server11.mp3quran.net/sds/',
    editionId: 'ar.abdurrahmaansudais',
  },
  {
    id: 'husary',
    name: 'محمود خليل الحصري',
    serverUrl: 'https://server13.mp3quran.net/husr/',
    editionId: 'ar.husary',
  },
];

export const FALLBACK_SURAHS: SurahOption[] = [
  { number: 1, name: 'سورة الفاتحة' },
  { number: 18, name: 'سورة الكهف' },
  { number: 19, name: 'سورة مريم' },
  { number: 20, name: 'سورة طه' },
  { number: 36, name: 'سورة يس' },
  { number: 55, name: 'سورة الرحمن' },
  { number: 56, name: 'سورة الواقعة' },
  { number: 67, name: 'سورة الملك' },
  { number: 78, name: 'سورة النبأ' },
  { number: 87, name: 'سورة الأعلى' },
  { number: 93, name: 'سورة الضحى' },
  { number: 94, name: 'سورة الشرح' },
  { number: 112, name: 'سورة الإخلاص' },
  { number: 113, name: 'سورة الفلق' },
  { number: 114, name: 'سورة الناس' },
];
