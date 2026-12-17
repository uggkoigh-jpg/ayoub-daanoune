import type {
  CartItem,
  Malahfa,
  PricingEngineConfig,
  PricingTier,
  TierQuantity,
} from '../types';

export const DEFAULT_PRICING_CONFIG: PricingEngineConfig = {
  tier1Qty: 1,
  tier2Qty: 5,
  tier2HiddenDiscountPct: 2.5,
  tier3Qty: 10,
  tier3HiddenDiscountPct: 5,
};

export function getTierLabel(quantity: TierQuantity): string {
  if (quantity === 1) return 'بياسة 1';
  if (quantity >= 3 && quantity <= 10) return `${quantity} بياسات`;
  return `${quantity} بياسة`;
}

export function calculateTier(
  unitPrice: number,
  quantity: TierQuantity,
  config: PricingEngineConfig = DEFAULT_PRICING_CONFIG,
): PricingTier {
  const safeUnit = Math.max(0, Math.round(Number.isFinite(unitPrice) ? unitPrice : 0));
  const safeQty = Math.max(1, Math.round(Number.isFinite(quantity) ? quantity : 1));
  const originalTotal = safeUnit * safeQty;

  let slotIndex: 1 | 2 | 3 = 1;
  let rate = 0;

  if (safeQty === config.tier3Qty || (safeQty >= 10 && safeQty !== config.tier2Qty && safeQty !== config.tier1Qty)) {
    slotIndex = 3;
    rate = Math.max(0, Math.min(60, config.tier3HiddenDiscountPct)) / 100;
  } else if (safeQty === config.tier2Qty || (safeQty > 1 && safeQty < config.tier3Qty && safeQty !== config.tier1Qty)) {
    slotIndex = 2;
    rate = Math.max(0, Math.min(60, config.tier2HiddenDiscountPct)) / 100;
  }

  const savings = Math.round(originalTotal * rate);

  return {
    slotIndex,
    quantity: safeQty,
    label: getTierLabel(safeQty),
    unitPrice: safeUnit,
    originalTotal,
    savings,
    finalTotal: originalTotal - savings,
  };
}

export function calculatePricingTiers(
  unitPrice: number,
  config: PricingEngineConfig = DEFAULT_PRICING_CONFIG,
): PricingTier[] {
  return [
    { ...calculateTier(unitPrice, config.tier1Qty, config), slotIndex: 1 },
    { ...calculateTier(unitPrice, config.tier2Qty, config), slotIndex: 2 },
    { ...calculateTier(unitPrice, config.tier3Qty, config), slotIndex: 3 },
  ];
}

export function formatDirhams(amount: number): string {
  const rounded = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
  return `${rounded} درهم`;
}

export function formatSavingsLabel(savings: number): string {
  const rounded = Math.max(0, Math.round(Number.isFinite(savings) ? savings : 0));
  return `ناقص ${rounded} درهم`;
}

export interface CartTotals {
  totalLines: number;
  totalPacks: number;
  totalPieces: number;
  originalSubtotal: number;
  totalSavings: number;
  grandTotal: number;
}

export function calculateCartTotals(
  items: CartItem[],
  catalog: Malahfa[],
  config: PricingEngineConfig = DEFAULT_PRICING_CONFIG,
): CartTotals {
  const map = new Map<string, Malahfa>();
  for (const item of catalog) {
    map.set(item.id, item);
  }

  let totalLines = 0;
  let totalPacks = 0;
  let totalPieces = 0;
  let originalSubtotal = 0;
  let totalSavings = 0;
  let grandTotal = 0;

  for (const entry of items) {
    const product = map.get(entry.malahfaId);
    if (!product || entry.packCount <= 0) continue;
    const tier = calculateTier(product.unitPrice, entry.tier, config);
    totalLines += 1;
    totalPacks += entry.packCount;
    totalPieces += tier.quantity * entry.packCount;
    originalSubtotal += tier.originalTotal * entry.packCount;
    totalSavings += tier.savings * entry.packCount;
    grandTotal += tier.finalTotal * entry.packCount;
  }

  return {
    totalLines,
    totalPacks,
    totalPieces,
    originalSubtotal,
    totalSavings,
    grandTotal,
  };
}
