import type { CartItem, Malahfa, PricingEngineConfig, TierQuantity } from '../types';
import {
  calculateCartTotals,
  calculateTier,
  DEFAULT_PRICING_CONFIG,
  formatDirhams,
  formatSavingsLabel,
} from './pricing';

export function sanitizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D+/g, '');
  if (!digits) return '212600000000';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) return `212${digits.slice(1)}`;
  return digits;
}

export function buildSingleOrderMessage(
  malahfa: Malahfa,
  tierQty: TierQuantity,
  storeName: string,
  pricingConfig: PricingEngineConfig = DEFAULT_PRICING_CONFIG,
): string {
  const tier = calculateTier(malahfa.unitPrice, tierQty, pricingConfig);
  const lines = [
    `السلام عليكم، أرغب في طلب هذه الملحفة من ${storeName}:`,
    '',
    `• الاسم: ${malahfa.name}`,
    `• النوع: ${malahfa.fabricSubtype} (${malahfa.lengthMeters} متر)`,
    `• الكمية: ${tier.label}`,
    `• المجموع: ${formatDirhams(tier.finalTotal)}${tier.savings > 0 ? ` (${formatSavingsLabel(tier.savings)})` : ''}`,
    '',
    'هل هي متوفرة حالياً للتوصيل؟ شكراً لكم.',
  ];
  return lines.join('\n');
}

export function buildCartOrderMessage(
  items: CartItem[],
  catalog: Malahfa[],
  storeName: string,
  pricingConfig: PricingEngineConfig = DEFAULT_PRICING_CONFIG,
): string {
  const byId = new Map(catalog.map((m) => [m.id, m]));
  const totals = calculateCartTotals(items, catalog, pricingConfig);
  const lines: string[] = [
    `السلام عليكم، أرغب في تأكيد طلبي من ${storeName}:`,
    '',
  ];

  let index = 1;
  for (const entry of items) {
    const product = byId.get(entry.malahfaId);
    if (!product || entry.packCount <= 0) continue;
    const tier = calculateTier(product.unitPrice, entry.tier, pricingConfig);
    const lineTotal = tier.finalTotal * entry.packCount;
    const lineSavings = tier.savings * entry.packCount;
    const packNote = entry.packCount > 1 ? ` × ${entry.packCount}` : '';
    lines.push(
      `${index}. ${product.name} (${product.fabricSubtype}) — ${tier.label}${packNote}: ${formatDirhams(lineTotal)}${lineSavings > 0 ? ` (${formatSavingsLabel(lineSavings)})` : ''}`,
    );
    index += 1;
  }

  lines.push('');
  lines.push(`إجمالي القطع: ${totals.totalPieces} بياسة`);
  if (totals.totalSavings > 0) {
    lines.push(`إجمالي التوفير: ${formatSavingsLabel(totals.totalSavings)}`);
  }
  lines.push(`المجموع النهائي: ${formatDirhams(totals.grandTotal)}`);
  lines.push('');
  lines.push('يرجى تأكيد التوفر وتفاصيل التوصيل، شكراً لكم.');
  return lines.join('\n');
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleaned = sanitizeWhatsAppPhone(phone);
  return `https://wa.me/${cleaned}?text=${encodeURIComponent(message)}`;
}
