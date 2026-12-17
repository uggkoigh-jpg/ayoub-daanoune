import { Eye, LogOut, Plus, SlidersHorizontal } from 'lucide-react';

interface AdminBarProps {
  customerPreview: boolean;
  cloudSessionActive: boolean;
  cloudSessionEmail: string | null;
  onToggleCustomerPreview: () => void;
  onOpenStudio: () => void;
  onQuickAdd: () => void;
  onReauthenticate: () => void;
  onLogout: () => void;
}

export function AdminBar({
  customerPreview,
  cloudSessionActive,
  cloudSessionEmail,
  onToggleCustomerPreview,
  onOpenStudio,
  onQuickAdd,
  onReauthenticate,
  onLogout,
}: AdminBarProps) {
  return (
    <div className="w-full px-3 pt-2 sm:px-6 flex justify-center">
      <div
        role="region"
        aria-label="شريط التحكم السريع للإدارة"
        data-testid="admin-bar"
        className="liquid-glass-dark flex flex-wrap max-w-full items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-[var(--sand-card)]"
      >
        {cloudSessionActive && cloudSessionEmail ? (
          <span
            data-testid="cloud-session-badge"
            className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 text-[11px] font-bold text-emerald-100 whitespace-nowrap"
          >
            <span>جلسة السحابة نشطة:</span>
            <span dir="ltr">{cloudSessionEmail}</span>
            <span aria-hidden="true">✅</span>
          </span>
        ) : (
          <button
            type="button"
            data-testid="cloud-session-badge"
            onClick={onReauthenticate}
            className="inline-flex items-center gap-1 rounded-full bg-amber-500/25 border border-amber-300/50 px-2.5 py-1 text-[11px] font-bold text-amber-100 whitespace-nowrap hover:bg-amber-500/35 cursor-pointer"
          >
            <span>⚠️ غير مسجل في السحابة — أعد تسجيل الدخول</span>
          </button>
        )}

        <button
          type="button"
          data-testid="toggle-customer-preview-btn"
          aria-pressed={customerPreview}
          onClick={onToggleCustomerPreview}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
            customerPreview
              ? 'bg-[var(--gold)] text-[#23150C]'
              : 'text-[var(--sand-card)]/90 hover:bg-white/12'
          }`}
        >
          <Eye className="h-3.5 w-3.5 shrink-0" />
          <span>{customerPreview ? '🎛️ العودة للوحة التحكم' : '👁️ معاينة الزبون'}</span>
        </button>

        {!customerPreview && (
          <>
            <button
              type="button"
              data-testid="open-admin-studio-btn"
              onClick={onOpenStudio}
              className="flex items-center gap-1.5 rounded-full bg-white/14 px-3.5 py-1.5 text-xs font-bold text-[var(--gold-light)] whitespace-nowrap transition-colors hover:bg-white/22 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span>🎛️ لوحة التحكم الشاملة</span>
            </button>

            <button
              type="button"
              onClick={onQuickAdd}
              aria-label="إضافة ملحفة جديدة"
              title="إضافة ملحفة جديدة"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--gold)] text-[#23150C] hover:brightness-105 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onLogout}
          aria-label="تسجيل الخروج من الإدارة"
          title="خروج"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--sand-card)]/70 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
