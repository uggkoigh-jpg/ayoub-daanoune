import { useEffect } from 'react';
import { Mail, MapPin, X } from 'lucide-react';
import type { PolicyPageKey, PolicyPages } from '../types';
import { buildWhatsAppUrl } from '../utils/whatsapp';
import { WhatsAppIcon } from './WhatsAppIcon';

interface PolicyModalProps {
  pageKey: PolicyPageKey | null;
  policies: PolicyPages;
  storeName: string;
  whatsappNumber: string;
  onClose: () => void;
}

export function PolicyModal({
  pageKey,
  policies,
  storeName,
  whatsappNumber,
  onClose,
}: PolicyModalProps) {
  useEffect(() => {
    if (!pageKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pageKey, onClose]);

  if (!pageKey) return null;

  const page = policies[pageKey];
  const paragraphs = page.content.split(/\n+/).filter((p) => p.trim().length > 0);
  const contactUrl = buildWhatsAppUrl(
    whatsappNumber,
    `السلام عليكم، لدي استفسار بخصوص متجر ${storeName}.`,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-modal-title"
      data-testid="policy-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18100A]/52 px-4 py-6 backdrop-blur-md animate-modal-fade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[84vh] w-full max-w-[580px] flex-col overflow-hidden rounded-[26px] border border-[var(--sand-border)] bg-[var(--sand-card)] shadow-[0_28px_70px_rgba(0,0,0,0.4)] animate-stage-in">
        <div className="flex items-center justify-between border-b border-[var(--sand-border)] px-6 py-4">
          <h2 id="policy-modal-title" className="font-display text-2xl font-bold text-[var(--ink)]">
            {page.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الصفحة"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-[var(--ink)]/[0.06] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3.5 text-[15px] leading-relaxed text-[var(--ink)]/90">
          {paragraphs.map((para, idx) => (
            <p key={idx} className="whitespace-pre-line">
              {para}
            </p>
          ))}

          {pageKey === 'contact' && (
            <div className="mt-5 space-y-3 border-t border-[var(--sand-border)] pt-4">
              {policies.contact.city && (
                <div className="flex items-center gap-2.5 text-sm text-[var(--ink)]">
                  <MapPin className="h-4.5 w-4.5 text-[var(--gold-dark)] shrink-0" />
                  <span>{policies.contact.city}</span>
                </div>
              )}
              {policies.contact.email && (
                <div className="flex items-center gap-2.5 text-sm text-[var(--ink)]">
                  <Mail className="h-4.5 w-4.5 text-[var(--gold-dark)] shrink-0" />
                  <a
                    href={`mailto:${policies.contact.email}`}
                    dir="ltr"
                    className="underline-offset-4 hover:underline"
                  >
                    {policies.contact.email}
                  </a>
                </div>
              )}
              <a
                href={contactUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[var(--gold)] px-6 text-sm font-bold text-white shadow-sm hover:brightness-105"
              >
                <WhatsAppIcon className="h-4.5 w-4.5" />
                <span>تواصلي معنا عبر واتساب</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
