import type { Malahfa, ShelfCategory } from '../types';

const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u0640]/g;

export function normalizeArabic(input: string): string {
  return input
    .toLowerCase()
    .replace(ARABIC_DIACRITICS, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesCategory(item: Malahfa, categoryId: string): boolean {
  if (!categoryId || categoryId === 'all') return true;
  if (item.categoryId === categoryId) return true;
  if (item.shelfId === categoryId) return true;
  if (item.tags && item.tags.includes(categoryId)) return true;
  return false;
}

export function filterMalahfasByCategory(items: Malahfa[], categoryId: string): Malahfa[] {
  return items
    .filter((item) => matchesCategory(item, categoryId))
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export function searchMalahfas(
  items: Malahfa[],
  query: string,
  categories: ShelfCategory[] = [],
): Malahfa[] {
  const needle = normalizeArabic(query);
  if (!needle) return [...items].sort((a, b) => a.order - b.order);

  const catLabels = new Map<string, string>();
  for (const cat of categories) {
    catLabels.set(cat.id, normalizeArabic(cat.label));
  }

  const tokens = needle.split(' ').filter(Boolean);

  return items
    .filter((item) => {
      const haystack = normalizeArabic(
        [
          item.name,
          item.fabricSubtype,
          item.description,
          String(item.unitPrice),
          catLabels.get(item.categoryId) ?? '',
          catLabels.get(item.shelfId) ?? '',
          ...(item.tags ?? []).map((t) => catLabels.get(t) ?? ''),
        ].join(' '),
      );
      return tokens.every((token) => haystack.includes(token));
    })
    .sort((a, b) => {
      const aName = normalizeArabic(a.name).includes(needle) ? 0 : 1;
      const bName = normalizeArabic(b.name).includes(needle) ? 0 : 1;
      if (aName !== bName) return aName - bName;
      return a.order - b.order;
    });
}

export interface WardrobeRodGroup {
  id: string;
  label: string;
  items: Malahfa[];
}

export function clampColumnsPerRow(columns: number): number {
  if (!Number.isFinite(columns)) return 10;
  return Math.max(6, Math.min(12, Math.round(columns)));
}

function chunkIntoRods(
  idPrefix: string,
  label: string,
  list: Malahfa[],
  chunkSize: number,
): WardrobeRodGroup[] {
  const safeSize = clampColumnsPerRow(chunkSize);
  if (list.length === 0) {
    return [{ id: idPrefix, label, items: [] }];
  }
  const rows: WardrobeRodGroup[] = [];
  for (let i = 0; i < list.length; i += safeSize) {
    const chunkIdx = Math.floor(i / safeSize);
    rows.push({
      id: chunkIdx === 0 ? idPrefix : `${idPrefix}-row-${chunkIdx}`,
      label,
      items: list.slice(i, i + safeSize),
    });
  }
  return rows;
}

export function buildWardrobeRods(
  items: Malahfa[],
  categories: ShelfCategory[],
  activeCategoryId: string,
  columnsPerRow = 10,
): WardrobeRodGroup[] {
  const sortedCategories = [...categories].sort((a, b) => a.order - b.order);
  const safeColumns = clampColumnsPerRow(columnsPerRow);

  if (activeCategoryId && activeCategoryId !== 'all') {
    const activeCat = sortedCategories.find((c) => c.id === activeCategoryId);
    const matching = filterMalahfasByCategory(items, activeCategoryId);
    return chunkIntoRods(activeCategoryId, activeCat?.label ?? '', matching, safeColumns);
  }

  const rodCategories = sortedCategories.filter((c) => c.isRod);
  const effectiveRods = rodCategories.length > 0 ? rodCategories : sortedCategories.slice(0, 3);
  const usedIds = new Set<string>();
  const groups: WardrobeRodGroup[] = [];

  for (const cat of effectiveRods) {
    const shelfItems = items
      .filter(
        (item) =>
          item.shelfId === cat.id ||
          (!effectiveRods.some((r) => r.id === item.shelfId) && item.categoryId === cat.id),
      )
      .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);

    shelfItems.forEach((it) => usedIds.add(it.id));
    groups.push(...chunkIntoRods(cat.id, cat.label, shelfItems, safeColumns));
  }

  const orphans = items
    .filter((item) => !usedIds.has(item.id))
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);

  if (orphans.length > 0) {
    groups.push(...chunkIntoRods('extra-collection', 'المجموعة الإضافية', orphans, safeColumns));
  }

  return groups;
}
