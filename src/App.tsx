import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AdminBar } from './components/AdminBar';
import { AdminStudioModal } from './components/AdminStudioModal';
import { AdSenseSlot } from './components/AdSenseSlot';
import { AmbientAudioIsland } from './components/AmbientAudioIsland';
import { CategoryFilterBar } from './components/CategoryFilterBar';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LoginModal } from './components/LoginModal';
import { PolicyModal } from './components/PolicyModal';
import { SearchOverlay } from './components/SearchOverlay';
import { ShoppingBagDrawer } from './components/ShoppingBagDrawer';
import { SpotlightModal } from './components/SpotlightModal';
import { ToastContainer } from './components/ToastContainer';
import { WardrobeCabinet } from './components/WardrobeCabinet';
import { createSeedMalahfas, DEFAULT_SETTINGS } from './data/seedMalahfas';
import {
  deleteCloudMalahfa,
  fetchCloudCatalog,
  fetchFullCloudState,
  getSupabaseAuthSession,
  saveCloudSettings,
  signOutSupabase,
  subscribeToCloudUpdates,
  syncAllCatalogToCloud,
  upsertCloudMalahfa,
  verifyActiveSupabaseAdminSession,
} from './services/cloudSync';
import {
  deleteMalahfa,
  loadMalahfas,
  loadSettings,
  saveAllMalahfas,
  saveSettings,
  upsertMalahfa,
} from './services/db';
import { clearMalahfaRenderCache } from './services/fabricRenderer';
import { soundEngine } from './services/sound';
import { getSupabaseClient } from './services/supabaseClient';
import type {
  AuthSession,
  CartItem,
  CloudSyncStatus,
  Malahfa,
  PolicyPageKey,
  StoreSettings,
  TierQuantity,
  ToastMessage,
} from './types';
import { ADMIN_EMAIL, isAdminEmail } from './utils/auth';
import { buildWardrobeRods } from './utils/catalog';
import { shouldAcceptIndexedDbHydration } from './utils/cloudMappers';
import { calculateCartTotals, getTierLabel } from './utils/pricing';
import { BACKGROUND_PRESETS, buildThemeCssVars } from './utils/theme';

const LS_CART_KEY = 'khizanat_cart_v2';
const LS_MUTE_KEY = 'khizanat_sfx_muted_v1';

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mergeSettingsWithDefaults(stored: Partial<StoreSettings>): StoreSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    showHeaderIcons: {
      ...DEFAULT_SETTINGS.showHeaderIcons,
      ...(stored.showHeaderIcons ?? {}),
    },
    pricingConfig: {
      ...DEFAULT_SETTINGS.pricingConfig,
      ...(stored.pricingConfig ?? {}),
    },
    adsense: { ...DEFAULT_SETTINGS.adsense, ...(stored.adsense ?? {}) },
    policies: { ...DEFAULT_SETTINGS.policies, ...(stored.policies ?? {}) },
    categories:
      stored.categories && stored.categories.length > 0
        ? stored.categories
        : DEFAULT_SETTINGS.categories,
  };
}

