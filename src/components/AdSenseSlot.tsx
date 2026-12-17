import { useEffect, useRef } from 'react';
import type { AdSenseConfig } from '../types';

interface AdSenseSlotProps {
  config: AdSenseConfig;
  placement: 'below-wardrobe' | 'desktop-sidebar';
  isAdminEditMode: boolean;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export function AdSenseSlot({ config, placement, isAdminEditMode }: AdSenseSlotProps) {
  const pushedRef = useRef(false);
  const slotId =
    placement === 'below-wardrobe' ? config.belowWardrobeSlotId.trim() : config.desktopSidebarSlotId.trim();
  const publisherId = config.publisherId.trim();
  const isConfigured = config.enabled && publisherId.length > 0 && slotId.length > 0;

  useEffect(() => {
    if (!isConfigured || pushedRef.current) return;
    // Inject Google AdSense script once when Admin configures a real Publisher ID
    const existing = document.querySelector<HTMLScriptElement>('script[data-adsense-script="true"]');
    if (!existing) {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.dataset.adsenseScript = 'true';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(publisherId)}`;
      document.head.appendChild(script);
    }
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
      pushedRef.current = true;
    } catch {
      // AdSense script not loaded yet or blocked
    }
  }, [isConfigured, publisherId]);

  // Hidden neatly for customers whenever disabled or empty
  if (!isConfigured && !isAdminEditMode) {
    return null;
  }

  if (placement === 'desktop-sidebar') {
    if (!isConfigured && !isAdminEditMode) return null;
    return (
      <aside
        aria-label="مساحة إعلانية"
        className="hidden xl:flex w-[180px] shrink-0 flex-col items-center justify-start pt-2"
      >
        {isConfigured ? (
          <ins
            className="adsbygoogle block w-[160px] min-h-[600px]"
            data-ad-client={publisherId}
            data-ad-slot={slotId}
            data-ad-format="vertical"
          />
        ) : (
          <div className="flex h-[520px] w-full flex-col items-center justify-center rounded-[14px] border border-dashed border-[var(--gold)]/55 bg-[var(--sand-card)]/65 p-4 text-center text-xs text-[var(--ink-soft)]">
            <span className="font-bold text-[var(--ink)]">مساحة AdSense جانبية</span>
            <span className="mt-1.5 leading-relaxed">
              تظهر للزوار على الشاشات العريضة فقط بعد إضافة معرف الناشر والوحدة من الإعدادات.
            </span>
          </div>
        )}
      </aside>
    );
  }

  return (
    <div
      aria-label="مساحة إعلانية"
      className="mx-auto mt-5 sm:mt-6 w-full max-w-[960px] px-4 sm:px-0"
    >
      {isConfigured ? (
        <div className="overflow-hidden rounded-[12px] bg-[var(--sand-card)]/60 p-1">
          <ins
            className="adsbygoogle block w-full min-h-[64px] sm:min-h-[90px]"
            data-ad-client={publisherId}
            data-ad-slot={slotId}
            data-ad-format="horizontal"
            data-full-width-responsive="true"
          />
        </div>
      ) : (
        <div className="flex min-h-[64px] items-center justify-center rounded-[12px] border border-dashed border-[var(--gold)]/55 bg-[var(--sand-card)]/60 px-4 py-3 text-center text-xs text-[var(--ink-soft)]">
          <span>
            معاينة مساحة AdSense السفلية (مخفية عن الزوار — أضيفي معرف <span dir="ltr">ca-pub-...</span> من لوحة الإدارة للتفعيل)
          </span>
        </div>
      )}
    </div>
  );
}
