import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  calculatePricingTiers,
  formatDirhams,
  formatSavingsLabel,
} from './pricing';
import {
  buildWardrobeRods,
  normalizeArabic,
  searchMalahfas,
} from './catalog';
import {
  buildCartOrderMessage,
  buildSingleOrderMessage,
  buildWhatsAppUrl,
  sanitizeWhatsAppPhone,
} from './whatsapp';
import { isAdminEmail } from './auth';
import {
  isValidAdSensePublisherId,
  validateBackupPayload,
  validateMalahfaForm,
  validatePasswordUpdate,
} from './validation';
import {
  buildGoogleFlowBatchPrompt,
  buildSingleViewPrompt,
  UNIFIED_GOOGLE_FLOW_AGENT_PROMPT,
} from './prompts';
import type { Malahfa, ShelfCategory } from '../types';

const sampleCategories: ShelfCategory[] = [
  { id: 'nila', label: 'النيلة', isRod: true, order: 0 },
  { id: 'gaz', label: 'الكاز', isRod: true, order: 1 },
  { id: 'occasions', label: 'المناسبات', isRod: true, order: 2 },
  { id: 'embroidered', label: 'المطروز', isRod: false, order: 3 },
];

const sampleCatalog: Malahfa[] = [
  {
    id: 'm1',
    name: 'ملحفة كاز مطرزة',
    categoryId: 'gaz',
    tags: ['embroidered'],
    shelfId: 'gaz',
    order: 0,
    fabricSubtype: 'كاز تركي أصلي',
    lengthMeters: '4.5',
    description: 'نسيج قطني بارد وخفيف',
    unitPrice: 350,
    images: {},
    swatchColor: '#0EA5A4',
    createdAt: 1,
    updatedAt: 1,
  },
  {
    id: 'm2',
    name: 'نيلة صحراوية أصيلة',
    categoryId: 'nila',
    shelfId: 'nila',
    order: 0,
    fabricSubtype: 'نيلة حرة',
    lengthMeters: '4.5',
    description: 'صبغة طبيعية عميقة',
    unitPrice: 400,
    images: {},
    swatchColor: '#102A5C',
    createdAt: 2,
    updatedAt: 2,
  },
];

test('3-tier pricing matches exact specification without exposing percentages', () => {
  const tiers = calculatePricingTiers(350);
  assert.equal(tiers.length, 3);

  assert.equal(tiers[0].quantity, 1);
  assert.equal(tiers[0].finalTotal, 350);
  assert.equal(tiers[0].savings, 0);

  assert.equal(tiers[1].quantity, 5);
  assert.equal(tiers[1].savings, 44);
  assert.equal(tiers[1].finalTotal, 1706);

  assert.equal(tiers[2].quantity, 10);
  assert.equal(tiers[2].savings, 175);
  assert.equal(tiers[2].finalTotal, 3325);

  const label5 = formatSavingsLabel(tiers[1].savings);
  const label10 = formatSavingsLabel(tiers[2].savings);
  assert.equal(label5, 'ناقص 44 درهم');
  assert.equal(label10, 'ناقص 175 درهم');
  assert.ok(!label5.includes('%'));
  assert.ok(!label10.includes('%'));
  assert.equal(formatDirhams(tiers[2].finalTotal), '3325 درهم');
});

test('cart totals aggregate multi-tier packs accurately', () => {
  const totals = calculateCartTotals(
    [
      { malahfaId: 'm1', tier: 5, packCount: 2 },
      { malahfaId: 'm2', tier: 1, packCount: 1 },
    ],
    sampleCatalog,
  );
  assert.equal(totals.totalLines, 2);
  assert.equal(totals.totalPieces, 11);
  assert.equal(totals.totalSavings, 88);
  assert.equal(totals.grandTotal, 1706 * 2 + 400);
});

