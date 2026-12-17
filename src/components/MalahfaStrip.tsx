import { memo, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { getMalahfaImageUrl, resolveSmartClosetStrip } from '../services/fabricRenderer';
import type { AnimationPresetId, Malahfa } from '../types';
import { formatDirhams } from '../utils/pricing';
import { getSpringTransition } from '../utils/theme';

interface MalahfaStripProps {
  malahfa: Malahfa;
  isHovered: boolean;
  nudgeDirection: -1 | 0 | 1;
  isDimmed: boolean;
  hoverLiftScale?: number;
  stripRadiusPx?: number;
  animationPreset?: AnimationPresetId;
  onHover: (id: string | null) => void;
  onSelect: (malahfa: Malahfa) => void;
}

export const MalahfaStrip = memo(function MalahfaStrip({
  malahfa,
  isHovered,
  nudgeDirection,
  isDimmed,
  hoverLiftScale = 1.06,
  stripRadiusPx = 3,
  animationPreset = 'ios-spring',
  onHover,
  onSelect,
}: MalahfaStripProps) {
  const initialSrc = getMalahfaImageUrl(malahfa, 'strip');
  const [resolvedSrc, setResolvedSrc] = useState<string>(initialSrc);

  useEffect(() => {
    let active = true;
    const base = getMalahfaImageUrl(malahfa, 'strip');
    setResolvedSrc(base);

    // Run Canvas Pixel Bounding-Box Scanner lazily on raw /assets/ studio assets only; cloud CDN strips are pre-cropped
    if (base && base.startsWith('/assets/')) {
      resolveSmartClosetStrip(malahfa).then((cropped) => {
        if (active && cropped) {
          setResolvedSrc(cropped);
        }
      });
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [malahfa.id, malahfa.updatedAt, malahfa.images.strip, malahfa.stripCrop?.focusX, malahfa.stripCrop?.chromaTolerance]);

  const spring = getSpringTransition(animationPreset);
  const isRawAsset = Boolean(resolvedSrc && resolvedSrc.startsWith('/assets/'));
  const safeScale = Math.max(1.01, Math.min(1.16, hoverLiftScale));
  const safeRadius = Math.max(0, Math.min(18, stripRadiusPx));

  return (
    <div
      className="relative h-full w-full min-w-0"
      style={{
        zIndex: isHovered ? 30 : 10,
      }}
    >
      <motion.button
        type="button"
        data-malahfa-id={malahfa.id}
        aria-label={`${malahfa.name} — ${malahfa.fabricSubtype} — ${formatDirhams(malahfa.unitPrice)}`}
        onPointerEnter={() => onHover(malahfa.id)}
        onFocus={() => onHover(malahfa.id)}
        onBlur={() => onHover(null)}
        onClick={() => onSelect(malahfa)}
        initial={false}
        animate={{
          y: isHovered ? -5 : 0,
          x: nudgeDirection * 2.5,
          scale: isHovered ? safeScale : nudgeDirection !== 0 ? 0.992 : 1,
        }}
        whileTap={{ scale: 0.97 }}
        transition={spring}
        className="group relative block h-full w-full overflow-hidden p-0 border-0 text-right cursor-pointer focus-visible:outline-none"
        style={{
          backgroundColor: malahfa.swatchColor,
          borderTopLeftRadius: `${safeRadius}px`,
          borderTopRightRadius: `${safeRadius}px`,
          borderBottomLeftRadius: `${Math.min(safeRadius, 6)}px`,
          borderBottomRightRadius: `${Math.min(safeRadius, 6)}px`,
          filter: isDimmed
            ? 'brightness(0.84) saturate(0.95)'
            : isHovered
              ? 'brightness(1.06)'
              : 'brightness(0.99)',
          boxShadow: isHovered
            ? '0 0 0 1.8px rgba(255,244,210,0.92), 0 0 22px rgba(231, 201, 130, 0.56), 0 18px 34px rgba(0, 0, 0, 0.65)'
            : 'inset 1px 0 0 rgba(255,255,255,0.08), inset -1px 0 0 rgba(0,0,0,0.32), 0 8px 14px rgba(0,0,0,0.44)',
        }}
      >
        {resolvedSrc && (
          <img
            src={resolvedSrc}
            alt={malahfa.name}
            draggable={false}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover select-none pointer-events-none"
            style={
              isRawAsset
                ? {
                    // Instant visual safety trim on first paint before smart canvas crop completes
                    objectPosition: `${malahfa.stripCrop?.focusX ?? 50}% 75%`,
                    transform: 'scale(1.22)',
                    transformOrigin: `${malahfa.stripCrop?.focusX ?? 50}% 85%`,
                  }
                : { objectPosition: '50% 50%' }
            }
          />
        )}

        {/* Uniform soft top-fold cylindrical shadow looping seamlessly over the continuous metallic rod */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 z-20 h-3.5 bg-gradient-to-b from-black/42 via-white/14 to-transparent"
        />

        {/* Liquid Glass specular hairline rim when hovered or focused */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-20 border border-white/60 transition-opacity duration-200 ${
            isHovered ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            borderRadius: 'inherit',
          }}
        />
      </motion.button>
    </div>
  );
});
