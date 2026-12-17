import { Headphones, Search, ShoppingBag, User, Volume2, VolumeX } from 'lucide-react';
import { motion } from 'framer-motion';
import type {
  AuthSession,
  BrandDisplayMode,
  HeaderAlign,
  HeaderStyleId,
  HeaderVisibilityConfig,
} from '../types';

interface HeaderProps {
  storeName: string;
  brandLogoUrl?: string;
  logoHeightPx: number;
  brandDisplayMode: BrandDisplayMode;
  logoAlign: HeaderAlign;
  titleAlign: HeaderAlign;
  navAlign: HeaderAlign;
  headerStyle: HeaderStyleId;
  showHeaderIcons: HeaderVisibilityConfig;
  cartCount: number;
  sfxMuted: boolean;
  isAudioPlaying?: boolean;
  session: AuthSession | null;
  onOpenSearch: () => void;
  onOpenBag: () => void;
  onToggleMute: () => void;
  onToggleAudioExpand?: () => void;
  onOpenLogin: () => void;
  onResetHome: () => void;
}

function getAlignJustify(align: HeaderAlign): string {
  if (align === 'right') return 'justify-start'; // In RTL, start = right
  if (align === 'left') return 'justify-end'; // In RTL, end = left
  return 'justify-center';
}

function getAlignCol(align: HeaderAlign): number {
  if (align === 'right') return 1;
  if (align === 'center') return 2;
  return 3;
}