test('Arabic normalization and search handle hamza, taa marbuta, and diacritics', () => {
  assert.equal(normalizeArabic('أَصِيلَةُ'), normalizeArabic('اصيله'));
  const results = searchMalahfas(sampleCatalog, 'اصيله تركي', sampleCategories);
  assert.equal(results.length, 0);
  const nilaResults = searchMalahfas(sampleCatalog, 'نيله حره', sampleCategories);
  assert.equal(nilaResults.length, 1);
  assert.equal(nilaResults[0].id, 'm2');
  const embroResults = searchMalahfas(sampleCatalog, 'المطروز', sampleCategories);
  assert.equal(embroResults.length, 1);
  assert.equal(embroResults[0].id, 'm1');
});

test('buildWardrobeRods groups by rod shelves on all and filters cleanly on category', () => {
  const allRods = buildWardrobeRods(sampleCatalog, sampleCategories, 'all');
  assert.equal(allRods.length, 3);
  assert.equal(allRods[0].items.length, 1);
  assert.equal(allRods[1].items.length, 1);
  assert.equal(allRods[2].items.length, 0);

  const embRods = buildWardrobeRods(sampleCatalog, sampleCategories, 'embroidered');
  assert.equal(embRods.length, 1);
  assert.equal(embRods[0].items[0].id, 'm1');

  // Dynamic downward expansion: 14 items on one shelf split into 2 rows (10 + 4)
  const manyNila: Malahfa[] = Array.from({ length: 14 }, (_, idx) => ({
    ...sampleCatalog[1],
    id: `nila-extra-${idx}`,
    order: idx,
  }));
  const expandedAll = buildWardrobeRods(manyNila, sampleCategories, 'all');
  assert.equal(expandedAll.length, 4); // 2 rows for nila + 1 empty gaz + 1 empty occasions
  assert.equal(expandedAll[0].items.length, 10);
  assert.equal(expandedAll[1].items.length, 4);

  const expandedFiltered = buildWardrobeRods(manyNila, sampleCategories, 'nila');
  assert.equal(expandedFiltered.length, 2);
  assert.equal(expandedFiltered[0].items.length, 10);
  assert.equal(expandedFiltered[1].items.length, 4);
});

test('WhatsApp messages sanitize numbers and omit percentage text', () => {
  assert.equal(sanitizeWhatsAppPhone('06 12-34-56-78'), '212612345678');
  assert.equal(sanitizeWhatsAppPhone('+212 612 345 678'), '212612345678');

  const single = buildSingleOrderMessage(sampleCatalog[0], 5, 'خزانة الملاحف');
  assert.ok(single.includes('1706 درهم'));
  assert.ok(single.includes('ناقص 44 درهم'));
  assert.ok(!single.includes('%'));

  const cartMsg = buildCartOrderMessage(
    [{ malahfaId: 'm1', tier: 10, packCount: 1 }],
    sampleCatalog,
    'خزانة الملاحف',
  );
  assert.ok(cartMsg.includes('3325 درهم'));
  assert.ok(!cartMsg.includes('%'));

  const url = buildWhatsAppUrl('+212600000001', single);
  assert.ok(url.startsWith('https://wa.me/212600000001?text='));
});

test('Unified Supabase admin email check and password update validation', () => {
  assert.equal(isAdminEmail('DAANON77@GMAIL.COM'), true);
  assert.equal(isAdminEmail('guest@example.com'), false);

  assert.ok(validatePasswordUpdate('123', '123') !== null);
  assert.ok(validatePasswordUpdate('secret123', 'secret999') !== null);
  assert.equal(validatePasswordUpdate('secret123', 'secret123'), null);
});

