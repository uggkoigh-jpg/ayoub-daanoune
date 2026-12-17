import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { getMalahfaImageUrl } from '../services/fabricRenderer';
import type { Malahfa, ShelfCategory } from '../types';
import { searchMalahfas } from '../utils/catalog';
import { formatDirhams } from '../utils/pricing';

interface SearchOverlayProps {
  open: boolean;
  malahfas: Malahfa[];
  categories: ShelfCategory[];
  onClose: () => void;
  onSelect: (malahfa: Malahfa) => void;
}

export function SearchOverlay({
  open,
  malahfas,
  categories,
  onClose,
  onSelect,
}: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const results = useMemo(
    () => searchMalahfas(malahfas, query, categories).slice(0, 12),
    [malahfas, query, categories],
  );

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="البحث في خزانة الملاحف"
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#1C120B]/48 px-4 pt-12 sm:pt-20 backdrop-blur-md animate-modal-fade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[540px] overflow-hidden rounded-[26px] border border-white/55 bg-[var(--sand-card)]/94 shadow-[0_28px_70px_rgba(0,0,0,0.38)] backdrop-blur-xl animate-stage-in">
        {/* Frosted-glass iOS Spotlight Search Bar */}
        <div className="flex items-center gap-3 border-b border-[var(--sand-border)] px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-[var(--gold-dark)]" strokeWidth={2} />
          <label htmlFor="wardrobe-search-input" className="sr-only">
            ابحثي باسم الملحفة أو نوع القماش
          </label>
          <input
            ref={inputRef}
            id="wardrobe-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحثي عن نيلة، كاز تركي، مطروز، عاجية..."
            className="w-full bg-transparent text-[15px] sm:text-[16px] text-[var(--ink)] placeholder:text-[var(--ink-soft)]/70 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="مسح نص البحث"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--ink)]/10 text-[var(--ink)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق البحث"
            className="rounded-full px-2.5 py-1 text-sm font-medium text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap"
          >
            إلغاء
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[62vh] overflow-y-auto p-2.5">
          {!query.trim() && (
            <p className="px-3 pt-1 pb-2 text-xs font-medium text-[var(--ink-soft)]">
              مختارات سريعة من الخزانة
            </p>
          )}

          {results.length === 0 ? (
            <div className="py-12 px-6 text-center">
              <p className="font-display text-lg font-bold text-[var(--ink)]">
                لم يتم العثور على نتائج مطابقة
              </p>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">
                جرّبي البحث بكلمة أخرى مثل «نيلة» أو «كاز تركي» أو «توب الهند».
              </p>
            </div>
          ) : (
            <ul className="space-y-1">
              {results.map((item) => {
                const thumb = getMalahfaImageUrl(item, 'strip');
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelect(item);
                      }}
                      className="flex w-full items-center gap-3.5 rounded-[16px] px-3 py-2 text-right transition-colors hover:bg-[var(--sand-muted)] cursor-pointer"
                    >
                      <div
                        className="h-14 w-9 shrink-0 overflow-hidden rounded-[6px] shadow-sm border border-[var(--sand-border)]"
                        style={{ backgroundColor: item.swatchColor }}
                      >
                        {thumb && (
                          <img
                            src={thumb}
                            alt=""
                            className="h-full w-full object-cover object-bottom"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-bold text-[var(--ink)]">
                          {item.name}
                        </p>
                        <p className="truncate text-xs text-[var(--ink-soft)]">
                          {item.fabricSubtype} · {item.lengthMeters} متر
                        </p>
                      </div>
                      <span className="shrink-0 text-[14px] font-bold text-[var(--ink)] tabular-nums">
                        {formatDirhams(item.unitPrice)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