export function Header({
  storeName,
  brandLogoUrl,
  logoHeightPx,
  brandDisplayMode,
  logoAlign,
  titleAlign,
  navAlign,
  headerStyle,
  showHeaderIcons,
  cartCount,
  sfxMuted,
  isAudioPlaying = false,
  session,
  onOpenSearch,
  onOpenBag,
  onToggleMute,
  onToggleAudioExpand,
  onOpenLogin,
  onResetHome,
}: HeaderProps) {
  const isDefaultBrand = storeName.trim() === 'خزانة الملاحف';
  const isAdmin = session?.role === 'admin';
  const hasLogo = Boolean(brandLogoUrl && brandLogoUrl.trim().length > 0);
  const showLogo = hasLogo && (brandDisplayMode === 'logo' || brandDisplayMode === 'both');
  const showTitle = !hasLogo || brandDisplayMode === 'name' || brandDisplayMode === 'both';

  // Organize Brand Logo, Store Name, and Action Icons into RTL 3-slot grid (1=Right, 2=Center, 3=Left)
  const logoCol = getAlignCol(logoAlign);
  const titleCol = getAlignCol(titleAlign);
  const navCol = getAlignCol(navAlign);

  const logoElement = showLogo && brandLogoUrl ? (
    <button
      key="brand-logo"
      type="button"
      onClick={onResetHome}
      aria-label={`شعار ${storeName}`}
      className="flex items-center shrink-0 rounded-xl focus-visible:outline-2 focus-visible:outline-[var(--gold)] cursor-pointer"
    >
      <img
        src={brandLogoUrl}
        alt={storeName}
        style={{ height: `${Math.max(24, Math.min(84, logoHeightPx))}px` }}
        className="max-h-9 sm:max-h-none w-auto max-w-[92px] sm:max-w-[150px] object-contain"
      />
    </button>
  ) : null;

  const titleElement = showTitle ? (
    <button
      key="brand-title"
      type="button"
      onClick={onResetHome}
      aria-label={storeName}
      className="group relative flex min-w-0 max-w-full sm:shrink-0 items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--gold)] cursor-pointer"
    >
      <span
        className="block truncate font-display font-bold leading-[1.2] tracking-normal text-[var(--ink)] transition-opacity duration-200 group-hover:opacity-80"
        style={{
          fontSize: 'clamp(1.05rem, 4.1vw, 2.25rem)',
        }}
      >
        {isDefaultBrand ? 'خِزَانَة المَلَاحِف' : storeName}
      </span>
    </button>
  ) : null;

  const navElement = (
    <div key="header-nav" className="flex items-center gap-0.5 sm:gap-1 shrink-0">
      {showHeaderIcons.login && (
        <button
          type="button"
          onClick={onOpenLogin}
          aria-label={
            isAdmin
              ? 'حساب الإدارة'
              : session?.email
                ? `الحساب: ${session.displayName ?? ''}`
                : 'تسجيل الدخول'
          }
          title={isAdmin ? 'حساب الإدارة' : 'تسجيل الدخول'}
          className={`relative flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-full transition-all duration-200 spring-transition hover:bg-[var(--ink)]/[0.06] active:scale-92 focus-visible:outline-2 focus-visible:outline-[var(--gold)] cursor-pointer ${
            isAdmin ? 'text-[var(--gold-dark)]' : 'text-[var(--ink)]'
          }`}
        >
          <User className="h-[18px] w-[18px] sm:h-[20px] sm:w-[20px]" strokeWidth={1.65} />
        </button>
      )}

      {showHeaderIcons.audio && (
        <>
          {onToggleAudioExpand && (
            <button
              type="button"
              onClick={onToggleAudioExpand}
              aria-label="مشغل استماع وأنت تتصفح"
              title="استماع وأنت تتصفح"
              className={`relative hidden sm:flex h-11 w-11 items-center justify-center rounded-full transition-all duration-200 spring-transition hover:bg-[var(--ink)]/[0.06] active:scale-92 focus-visible:outline-2 focus-visible:outline-[var(--gold)] cursor-pointer ${
                isAudioPlaying ? 'text-[var(--gold-dark)]' : 'text-[var(--ink)]'
              }`}
            >
              <Headphones className="h-[20px] w-[20px]" strokeWidth={1.65} />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={sfxMuted ? 'تفعيل المؤثرات الصوتية' : 'كتم المؤثرات الصوتية'}
            aria-pressed={!sfxMuted}
            title={sfxMuted ? 'تفعيل الصوت' : 'كتم الصوت'}
            className="relative flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-full text-[var(--ink)] transition-all duration-200 spring-transition hover:bg-[var(--ink)]/[0.06] active:scale-92 focus-visible:outline-2 focus-visible:outline-[var(--gold)] cursor-pointer"
          >
            {sfxMuted ? (
              <VolumeX className="h-[18px] w-[18px] sm:h-[20px] sm:w-[20px] opacity-65" strokeWidth={1.65} />
            ) : (
              <Volume2 className="h-[18px] w-[18px] sm:h-[20px] sm:w-[20px]" strokeWidth={1.65} />
            )}
          </button>
        </>
      )}

      {showHeaderIcons.cart && (
        <button
          type="button"
          onClick={onOpenBag}
          aria-label={`سلة المشتريات${cartCount > 0 ? ` (${cartCount})` : ''}`}
          title="سلة المشتريات"
          className="relative flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-full text-[var(--ink)] transition-all duration-200 spring-transition hover:bg-[var(--ink)]/[0.06] active:scale-92 focus-visible:outline-2 focus-visible:outline-[var(--gold)] cursor-pointer"
        >
          <ShoppingBag className="h-[18px] w-[18px] sm:h-[20px] sm:w-[20px]" strokeWidth={1.65} />
          {cartCount > 0 && (
            <span
              data-testid="bag-badge"
              className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 flex h-[17px] min-w-[17px] sm:h-[18px] sm:min-w-[18px] items-center justify-center rounded-full bg-[var(--ink)] px-1 text-[10px] font-bold leading-none text-[var(--sand-card)] tabular-nums shadow-sm"
            >
              {cartCount}
            </span>
          )}
        </button>
      )}

      {showHeaderIcons.search && (
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="البحث في الخزانة"
          title="بحث"
          className="relative flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-full text-[var(--ink)] transition-all duration-200 spring-transition hover:bg-[var(--ink)]/[0.06] active:scale-92 focus-visible:outline-2 focus-visible:outline-[var(--gold)] cursor-pointer"
        >
          <Search className="h-[18px] w-[18px] sm:h-[20px] sm:w-[20px]" strokeWidth={1.65} />
        </button>
      )}
    </div>
  );

  const slot1Items: Array<React.ReactNode> = [];
  const slot2Items: Array<React.ReactNode> = [];
  const slot3Items: Array<React.ReactNode> = [];

  const pushToSlot = (col: number, node: React.ReactNode) => {
    if (!node) return;
    if (col === 1) slot1Items.push(node);
    else if (col === 2) slot2Items.push(node);
    else slot3Items.push(node);
  };

  pushToSlot(logoCol, logoElement);
  pushToSlot(titleCol, titleElement);
  pushToSlot(navCol, navElement);

  const containerClass =
    headerStyle === 'floating-pill'
      ? 'liquid-glass mx-auto max-w-[1160px] rounded-[28px] sm:rounded-full px-3 sm:px-6 py-1.5 sm:py-2'
      : headerStyle === 'frosted-bar'
        ? 'liquid-glass mx-auto max-w-[1200px] rounded-[22px] px-3 sm:px-6 py-1.5 sm:py-2'
        : 'mx-auto max-w-[1200px] px-1 sm:px-2 py-1';

  return (
    <header
      data-testid="boutique-header"
      data-header-style={headerStyle}
      className="w-full pt-2.5 pb-1 sm:pt-3.5 sm:pb-1.5 px-3 sm:px-6 lg:px-10"
    >
      <motion.div
        layout
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4 ${containerClass}`}
      >
        {/* RTL Slot 1: Right */}
        <div
          className={`flex min-w-0 items-center gap-1.5 sm:gap-2.5 ${getAlignJustify('right')} ${
            slot1Items.length > 0 ? 'flex-1' : 'hidden sm:flex sm:flex-1'
          }`}
        >
          {slot1Items}
        </div>

        {/* RTL Slot 2: Center */}
        {slot2Items.length > 0 && (
          <div className="flex min-w-0 max-w-full sm:shrink-0 items-center justify-center gap-1.5 sm:gap-2.5">
            {slot2Items}
          </div>
        )}

        {/* RTL Slot 3: Left */}
        <div
          className={`flex min-w-0 items-center gap-1.5 sm:gap-2 ${getAlignJustify('left')} ${
            slot3Items.length > 0 ? 'shrink-0 sm:flex-1' : 'hidden sm:flex sm:flex-1'
          }`}
        >
          {slot3Items}
        </div>
      </motion.div>
    </header>
  );
}