test('Form, AdSense, and backup payload validators reject invalid inputs', () => {
  assert.ok(
    validateMalahfaForm({
      name: '',
      categoryId: 'gaz',
      shelfId: 'gaz',
      fabricSubtype: 'كاز',
      lengthMeters: '4.5',
      description: '',
      unitPrice: '350',
    }) !== null,
  );
  assert.equal(
    validateMalahfaForm({
      name: 'ملحفة جديدة',
      categoryId: 'gaz',
      shelfId: 'gaz',
      fabricSubtype: 'كاز تركي أصلي',
      lengthMeters: '4.5',
      description: 'وصف',
      unitPrice: '350',
    }),
    null,
  );

  assert.equal(isValidAdSensePublisherId('ca-pub-1234567890123456'), true);
  assert.equal(isValidAdSensePublisherId('invalid-id'), false);

  assert.equal(validateBackupPayload({ foo: 'bar' }).ok, false);
  const okBackup = validateBackupPayload({
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: { storeName: 'خزانة الملاحف', categories: sampleCategories },
    malahfas: sampleCatalog,
  });
  assert.equal(okBackup.ok, true);
});

test('Google Flow prompt generators embed product info', () => {
  const batch = buildGoogleFlowBatchPrompt({
    name: 'ملحفة كاز مطرزة',
    fabricSubtype: 'كاز تركي أصلي',
    description: 'نسيج بارد',
  });
  assert.ok(batch.includes('WARDROBE STRIP'));
  assert.ok(batch.includes('UNFOLDED ON ROD'));
  assert.ok(batch.includes('FOLDED STACK'));
  assert.ok(batch.includes('WRAPPED / DRAPED'));
  assert.ok(batch.includes('ملحفة كاز مطرزة'));

  const single = buildSingleViewPrompt('folded', {
    name: 'نيلة حرة',
    fabricSubtype: 'نيلة حرة',
    description: '',
  });
  assert.ok(single.includes('نيلة حرة'));

  assert.equal(
    UNIFIED_GOOGLE_FLOW_AGENT_PROMPT,
    `Attached is ONE real Sahrawi Malahfa photo (my exact fabric source). Output 4 SEPARATE portrait/vertical studio images (NO collage, NO 16:9 widescreen) displaying THIS EXACT Malahfa fabric in 4 simple clean studio poses.

ABSOLUTE STRICTNESS RULES — KEEP THE FABRIC 100% AS-IS:
1. ZERO INVENTIONS OR EXTRAS: Do NOT add, invent, or alter ANYTHING! NO extra folds, NO flipped napkin corners, NO machine-stitched seams or sewn hems, NO invented border lines, NO added decorations or motifs, and NO unprinted blank edges.
2. EXACT SAME MATERIAL & PATTERN: Keep 100% of the exact original fabric weave, true material weight (sheerness, luster/matte texture, thickness), exact color shades, and exact pattern distribution across the entire cloth unchanged—simply display that identical raw unstitched fabric in the 4 poses below.
3. LOCKED SCENE & AGENT RULE: In EVERY one of the 4 separate image calls, pass the attached photo as reference and repeat the exact fabric colors, pattern, and unstitched raw cloth rule. Lock Images 2, 3, and 4 onto the EXACT SAME seamless warm alabaster-cream studio backdrop (#FAF6F0) with zero wooden tables, zero room walls, and zero props.

Generate 4 SEPARATE clean images:
1. "في الخزانة" (9:16 vertical full-bleed strip): Straight-on edge-to-edge macro view of THIS EXACT untouched Malahfa fabric hanging straight and flat from a thin brushed-brass rod at the top 5% edge, filling 100% of the frame width with pure fabric and zero side margins.
2. "مفرود" (4:5 portrait): Seamless #FAF6F0 studio backdrop. Simple unfolded vertical hang (~82% height, ~66% width) on one sleek horizontal brushed-brass rod near the top, smooth natural drape down to a clean raw unstitched edge.
3. "مطوي" (4:5 portrait): IDENTICAL #FAF6F0 studio backdrop. Simple clean flat rectangular boutique fold (~68% width) showing smooth natural layers with zero flipped corners, zero stitching, and soft contact shadow on #FAF6F0.
4. "ملفوف" (4:5 portrait): IDENTICAL #FAF6F0 studio backdrop. Simple sculptural ghost-mannequin Sahrawi Malahfa wrap (head cover, shoulder wrap, vertical drape to hem, zero visible body/face, zero sewn seams).`,
  );
});

