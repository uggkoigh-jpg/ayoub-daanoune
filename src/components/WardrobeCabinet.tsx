import { useCallback, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MalahfaStrip } from './MalahfaStrip';
import type { AnimationPresetId, Malahfa } from '../types';
import { clampColumnsPerRow, type WardrobeRodGroup } from '../utils/catalog';
import { formatDirhams } from '../utils/pricing';
import { getSpringTransition } from '../utils/theme';

interface WardrobeCabinetProps {
  rods: WardrobeRodGroup[];
  isFiltered: boolean;
  columnsPerRow: number;
  stripHeightPx: number;
  stripGapPx: number;
  stripRadiusPx: number;
  hoverLiftScale: number;
  animationPreset?: AnimationPresetId;
  onSelectMalahfa: (malahfa: Malahfa) => void;
  onResetFilter: () => void;
}

export function WardrobeCabinet({
  rods,
  isFiltered,
  columnsPerRow,
  stripHeightPx,
  stripGapPx,
  stripRadiusPx,
  hoverLiftScale,
  animationPreset = 'ios-spring',
  onSelectMalahfa,
  onResetFilter,
}: WardrobeCabinetProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const safeCols = clampColumnsPerRow(columnsPerRow);
  const safeHeight = Math.max(120, Math.min(340, stripHeightPx || 186));
  const safeGap = Math.max(0, Math.min(12, stripGapPx || 0));
  const spring = getSpringTransition(animationPreset);

  const handleHover = useCallback((id: string | null) => {
    setHoveredId(id);
  }, []);

  const totalCount = useMemo(
    () => rods.reduce((acc, r) => acc + r.items.length, 0),
    [rods],
  );

  // Subtle pointer glide inside each rod to highlight hovered cloth cleanly on mouse/pen
  const handleRodPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const btn = el?.closest<HTMLElement>('[data-malahfa-id]');
    if (btn?.dataset.malahfaId) {
      setHoveredId((prev) => (prev === btn.dataset.malahfaId ? prev : btn.dataset.malahfaId!));
    }
  }, []);

  return (
    <section
      aria-label="خزانة عرض الملاحف"
      data-testid="wardrobe-cabinet"
      data-item-count={totalCount}
      data-rod-count={rods.length}
      data-columns={safeCols}
      className="relative w-full select-none"
      onPointerLeave={() => setHoveredId(null)}
    >
      {/* Outer Recessed 3D Wardrobe Frame (expands infinitely downward as items/rows grow) */}
      <div
        className="relative mx-auto overflow-hidden rounded-[8px] sm:rounded-[12px] p-[9px] sm:p-[13px] lg:p-[15px] shadow-[0_26px_64px_rgba(32,19,11,0.28),0_4px_14px_rgba(32,19,11,0.16)] transition-colors duration-400"
        style={{
          background:
            'linear-gradient(135deg, var(--wood-wall-mid) 0%, var(--wood-frame) 35%, var(--wood-frame-deep) 100%)',
        }}
      >
        {/* Subtle outer specular highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[8px] sm:rounded-[12px] border border-white/14"
        />

        {/* Interior Cabinet Recess */}
        <div
          className="relative overflow-hidden rounded-[3px] sm:rounded-[5px] wood-grain-v"
          style={{
            background:
              'linear-gradient(180deg, var(--wood-back-top) 0%, var(--wood-back-bottom) 48%, var(--wood-back-top) 100%)',
          }}
        >
          {/* Perspective Top Wood Ceiling Shelf */}
          <div
            aria-hidden="true"
            className="relative h-5 sm:h-7 lg:h-8 w-full wood-grain-h"
            style={{
              background:
                'linear-gradient(180deg, var(--wood-frame-deep) 0%, var(--wood-wall-dark) 58%, var(--wood-wall-mid) 100%)',
              boxShadow: '0 8px 20px rgba(0,0,0,0.65)',
            }}
          >
            {/* Concealed warm overhead LED cove glow bar */}
            <div
              className="absolute inset-x-[6%] bottom-0 h-[3px] rounded-full opacity-85"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(255,222,162,0.55) 18%, rgba(255,238,198,0.95) 50%, rgba(255,222,162,0.55) 82%, transparent 100%)',
                boxShadow: '0 4px 26px 8px rgba(255, 208, 132, 0.36)',
              }}
            />
          </div>

          {/* Left Beveled Inner Wood Wall */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-0 z-[5] w-3.5 sm:w-5 lg:w-7 wood-grain-v"
            style={{
              background:
                'linear-gradient(90deg, var(--wood-wall-light) 0%, var(--wood-wall-mid) 42%, var(--wood-wall-dark) 100%)',
              boxShadow: 'inset -6px 0 14px rgba(0,0,0,0.55)',
            }}
          />

          {/* Right Beveled Inner Wood Wall */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 right-0 z-[5] w-3.5 sm:w-5 lg:w-7 wood-grain-v"
            style={{
              background:
                'linear-gradient(270deg, var(--wood-wall-light) 0%, var(--wood-wall-mid) 42%, var(--wood-wall-dark) 100%)',
              boxShadow: 'inset 6px 0 14px rgba(0,0,0,0.55)',
            }}
          />

          {/* Rods Stack — Auto-expands infinitely downward with zero clipping */}
          <div className="relative z-10 flex flex-col gap-5 sm:gap-5 lg:gap-6 px-2.5 sm:px-4 lg:px-6 pt-3 sm:pt-4 pb-4 sm:pb-5">
            {totalCount === 0 ? (
              <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 px-6 text-center text-[var(--sand-card)]">
                <p className="font-display text-xl font-bold">لا توجد ملاحف في هذا التصنيف حالياً</p>
                <p className="text-sm text-[var(--sand-card)]/75">
                  يمكنكِ استعراض جميع الرفوف أو إضافة قطع جديدة من لوحة التحكم.
                </p>
                <button
                  type="button"
                  onClick={onResetFilter}
                  className="mt-1 rounded-full border border-[var(--gold)] bg-[var(--gold)]/20 px-5 py-2 text-sm font-medium text-[var(--sand-card)] transition-colors hover:bg-[var(--gold)]/35 cursor-pointer"
                >
                  عرض جميع الملاحف
                </button>
              </div>
            ) : (
              rods.map((rod, rodIdx) => {
                const hoveredIndex = hoveredId
                  ? rod.items.findIndex((it) => it.id === hoveredId)
                  : -1;
                const hoveredItem = hoveredIndex >= 0 ? rod.items[hoveredIndex] : null;

                // Edge-aware alignment inside RTL CSS grid (index 0 = far RIGHT edge, index safeCols-1 = far LEFT edge)
                let tooltipStyle: React.CSSProperties = {
                  left: '50%',
                  transform: 'translate3d(-50%, -50%, 0)',
                };
                if (hoveredIndex >= 0) {
                  // Column center measured from right in RTL grid
                  const colCenterFromRightRatio = (hoveredIndex + 0.5) / safeCols;
                  if (colCenterFromRightRatio < 0.25) {
                    // Near Right edge -> anchor safely inside right edge
                    tooltipStyle = {
                      right: '4.5%',
                      transform: 'translate3d(0, -50%, 0)',
                    };
                  } else if (colCenterFromRightRatio > 0.75) {
                    // Near Left edge -> anchor safely inside left edge
                    tooltipStyle = {
                      left: '4.5%',
                      transform: 'translate3d(0, -50%, 0)',
                    };
                  } else {
                    const fromLeftPct = (1 - colCenterFromRightRatio) * 100;
                    tooltipStyle = {
                      left: `${fromLeftPct}%`,
                      transform: 'translate3d(-50%, -50%, 0)',
                    };
                  }
                }

                // Exact height: scaled smoothly for responsive viewports + user dashboard setting
                const rowHeight = isFiltered && rods.length === 1
                  ? Math.round(safeHeight * 1.38)
                  : safeHeight;

                return (
                  <div
                    key={rod.id}
                    data-testid={`wardrobe-rod-${rodIdx}`}
                    className="relative"
                  >
                    {/* Soft warm interior down-light wash above every shelf */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-4 inset-x-4 h-12 opacity-60"
                      style={{
                        background:
                          'radial-gradient(ellipse at 50% 0%, rgba(255, 214, 148, 0.32) 0%, rgba(255, 214, 148, 0.08) 48%, transparent 78%)',
                      }}
                    />

                    {/* ONE Continuous Edge-to-Edge Metallic Rod behind/above the top loop (z-10) */}
                    <div
                      aria-hidden="true"
                      className="relative z-10 flex items-center"
                    >
                      <div className="brass-bracket h-5 w-2.5 sm:h-6 sm:w-3.5 rounded-r-full shrink-0" />
                      <div className="brass-rod h-[9px] sm:h-[11px] lg:h-[12px] w-full" />
                      <div className="brass-bracket h-5 w-2.5 sm:h-6 sm:w-3.5 rounded-l-full shrink-0" />
                    </div>

                    {/* Strict RTL CSS Grid — guarantees fixed column widths & right-aligned partial rows (never stretches or centers!) */}
                    <div
                      dir="rtl"
                      data-testid={`wardrobe-grid-${rodIdx}`}
                      onPointerMove={handleRodPointerMove}
                      className="relative z-[15] -mt-[5px] sm:-mt-[6px] grid px-[4.2%] sm:px-[4%]"
                      style={{
                        gridTemplateColumns: `repeat(${safeCols}, minmax(0, 1fr))`,
                        columnGap: `${safeGap}px`,
                        height: `${rowHeight}px`,
                      }}
                    >
                      {rod.items.map((item, idx) => {
                        const isHovered = hoveredId === item.id;
                        // In RTL: idx - 1 is to the right (+1px nudge), idx + 1 is to the left (-1px nudge)
                        const isRightNeighbor = hoveredIndex >= 0 && idx === hoveredIndex - 1;
                        const isLeftNeighbor = hoveredIndex >= 0 && idx === hoveredIndex + 1;
                        const nudge: -1 | 0 | 1 = isRightNeighbor ? 1 : isLeftNeighbor ? -1 : 0;

                        return (
                          <MalahfaStrip
                            key={item.id}
                            malahfa={item}
                            isHovered={isHovered}
                            nudgeDirection={nudge}
                            isDimmed={hoveredId !== null && !isHovered}
                            hoverLiftScale={hoverLiftScale}
                            stripRadiusPx={stripRadiusPx}
                            animationPreset={animationPreset}
                            onHover={handleHover}
                            onSelect={onSelectMalahfa}
                          />
                        );
                      })}

                      {/* Edge-Aware Liquid-Glass Floating Name & Price Pill on Hover/Focus */}
                      <AnimatePresence>
                        {hoveredItem && (
                          <motion.div
                            key={hoveredItem.id}
                            dir="rtl"
                            role="status"
                            aria-live="polite"
                            data-testid="wardrobe-hover-pill"
                            initial={{ opacity: 0, scale: 0.92, y: 4 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94, y: 2 }}
                            transition={spring}
                            className="liquid-glass-strong pointer-events-none absolute top-[54%] z-50 max-w-[calc(100%-24px)] truncate whitespace-nowrap rounded-full px-3.5 py-1.5 sm:px-5 sm:py-2 text-[12.5px] sm:text-[14px] font-medium text-[var(--ink)]"
                            style={tooltipStyle}
                          >
                            <span className="font-bold">{hoveredItem.name}</span>
                            <span className="mx-1.5 text-[var(--gold-dark)]">•</span>
                            <span className="tabular-nums font-semibold">
                              {formatDirhams(hoveredItem.unitPrice)}
                            </span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Perspective Bottom Wood Floor Plinth */}
          <div
            aria-hidden="true"
            className="relative z-10 h-4 sm:h-6 lg:h-7 w-full wood-grain-h"
            style={{
              background:
                'linear-gradient(180deg, var(--wood-wall-dark) 0%, var(--wood-wall-mid) 45%, var(--wood-frame-deep) 100%)',
              boxShadow: 'inset 0 8px 16px rgba(0,0,0,0.68)',
            }}
          />
        </div>
      </div>
    </section>
  );
}
