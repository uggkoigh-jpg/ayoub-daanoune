import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pencil,
  ShoppingBag,
  X,
  ZoomIn,
} from 'lucide-react';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import { getMalahfaImageUrl } from '../services/fabricRenderer';
import type {
  AnimationPresetId,
  Malahfa,
  PricingEngineConfig,
  SpotlightView,
  TierQuantity,
} from '../types';
import { getContainedImageRect, isPointInsideRect } from '../utils/geometry';
import {
  calculatePricingTiers,
  DEFAULT_PRICING_CONFIG,
  formatDirhams,
  formatSavingsLabel,
} from '../utils/pricing';
import { getSpringTransition } from '../utils/theme';
import { buildSingleOrderMessage, buildWhatsAppUrl } from '../utils/whatsapp';
import { WhatsAppIcon } from './WhatsAppIcon';

interface SpotlightModalProps {
  malahfa: Malahfa;
  allItems: Malahfa[];
  storeName: string;
  whatsappNumber: string;
  pricingConfig?: PricingEngineConfig;
  defaultView?: SpotlightView;
  loupeZoom?: number;
  loupeSizePx?: number;
  stageRatioPct?: number;
  animationPreset?: AnimationPresetId;
  isAdminEditMode?: boolean;
  onAdminEdit?: (malahfa: Malahfa) => void;
  onClose: () => void;
  onNavigate: (next: Malahfa) => void;
  onAddToBag: (malahfa: Malahfa, tier: TierQuantity) => void;
  onPlayRustle: () => void;
  onPlayTap: () => void;
  onNotify: (text: string) => void;
}

const VIEW_OPTIONS: Array<{ id: SpotlightView; label: string }> = [
  { id: 'unfolded', label: 'مفرود' },
  { id: 'folded', label: 'مطوي' },
  { id: 'wrapped', label: 'ملفوف' },
];