test('buildWardrobeRods chunks items by configurable columnsPerRow (6-12)', async () => {
  const { clampColumnsPerRow } = await import('./catalog');
  assert.equal(clampColumnsPerRow(4), 6);
  assert.equal(clampColumnsPerRow(6), 6);
  assert.equal(clampColumnsPerRow(15), 12);

  const eightItems: Malahfa[] = Array.from({ length: 8 }, (_, idx) => ({
    ...sampleCatalog[0],
    id: `g-${idx}`,
    order: idx,
  }));
  const sixColRods = buildWardrobeRods(eightItems, sampleCategories, 'gaz', 6);
  assert.equal(sixColRods.length, 2);
  assert.equal(sixColRods[0].items.length, 6);
  assert.equal(sixColRods[1].items.length, 2);
});

test('custom PricingEngineConfig adjusts pack quantities and hidden discount cleanly without %', () => {
  const tiers = calculatePricingTiers(300, {
    tier1Qty: 1,
    tier2Qty: 3,
    tier2HiddenDiscountPct: 10,
    tier3Qty: 8,
    tier3HiddenDiscountPct: 20,
  });
  assert.equal(tiers[1].quantity, 3);
  assert.equal(tiers[1].originalTotal, 900);
  assert.equal(tiers[1].savings, 90);
  assert.equal(tiers[1].finalTotal, 810);

  assert.equal(tiers[2].quantity, 8);
  assert.equal(tiers[2].savings, 480);
  assert.equal(tiers[2].finalTotal, 1920);
  assert.ok(!formatSavingsLabel(tiers[2].savings).includes('%'));
});

test('computeFabricBoundingBoxFromPixels strips cream wall margins and top brass bar', async () => {
  const { computeFabricBoundingBoxFromPixels } = await import('../services/smartCrop');
  const w = 100;
  const h = 100;
  const px = new Uint8ClampedArray(w * h * 4);
  // Fill cream studio wall (#FAF6F0)
  for (let i = 0; i < w * h; i += 1) {
    px[i * 4] = 250;
    px[i * 4 + 1] = 246;
    px[i * 4 + 2] = 240;
    px[i * 4 + 3] = 255;
  }
  // Draw horizontal brass bar across top y=6..10
  for (let y = 6; y <= 10; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const idx = (y * w + x) * 4;
      px[idx] = 197;
      px[idx + 1] = 155;
      px[idx + 2] = 77;
    }
  }
  // Draw white/textured cloth region inside x=25..75, y=14..90
  for (let y = 14; y <= 90; y += 1) {
    for (let x = 25; x <= 75; x += 1) {
      const idx = (y * w + x) * 4;
      const fold = (x % 6) < 3 ? 210 : 185;
      px[idx] = fold;
      px[idx + 1] = fold - 2;
      px[idx + 2] = fold - 4;
    }
  }
  const bbox = computeFabricBoundingBoxFromPixels(px, w, h, 24);
  assert.ok(bbox.x >= 24 && bbox.x <= 28, `expected trimmed left >=24, got ${bbox.x}`);
  assert.ok(bbox.y >= 12 && bbox.y <= 18, `expected rod-free top >=12, got ${bbox.y}`);
  assert.ok(bbox.width < 60, `expected side margins removed, got width ${bbox.width}`);
});

