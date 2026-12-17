import { motion } from 'framer-motion';
import type { AnimationPresetId, ShelfCategory } from '../types';
import { getSpringTransition } from '../utils/theme';

interface CategoryFilterBarProps {
  categories: ShelfCategory[];
  activeId: string;
  animationPreset?: AnimationPresetId;
  onSelect: (id: string) => void;
}

export function CategoryFilterBar({
  categories,
  activeId,
  animationPreset = 'ios-spring',
  onSelect,
}: CategoryFilterBarProps) {
  const sorted = [...categories].sort((a, b) => a.order - b.order);
  const options = [
    { id: 'all', label: 'الكل' },
    ...sorted.map((c) => ({ id: c.id, label: c.label })),
  ];

  const spring = getSpringTransition(animationPreset);

  return (
    <nav
      aria-label="تصنيفات الملاحف"
      className="w-full px-2 sm:px-6 lg:px-10 py-1.5 sm:py-2"
    >
      <div className="mx-auto max-w-[1200px] overflow-x-auto no-scrollbar">
        <div className="flex min-w-max justify-center px-1 py-0.5">
          <div
            role="tablist"
            aria-label="تصفية الخزانة حسب النوع"
            className="liquid-glass relative inline-flex items-center gap-1 sm:gap-1.5 rounded-full p-1"
          >
            {options.map((opt) => {
              const isActive = opt.id === activeId;
              return (
                <button
                  key={opt.id}
                  ref={undefined}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelect(opt.id)}
                  className={`relative z-10 min-h-[36px] sm:min-h-[40px] rounded-full px-2.5 sm:px-5 py-1.5 text-[12px] sm:text-[14.5px] leading-none whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)] ${
                    isActive
                      ? 'font-bold text-[var(--ink)]'
                      : 'font-medium text-[var(--ink-soft)] hover:text-[var(--ink)]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="category-glass-pill"
                      transition={spring}
                      aria-hidden="true"
                      className="absolute inset-0 -z-10 rounded-full border-[1.4px] border-[var(--ink)]/80 bg-white/85 shadow-[0_4px_14px_rgba(61,43,32,0.12),inset_0_1px_0_rgba(255,255,255,0.9)]"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}
