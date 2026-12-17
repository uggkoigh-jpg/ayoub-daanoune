import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { getMalahfaImageUrl } from '../services/fabricRenderer';
import type { CartItem, Malahfa, PricingEngineConfig, TierQuantity } from '../types';
import {
  calculateCartTotals,
  calculateTier,
  DEFAULT_PRICING_CONFIG,
  formatDirhams,
  formatSavingsLabel,
  getTierLabel,
} from '../utils/pricing';
import { buildCartOrderMessage, buildWhatsAppUrl } from '../utils/whatsapp';
import { WhatsAppIcon } from './WhatsAppIcon';

interface ShoppingBagDrawerProps {
  open: boolean;
  items: CartItem[];
  catalog: Malahfa[];
  storeName: string;
  whatsappNumber: string;
  pricingConfig?: PricingEngineConfig;
  onClose: () => void;
  onUpdatePackCount: (malahfaId: string, tier: TierQuantity, delta: number) => void;
  onRemoveItem: (malahfaId: string, tier: TierQuantity) => void;
  onClearBag: () => void;
  onPlayTap: () => void;
  onNotify: (text: string) => void;
}

export function ShoppingBagDrawer({
  open,
  items,
  catalog,
  storeName,
  whatsappNumber,
  pricingConfig = DEFAULT_PRICING_CONFIG,
  onClose,
  onUpdatePackCount,
  onRemoveItem,
  onClearBag,
  onPlayTap,
  onNotify,
}: ShoppingBagDrawerProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const byId = useMemo(() => new Map(catalog.map((m) => [m.id, m])), [catalog]);
  const totals = useMemo(
    () => calculateCartTotals(items, catalog, pricingConfig),
    [items, catalog, pricingConfig],
  );
  const message = useMemo(
    () => buildCartOrderMessage(items, catalog, storeName, pricingConfig),
    [items, catalog, storeName, pricingConfig],
  );
  const whatsappUrl = useMemo(
    () => buildWhatsAppUrl(whatsappNumber, message),
    [whatsappNumber, message],
  );

  const handleCopy = async () => {
    onPlayTap();
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      onNotify('تم نسخ ملخص السلة بالكامل');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('تعذر النسخ التلقائي — يمكنكِ الإرسال عبر واتساب مباشرة');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="سلة المشتريات"
          data-testid="shopping-bag-drawer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex justify-end bg-[#18100A]/45 backdrop-blur-md"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.aside
            initial={{ x: -340, opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -340, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 330, damping: 30 }}
            className="liquid-glass-strong flex h-full w-full max-w-[420px] flex-col"
          >
            <div className="flex items-center justify-between border-b border-white/50 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-[var(--gold-dark)]" strokeWidth={1.85} />
                <h2 className="font-display text-2xl font-bold text-[var(--ink)]">سلة المشتريات</h2>
                {totals.totalPieces > 0 && (
                  <span className="text-xs font-medium text-[var(--ink-soft)] tabular-nums">
                    ({totals.totalPieces} بياسة)
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق السلة"
                className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-[var(--ink)]/[0.06] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/70 border border-white/80 text-[var(--gold-dark)] shadow-sm">
                    <ShoppingBag className="h-7 w-7" strokeWidth={1.6} />
                  </div>
                  <p className="mt-4 font-display text-xl font-bold text-[var(--ink)]">
                    سلتكِ فارغة حالياً
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-soft)]">
                    تصفحي الملاحف في الخزانة واختاري الباقة المناسبة (
                    {getTierLabel(pricingConfig.tier1Qty)}، {getTierLabel(pricingConfig.tier2Qty)}، أو{' '}
                    {getTierLabel(pricingConfig.tier3Qty)}) لإضافتها إلى طلبكِ.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {items.map((entry) => {
                    const product = byId.get(entry.malahfaId);
                    if (!product) return null;
                    const tier = calculateTier(product.unitPrice, entry.tier, pricingConfig);
                    const lineTotal = tier.finalTotal * entry.packCount;
                    const lineSavings = tier.savings * entry.packCount;
                    const thumb = getMalahfaImageUrl(product, 'strip');

                    return (
                      <li
                        key={`${entry.malahfaId}-${entry.tier}`}
                        className="flex gap-3 rounded-[18px] border border-white/65 bg-white/60 p-3 shadow-sm"
                      >
                        <div
                          className="h-20 w-11 shrink-0 overflow-hidden rounded-[6px] border border-white/60 shadow-sm"
                          style={{ backgroundColor: product.swatchColor }}
                        >
                          {thumb && (
                            <img
                              src={thumb}
                              alt={product.name}
                              className="h-full w-full object-cover object-bottom"
                            />
                          )}
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-[15px] font-bold text-[var(--ink)]">
                                {product.name}
                              </p>
                              <p className="text-xs text-[var(--ink-soft)]">
                                {product.fabricSubtype} · {tier.label}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(entry.malahfaId, entry.tier)}
                              aria-label={`حذف ${product.name} من السلة`}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="mt-2 flex items-center justify-between gap-2">
                            <div className="inline-flex items-center rounded-full border border-white/80 bg-white/85 p-0.5 shadow-xs">
                              <button
                                type="button"
                                onClick={() => onUpdatePackCount(entry.malahfaId, entry.tier, 1)}
                                aria-label={`زيادة كمية ${product.name}`}
                                className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink)] hover:bg-[var(--sand-muted)] cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                              <span className="min-w-[26px] text-center text-sm font-bold text-[var(--ink)] tabular-nums">
                                {entry.packCount}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdatePackCount(entry.malahfaId, entry.tier, -1)}
                                aria-label={`تقليل كمية ${product.name}`}
                                className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink)] hover:bg-[var(--sand-muted)] cursor-pointer"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="text-left">
                              <p className="text-[15px] font-extrabold text-[var(--ink)] tabular-nums">
                                {formatDirhams(lineTotal)}
                              </p>
                              {lineSavings > 0 && (
                                <p className="text-[11px] font-bold text-[#7A6C38] tabular-nums">
                                  {formatSavingsLabel(lineSavings)}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-white/60 bg-white/75 px-5 py-4 pb-[max(16px,env(safe-area-inset-bottom))]">
                <div className="space-y-1.5 text-sm">
                  {totals.totalSavings > 0 && (
                    <div className="flex items-center justify-between text-[#7A6C38]">
                      <span>إجمالي التوفير التلقائي</span>
                      <span className="font-bold tabular-nums">
                        {formatSavingsLabel(totals.totalSavings)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-base font-extrabold text-[var(--ink)]">
                    <span>المجموع النهائي</span>
                    <span data-testid="bag-grand-total" className="tabular-nums text-lg">
                      {formatDirhams(totals.grandTotal)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="bag-whatsapp-cta"
                    onClick={() => onPlayTap()}
                    className="flex flex-1 min-h-[48px] items-center justify-center gap-2 rounded-full px-4 text-[15px] font-bold text-white shadow-[0_10px_24px_rgba(160,122,52,0.34)] transition-all hover:brightness-105 active:scale-[0.98]"
                    style={{
                      background: 'linear-gradient(180deg, var(--gold) 0%, #B28A3F 100%)',
                    }}
                  >
                    <WhatsAppIcon className="h-5 w-5" />
                    <span>إرسال الطلب عبر واتساب</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopy}
                    aria-label="نسخ تفاصيل الطلب"
                    title="نسخ تفاصيل الطلب"
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/90 text-[var(--ink)] hover:border-[var(--ink)]/40 cursor-pointer"
                  >
                    {copied ? <Check className="h-4.5 w-4.5 text-[#5D7A41]" /> : <Copy className="h-4.5 w-4.5" />}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClearBag}
                  className="mt-2.5 w-full py-1 text-center text-xs font-medium text-[var(--ink-soft)] underline-offset-4 hover:text-[var(--ink)] hover:underline cursor-pointer"
                >
                  إفراغ السلة
                </button>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