test('getContainedImageRect & isPointInsideRect enforce strict optical loupe bounds', async () => {
  const { getContainedImageRect, isPointInsideRect } = await import('./geometry');
  const rendered = getContainedImageRect(400, 300, 300, 600, 100, 50);
  assert.equal(Math.round(rendered.width), 150);
  assert.equal(Math.round(rendered.left), 225);
  assert.equal(isPointInsideRect(110, 100, rendered, 0.05, 0.05), false); // empty stage wall
  assert.equal(isPointInsideRect(300, 200, rendered, 0.05, 0.05), true); // center of fabric
});

test('Supabase cloud mappers convert Malahfa <-> PostgreSQL rows and sanitize secrets/base64', async () => {
  const {
    isBase64DataUrl,
    mapMalahfaToRow,
    mapRowToMalahfa,
    sanitizeSettingsForCloud,
  } = await import('./cloudMappers');
  const { DEFAULT_SETTINGS } = await import('../data/seedMalahfas');
  const { SUPABASE_SETUP_SQL } = await import('./supabaseSql');

  assert.equal(isBase64DataUrl('data:image/webp;base64,AAAA'), true);
  assert.equal(isBase64DataUrl('https://cdn.example.com/img.webp'), false);

  const cloudItem: Malahfa = {
    ...sampleCatalog[0],
    images: {
      strip: 'https://cdn.example.com/closet.webp',
      unfolded: 'https://cdn.example.com/unfolded.webp',
      folded: 'data:image/webp;base64,HUGEBASE64',
      wrapped: 'https://cdn.example.com/wrapped.webp',
    },
    stripCrop: { zoom: 1.2, offsetY: 4, focusX: 50, chromaTolerance: 28 },
  };
  const row = mapMalahfaToRow(cloudItem);
  assert.equal(row.closet_url, 'https://cdn.example.com/closet.webp');
  assert.equal(row.unfolded_url, 'https://cdn.example.com/unfolded.webp');
  assert.equal(row.folded_url, null);
  assert.equal(row.wrapped_url, 'https://cdn.example.com/wrapped.webp');
  assert.equal(row.crop_zoom, 1.2);
  assert.equal(row.crop_y, 4);
  assert.equal(row.crop_tolerance, 28);

  const restored = mapRowToMalahfa(row);
  assert.equal(restored.id, cloudItem.id);
  assert.equal(restored.name, cloudItem.name);
  assert.equal(restored.images.strip, 'https://cdn.example.com/closet.webp');
  assert.equal(restored.images.folded, undefined);
  assert.equal(restored.stripCrop?.zoom, 1.2);

  const sanitized = sanitizeSettingsForCloud({
    ...DEFAULT_SETTINGS,
    brandLogoUrl: 'data:image/png;base64,HUGELOGO',
    backgroundImageUrl: 'https://cdn.example.com/bg.webp',
    storeAudioUrl: 'data:audio/mpeg;base64,HUGEAUDIO',
  });
  assert.equal('adminPasscodeHash' in sanitized, false);
  assert.equal(sanitized.brandLogoUrl, undefined);
  assert.equal(sanitized.backgroundImageUrl, 'https://cdn.example.com/bg.webp');
  assert.equal(sanitized.storeAudioUrl, undefined);

  assert.ok(SUPABASE_SETUP_SQL.includes('create table if not exists public.malahfas'));
  assert.ok(SUPABASE_SETUP_SQL.includes('create table if not exists public.site_config'));
  assert.ok(SUPABASE_SETUP_SQL.includes("id = 'malahfa-media'"));
  assert.ok(SUPABASE_SETUP_SQL.includes("auth.jwt() ->> 'email' = 'daanon77@gmail.com'"));
  assert.ok(SUPABASE_SETUP_SQL.includes('supabase_realtime'));
});

