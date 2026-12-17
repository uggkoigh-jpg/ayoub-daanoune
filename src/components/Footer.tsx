import type { PolicyPageKey } from '../types';

interface FooterProps {
  storeName: string;
  tagline: string;
  onOpenPolicy: (key: PolicyPageKey) => void;
}

const LINKS: Array<{ key: PolicyPageKey; label: string }> = [
  { key: 'about', label: 'من نحن' },
  { key: 'privacy', label: 'سياسة الخصوصية' },
  { key: 'terms', label: 'شروط الاستخدام' },
  { key: 'contact', label: 'اتصل بنا' },
];

export function Footer({ storeName, tagline, onOpenPolicy }: FooterProps) {
  return (
    <footer
      data-testid="store-footer"
      className="mt-10 sm:mt-12 w-full border-t border-white/45 bg-white/25 backdrop-blur-md px-4 pt-6 pb-8 text-center"
    >
      <div className="mx-auto max-w-[960px] space-y-3">
        {tagline && (
          <p className="mx-auto max-w-xl text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">
            {tagline}
          </p>
        )}
        <nav aria-label="روابط المتجر والسياسات" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          {LINKS.map((link) => (
            <button
              key={link.key}
              type="button"
              onClick={() => onOpenPolicy(link.key)}
              className="py-1 text-xs sm:text-sm font-medium text-[var(--ink)]/80 underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline cursor-pointer whitespace-nowrap"
            >
              {link.label}
            </button>
          ))}
        </nav>
        <p className="text-[11px] text-[var(--ink-soft)]/75">
          © {new Date().getFullYear()} {storeName} — جميع الحقوق محفوظة
        </p>
      </div>
    </footer>
  );
}