export function SpotlightModal({
  malahfa,
  allItems,
  storeName,
  whatsappNumber,
  pricingConfig = DEFAULT_PRICING_CONFIG,
  defaultView = 'unfolded',
  loupeZoom = 2.2,
  loupeSizePx = 138,
  stageRatioPct = 50,
  animationPreset = 'ios-spring',
  isAdminEditMode = false,
  onAdminEdit,
  onClose,
  onNavigate,
  onAddToBag,
  onPlayRustle,
  onPlayTap,
  onNotify,
}: SpotlightModalProps) {
  const [activeView, setActiveView] = useState<SpotlightView>(defaultView);
  const [selectedTier, setSelectedTier] = useState<TierQuantity>(pricingConfig.tier1Qty);
  const [copied, setCopied] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loupeTouchEnabled, setLoupeTouchEnabled] = useState(false);
  const [loupe, setLoupe] = useState<{
    visible: boolean;
    x: number;
    y: number;
    imgLeft: number;
    imgTop: number;
    imgW: number;
    imgH: number;
  }>({ visible: false, x: 0, y: 0, imgLeft: 0, imgTop: 0, imgW: 0, imgH: 0 });

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const spring = getSpringTransition(animationPreset);

  const safeZoom = Math.max(1.8, Math.min(3.5, loupeZoom || 2.2));
  const safeLoupeSize = Math.max(100, Math.min(180, loupeSizePx || 138));
  const safeStageRatio = Math.max(40, Math.min(58, stageRatioPct || 50));

  useEffect(() => {
    setActiveView(defaultView);
    setSelectedTier(pricingConfig.tier1Qty);
    setLoupe((prev) => ({ ...prev, visible: false }));
    setLoupeTouchEnabled(false);
    setCopied(false);
  }, [malahfa.id, defaultView, pricingConfig.tier1Qty]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const currentIndex = useMemo(
    () => allItems.findIndex((it) => it.id === malahfa.id),
    [allItems, malahfa.id],
  );

  const goPrev = useCallback(() => {
    if (allItems.length <= 1 || currentIndex < 0) return;
    const prevIdx = (currentIndex - 1 + allItems.length) % allItems.length;
    onPlayRustle();
    onNavigate(allItems[prevIdx]);
  }, [allItems, currentIndex, onNavigate, onPlayRustle]);

  const goNext = useCallback(() => {
    if (allItems.length <= 1 || currentIndex < 0) return;
    const nextIdx = (currentIndex + 1) % allItems.length;
    onPlayRustle();
    onNavigate(allItems[nextIdx]);
  }, [allItems, currentIndex, onNavigate, onPlayRustle]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        goNext();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, onClose]);

  const imageUrl = useMemo(
    () => getMalahfaImageUrl(malahfa, activeView),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [malahfa.id, malahfa.updatedAt, malahfa.images[activeView], activeView],
  );

  const tiers = useMemo(
    () => calculatePricingTiers(malahfa.unitPrice, pricingConfig),
    [malahfa.unitPrice, pricingConfig],
  );
  const activeTierObj = tiers.find((t) => t.quantity === selectedTier) ?? tiers[0];

  const orderMessage = useMemo(
    () => buildSingleOrderMessage(malahfa, selectedTier, storeName, pricingConfig),
    [malahfa, selectedTier, storeName, pricingConfig],
  );
  const whatsappUrl = useMemo(
    () => buildWhatsAppUrl(whatsappNumber, orderMessage),
    [whatsappNumber, orderMessage],
  );

  const handleCopyOrder = async () => {
    onPlayTap();
    try {
      await navigator.clipboard.writeText(orderMessage);
      setCopied(true);
      onNotify('تم نسخ تفاصيل الطلب لإرسالها عبر واتساب');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('تعذر النسخ التلقائي — يمكنكِ الطلب عبر زر واتساب مباشرة');
    }
  };

  // Strict Optical Crystal Loupe hit-testing using pure getContainedImageRect math
  const updateLoupeFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const stage = stageRef.current;
      const img = imgRef.current;
      if (!stage || !img) return;

      const sRect = stage.getBoundingClientRect();
      const boxRect = img.getBoundingClientRect();
      const nw = img.naturalWidth || boxRect.width;
      const nh = img.naturalHeight || boxRect.height;

      const rendered = getContainedImageRect(
        boxRect.width,
        boxRect.height,
        nw,
        nh,
        boxRect.left,
        boxRect.top,
      );

      // Tighten outer padding gently according to studio photo subject bounds
      const padX = activeView === 'wrapped' ? 0.14 : activeView === 'folded' ? 0.08 : 0.06;
      const padY = activeView === 'folded' ? 0.14 : 0.05;

      const inside = isPointInsideRect(clientX, clientY, rendered, padX, padY);
      if (!inside) {
        setLoupe((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }

      setLoupe({
        visible: true,
        x: clientX - sRect.left,
        y: clientY - sRect.top,
        imgLeft: rendered.left - sRect.left,
        imgTop: rendered.top - sRect.top,
        imgW: rendered.width,
        imgH: rendered.height,
      });
    },
    [activeView],
  );

  const activateLoupeAtCenter = useCallback(() => {
    const stage = stageRef.current;
    const img = imgRef.current;
    if (!stage || !img) return false;

    const sRect = stage.getBoundingClientRect();
    const boxRect = img.getBoundingClientRect();
    const nw = img.naturalWidth || boxRect.width;
    const nh = img.naturalHeight || boxRect.height;

    const rendered = getContainedImageRect(
      boxRect.width,
      boxRect.height,
      nw,
      nh,
      boxRect.left,
      boxRect.top,
    );

    if (rendered.width <= 0 || rendered.height <= 0) return false;

    setLoupe({
      visible: true,
      x: rendered.left - sRect.left + rendered.width / 2,
      y: rendered.top - sRect.top + rendered.height / 2,
      imgLeft: rendered.left - sRect.left,
      imgTop: rendered.top - sRect.top,
      imgW: rendered.width,
      imgH: rendered.height,
    });
    return true;
  }, []);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (loupeTouchEnabled) {
      updateLoupeFromClient(e.clientX, e.clientY);
      return;
    }
    if (e.pointerType === 'touch') {
      swipeStartRef.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (loupeTouchEnabled) {
      if (e.pointerType === 'touch' || e.buttons > 0 || e.pointerType === 'mouse' || e.pointerType === 'pen') {
        updateLoupeFromClient(e.clientX, e.clientY);
      }
      return;
    }
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
      updateLoupeFromClient(e.clientX, e.clientY);
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' && !loupeTouchEnabled && swipeStartRef.current) {
      const dx = e.clientX - swipeStartRef.current.x;
      const dy = e.clientY - swipeStartRef.current.y;
      swipeStartRef.current = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        if (dx > 0) goPrev();
        else goNext();
      }
    }
  };

  const handleSheetDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 90 || info.velocity.y > 460) {
      onClose();
    }
  };

  const activeViewIndex = VIEW_OPTIONS.findIndex((v) => v.id === activeView);
  const infoLines = useMemo(() => {
    const clean = malahfa.description.trim();
    return clean || 'جودة عالية، ملمس ناعم وألوان ثابتة';
  }, [malahfa.description]);

  // Mobile stage fills ~48% height cleanly while bottom sheet + segmented control sit flush inside 100dvh
  const mobileStageHeight = `clamp(290px, ${Math.min(48, safeStageRatio)}dvh, 395px)`;

  const segmentedControl = (
    <div
      dir="ltr"
      role="tablist"
      aria-label="وضع عرض الملحفة"
      className="liquid-glass relative inline-grid grid-cols-3 items-center rounded-full p-1"
    >
      {[...VIEW_OPTIONS].reverse().map((opt) => {
        const isActive = opt.id === activeView;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => {
              if (opt.id !== activeView) {
                onPlayRustle();
                setActiveView(opt.id);
              }
            }}
            className={`relative z-10 min-w-[76px] sm:min-w-[90px] rounded-full px-3 sm:px-4 py-1.5 sm:py-2 text-[13px] sm:text-[14.5px] leading-none whitespace-nowrap transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--gold)] ${
              isActive ? 'font-bold text-[var(--ink)]' : 'font-medium text-[var(--ink-soft)] hover:text-[var(--ink)]'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId="spotlight-view-pill"
                transition={spring}
                aria-hidden="true"
                className="absolute inset-0 -z-10 rounded-full bg-[#E5D7BC]/95 shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),0_2px_6px_rgba(61,43,32,0.14)]"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="spotlight-title"
      data-testid="spotlight-modal"
      data-view={activeView}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24 }}
      className="fixed inset-0 z-50 flex h-[100dvh] flex-col justify-end lg:flex-row lg:items-center lg:justify-center bg-black/45 backdrop-blur-xl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative flex h-[100dvh] w-full flex-col justify-between lg:h-auto lg:max-h-[92vh] lg:max-w-[1140px] lg:flex-row lg:items-center lg:gap-8 lg:px-8"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {/* Top subtle Close, Admin Edit & Counter bar on Mobile */}
        <div className="flex items-center justify-between px-4 pt-2 pb-1 lg:hidden shrink-0">
          <div className="flex items-center gap-2">
            <span
              dir="ltr"
              className="liquid-glass rounded-full px-3 py-1 text-xs font-bold text-[var(--ink)] tabular-nums"
            >
              {currentIndex >= 0 ? `${currentIndex + 1} / ${allItems.length}` : ''}
            </span>

            {isAdminEditMode && onAdminEdit && (
              <button
                type="button"
                data-testid="spotlight-admin-edit-btn"
                onClick={() => {
                  onPlayTap();
                  onAdminEdit(malahfa);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold)] px-3 py-1 text-xs font-bold text-[#23150C] shadow-sm active:scale-95 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>تعديل هذه الملحفة</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المعاينة"
            className="liquid-glass flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink)] transition-transform active:scale-90 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" strokeWidth={2} />
          </button>
        </div>

        {/* HERO GLASS SPOTLIGHT STAGE — Seamless #FAF6F0 Studio Surface (NO dark box, NO second brass bar) */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={spring}
          className="relative flex flex-col items-center justify-center px-3 sm:px-6 lg:flex-[1.2] lg:px-0 shrink-0"
        >
          <div className="relative flex w-full max-w-[430px] items-center justify-center lg:max-w-[590px]">
            {allItems.length > 1 && (
              <button
                type="button"
                onClick={goPrev}
                aria-label="الملحفة السابقة"
                className="liquid-glass-strong absolute -left-1 sm:-left-4 lg:-left-6 z-30 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full text-[var(--ink)] transition-transform hover:scale-105 active:scale-92 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={2} />
              </button>
            )}

            {allItems.length > 1 && (
              <button
                type="button"
                onClick={goNext}
                aria-label="الملحفة التالية"
                className="liquid-glass-strong absolute -right-1 sm:-right-4 lg:-right-6 z-30 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full text-[var(--ink)] transition-transform hover:scale-105 active:scale-92 cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={2} />
              </button>
            )}

            {/* Seamless Cream-Stone Studio Showcase Card matching real photo studio perimeter */}
            <div
              ref={stageRef}
              data-testid="spotlight-stage"
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerLeave={() => {
                if (!loupeTouchEnabled) {
                  setLoupe((prev) => ({ ...prev, visible: false }));
                }
              }}
              style={{
                height: mobileStageHeight,
                background:
                  'radial-gradient(ellipse at 50% 42%, #ECE7DE 0%, #E7E1D6 68%, #DFD8CB 100%)',
              }}
              className={`relative w-full lg:!h-[min(74vh,640px)] overflow-hidden rounded-[22px] sm:rounded-[26px] border border-white/80 shadow-[0_24px_60px_rgba(24,15,9,0.28),inset_0_1.5px_0_rgba(255,255,255,0.9)] ${
                loupeTouchEnabled ? 'touch-none cursor-crosshair' : 'cursor-zoom-in'
              }`}
            >
              {/* Soft studio overhead fill reflection */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 left-1/2 h-44 w-[84%] -translate-x-1/2 rounded-full opacity-55"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(255, 255, 255, 0.7) 0%, rgba(255, 252, 245, 0.12) 55%, transparent 78%)',
                }}
              />

              {/* Animated Real Studio Photograph melted seamlessly into studio backdrop */}
              <div className="relative z-20 flex h-full w-full items-center justify-center p-0 sm:p-1">
                <AnimatePresence mode="wait">
                  <motion.img
                    ref={imgRef}
                    key={`${malahfa.id}-${activeView}`}
                    src={imageUrl}
                    alt={`${malahfa.name} — ${VIEW_OPTIONS[activeViewIndex]?.label ?? ''}`}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full w-full object-contain select-none pointer-events-none"
                    style={{
                      WebkitMaskImage:
                        'radial-gradient(ellipse 92% 92% at 50% 50%, #000 72%, transparent 100%)',
                      maskImage:
                        'radial-gradient(ellipse 92% 92% at 50% 50%, #000 72%, transparent 100%)',
                    }}
                  />
                </AnimatePresence>
              </div>

              {/* Mobile Loupe Toggle Badge — immediately centers loupe on fabric and stays clickable to toggle off */}
              <button
                type="button"
                aria-label={loupeTouchEnabled ? 'إيقاف عدسة التكبير' : 'تفعيل عدسة التكبير باللمس'}
                aria-pressed={loupeTouchEnabled}
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onPlayTap();
                  const next = !loupeTouchEnabled;
                  setLoupeTouchEnabled(next);
                  if (next) {
                    activateLoupeAtCenter();
                  } else {
                    setLoupe((prev) => ({ ...prev, visible: false }));
                  }
                }}
                className={`absolute bottom-2.5 left-2.5 z-50 flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-medium backdrop-blur-md transition-opacity duration-200 cursor-pointer lg:hidden ${
                  !loupeTouchEnabled && loupe.visible
                    ? 'opacity-0 pointer-events-none'
                    : 'opacity-100 pointer-events-auto'
                } ${
                  loupeTouchEnabled
                    ? 'bg-[var(--gold)] text-[#24160C] shadow-md'
                    : 'liquid-glass text-[var(--ink)]'
                }`}
              >
                <ZoomIn className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>{loupeTouchEnabled ? 'إيقاف التكبير' : `تكبير ${safeZoom.toFixed(1)}×`}</span>
              </button>

              {/* Desktop subtle zoom affordance badge — automatically fades out when loupe is visible */}
              <div
                data-testid="loupe-hint-badge"
                className={`pointer-events-none hidden lg:flex absolute bottom-3.5 left-4 z-20 items-center gap-1.5 rounded-full liquid-glass px-3 py-1 text-xs font-medium text-[var(--ink-soft)] transition-opacity duration-200 ${
                  loupe.visible ? 'opacity-0' : 'opacity-100'
                }`}
              >
                <ZoomIn className="h-3.5 w-3.5 text-[var(--gold-dark)]" strokeWidth={1.8} />
                <span>تكبير {safeZoom.toFixed(1)}× عند تمرير المؤشر</span>
              </div>

              {/* Optical Crystal Magnifying Loupe (strictly over fabric pixels) */}
              {loupe.visible && imageUrl && loupe.imgW > 0 && (
                <div
                  aria-hidden="true"
                  data-testid="fabric-loupe"
                  className="pointer-events-none absolute z-40 overflow-hidden rounded-full border-[3px] border-white/90 shadow-[0_18px_42px_rgba(24,15,9,0.36),0_0_0_1px_rgba(197,155,77,0.6),inset_0_2px_12px_rgba(255,255,255,0.85)]"
                  style={{
                    width: `${safeLoupeSize}px`,
                    height: `${safeLoupeSize}px`,
                    left: `${loupe.x - safeLoupeSize / 2}px`,
                    top: `${loupe.y - safeLoupeSize / 2}px`,
                    backgroundColor: '#ECE7DE',
                  }}
                >
                  <img
                    src={imageUrl}
                    alt=""
                    draggable={false}
                    className="pointer-events-none max-w-none select-none object-contain"
                    style={{
                      position: 'absolute',
                      width: `${loupe.imgW * safeZoom}px`,
                      height: `${loupe.imgH * safeZoom}px`,
                      left: `${safeLoupeSize / 2 - (loupe.x - loupe.imgLeft) * safeZoom}px`,
                      top: `${safeLoupeSize / 2 - (loupe.y - loupe.imgTop) * safeZoom}px`,
                    }}
                  />
                  {/* Crystal specular dome highlight */}
                  <div
                    className="absolute inset-0 rounded-full"
                    style={{
                      background:
                        'radial-gradient(circle at 28% 22%, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.08) 34%, transparent 62%)',
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Floating iOS Segmented Control Capsule: مفرود | مطوي | ملفوف */}
          <div className="relative z-30 my-1.5 sm:my-2.5 lg:mt-4 lg:mb-0">
            {segmentedControl}
          </div>
        </motion.div>

        {/* iOS LIQUID GLASS BOTTOM SHEET (Mobile: fits cleanly with zero clipped CTA) / DESKTOP PANEL */}
        <motion.div
          data-testid="spotlight-sheet"
          drag="y"
          dragConstraints={{ top: 0, bottom: 260 }}
          dragElastic={{ top: 0.05, bottom: 0.25 }}
          onDragEnd={handleSheetDragEnd}
          initial={{ y: 44, opacity: 0.4 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 50, opacity: 0 }}
          transition={spring}
          className="liquid-glass-strong relative z-30 w-full rounded-t-[28px] px-3.5 sm:px-4 pt-1 pb-[max(12px,env(safe-area-inset-bottom))] lg:flex-[0.95] lg:max-w-[496px] lg:rounded-[30px] lg:p-6 max-h-[55dvh] overflow-y-auto overflow-x-hidden lg:max-h-[86vh]"
        >
          {/* Mobile Swipe-Down Drag Handle */}
          <div
            className="flex cursor-grab active:cursor-grabbing items-center justify-center py-1.5 lg:hidden"
            aria-label="اسحبي للأسفل للإغلاق"
          >
            <span className="h-1 w-10 rounded-full bg-[var(--ink)]/22" />
          </div>

          {/* Desktop Header Row: Counter + Admin Edit + Close */}
          <div className="hidden lg:flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-[var(--ink-soft)] tabular-nums">
                {currentIndex >= 0 ? `قطعة ${currentIndex + 1} من ${allItems.length}` : ''}
              </span>
              {isAdminEditMode && onAdminEdit && (
                <button
                  type="button"
                  data-testid="spotlight-admin-edit-btn-desktop"
                  onClick={() => {
                    onPlayTap();
                    onAdminEdit(malahfa);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold)] px-3 py-1 text-xs font-bold text-[#23150C] shadow-sm hover:brightness-105 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={2.2} />
                  <span>تعديل هذه الملحفة</span>
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المعاينة"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink-soft)] transition-colors hover:bg-[var(--ink)]/[0.07] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="h-5 w-5" strokeWidth={1.8} />
            </button>
          </div>

          {/* Title + Authentic Woven Parchment Hang-Tag */}
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <h2
              id="spotlight-title"
              className="text-[17.5px] sm:text-[21px] lg:text-[22px] font-bold leading-snug text-[var(--ink)] line-clamp-2"
            >
              {malahfa.name}
            </h2>

            <div className="relative flex items-center shrink-0">
              <div className="relative flex items-center gap-1.5 sm:gap-2 rounded-r-[6px] rounded-l-[10px] border border-[#CBB384] bg-gradient-to-b from-[#F5ECDA] to-[#E8D8B8] pr-2.5 pl-2 sm:pr-3 sm:pl-2.5 py-0.5 sm:py-1 shadow-[0_2px_6px_rgba(61,43,32,0.12)]">
                <span className="text-[11px] sm:text-[13px] font-bold text-[var(--ink)] whitespace-nowrap">
                  {malahfa.fabricSubtype}
                </span>
                <span
                  aria-hidden="true"
                  className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full border border-[#B29152] bg-[var(--sand-card)] shadow-inner shrink-0"
                />
              </div>
              <span
                aria-hidden="true"
                className="h-[1px] w-2.5 sm:w-3 bg-gradient-to-l from-[#B29152] to-transparent"
              />
            </div>
          </div>

          {/* Concise Fabric Info Box */}
          <div className="mt-2 sm:mt-3 rounded-[14px] border border-white/75 bg-white/55 px-3 py-2 sm:px-3.5 sm:py-2.5 text-center shadow-xs">
            <p className="text-[12px] sm:text-[14.5px] font-medium leading-snug text-[var(--ink)]">
              الطول: {malahfa.lengthMeters} متر
              <span className="mx-1.5 text-[var(--gold-dark)]">•</span>
              {malahfa.fabricSubtype}
            </p>
            <p className="mt-0.5 text-[11px] sm:text-[13.5px] leading-snug text-[var(--ink-soft)] line-clamp-2">
              {infoLines}
            </p>
          </div>

          {/* 3-Tier Automatic Quantity Pricing (ZERO percentage text — Dirhams saved only!) */}
          <div
            role="radiogroup"
            aria-label="اختيار الكمية والسعر"
            className="mt-2.5 sm:mt-3.5 grid grid-cols-3 gap-1.5 sm:gap-2.5 pb-2.5 sm:pb-3"
          >
            {tiers.map((tier) => {
              const isSelected = tier.quantity === selectedTier;
              return (
                <button
                  key={tier.quantity}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  data-testid={`tier-${tier.quantity}`}
                  onClick={() => {
                    onPlayTap();
                    setSelectedTier(tier.quantity);
                  }}
                  className={`relative flex flex-col items-center justify-center rounded-[13px] px-1.5 py-2 sm:py-3 text-center transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)] ${
                    isSelected
                      ? 'border-[1.8px] border-[var(--gold-dark)] bg-white shadow-[0_8px_20px_rgba(142,108,46,0.18)] -translate-y-0.5'
                      : 'border border-white/75 bg-white/55 hover:bg-white/80'
                  }`}
                >
                  <span className="text-[11.5px] sm:text-[14.5px] font-medium text-[var(--ink)] whitespace-nowrap">
                    {tier.label}
                  </span>
                  <span className="mt-0.5 text-[13px] sm:text-[17px] font-extrabold text-[var(--ink)] tabular-nums whitespace-nowrap">
                    {formatDirhams(tier.finalTotal)}
                  </span>

                  {tier.savings > 0 && (
                    <span
                      data-testid={`tier-savings-${tier.quantity}`}
                      className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#8D7F4B] px-2 sm:px-2.5 py-0.5 text-[9.5px] sm:text-[11px] font-bold leading-tight text-[#FAF6F0] shadow-sm tabular-nums"
                    >
                      {formatSavingsLabel(tier.savings)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Primary CTA Row */}
          <div className="mt-2 sm:mt-3 flex w-full min-w-0 items-center gap-1.5 sm:gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="whatsapp-order-cta"
              onClick={() => onPlayTap()}
              className="flex flex-1 min-w-0 min-h-[44px] sm:min-h-[50px] items-center justify-center gap-1.5 sm:gap-2 rounded-full px-2.5 sm:px-3.5 text-[12.5px] sm:text-[14.5px] font-bold text-white shadow-[0_10px_24px_rgba(160,122,52,0.34)] transition-all hover:brightness-105 active:scale-[0.98] whitespace-nowrap"
              style={{
                background: 'linear-gradient(180deg, var(--gold) 0%, #B28A3F 100%)',
              }}
            >
              <WhatsAppIcon className="h-4 w-4 sm:h-[18px] sm:w-[18px] shrink-0" />
              <span className="truncate tabular-nums">
                اطلبيها عبر واتساب
                {selectedTier > 1 ? ` · ${formatDirhams(activeTierObj.finalTotal)}` : ''}
              </span>
            </a>

            <button
              type="button"
              data-testid="add-to-bag-btn"
              onClick={() => onAddToBag(malahfa, selectedTier)}
              aria-label={`إضافة ${activeTierObj.label} إلى السلة بمبلغ ${formatDirhams(activeTierObj.finalTotal)}`}
              className="flex min-h-[44px] sm:min-h-[50px] shrink-0 items-center justify-center gap-1 sm:gap-1.5 rounded-full border-[1.4px] border-[var(--ink)] bg-white/85 px-3 sm:px-3.5 text-[12.5px] sm:text-[14px] font-bold text-[var(--ink)] transition-all hover:bg-[var(--ink)] hover:text-[var(--sand-card)] active:scale-[0.96] whitespace-nowrap cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span>+ السلة</span>
            </button>

            <button
              type="button"
              onClick={handleCopyOrder}
              aria-label="نسخ نص الطلب"
              title="نسخ نص الطلب"
              className="hidden sm:flex h-[50px] w-[48px] shrink-0 items-center justify-center rounded-full border border-white/75 bg-white/75 text-[var(--ink-soft)] transition-colors hover:text-[var(--ink)] cursor-pointer"
            >
              {copied ? <Check className="h-4.5 w-4.5 text-[#5D7A41]" /> : <Copy className="h-4.5 w-4.5" />}
            </button>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