test('Supabase client bakes public defaults for all visitors and cleans URLs & legacy/publishable keys', async () => {
  const {
    DEFAULT_SUPABASE_ANON_KEY,
    DEFAULT_SUPABASE_URL,
    getSupabaseClient,
    getSupabaseConfig,
    isValidSupabaseKey,
    sanitizeSupabaseUrl,
    saveRuntimeSupabaseConfig,
    clearRuntimeSupabaseConfig,
  } = await import('../services/supabaseClient');

  assert.equal(DEFAULT_SUPABASE_URL, 'https://lmludnjmcxqvhdrzjcfh.supabase.co');
  assert.equal(DEFAULT_SUPABASE_ANON_KEY, 'sb_publishable_oM1F12FwPYnL9N3d-EwhBw_JJu2NTB0');
  assert.equal(
    sanitizeSupabaseUrl('  https://lmludnjmcxqvhdrzjcfh.supabase.co/rest/v1/  '),
    'https://lmludnjmcxqvhdrzjcfh.supabase.co',
  );
  assert.equal(
    sanitizeSupabaseUrl('https://lmludnjmcxqvhdrzjcfh.supabase.co///'),
    'https://lmludnjmcxqvhdrzjcfh.supabase.co',
  );

  assert.equal(isValidSupabaseKey('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.sample'), true);
  assert.equal(isValidSupabaseKey('sb_publishable_1234567890abcdef'), true);
  assert.equal(isValidSupabaseKey('short'), false);

  // Even with empty localStorage/env, every public visitor receives live default cloud config & client
  clearRuntimeSupabaseConfig();
  const defaultCfg = getSupabaseConfig();
  assert.equal(defaultCfg.source, 'default');
  assert.equal(defaultCfg.url, DEFAULT_SUPABASE_URL);
  assert.equal(defaultCfg.anonKey, DEFAULT_SUPABASE_ANON_KEY);
  assert.ok(getSupabaseClient() !== null);

  const memoryStorage = new Map<string, string>();
  (globalThis as unknown as { localStorage?: Storage }).localStorage = {
    getItem: (k: string) => memoryStorage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memoryStorage.set(k, v);
    },
    removeItem: (k: string) => {
      memoryStorage.delete(k);
    },
    clear: () => memoryStorage.clear(),
    key: () => null,
    length: 0,
  } as Storage;

  const saved = saveRuntimeSupabaseConfig(
    ' https://lmludnjmcxqvhdrzjcfh.supabase.co/rest/v1/ ',
    ' sb_publishable_1234567890abcdef ',
  );
  assert.equal(saved.ok, true);
  if (saved.ok) {
    assert.equal(saved.url, 'https://lmludnjmcxqvhdrzjcfh.supabase.co');
    assert.equal(saved.anonKey, 'sb_publishable_1234567890abcdef');
  }
  const client = getSupabaseClient();
  assert.ok(client !== null);
  clearRuntimeSupabaseConfig();
  delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
});