export function App() {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [malahfas, setMalahfas] = useState<Malahfa[]>(() => createSeedMalahfas());
  const [activeCategoryId, setActiveCategoryId] = useState<string>('all');
  const [selectedMalahfaId, setSelectedMalahfaId] = useState<string | null>(null);

  // Overlays & Drawers
  const [searchOpen, setSearchOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [activePolicy, setActivePolicy] = useState<PolicyPageKey | null>(null);
  const [audioToggleSignal, setAudioToggleSignal] = useState(0);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);

  // Auth (unified Supabase Auth) & non-blocking optional login modal
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loginOpen, setLoginOpen] = useState<boolean>(false);
  const [isFirstVisitModal, setIsFirstVisitModal] = useState<boolean>(false);

  // Admin Studio & Live Customer Preview
  const [customerPreview, setCustomerPreview] = useState(false);
  const [adminStudioOpen, setAdminStudioOpen] = useState(false);
  const [adminEditItem, setAdminEditItem] = useState<Malahfa | null>(null);
  const [adminAddMode, setAdminAddMode] = useState(false);

  // Shopping bag, cloud sync & SFX mute
  const [cart, setCart] = useState<CartItem[]>(() => readLocalJson<CartItem[]>(LS_CART_KEY, []));
  const [sfxMuted, setSfxMuted] = useState<boolean>(() => readLocalJson<boolean>(LS_MUTE_KEY, false));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>('connecting');
  const [cloudConfigTick, setCloudConfigTick] = useState(0);
  const [cloudSessionStatus, setCloudSessionStatus] = useState<{
    active: boolean;
    email: string | null;
  }>({ active: false, email: null });

  const cloudSettingsTimerRef = useRef<number | null>(null);
  const cloudHydratedRef = useRef({ catalog: false, settings: false });
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const isAdmin = session?.role === 'admin';
  const isAdminEditMode = isAdmin && !customerPreview;
  const effectiveSfxMuted = sfxMuted || !settings.sfxEnabled;

  // Clear legacy local-PIN session key if present so Supabase Auth is the single source of truth
  useEffect(() => {
    try {
      localStorage.removeItem('khizanat_session_v1');
      localStorage.removeItem('khizanat_login_dismissed_v1');
    } catch {
      // ignore
    }
  }, []);

  // Sync mute & SFX volume with Web Audio synthesizer
  useEffect(() => {
    soundEngine.setMuted(effectiveSfxMuted);
    soundEngine.setSfxVolume(settings.sfxVolumePct);
    try {
      localStorage.setItem(LS_MUTE_KEY, JSON.stringify(sfxMuted));
    } catch {
      // ignore storage quota error
    }
  }, [effectiveSfxMuted, sfxMuted, settings.sfxVolumePct]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  // Hydrate cached store settings & Malahfas from IndexedDB ONLY before Supabase Cloud responds
  useEffect(() => {
    let mounted = true;
    Promise.all([loadSettings(), loadMalahfas()]).then(([storedSettings, storedMalahfas]) => {
      if (!mounted) return;
      if (storedSettings && shouldAcceptIndexedDbHydration(cloudHydratedRef.current.settings)) {
        setSettings(mergeSettingsWithDefaults(storedSettings));
      }
      if (!shouldAcceptIndexedDbHydration(cloudHydratedRef.current.catalog)) {
        return;
      }
      if (storedMalahfas.length > 0) {
        const hasRealAssetsOrCustom = storedMalahfas.some(
          (m) =>
            Boolean(m.images?.strip) ||
            Boolean(m.images?.unfolded) ||
            Boolean(m.images?.folded) ||
            Boolean(m.images?.wrapped),
        );
        if (hasRealAssetsOrCustom) {
          setMalahfas(storedMalahfas);
        } else {
          const fresh = createSeedMalahfas();
          setMalahfas(fresh);
          void saveAllMalahfas(fresh);
        }
      } else {
        void saveAllMalahfas(createSeedMalahfas());
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Cloud-First Fetch + Realtime Sync + Unified Supabase Auth Listener (works for ALL visitors & Incognito)
  useEffect(() => {
    let mounted = true;
    let restConnected = false;
    let refreshTimer: number | null = null;
    setCloudStatus((prev) => (prev === 'connected' ? 'connected' : 'connecting'));

    void Promise.all([getSupabaseAuthSession(), verifyActiveSupabaseAdminSession()]).then(
      ([sbSession, liveStatus]) => {
        if (!mounted) return;
        setSession(sbSession);
        setCloudSessionStatus(liveStatus);
      },
    );

    const supabase = getSupabaseClient();
    const authSub = supabase.auth.onAuthStateChange((event, sbAuthSession) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT') {
        setSession(null);
        setCloudSessionStatus({ active: false, email: null });
        setAdminStudioOpen(false);
        setCustomerPreview(false);
        return;
      }
      const userEmail = sbAuthSession?.user?.email?.toLowerCase();
      if (userEmail) {
        const admin = isAdminEmail(userEmail);
        setCloudSessionStatus({
          active: admin,
          email: admin ? ADMIN_EMAIL : userEmail,
        });
        setSession({
          role: admin ? 'admin' : 'member',
          email: admin ? ADMIN_EMAIL : userEmail,
          displayName: admin ? 'إدارة المتجر' : userEmail.split('@')[0] || 'زائرة',
          authenticatedAt: Date.now(),
        });
      }
    });

    void fetchFullCloudState()
      .then((res) => {
        if (!mounted) return;
        if (res.ok) {
          restConnected = true;
          setCloudStatus('connected');
          if (res.settings) {
            cloudHydratedRef.current.settings = true;
            const merged = mergeSettingsWithDefaults(res.settings);
            setSettings(merged);
            void saveSettings(merged);
          }
          if (res.catalog && res.catalog.length > 0) {
            cloudHydratedRef.current.catalog = true;
            clearMalahfaRenderCache();
            setMalahfas(res.catalog);
            void saveAllMalahfas(res.catalog);
          }
        } else {
          setCloudStatus('error');
        }
      })
      .catch(() => {
        if (mounted && !restConnected) setCloudStatus('error');
      });

    const unsubscribe = subscribeToCloudUpdates({
      onMalahfasChanged: () => {
        if (refreshTimer) window.clearTimeout(refreshTimer);
        refreshTimer = window.setTimeout(() => {
          void fetchCloudCatalog().then((latest) => {
            if (!mounted || latest === null || latest.length === 0) return;
            cloudHydratedRef.current.catalog = true;
            clearMalahfaRenderCache();
            setMalahfas(latest);
            void saveAllMalahfas(latest);
          });
        }, 250);
      },
      onSettingsChanged: (remoteConfig) => {
        if (!mounted) return;
        cloudHydratedRef.current.settings = true;
        const merged = mergeSettingsWithDefaults(remoteConfig);
        setSettings(merged);
        void saveSettings(merged);
      },
      onStatusChanged: (nextStatus) => {
        if (!mounted) return;
        if (nextStatus === 'connected') {
          setCloudStatus('connected');
        } else if (!restConnected) {
          setCloudStatus('error');
        }
      },
    });

    return () => {
      mounted = false;
      if (refreshTimer) window.clearTimeout(refreshTimer);
      unsubscribe();
      authSub.data.subscription.unsubscribe();
    };
  }, [cloudConfigTick]);

  useEffect(() => {
    return () => {
      if (cloudSettingsTimerRef.current) {
        window.clearTimeout(cloudSettingsTimerRef.current);
      }
    };
  }, []);

  // Apply dynamic luxury theme CSS variables & keep document title in sync
  const themeVars = useMemo(() => buildThemeCssVars(settings), [settings]);
  useEffect(() => {
    const root = document.documentElement;
    for (const [key, val] of Object.entries(themeVars)) {
      root.style.setProperty(key, val);
    }
    const cleanName = settings.storeName.trim() || 'خزانة الملاحف';
    document.title = `${cleanName} — بوتيك الملاحف الصحراوية الفاخرة`;
  }, [themeVars, settings.storeName]);

  const notify = useCallback((text: string, tone: 'gold' | 'ink' | 'error' = 'ink') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    const durationMs = tone === 'error' ? 4500 : 2600;
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, durationMs);
  }, []);

  const rods = useMemo(
    () =>
      buildWardrobeRods(
        malahfas,
        settings.categories,
        activeCategoryId,
        settings.columnsPerRow,
      ),
    [malahfas, settings.categories, activeCategoryId, settings.columnsPerRow],
  );

  const navigableItems = useMemo(() => rods.flatMap((r) => r.items), [rods]);

  const selectedMalahfa = useMemo(
    () => (selectedMalahfaId ? malahfas.find((m) => m.id === selectedMalahfaId) ?? null : null),
    [malahfas, selectedMalahfaId],
  );

  const cartTotals = useMemo(
    () => calculateCartTotals(cart, malahfas, settings.pricingConfig),
    [cart, malahfas, settings.pricingConfig],
  );

  const handleSelectCategory = useCallback((id: string) => {
    soundEngine.playGlassTap();
    setActiveCategoryId(id);
  }, []);

  const handleSelectMalahfa = useCallback((malahfa: Malahfa) => {
    soundEngine.playFabricRustle();
    setSelectedMalahfaId(malahfa.id);
  }, []);

  const handleAddToBag = useCallback(
    (malahfa: Malahfa, tier: TierQuantity) => {
      soundEngine.playBagChime();
      setCart((prev) => {
        const idx = prev.findIndex((c) => c.malahfaId === malahfa.id && c.tier === tier);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], packCount: copy[idx].packCount + 1 };
          return copy;
        }
        return [...prev, { malahfaId: malahfa.id, tier, packCount: 1 }];
      });
      notify(`أُضيفت «${malahfa.name}» (${getTierLabel(tier)}) إلى السلة`, 'gold');
    },
    [notify],
  );

  const handleUpdatePackCount = useCallback((malahfaId: string, tier: TierQuantity, delta: number) => {
    soundEngine.playGlassTap();
    setCart((prev) =>
      prev
        .map((c) =>
          c.malahfaId === malahfaId && c.tier === tier
            ? { ...c, packCount: c.packCount + delta }
            : c,
        )
        .filter((c) => c.packCount > 0),
    );
  }, []);

  const handleRemoveCartItem = useCallback((malahfaId: string, tier: TierQuantity) => {
    soundEngine.playGlassTap();
    setCart((prev) => prev.filter((c) => !(c.malahfaId === malahfaId && c.tier === tier)));
  }, []);

  const handleClearBag = useCallback(() => {
    soundEngine.playGlassTap();
    setCart([]);
    notify('تم إفراغ السلة');
  }, [notify]);

  const handleSaveSettings = useCallback(
    (next: StoreSettings, options?: { immediate?: boolean }) => {
      cloudHydratedRef.current.settings = true;
      setSettings(next);
      void saveSettings(next);

      if (sessionRef.current?.role !== 'admin') {
        return;
      }

      if (cloudSettingsTimerRef.current) {
        window.clearTimeout(cloudSettingsTimerRef.current);
        cloudSettingsTimerRef.current = null;
      }

      const pushToCloud = () => {
        void saveCloudSettings(next).then((res) => {
          if (res.ok) {
            const uploadedLogo = res.settings.brandLogoUrl;
            const uploadedBg = res.settings.backgroundImageUrl;
            const uploadedAudio = res.settings.storeAudioUrl;
            if (
              uploadedLogo !== next.brandLogoUrl ||
              uploadedBg !== next.backgroundImageUrl ||
              uploadedAudio !== next.storeAudioUrl
            ) {
              setSettings((curr) => {
                const updated: StoreSettings = {
                  ...curr,
                  brandLogoUrl: uploadedLogo ?? curr.brandLogoUrl,
                  backgroundImageUrl: uploadedBg ?? curr.backgroundImageUrl,
                  storeAudioUrl: uploadedAudio ?? curr.storeAudioUrl,
                };
                void saveSettings(updated);
                return updated;
              });
            }
          } else {
            notify(`تعذر حفظ الإعدادات سحابياً: ${res.error}`, 'error');
          }
        });
      };

      if (options?.immediate) {
        pushToCloud();
      } else {
        cloudSettingsTimerRef.current = window.setTimeout(pushToCloud, 350);
      }
    },
    [notify],
  );

  const handleSaveMalahfa = useCallback(
    async (saved: Malahfa): Promise<boolean> => {
      const res = await upsertCloudMalahfa(saved);
      if (!res.ok) {
        notify(`تعذر الرفع أو الحفظ السحابي: ${res.error}`, 'error');
        return false;
      }

      const committed = res.item;
      cloudHydratedRef.current.catalog = true;
      clearMalahfaRenderCache(committed.id);
      setMalahfas((prev) => {
        const exists = prev.some((m) => m.id === committed.id);
        return exists ? prev.map((m) => (m.id === committed.id ? committed : m)) : [...prev, committed];
      });
      void upsertMalahfa(committed);
      notify(`تم رفع وحفظ «${committed.name}» في السحابة بنجاح`, 'gold');
      return true;
    },
    [notify],
  );

  const handleDeleteMalahfa = useCallback(
    (id: string) => {
      clearMalahfaRenderCache(id);
      setMalahfas((prev) => prev.filter((m) => m.id !== id));
      setCart((prev) => prev.filter((c) => c.malahfaId !== id));
      if (selectedMalahfaId === id) setSelectedMalahfaId(null);
      void deleteMalahfa(id);
      notify('تم حذف الملحفة من الخزانة');

      void deleteCloudMalahfa(id).then((res) => {
        if (!res.ok) {
          notify(`تعذر حذف الملحفة سحابياً: ${res.error}`, 'error');
        }
      });
    },
    [notify, selectedMalahfaId],
  );

  const handleImportBackup = useCallback(
    (nextSettings: StoreSettings, nextMalahfas: Malahfa[]) => {
      clearMalahfaRenderCache();
      const merged = mergeSettingsWithDefaults(nextSettings);
      setSettings(merged);
      setMalahfas(nextMalahfas);
      setActiveCategoryId('all');
      void saveSettings(merged);
      void saveAllMalahfas(nextMalahfas);
      notify(`تم استيراد ${nextMalahfas.length} ملحفة وإعدادات المتجر بنجاح`, 'gold');

      if (sessionRef.current?.role === 'admin') {
        void syncAllCatalogToCloud(nextMalahfas, merged).then((res) => {
          if (res.ok) {
            setSettings(res.settings);
            setMalahfas(res.items);
            void saveSettings(res.settings);
            void saveAllMalahfas(res.items);
          } else {
            notify(`تعذر رفع النسخة الاحتياطية للسحابة: ${res.error}`, 'error');
          }
        });
      }
    },
    [notify],
  );

  const handleRestoreDefaults = useCallback(() => {
    clearMalahfaRenderCache();
    const freshMalahfas = createSeedMalahfas();
    setSettings(DEFAULT_SETTINGS);
    setMalahfas(freshMalahfas);
    setActiveCategoryId('all');
    void saveSettings(DEFAULT_SETTINGS);
    void saveAllMalahfas(freshMalahfas);
    notify(`تمت استعادة المجموعة الافتراضية (${freshMalahfas.length} ملحفة)`, 'gold');

    if (sessionRef.current?.role === 'admin') {
      void syncAllCatalogToCloud(freshMalahfas, DEFAULT_SETTINGS).then((res) => {
        if (!res.ok) {
          notify(`تعذر مزامنة الاستعادة مع السحابة: ${res.error}`, 'error');
        }
      });
    }
  }, [notify]);

  const handleSyncAllToCloud = useCallback(async () => {
    const res = await syncAllCatalogToCloud(malahfas, settings);
    if (res.ok) {
      clearMalahfaRenderCache();
      setSettings(res.settings);
      setMalahfas(res.items);
      void saveSettings(res.settings);
      void saveAllMalahfas(res.items);
      setCloudStatus('connected');
      notify(`تمت مزامنة ${res.count} ملحفة وإعدادات الواجهة مع السحابة بنجاح`, 'gold');
    } else {
      notify(`تعذر المزامنة: ${res.error}`, 'error');
    }
  }, [malahfas, notify, settings]);

  const handleSkipLogin = useCallback(() => {
    soundEngine.playGlassTap();
    setLoginOpen(false);
    setIsFirstVisitModal(false);
  }, []);

  const handleAuthenticated = useCallback(
    (nextSession: AuthSession) => {
      soundEngine.playBagChime();
      setSession(nextSession);
      setCloudSessionStatus({
        active: nextSession.role === 'admin',
        email: nextSession.email ?? null,
      });
      setLoginOpen(false);
      setIsFirstVisitModal(false);
      setCustomerPreview(false);
      if (nextSession.role === 'admin') {
        notify('مرحباً بكِ في لوحة التحكم الشاملة — متصلة مباشرة بالسحابة', 'gold');
      } else {
        notify(`أهلاً بكِ، ${nextSession.displayName}`);
      }
    },
    [notify],
  );

  const handleLogout = useCallback(() => {
    soundEngine.playGlassTap();
    void signOutSupabase();
    setSession(null);
    setCloudSessionStatus({ active: false, email: null });
    setCustomerPreview(false);
    setAdminStudioOpen(false);
    setLoginOpen(false);
    notify('تم تسجيل الخروج');
  }, [notify]);

  const showSidebarAd =
    (settings.adsense.enabled &&
      settings.adsense.publisherId.trim().length > 0 &&
      settings.adsense.desktopSidebarSlotId.trim().length > 0) ||
    isAdminEditMode;

  const activeBgPreset =
    BACKGROUND_PRESETS.find((b) => b.id === settings.backgroundPreset) ?? BACKGROUND_PRESETS[0];

  const hasCustomWallpaper =
    settings.backgroundPreset === 'custom' && Boolean(settings.backgroundImageUrl);

  return (
    <MotionConfig reducedMotion="user">
      <div
        dir="rtl"
        className="relative flex min-h-[100svh] flex-col pb-24 text-[var(--ink)] transition-colors duration-400"
      >
        {/* Full-Viewport Atmospheric Background Layer (Preset OR Custom Wallpaper + Blur/Brightness/Warm Tint) */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div
            className="h-full w-full transition-all duration-500"
            style={{
              background: hasCustomWallpaper
                ? `url("${settings.backgroundImageUrl}") center / cover no-repeat`
                : activeBgPreset.cssBackground,
              filter: `blur(${settings.bgBlurPx}px) brightness(${settings.bgBrightnessPct / 100})`,
              transform: settings.bgBlurPx > 0 ? 'scale(1.06)' : undefined,
            }}
          />
          {settings.bgWarmTintPct > 0 && (
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: `rgba(218, 178, 118, ${settings.bgWarmTintPct / 100})`,
              }}
            />
          )}
        </div>

        {/* Admin Quick Pill Bar + Live Cloud Session Indicator */}
        {isAdmin && (
          <AdminBar
            customerPreview={customerPreview}
            cloudSessionActive={cloudSessionStatus.active}
            cloudSessionEmail={cloudSessionStatus.email}
            onToggleCustomerPreview={() => {
              soundEngine.playGlassTap();
              setCustomerPreview((prev) => {
                const next = !prev;
                notify(next ? 'وضع معاينة الزبون مفعّل' : 'العودة إلى وضع الإدارة');
                return next;
              });
            }}
            onOpenStudio={() => {
              soundEngine.playGlassTap();
              void verifyActiveSupabaseAdminSession().then(setCloudSessionStatus);
              setAdminEditItem(null);
              setAdminAddMode(false);
              setAdminStudioOpen(true);
            }}
            onQuickAdd={() => {
              soundEngine.playGlassTap();
              void verifyActiveSupabaseAdminSession().then(setCloudSessionStatus);
              setAdminEditItem(null);
              setAdminAddMode(true);
              setAdminStudioOpen(true);
            }}
            onReauthenticate={() => {
              soundEngine.playGlassTap();
              setIsFirstVisitModal(false);
              setLoginOpen(true);
            }}
            onLogout={handleLogout}
          />
        )}

        {/* Top Boutique Header */}
        <Header
          storeName={settings.storeName}
          brandLogoUrl={settings.brandLogoUrl}
          logoHeightPx={settings.logoHeightPx}
          brandDisplayMode={settings.brandDisplayMode}
          logoAlign={settings.logoAlign}
          titleAlign={settings.titleAlign}
          navAlign={settings.navAlign}
          headerStyle={settings.headerStyle}
          showHeaderIcons={settings.showHeaderIcons}
          cartCount={cartTotals.totalPacks}
          sfxMuted={effectiveSfxMuted}
          isAudioPlaying={isAudioPlaying}
          session={session}
          onOpenSearch={() => {
            soundEngine.playGlassTap();
            setSearchOpen(true);
          }}
          onOpenBag={() => {
            soundEngine.playGlassTap();
            setBagOpen(true);
          }}
          onToggleMute={() => {
            setSfxMuted((prev) => {
              const next = !prev;
              notify(next ? 'تم كتم المؤثرات الصوتية' : 'تم تفعيل المؤثرات الصوتية');
              return next;
            });
          }}
          onToggleAudioExpand={() => {
            soundEngine.playGlassTap();
            setAudioToggleSignal((n) => n + 1);
          }}
          onOpenLogin={() => {
            soundEngine.playGlassTap();
            setIsFirstVisitModal(false);
            setLoginOpen(true);
          }}
          onResetHome={() => {
            soundEngine.playGlassTap();
            setActiveCategoryId('all');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />

        {/* Sliding Category Filter Bar */}
        <CategoryFilterBar
          categories={settings.categories}
          activeId={activeCategoryId}
          animationPreset={settings.animationPreset}
          onSelect={handleSelectCategory}
        />

        {/* Main Centered Showroom Stage */}
        <main className="flex-1 w-full px-3 sm:px-6 lg:px-10 pt-1 sm:pt-2">
          <div
            className={`mx-auto flex items-start justify-center gap-6 ${
              showSidebarAd ? 'max-w-[1120px]' : 'max-w-[880px]'
            }`}
          >
            <div className="min-w-0 flex-1 max-w-[880px]">
              <WardrobeCabinet
                rods={rods}
                isFiltered={activeCategoryId !== 'all'}
                columnsPerRow={settings.columnsPerRow}
                stripHeightPx={settings.stripHeightPx}
                stripGapPx={settings.stripGapPx}
                stripRadiusPx={settings.stripRadiusPx}
                hoverLiftScale={settings.hoverLiftScale}
                animationPreset={settings.animationPreset}
                onSelectMalahfa={handleSelectMalahfa}
                onResetFilter={() => handleSelectCategory('all')}
              />
            </div>

            <AdSenseSlot
              config={settings.adsense}
              placement="desktop-sidebar"
              isAdminEditMode={isAdminEditMode}
            />
          </div>

          <AdSenseSlot
            config={settings.adsense}
            placement="below-wardrobe"
            isAdminEditMode={isAdminEditMode}
          />
        </main>

        {/* Clean AdSense-Ready Arabic Footer */}
        <Footer
          storeName={settings.storeName}
          tagline={settings.tagline}
          onOpenPolicy={(key) => {
            soundEngine.playGlassTap();
            setActivePolicy(key);
          }}
        />

        {/* Floating Collapsible Ambient Audio Dynamic Island (safely above footer bottom margin) */}
        <AmbientAudioIsland
          dimOnMobile={Boolean(selectedMalahfa) || bagOpen || adminStudioOpen}
          externalToggleSignal={audioToggleSignal}
          storeAudioUrl={settings.storeAudioUrl}
          storeAudioName={settings.storeAudioName}
          onPlayingChange={setIsAudioPlaying}
          onPlayTap={() => soundEngine.playGlassTap()}
        />

        {/* Isolated Malahfa Spotlight Showcase + iOS Liquid Glass Bottom Sheet */}
        <AnimatePresence>
          {selectedMalahfa && (
            <SpotlightModal
              key="spotlight-modal-instance"
              malahfa={selectedMalahfa}
              allItems={navigableItems.length > 0 ? navigableItems : malahfas}
              storeName={settings.storeName}
              whatsappNumber={settings.whatsappNumber}
              pricingConfig={settings.pricingConfig}
              defaultView={settings.defaultSpotlightView}
              loupeZoom={settings.loupeZoom}
              loupeSizePx={settings.loupeSizePx}
              stageRatioPct={settings.spotlightStageRatioPct}
              animationPreset={settings.animationPreset}
              isAdminEditMode={isAdminEditMode}
              onAdminEdit={(item) => {
                setSelectedMalahfaId(null);
                setAdminEditItem(item);
                setAdminAddMode(false);
                setAdminStudioOpen(true);
              }}
              onClose={() => {
                soundEngine.playGlassTap();
                setSelectedMalahfaId(null);
              }}
              onNavigate={(next) => setSelectedMalahfaId(next.id)}
              onAddToBag={handleAddToBag}
              onPlayRustle={() => soundEngine.playFabricRustle()}
              onPlayTap={() => soundEngine.playGlassTap()}
              onNotify={(text) => notify(text)}
            />
          )}
        </AnimatePresence>

        {/* Frosted-Glass iOS Spotlight Search Overlay */}
        <SearchOverlay
          open={searchOpen}
          malahfas={malahfas}
          categories={settings.categories}
          onClose={() => setSearchOpen(false)}
          onSelect={handleSelectMalahfa}
        />

        {/* Slide-Over Liquid-Glass Shopping Bag Drawer */}
        <ShoppingBagDrawer
          open={bagOpen}
          items={cart}
          catalog={malahfas}
          storeName={settings.storeName}
          whatsappNumber={settings.whatsappNumber}
          pricingConfig={settings.pricingConfig}
          onClose={() => setBagOpen(false)}
          onUpdatePackCount={handleUpdatePackCount}
          onRemoveItem={handleRemoveCartItem}
          onClearBag={handleClearBag}
          onPlayTap={() => soundEngine.playGlassTap()}
          onNotify={(text) => notify(text)}
        />

        {/* Optional Account Login Modal (Unified Supabase Auth) */}
        <LoginModal
          open={loginOpen}
          isFirstVisit={isFirstVisitModal}
          storeName={settings.storeName}
          session={session}
          onSkipAsGuest={handleSkipLogin}
          onAuthenticated={handleAuthenticated}
          onLogout={handleLogout}
          onOpenAdminStudio={() => {
            setAdminEditItem(null);
            setAdminAddMode(false);
            setAdminStudioOpen(true);
          }}
        />

        {/* Full Control Studio Dashboard Modal */}
        <AdminStudioModal
          open={adminStudioOpen && isAdmin}
          initialEditMalahfa={adminEditItem}
          startInAddMode={adminAddMode}
          malahfas={malahfas}
          settings={settings}
          cloudStatus={cloudStatus}
          onCloudConfigChanged={(connectedNow) => {
            if (connectedNow === true) setCloudStatus('connected');
            else if (connectedNow === false) setCloudStatus('error');
            setCloudConfigTick((n) => n + 1);
          }}
          onSyncAllToCloud={handleSyncAllToCloud}
          onClose={() => {
            setAdminStudioOpen(false);
            setAdminEditItem(null);
            setAdminAddMode(false);
          }}
          onSwitchToPreview={() => {
            soundEngine.playGlassTap();
            setAdminStudioOpen(false);
            setCustomerPreview(true);
            notify('وضع معاينة الزبون مفعّل');
          }}
          onSaveSettings={handleSaveSettings}
          onSaveMalahfa={handleSaveMalahfa}
          onDeleteMalahfa={handleDeleteMalahfa}
          onImportBackup={handleImportBackup}
          onRestoreDefaults={handleRestoreDefaults}
          onNotify={notify}
        />

        {/* Arabic Policy Pages Modal */}
        <PolicyModal
          pageKey={activePolicy}
          policies={settings.policies}
          storeName={settings.storeName}
          whatsappNumber={settings.whatsappNumber}
          onClose={() => setActivePolicy(null)}
        />

        {/* Floating Toast Notifications */}
        <ToastContainer toasts={toasts} />
      </div>
    </MotionConfig>
  );
}

export default App;
