import { useEffect, useState } from 'react';
import { Lock, LogOut, Mail, ShieldCheck, X } from 'lucide-react';
import { signInWithSupabasePassword } from '../services/cloudSync';
import type { AuthSession } from '../types';

interface LoginModalProps {
  open: boolean;
  isFirstVisit: boolean;
  storeName: string;
  session: AuthSession | null;
  onSkipAsGuest: () => void;
  onAuthenticated: (session: AuthSession) => void;
  onLogout: () => void;
  onOpenAdminStudio: () => void;
}

export function LoginModal({
  open,
  isFirstVisit,
  storeName,
  session,
  onSkipAsGuest,
  onAuthenticated,
  onLogout,
  onOpenAdminStudio,
}: LoginModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setError(null);
      setPassword('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkipAsGuest();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onSkipAsGuest]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (!password.trim()) {
      setError('يرجى إدخال كلمة المرور.');
      return;
    }

    setSubmitting(true);
    try {
      const supaRes = await signInWithSupabasePassword(cleanEmail, password);
      if (!supaRes.ok) {
        setError(supaRes.error);
        return;
      }
      setEmail('');
      setPassword('');
      onAuthenticated(supaRes.session);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      data-testid="login-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A110B]/46 px-4 backdrop-blur-md animate-modal-fade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onSkipAsGuest();
      }}
    >
      <div className="relative w-full max-w-[400px] overflow-hidden rounded-[28px] border border-white/60 bg-[var(--sand-card)]/96 p-6 shadow-[0_28px_70px_rgba(0,0,0,0.42)] backdrop-blur-xl animate-stage-in">
        {/* Prominent Skip / Close */}
        <button
          type="button"
          onClick={onSkipAsGuest}
          aria-label="إغلاق نافذة تسجيل الدخول"
          className="absolute top-4 left-4 flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-[var(--ink)]/[0.06] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        <div className="text-center pt-1">
          <h2
            id="login-modal-title"
            className="font-display text-3xl font-bold text-[var(--ink)]"
          >
            {storeName}
          </h2>
          <p className="mt-1.5 text-sm text-[var(--ink-soft)]">
            {session?.role === 'admin'
              ? 'أنتِ مسجلة الدخول كمديرة للمتجر'
              : session?.role === 'member'
                ? `مرحباً بكِ، ${session.displayName}`
                : isFirstVisit
                  ? 'أهلاً بكِ في بوتيك الملاحف الصحراوية الأصيلة'
                  : 'تسجيل الدخول الموحد لإدارة المتجر والسحابة'}
          </p>
        </div>

        {session && session.role !== 'guest' ? (
          <div className="mt-6 space-y-3">
            <div className="rounded-[16px] border border-[var(--sand-border)] bg-[var(--sand-bg)] px-4 py-3 text-center">
              <p className="text-xs text-[var(--ink-soft)]">البريد المسجل</p>
              <p className="mt-0.5 text-sm font-bold text-[var(--ink)]" dir="ltr">
                {session.email}
              </p>
            </div>

            {session.role === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  onSkipAsGuest();
                  onOpenAdminStudio();
                }}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-full bg-[var(--gold)] px-4 text-sm font-bold text-white shadow-md hover:brightness-105 cursor-pointer"
              >
                <ShieldCheck className="h-4.5 w-4.5" />
                <span>فتح لوحة المدراء والتحكم بالواجهة</span>
              </button>
            )}

            <button
              type="button"
              onClick={onLogout}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-full border border-[var(--sand-border)] bg-[var(--sand-card)] px-4 text-sm font-medium text-[var(--ink)] hover:bg-[var(--sand-muted)] cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-[var(--ink-soft)] mb-1">
                البريد الإلكتروني
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" />
                <input
                  id="login-email"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="daanon77@gmail.com"
                  className="w-full rounded-[14px] border border-[var(--sand-border)] bg-[var(--sand-bg)] py-2.5 pr-10 pl-3.5 text-sm text-[var(--ink)] text-left focus:border-[var(--gold-dark)] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-passcode" className="block text-xs font-medium text-[var(--ink-soft)] mb-1">
                كلمة المرور (Supabase Auth)
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--gold-dark)]" />
                <input
                  id="login-passcode"
                  type="password"
                  dir="ltr"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-[14px] border border-[var(--gold)] bg-white py-2.5 pr-10 pl-3.5 text-sm text-[var(--ink)] text-left tracking-widest focus:border-[var(--gold-dark)] focus:outline-none"
                />
              </div>
              <p className="mt-1 text-[11px] text-[var(--ink-soft)]">
                تسجيل الدخول بحساب الإدارة يمنح صلاحية التعديل والمزامنة الفورية مع قاعدة البيانات والتخزين السحابي.
              </p>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-[12px] border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full min-h-[46px] items-center justify-center rounded-full bg-[var(--ink)] px-4 text-sm font-bold text-[var(--sand-card)] shadow-md transition-all hover:opacity-92 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'جارٍ التحقق عبر Supabase...' : 'دخول لوحة الإدارة'}
            </button>
          </form>
        )}

        {/* Prominent Never-Blocking Skip Button */}
        <button
          type="button"
          data-testid="skip-login-btn"
          onClick={onSkipAsGuest}
          className="mt-3 flex w-full min-h-[46px] items-center justify-center gap-1.5 rounded-full border-[1.4px] border-[var(--gold)] bg-[var(--sand-bg)] px-4 text-sm font-bold text-[var(--ink)] transition-colors hover:bg-[var(--sand-muted)] cursor-pointer"
        >
          <span>× تخطي والتصفح كزائر</span>
        </button>
      </div>
    </div>
  );
}