test('Storage ASCII path builder, blob/data blockers, cache-buster, and Cloud-First precedence', async () => {
  const {
    appendCacheBust,
    buildAsciiStoragePath,
    isLocalOnlyMediaUrl,
    mapMalahfaToRow,
    sanitizeSettingsForCloud,
    shouldAcceptIndexedDbHydration,
  } = await import('./cloudMappers');
  const { DEFAULT_SETTINGS } = await import('../data/seedMalahfas');

  // Strict ASCII Storage path generation regardless of Arabic characters or spaces
  const asciiPath = buildAsciiStoragePath('ملحفة كاز / مفرود test!', 'JPEG', 1734444444000, 'abc123');
  assert.equal(/^[a-zA-Z0-9/_.-]+$/.test(asciiPath), true);
  assert.ok(asciiPath.endsWith('/1734444444000-abc123.jpeg'));

  const defaultFolderPath = buildAsciiStoragePath('ملحفة صحراوية', 'jpg', 12345, 'xy99');
  assert.equal(/^[a-zA-Z0-9/_.-]+$/.test(defaultFolderPath), true);
  assert.equal(defaultFolderPath, 'uploads/12345-xy99.jpg');

  // Block BOTH data: and blob: URLs from ever being persisted to Postgres DB
  assert.equal(isLocalOnlyMediaUrl('data:image/jpeg;base64,AAA'), true);
  assert.equal(isLocalOnlyMediaUrl('blob:https://example.com/1234-5678'), true);
  assert.equal(isLocalOnlyMediaUrl('https://lmludnjmcxqvhdrzjcfh.supabase.co/storage/v1/object/public/malahfa-media/a.jpg'), false);
  assert.equal(isLocalOnlyMediaUrl('/assets/aistudio/test.jpg'), false);

  const dirtyItem: Malahfa = {
    ...sampleCatalog[0],
    unitPrice: 0,
    images: {
      strip: 'blob:http://localhost:3000/abc-123',
      unfolded: 'data:image/jpeg;base64,/9j/4AAQ',
      folded: 'https://cdn.example.com/folded.jpg',
      wrapped: 'blob:https://site.app/wrap',
    },
  };
  const cleanRow = mapMalahfaToRow(dirtyItem);
  assert.equal(cleanRow.price >= 1, true);
  assert.equal(cleanRow.closet_url, null);
  assert.equal(cleanRow.unfolded_url, null);
  assert.equal(cleanRow.folded_url, 'https://cdn.example.com/folded.jpg');
  assert.equal(cleanRow.wrapped_url, null);

  const cleanCfg = sanitizeSettingsForCloud({
    ...DEFAULT_SETTINGS,
    brandLogoUrl: 'blob:http://localhost:3000/logo-blob',
    backgroundImageUrl: 'https://cdn.example.com/bg.jpg',
    storeAudioUrl: 'data:audio/mp3;base64,AAA',
  });
  assert.equal(cleanCfg.brandLogoUrl, undefined);
  assert.equal(cleanCfg.backgroundImageUrl, 'https://cdn.example.com/bg.jpg');
  assert.equal(cleanCfg.storeAudioUrl, undefined);

  // Cache-busting on HTTPS CDN URLs without mutating local assets/data URLs
  assert.equal(
    appendCacheBust('https://cdn.example.com/m.jpg', 999),
    'https://cdn.example.com/m.jpg?v=999',
  );
  assert.equal(
    appendCacheBust('https://cdn.example.com/m.jpg?v=100', 200),
    'https://cdn.example.com/m.jpg?v=200',
  );
  assert.equal(appendCacheBust('/assets/aistudio/a.jpg', 999), '/assets/aistudio/a.jpg');
  assert.equal(appendCacheBust('data:image/jpeg;base64,AAA', 999), 'data:image/jpeg;base64,AAA');

  // Cloud-First precedence: IndexedDB must never overwrite already-hydrated cloud state
  assert.equal(shouldAcceptIndexedDbHydration(false), true);
  assert.equal(shouldAcceptIndexedDbHydration(true), false);
});

test('SUPABASE_SETUP_SQL includes explicit public schema grants and Admin write RLS policies', async () => {
  const { SUPABASE_SETUP_SQL } = await import('./supabaseSql');
  assert.ok(SUPABASE_SETUP_SQL.includes('grant usage on schema public to anon, authenticated;'));
  assert.ok(SUPABASE_SETUP_SQL.includes('grant select on public.malahfas, public.site_config to anon, authenticated;'));
  assert.ok(SUPABASE_SETUP_SQL.includes('grant insert, update, delete on public.malahfas, public.site_config to authenticated;'));
  assert.ok(SUPABASE_SETUP_SQL.includes('create policy "Public read malahfas"'));
  assert.ok(SUPABASE_SETUP_SQL.includes('create policy "Admin write malahfas"'));
  assert.ok(SUPABASE_SETUP_SQL.includes('create policy "Public read site_config"'));
  assert.ok(SUPABASE_SETUP_SQL.includes('create policy "Admin write site_config"'));
  assert.ok(SUPABASE_SETUP_SQL.includes("'daanon77@gmail.com'"));
});



