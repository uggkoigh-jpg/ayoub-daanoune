import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  FileText,
  LayoutTemplate,
  Lock,
  Music,
  Package,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  testSupabaseConnection,
  updateSupabasePassword,
  uploadMediaToCloud,
  uploadToCloudStorage,
} from '../services/cloudSync';
import { createBackupJson } from '../services/db';
import { getMalahfaImageUrl } from '../services/fabricRenderer';
import {
  clearRuntimeSupabaseConfig,
  DEFAULT_SUPABASE_ANON_KEY,
  DEFAULT_SUPABASE_URL,
  getSupabaseConfig,
  isSupabaseConfigured,
  sanitizeSupabaseUrl,
  saveRuntimeSupabaseConfig,
} from '../services/supabaseClient';
import type {
  AnimationPresetId,
  ArabicFontId,
  BrandDisplayMode,
  CloudSyncStatus,
  HeaderAlign,
  HeaderStyleId,
  Malahfa,
  PolicyPageKey,
  RodMetalId,
  ShelfCategory,
  SpotlightView,
  StoreSettings,
  WoodThemeId,
} from '../types';
import { clampColumnsPerRow, searchMalahfas } from '../utils/catalog';
import { formatDirhams } from '../utils/pricing';
import {
  ANIMATION_PRESETS,
  ARABIC_FONTS,
  BACKGROUND_PRESETS,
  GOLD_PRESETS,
  ROD_METALS,
  SAND_PRESETS,
  WOOD_PALETTES,
} from '../utils/theme';
import { SUPABASE_SETUP_SQL } from '../utils/supabaseSql';
import {
  isSafeHexColor,
  isValidAdSensePublisherId,
  validateBackupPayload,
  validatePasswordUpdate,
} from '../utils/validation';
import { MalahfaEditor } from './MalahfaEditor';

type AdminTab = 'inventory' | 'header' | 'theme' | 'ux-pricing' | 'ads-policies' | 'security';

interface AdminStudioModalProps {
  open: boolean;
  initialEditMalahfa: Malahfa | null;
  startInAddMode: boolean;
  malahfas: Malahfa[];
  settings: StoreSettings;
  cloudStatus?: CloudSyncStatus;
  onCloudConfigChanged?: (connectedNow?: boolean) => void;
  onSyncAllToCloud?: () => Promise<void>;
  onClose: () => void;
  onSwitchToPreview: () => void;
  onSaveSettings: (next: StoreSettings, options?: { immediate?: boolean }) => void;
  onSaveMalahfa: (item: Malahfa) => Promise<boolean | void> | boolean | void;
  onDeleteMalahfa: (id: string) => void;
  onImportBackup: (settings: StoreSettings, malahfas: Malahfa[]) => void;
  onRestoreDefaults: () => void;
  onNotify: (text: string, tone?: 'gold' | 'ink' | 'error') => void;
}

const TABS: Array<{ id: AdminTab; label: string; icon: typeof Package }> = [
  { id: 'inventory', label: 'المخزون', icon: Package },
  { id: 'header', label: 'الرأس والشعار', icon: LayoutTemplate },
  { id: 'theme', label: 'المظهر والخطوط', icon: Palette },
  { id: 'ux-pricing', label: 'التجربة والتسعير', icon: Sliders },
  { id: 'ads-policies', label: 'AdSense والصفحات', icon: FileText },
  { id: 'security', label: 'ربط السحابة والأمان', icon: Cloud },
];

const ALIGN_OPTIONS: Array<{ id: HeaderAlign; label: string }> = [
  { id: 'right', label: 'يمين' },
  { id: 'center', label: 'وسط' },
  { id: 'left', label: 'يسار' },
];

export function AdminStudioModal({
  open,
  initialEditMalahfa,
  startInAddMode,
  malahfas,
  settings,
  cloudStatus = 'connected',
  onCloudConfigChanged,
  onSyncAllToCloud,
  onClose,
  onSwitchToPreview,
  onSaveSettings,
  onSaveMalahfa,
  onDeleteMalahfa,
  onImportBackup,
  onRestoreDefaults,
  onNotify,
}: AdminStudioModalProps) {
  const [tab, setTab] = useState<AdminTab>('inventory');
  const [editingItem, setEditingItem] = useState<Malahfa | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [invQuery, setInvQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatIsRod, setNewCatIsRod] = useState(true);
  const [policyTab, setPolicyTab] = useState<PolicyPageKey>('about');

  const [nextPassword, setNextPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [adError, setAdError] = useState<string | null>(null);

  const initialCloudCfg = useMemo(() => getSupabaseConfig(), []);
  const [supaUrlInput, setSupaUrlInput] = useState(initialCloudCfg.url || DEFAULT_SUPABASE_URL);
  const [supaKeyInput, setSupaKeyInput] = useState(
    initialCloudCfg.anonKey || DEFAULT_SUPABASE_ANON_KEY,
  );
  const [supaBusy, setSupaBusy] = useState(false);
  const [supaTestNote, setSupaTestNote] = useState<string | null>(null);
  const [showSqlPreview, setShowSqlPreview] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const storeAudioInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialEditMalahfa) {
      setTab('inventory');
      setEditingItem(initialEditMalahfa);
      setIsCreating(false);
    } else if (startInAddMode) {
      setTab('inventory');
      setEditingItem(null);
      setIsCreating(true);
    }
  }, [open, initialEditMalahfa, startInAddMode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredInventory = useMemo(
    () => searchMalahfas(malahfas, invQuery, settings.categories),
    [malahfas, invQuery, settings.categories],
  );

  const sortedCategories = useMemo(
    () => [...settings.categories].sort((a, b) => a.order - b.order),
    [settings.categories],
  );

  if (!open) return null;

  const patchSettings = (patch: Partial<StoreSettings>, immediate = false) => {
    onSaveSettings({ ...settings, ...patch }, { immediate });
  };

  const handleUploadBrandLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const publicUrl = await uploadToCloudStorage(file, 'branding/logo');
      patchSettings(
        {
          brandLogoUrl: publicUrl,
          brandDisplayMode: settings.brandDisplayMode === 'name' ? 'both' : settings.brandDisplayMode,
        },
        true,
      );
      onNotify('تم رفع شعار المتجر إلى السحابة وحفظه بنجاح', 'gold');
    } catch (err) {
      onNotify(
        err instanceof Error ? `تعذر رفع الشعار للسحابة: ${err.message}` : 'تعذر رفع صورة الشعار',
        'error',
      );
    }
  };

  const handleUploadCustomBackground = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const publicUrl = await uploadToCloudStorage(file, 'branding/wallpaper');
      patchSettings(
        {
          backgroundPreset: 'custom',
          backgroundImageUrl: publicUrl,
        },
        true,
      );
      onNotify('تم رفع وتطبيق خلفية المتجر المخصصة في السحابة بنجاح', 'gold');
    } catch (err) {
      onNotify(
        err instanceof Error ? `تعذر رفع الخلفية للسحابة: ${err.message}` : 'تعذر رفع صورة الخلفية',
        'error',
      );
    }
  };

  const handleUploadStoreAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const cleanTitle = file.name.replace(/\.[^.]+$/, '');
      const publicUrl = await uploadMediaToCloud(file, 'audio/store-track');
      patchSettings(
        {
          storeAudioUrl: publicUrl,
          storeAudioName: cleanTitle,
        },
        true,
      );
      onNotify('تم رفع الصوت الافتراضي للمتجر إلى سحابة Supabase بنجاح', 'gold');
    } catch (err) {
      onNotify(
        err instanceof Error ? `تعذر رفع الصوت: ${err.message}` : 'تعذر رفع الملف الصوتي إلى السحابة.',
        'error',
      );
    }
  };

  const handleCopySql = async () => {
    let copiedOk = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
        copiedOk = true;
      }
    } catch {
      copiedOk = false;
    }
    if (!copiedOk) {
      try {
        const ta = document.createElement('textarea');
        ta.value = SUPABASE_SETUP_SQL;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copiedOk = document.execCommand('copy');
        ta.remove();
      } catch {
        copiedOk = false;
      }
    }
    if (copiedOk) {
      setSqlCopied(true);
      onNotify('تم نسخ كود إنشاء جداول Supabase (SQL) بنجاح', 'gold');
      setTimeout(() => setSqlCopied(false), 1800);
    } else {
      onNotify('تعذر النسخ التلقائي — يمكنكِ نسخه من خانة المعاينة', 'error');
      setShowSqlPreview(true);
    }
  };

  const runLiveSupabaseConnect = async () => {
    const cleanUrl = sanitizeSupabaseUrl(supaUrlInput);
    const cleanKey = supaKeyInput.trim();
    setSupaUrlInput(cleanUrl || DEFAULT_SUPABASE_URL);
    setSupaKeyInput(cleanKey);

    const saved = saveRuntimeSupabaseConfig(cleanUrl, cleanKey);
    if (!saved.ok) {
      setSupaTestNote(saved.error);
      onNotify(saved.error, 'error');
      return;
    }

    setSupaBusy(true);
    try {
      const test = await testSupabaseConnection(saved.url, saved.anonKey);
      setSupaTestNote(test.message);
      onCloudConfigChanged?.(test.ok);
      onNotify(test.message, test.ok ? 'gold' : 'error');
    } finally {
      setSupaBusy(false);
    }
  };

  const handleSaveCloudCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    await runLiveSupabaseConnect();
  };

  const handleTestCloudConnection = async () => {
    await runLiveSupabaseConnect();
  };

  const handleAddCategory = () => {
    const label = newCatLabel.trim();
    if (!label) return;
    const id = `cat-${Date.now()}`;
    const next: ShelfCategory[] = [
      ...sortedCategories,
      { id, label, isRod: newCatIsRod, order: sortedCategories.length },
    ];
    patchSettings({ categories: next });
    setNewCatLabel('');
    onNotify(`تمت إضافة تصنيف «${label}»`);
  };

  const handleRenameCategory = (id: string, label: string) => {
    patchSettings({
      categories: sortedCategories.map((c) => (c.id === id ? { ...c, label } : c)),
    });
  };

  const handleMoveCategory = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sortedCategories.length) return;
    const copy = [...sortedCategories];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    patchSettings({
      categories: copy.map((c, idx) => ({ ...c, order: idx })),
    });
  };

  const handleToggleCategoryRod = (id: string) => {
    patchSettings({
      categories: sortedCategories.map((c) => (c.id === id ? { ...c, isRod: !c.isRod } : c)),
    });
  };

  const handleDeleteCategory = (id: string) => {
    if (sortedCategories.length <= 1) {
      onNotify('يجب الاحتفاظ بتصنيف واحد على الأقل.', 'error');
      return;
    }
    patchSettings({
      categories: sortedCategories
        .filter((c) => c.id !== id)
        .map((c, idx) => ({ ...c, order: idx })),
    });
    onNotify('تم حذف التصنيف');
  };

  const handleUpdateSupabasePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validatePasswordUpdate(nextPassword, confirmPassword);
    if (err) {
      setPasswordError(err);
      return;
    }
    setPasswordError(null);
    setPasswordSaving(true);
    try {
      const res = await updateSupabasePassword(nextPassword.trim());
      if (!res.ok) {
        setPasswordError(res.error);
        onNotify(res.error, 'error');
        return;
      }
      setNextPassword('');
      setConfirmPassword('');
      onNotify('تم تحديث كلمة مرور حساب الإدارة في Supabase Auth بنجاح', 'gold');
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleExportBackup = () => {
    const json = createBackupJson(settings, malahfas);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khizanat-almalahif-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify('تم تنزيل النسخة الاحتياطية بنجاح');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const checked = validateBackupPayload(parsed);
      if (!checked.ok) {
        onNotify(checked.error, 'error');
        return;
      }
      onImportBackup(checked.data.settings, checked.data.malahfas);
    } catch {
      onNotify('تعذر قراءة ملف JSON للنسخة الاحتياطية.', 'error');
    }
  };

  const nextOrderForShelf = (shelfId: string) => {
    const maxOrder = malahfas
      .filter((m) => m.shelfId === shelfId)
      .reduce((acc, m) => Math.max(acc, m.order), -1);
    return maxOrder + 1;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="لوحة التحكم الشاملة"
      data-testid="admin-studio-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18100A]/52 p-0 sm:p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="liquid-glass-strong flex h-full sm:h-[min(92vh,860px)] w-full max-w-[940px] flex-col overflow-hidden sm:rounded-[28px]">
        {/* Top Studio Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/25 bg-[#24170F]/95 px-5 py-3.5 text-[var(--sand-card)]">
          <div>
            <h2 className="font-display text-2xl font-bold leading-snug mb-0.5">
              لوحة التحكم الشاملة
            </h2>
            <p className="text-[11px] text-[var(--sand-card)]/75 leading-relaxed">
              تخصيص كامل للخزانة، الشعار، الخلفية، التسعير والمخزون — يُحفظ تلقائياً في المتصفح
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onSwitchToPreview}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[var(--gold)] px-3.5 py-1.5 text-xs font-bold text-[#23150C] hover:brightness-105 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>معاينة الزبون</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق لوحة التحكم"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-[var(--sand-card)] hover:bg-white/20 cursor-pointer"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {/* Wrapping Navigation Tabs (zero clipping on mobile) */}
        <div
          role="tablist"
          aria-label="أقسام لوحة التحكم"
          data-testid="admin-tabs-bar"
          className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 border-b border-white/50 bg-[var(--sand-bg)]/85 px-3 sm:px-5 py-2.5"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`admin-tab-${t.id}`}
                onClick={() => {
                  setTab(t.id);
                  setIsCreating(false);
                  setEditingItem(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--ink)] text-[var(--sand-card)] shadow-sm'
                    : 'bg-white/80 text-[var(--ink-soft)] border border-[var(--sand-border)]/70 hover:bg-[var(--sand-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {/* TAB 1: INVENTORY */}
          {tab === 'inventory' && (
            isCreating || editingItem ? (
              <MalahfaEditor
                initial={editingItem}
                categories={settings.categories}
                pricingConfig={settings.pricingConfig}
                nextOrderForShelf={nextOrderForShelf}
                onCancel={() => {
                  setIsCreating(false);
                  setEditingItem(null);
                }}
                onSave={async (saved) => {
                  const ok = await onSaveMalahfa(saved);
                  if (ok !== false) {
                    setIsCreating(false);
                    setEditingItem(null);
                  }
                  return ok;
                }}
                onNotify={onNotify}
              />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex-1 min-w-[200px]">
                    <label htmlFor="admin-inv-search" className="sr-only">
                      بحث في المخزون
                    </label>
                    <input
                      id="admin-inv-search"
                      type="search"
                      value={invQuery}
                      onChange={(e) => setInvQuery(e.target.value)}
                      placeholder={`بحث في المخزون (${malahfas.length} ملحفة)...`}
                      className="w-full rounded-full border border-[var(--sand-border)] bg-white px-4 py-2 text-sm text-[var(--ink)] focus:border-[var(--gold-dark)] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    data-testid="admin-add-malahfa-btn"
                    onClick={() => {
                      setEditingItem(null);
                      setIsCreating(true);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--gold)] px-5 text-sm font-bold text-white shadow-sm hover:brightness-105 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.4} />
                    <span>إضافة ملحفة جديدة</span>
                  </button>
                </div>

                <div className="divide-y divide-[var(--sand-border)] rounded-[18px] border border-[var(--sand-border)] bg-white overflow-hidden">
                  {filteredInventory.map((item) => {
                    const thumb = getMalahfaImageUrl(item, 'strip');
                    const shelfLabel =
                      settings.categories.find((c) => c.id === item.shelfId)?.label ?? item.shelfId;
                    const customCount = Object.values(item.images).filter(Boolean).length;
                    const confirming = confirmDeleteId === item.id;

                    return (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-[var(--sand-bg)]/50"
                      >
                        <div
                          className="h-14 w-8 shrink-0 overflow-hidden rounded-[5px] border border-[var(--sand-border)]"
                          style={{ backgroundColor: item.swatchColor }}
                        >
                          {thumb && (
                            <img src={thumb} alt="" className="h-full w-full object-cover object-center" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-[var(--ink)]">{item.name}</p>
                          <p className="truncate text-xs text-[var(--ink-soft)]">
                            {shelfLabel} · {item.fabricSubtype} · {formatDirhams(item.unitPrice)}
                            {customCount > 0 ? ` · ${customCount}/4 صور` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {confirming ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteMalahfa(item.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-full bg-red-700 px-3 py-1 text-xs font-bold text-white cursor-pointer"
                              >
                                تأكيد الحذف
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-full bg-[var(--sand-muted)] px-2.5 py-1 text-xs font-medium text-[var(--ink)] cursor-pointer"
                              >
                                تراجع
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                data-testid={`edit-malahfa-${item.id}`}
                                onClick={() => setEditingItem(item)}
                                aria-label={`تعديل ${item.name}`}
                                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-[var(--sand-muted)] hover:text-[var(--ink)] cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                aria-label={`حذف ${item.name}`}
                                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {filteredInventory.length === 0 && (
                    <p className="py-10 text-center text-sm text-[var(--ink-soft)]">
                      لا توجد نتائج مطابقة للبحث.
                    </p>
                  )}
                </div>
              </div>
            )
          )}

          {/* TAB 2: HEADER & LOGO CUSTOMIZER */}
          {tab === 'header' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="s-name" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
                    اسم المتجر
                  </label>
                  <input
                    id="s-name"
                    type="text"
                    value={settings.storeName}
                    onChange={(e) => patchSettings({ storeName: e.target.value })}
                    className="w-full rounded-[12px] border border-[var(--sand-border)] bg-white px-3.5 py-2.5 text-sm font-bold text-[var(--ink)] focus:border-[var(--gold-dark)] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="s-wa" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
                    رقم الواتساب للطلبات
                  </label>
                  <input
                    id="s-wa"
                    type="tel"
                    dir="ltr"
                    value={settings.whatsappNumber}
                    onChange={(e) => patchSettings({ whatsappNumber: e.target.value })}
                    placeholder="+212600000000"
                    className="w-full rounded-[12px] border border-[var(--sand-border)] bg-white px-3.5 py-2.5 text-sm text-left text-[var(--ink)] focus:border-[var(--gold-dark)] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="s-tagline" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
                    الشعار التعريفي (أسفل الخزانة)
                  </label>
                  <input
                    id="s-tagline"
                    type="text"
                    value={settings.tagline}
                    onChange={(e) => patchSettings({ tagline: e.target.value })}
                    className="w-full rounded-[12px] border border-[var(--sand-border)] bg-white px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--gold-dark)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Brand Logo Upload & Sizing */}
              <div className="rounded-[18px] border border-[var(--sand-border)] bg-white p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--ink)]">شعار المتجر (Logo)</h3>
                    <p className="text-xs text-[var(--ink-soft)]">
                      ارفعي شعاراً بصيغة PNG شفافة أو WebP وتحكمي في ارتفاعه وطريقة عرضه.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadBrandLogo}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-4 py-2 text-xs font-bold text-[var(--sand-card)] cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{settings.brandLogoUrl ? 'تغيير الشعار' : 'رفع شعار'}</span>
                    </button>
                    {settings.brandLogoUrl && (
                      <button
                        type="button"
                        onClick={() => patchSettings({ brandLogoUrl: undefined, brandDisplayMode: 'name' })}
                        className="rounded-full border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 cursor-pointer"
                      >
                        حذف الشعار
                      </button>
                    )}
                  </div>
                </div>

                {settings.brandLogoUrl && (
                  <div className="flex items-center gap-4 rounded-[12px] bg-[var(--sand-bg)] p-3">
                    <img
                      src={settings.brandLogoUrl}
                      alt="معاينة الشعار"
                      style={{ height: `${settings.logoHeightPx}px` }}
                      className="w-auto max-w-[160px] object-contain"
                    />
                    <div className="flex-1">
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <label htmlFor="logo-height-slider">ارتفاع الشعار</label>
                        <span dir="ltr">{settings.logoHeightPx}px</span>
                      </div>
                      <input
                        id="logo-height-slider"
                        type="range"
                        min={24}
                        max={84}
                        value={settings.logoHeightPx}
                        onChange={(e) => patchSettings({ logoHeightPx: Number(e.target.value) })}
                        className="w-full accent-[var(--gold-dark)]"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-bold text-[var(--ink-soft)] mb-1.5">وضع العرض</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'name', label: 'الاسم فقط' },
                          { id: 'logo', label: 'الشعار فقط' },
                          { id: 'both', label: 'كلاهما' },
                        ] as Array<{ id: BrandDisplayMode; label: string }>
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => patchSettings({ brandDisplayMode: m.id })}
                          className={`rounded-full py-1.5 text-xs font-bold border cursor-pointer ${
                            settings.brandDisplayMode === m.id
                              ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                              : 'border-[var(--sand-border)] bg-[var(--sand-bg)] text-[var(--ink-soft)]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-bold text-[var(--ink-soft)] mb-1.5">نمط الشريط العلوي</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'frosted-bar', label: 'شريط زجاجي' },
                          { id: 'floating-pill', label: 'كبسولة عائمة' },
                          { id: 'minimal', label: 'بسيط شفاف' },
                        ] as Array<{ id: HeaderStyleId; label: string }>
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => patchSettings({ headerStyle: st.id })}
                          className={`rounded-full py-1.5 text-xs font-bold border cursor-pointer ${
                            settings.headerStyle === st.id
                              ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                              : 'border-[var(--sand-border)] bg-[var(--sand-bg)] text-[var(--ink-soft)]'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Independent Alignment & Icon Toggles */}
              <div className="rounded-[18px] border border-[var(--sand-border)] bg-white p-4 space-y-4">
                <h3 className="text-sm font-bold text-[var(--ink)]">موضع العناصر والأيقونات في الرأس</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      { key: 'titleAlign', label: 'موضع اسم المتجر' },
                      { key: 'logoAlign', label: 'موضع الشعار' },
                      { key: 'navAlign', label: 'موضع الأيقونات' },
                    ] as const
                  ).map((row) => (
                    <div key={row.key} className="rounded-[12px] bg-[var(--sand-bg)] p-2.5">
                      <p className="text-[11px] font-bold text-[var(--ink-soft)] mb-1.5">{row.label}</p>
                      <div className="grid grid-cols-3 gap-1">
                        {ALIGN_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => patchSettings({ [row.key]: opt.id })}
                            className={`rounded-full py-1 text-[11px] font-bold cursor-pointer ${
                              settings[row.key] === opt.id
                                ? 'bg-[var(--ink)] text-white'
                                : 'bg-white text-[var(--ink-soft)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  {(
                    [
                      { key: 'search', label: 'أيقونة البحث' },
                      { key: 'audio', label: 'أيقونات الصوت' },
                      { key: 'cart', label: 'أيقونة السلة' },
                      { key: 'login', label: 'أيقونة الحساب' },
                    ] as const
                  ).map((toggle) => (
                    <label
                      key={toggle.key}
                      className="flex items-center justify-between rounded-[12px] border border-[var(--sand-border)] px-3 py-2 text-xs font-bold text-[var(--ink)] cursor-pointer"
                    >
                      <span>{toggle.label}</span>
                      <input
                        type="checkbox"
                        checked={settings.showHeaderIcons[toggle.key]}
                        onChange={(e) =>
                          patchSettings({
                            showHeaderIcons: {
                              ...settings.showHeaderIcons,
                              [toggle.key]: e.target.checked,
                            },
                          })
                        }
                        className="h-4 w-4 accent-[var(--gold-dark)]"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: THEME, ATMOSPHERE, WARDROBE & FONTS */}
          {tab === 'theme' && (
            <div className="space-y-6">
              {/* Atmosphere & Custom Wallpaper Engine */}
              <div className="rounded-[18px] border border-[var(--sand-border)] bg-white p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--ink)]">خلفية المتجر والزجاج السائل (Liquid Glass)</h3>
                  <div className="flex items-center gap-2">
                    <input
                      ref={bgInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadCustomBackground}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => bgInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--ink)] px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>رفع خلفية خاصة</span>
                    </button>
                    {settings.backgroundImageUrl && (
                      <button
                        type="button"
                        onClick={() => patchSettings({ backgroundImageUrl: undefined, backgroundPreset: 'sand-stone' })}
                        className="rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 cursor-pointer"
                      >
                        مسح
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {BACKGROUND_PRESETS.map((preset) => {
                    const active = settings.backgroundPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => patchSettings({ backgroundPreset: preset.id })}
                        className={`flex flex-col items-center gap-1.5 rounded-[14px] border p-2 cursor-pointer ${
                          active
                            ? 'border-[var(--gold-dark)] ring-1 ring-[var(--gold)] bg-[var(--sand-bg)]'
                            : 'border-[var(--sand-border)] bg-white'
                        }`}
                      >
                        <span
                          className="h-9 w-full rounded-[8px] border border-[var(--sand-border)]"
                          style={{ background: preset.cssBackground }}
                        />
                        <span className="text-[11px] font-bold text-[var(--ink)]">{preset.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <label htmlFor="bg-blur-slider">ضبابية الخلفية</label>
                      <span dir="ltr">{settings.bgBlurPx}px</span>
                    </div>
                    <input
                      id="bg-blur-slider"
                      type="range"
                      min={0}
                      max={24}
                      value={settings.bgBlurPx}
                      onChange={(e) => patchSettings({ bgBlurPx: Number(e.target.value) })}
                      className="w-full accent-[var(--gold-dark)]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <label htmlFor="bg-bright-slider">سطوع الخلفية</label>
                      <span dir="ltr">{settings.bgBrightnessPct}%</span>
                    </div>
                    <input
                      id="bg-bright-slider"
                      type="range"
                      min={60}
                      max={120}
                      value={settings.bgBrightnessPct}
                      onChange={(e) => patchSettings({ bgBrightnessPct: Number(e.target.value) })}
                      className="w-full accent-[var(--gold-dark)]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <label htmlFor="bg-tint-slider">دفء صحراوي</label>
                      <span dir="ltr">{settings.bgWarmTintPct}%</span>
                    </div>
                    <input
                      id="bg-tint-slider"
                      type="range"
                      min={0}
                      max={40}
                      value={settings.bgWarmTintPct}
                      onChange={(e) => patchSettings({ bgWarmTintPct: Number(e.target.value) })}
                      className="w-full accent-[var(--gold-dark)]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <label htmlFor="glass-intensity-slider">شدة الزجاج</label>
                      <span dir="ltr">{settings.glassIntensityPct}%</span>
                    </div>
                    <input
                      id="glass-intensity-slider"
                      type="range"
                      min={35}
                      max={95}
                      value={settings.glassIntensityPct}
                      onChange={(e) => patchSettings({ glassIntensityPct: Number(e.target.value) })}
                      className="w-full accent-[var(--gold-dark)]"
                    />
                  </div>
                </div>
              </div>

              {/* Wood Theme & Rod Metal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-[18px] border border-[var(--sand-border)] bg-white p-4">
                  <p className="text-xs font-bold text-[var(--ink-soft)] mb-2.5">خشب الخزانة</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(Object.keys(WOOD_PALETTES) as WoodThemeId[]).map((woodId) => {
                      const pal = WOOD_PALETTES[woodId];
                      const active = settings.woodTheme === woodId;
                      return (
                        <button
                          key={woodId}
                          type="button"
                          data-testid={`wood-option-${woodId}`}
                          onClick={() => patchSettings({ woodTheme: woodId })}
                          className={`flex items-center gap-2.5 rounded-[12px] border p-2 cursor-pointer ${
                            active
                              ? 'border-[var(--gold-dark)] bg-[var(--sand-bg)] ring-1 ring-[var(--gold)]'
                              : 'border-[var(--sand-border)] bg-white'
                          }`}
                        >
                          <span
                            className="h-7 w-7 shrink-0 rounded-full shadow-inner"
                            style={{
                              background: `linear-gradient(135deg, ${pal.wallLight}, ${pal.frame}, ${pal.frameDeep})`,
                            }}
                          />
                          <span className="text-xs font-bold text-[var(--ink)]">{pal.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-[18px] border border-[var(--sand-border)] bg-white p-4">
                  <p className="text-xs font-bold text-[var(--ink-soft)] mb-2.5">معدن القضبان الأفقية</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(ROD_METALS) as RodMetalId[]).map((metalId) => {
                      const spec = ROD_METALS[metalId];
                      const active = settings.rodMetal === metalId;
                      return (
                        <button
                          key={metalId}
                          type="button"
                          data-testid={`rod-option-${metalId}`}
                          onClick={() => patchSettings({ rodMetal: metalId })}
                          className={`flex flex-col items-center gap-1.5 rounded-[12px] border p-2.5 cursor-pointer ${
                            active
                              ? 'border-[var(--gold-dark)] bg-[var(--sand-bg)] ring-1 ring-[var(--gold)]'
                              : 'border-[var(--sand-border)] bg-white'
                          }`}
                        >
                          <span
                            className="h-3.5 w-full rounded-full shadow-sm"
                            style={{ background: spec.gradient }}
                          />
                          <span className="text-[11px] font-bold text-[var(--ink)]">{spec.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Wardrobe Grid Geometry & Typography */}
              <div className="rounded-[18px] border border-[var(--sand-border)] bg-white p-4 space-y-4">
                <h3 className="text-sm font-bold text-[var(--ink)]">شبكة الخزانة والأبعاد والخطوط</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <label htmlFor="cols-per-row-slider">عدد الأعمدة بالرف</label>
                      <span dir="ltr" data-testid="cols-value">{settings.columnsPerRow}</span>
                    </div>
                    <input
                      id="cols-per-row-slider"
                      type="range"
                      min={6}
                      max={12}
                      step={1}
                      value={settings.columnsPerRow}
                      onChange={(e) => patchSettings({ columnsPerRow: clampColumnsPerRow(Number(e.target.value)) })}
                      className="w-full accent-[var(--gold-dark)]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <label htmlFor="strip-height-slider">ارتفاع القطع</label>
                      <span dir="ltr">{settings.stripHeightPx}px</span>
                    </div>
                    <input
                      id="strip-height-slider"
                      type="range"
                      min={130}
                      max={280}
                      step={4}
                      value={settings.stripHeightPx}
                      onChange={(e) => patchSettings({ stripHeightPx: Number(e.target.value) })}
                      className="w-full accent-[var(--gold-dark)]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <label htmlFor="strip-gap-slider">الفجوة بين القطع</label>
                      <span dir="ltr">{settings.stripGapPx}px</span>
                    </div>
                    <input
                      id="strip-gap-slider"
                      type="range"
                      min={0}
                      max={10}
                      step={1}
                      value={settings.stripGapPx}
                      onChange={(e) => patchSettings({ stripGapPx: Number(e.target.value) })}
                      className="w-full accent-[var(--gold-dark)]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <label htmlFor="strip-radius-slider">انحناء الزوايا</label>
                      <span dir="ltr">{settings.stripRadiusPx}px</span>
                    </div>
                    <input
                      id="strip-radius-slider"
                      type="range"
                      min={0}
                      max={14}
                      step={1}
                      value={settings.stripRadiusPx}
                      onChange={(e) => patchSettings({ stripRadiusPx: Number(e.target.value) })}
                      className="w-full accent-[var(--gold-dark)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label htmlFor="arabic-font-select" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
                      الخط العربي للواجهة
                    </label>
                    <select
                      id="arabic-font-select"
                      value={settings.arabicFont}
                      onChange={(e) => patchSettings({ arabicFont: e.target.value as ArabicFontId })}
                      className="w-full rounded-[12px] border border-[var(--sand-border)] bg-[var(--sand-bg)] px-3 py-2 text-sm font-bold text-[var(--ink)]"
                    >
                      {ARABIC_FONTS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold text-[var(--ink-soft)] mb-1">
                      <label htmlFor="text-scale-slider">حجم خط الواجهة العام</label>
                      <span dir="ltr">{settings.textScalePct}%</span>
                    </div>
                    <input
                      id="text-scale-slider"
                      type="range"
                      min={90}
                      max={115}
                      step={5}
                      value={settings.textScalePct}
                      onChange={(e) => patchSettings({ textScalePct: Number(e.target.value) })}
                      className="w-full accent-[var(--gold-dark)] mt-2"
                    />
                  </div>
                </div>
              </div>

              {/* Sand & Gold Colors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-[16px] border border-[var(--sand-border)] bg-white p-3.5">
                  <label htmlFor="s-sand" className="block text-xs font-bold text-[var(--ink-soft)] mb-2">
                    لون خلفية الرمل
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {SAND_PRESETS.map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        title={p.label}
                        aria-label={p.label}
                        onClick={() => patchSettings({ sandBg: p.value })}
                        className={`h-8 w-8 rounded-full border-2 cursor-pointer ${
                          settings.sandBg.toLowerCase() === p.value.toLowerCase()
                            ? 'border-[var(--ink)] scale-110'
                            : 'border-[var(--sand-border)]'
                        }`}
                        style={{ backgroundColor: p.value }}
                      />
                    ))}
                    <input
                      id="s-sand"
                      type="color"
                      value={isSafeHexColor(settings.sandBg) ? settings.sandBg : '#F6F1E9'}
                      onChange={(e) => patchSettings({ sandBg: e.target.value })}
                      className="h-8 w-8 cursor-pointer overflow-hidden rounded-full border border-[var(--sand-border)] bg-transparent p-0"
                    />
                  </div>
                </div>

                <div className="rounded-[16px] border border-[var(--sand-border)] bg-white p-3.5">
                  <label htmlFor="s-gold" className="block text-xs font-bold text-[var(--ink-soft)] mb-2">
                    لون اللمسات الذهبية
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {GOLD_PRESETS.map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        title={p.label}
                        aria-label={p.label}
                        onClick={() => patchSettings({ goldAccent: p.value })}
                        className={`h-8 w-8 rounded-full border-2 cursor-pointer ${
                          settings.goldAccent.toLowerCase() === p.value.toLowerCase()
                            ? 'border-[var(--ink)] scale-110'
                            : 'border-[var(--sand-border)]'
                        }`}
                        style={{ backgroundColor: p.value }}
                      />
                    ))}
                    <input
                      id="s-gold"
                      type="color"
                      value={isSafeHexColor(settings.goldAccent) ? settings.goldAccent : '#C59B4D'}
                      onChange={(e) => patchSettings({ goldAccent: e.target.value })}
                      className="h-8 w-8 cursor-pointer overflow-hidden rounded-full border border-[var(--sand-border)] bg-transparent p-0"
                    />
                  </div>
                </div>
              </div>

              {/* Wardrobe Shelves & Categories Manager */}
              <div className="space-y-3 rounded-[18px] border border-[var(--sand-border)] bg-[var(--sand-bg)] p-4">
                <h3 className="text-sm font-bold text-[var(--ink)]">إدارة الرفوف والتصنيفات</h3>
                <div className="space-y-2">
                  {sortedCategories.map((cat, idx) => (
                    <div
                      key={cat.id}
                      className="flex flex-wrap items-center gap-2 rounded-[12px] border border-[var(--sand-border)] bg-white px-3 py-2"
                    >
                      <input
                        type="text"
                        aria-label={`اسم التصنيف ${cat.label}`}
                        value={cat.label}
                        onChange={(e) => handleRenameCategory(cat.id, e.target.value)}
                        className="flex-1 min-w-[120px] bg-transparent text-sm font-bold text-[var(--ink)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleToggleCategoryRod(cat.id)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold border cursor-pointer ${
                          cat.isRod
                            ? 'border-[var(--gold)] bg-[var(--gold)]/15 text-[var(--ink)]'
                            : 'border-[var(--sand-border)] text-[var(--ink-soft)]'
                        }`}
                      >
                        {cat.isRod ? 'رف مستقل' : 'فلتر فقط'}
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveCategory(idx, -1)}
                        aria-label={`تحريك ${cat.label} للأعلى`}
                        className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--sand-muted)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sortedCategories.length - 1}
                        onClick={() => handleMoveCategory(idx, 1)}
                        aria-label={`تحريك ${cat.label} للأسفل`}
                        className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--sand-muted)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat.id)}
                        aria-label={`حذف تصنيف ${cat.label}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <input
                    type="text"
                    value={newCatLabel}
                    onChange={(e) => setNewCatLabel(e.target.value)}
                    placeholder="اسم تصنيف أو رف جديد..."
                    className="flex-1 min-w-[160px] rounded-full border border-[var(--sand-border)] bg-white px-4 py-2 text-sm text-[var(--ink)] focus:border-[var(--gold-dark)] focus:outline-none"
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink)] px-2">
                    <input
                      type="checkbox"
                      checked={newCatIsRod}
                      onChange={(e) => setNewCatIsRod(e.target.checked)}
                      className="accent-[var(--gold-dark)]"
                    />
                    <span>رف داخل الخزانة</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--ink)] px-4 py-2 text-xs font-bold text-[var(--sand-card)] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: LIVE UX ENGINE & PRICING BUNDLES */}
          {tab === 'ux-pricing' && (
            <div className="space-y-6">
              <div className="rounded-[18px] border border-[var(--sand-border)] bg-white p-4 space-y-4">
                <h3 className="text-sm font-bold text-[var(--ink)]">محرك الحركة، العدسة المكبرة، والصوتيات</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="anim-preset-select" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
                      نعومة الحركات (Spring Feel)
                    </label>
                    <select
                      id="anim-preset-select"
                      value={settings.animationPreset}
                      onChange={(e) =>
                        patchSettings({ animationPreset: e.target.value as AnimationPresetId })
                      }
                      className="w-full rounded-[12px] border border-[var(--sand-border)] bg-[var(--sand-bg)] px-3 py-2 text-sm font-bold text-[var(--ink)]"
                    >
                      {ANIMATION_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="default-view-select" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
                      وضعية الفتح الافتراضية للمعاينة
                    </label>
                    <select
                      id="default-view-select"
                      value={settings.defaultSpotlightView}
                      onChange={(e) =>
                        patchSettings({ defaultSpotlightView: e.target.value as SpotlightView })
                      }
                      className="w-full rounded-[12px] border border-[var(--sand-border)] bg-[var(--sand-bg)] px-3 py-2 text-sm font-bold text-[var(--ink)]"
                    >
                      <option value="unfolded">مفرود</option>
                      <option value="folded">مطوي</option>
                      <option value="wrapped">ملفوف</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <label htmlFor="hover-lift-slider">بروز القطعة عند التأشير</label>
                      <span dir="ltr">{settings.hoverLiftScale.toFixed(2)}×</span>
                    </div>
                    <input
                      id="hover-lift-slider"
                      type="range"
                      min={1.01}
                      max={1.15}
                      step={0.01}
                      value={settings.hoverLiftScale}
                      onChange={(e) => patchSettings({ hoverLiftScale: Number(e.target.value) })}
                      className="w-full accent-[var(--gold-dark)]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <label htmlFor="loupe-zoom-slider">قوة عدسة التكبير</label>
                      <span dir="ltr">{settings.loupeZoom.toFixed(1)}×</span>
                    </div>
                    <input
                      id="loupe-zoom-slider"
                      type="range"
                      min={1.8}
                      max={3.5}
                      step={0.1}
                      value={settings.loupeZoom}
                      onChange={(e) => patchSettings({ loupeZoom: Number(e.target.value) })}
                      className="w-full accent-[var(--gold-dark)]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <label htmlFor="loupe-size-slider">قطر العدسة</label>
                      <span dir="ltr">{settings.loupeSizePx}px</span>
                    </div>
                    <input
                      id="loupe-size-slider"
                      type="range"
                      min={100}
                      max={180}
                      step={4}
                      value={settings.loupeSizePx}
                      onChange={(e) => patchSettings({ loupeSizePx: Number(e.target.value) })}
                      className="w-full accent-[var(--gold-dark)]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <label htmlFor="stage-ratio-slider">ارتفاع مسرح المعاينة</label>
                      <span dir="ltr">{settings.spotlightStageRatioPct}%</span>
                    </div>
                    <input
                      id="stage-ratio-slider"
                      type="range"
                      min={40}
                      max={58}
                      step={1}
                      value={settings.spotlightStageRatioPct}
                      onChange={(e) => patchSettings({ spotlightStageRatioPct: Number(e.target.value) })}
                      className="w-full accent-[var(--gold-dark)]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] bg-[var(--sand-bg)] p-3">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-[var(--ink)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.sfxEnabled}
                      onChange={(e) => patchSettings({ sfxEnabled: e.target.checked })}
                      className="h-4 w-4 accent-[var(--gold-dark)]"
                    />
                    <span>تفعيل مؤثرات لمس القماش والنقر</span>
                  </label>
                  <div className="flex items-center gap-3 min-w-[180px]">
                    <label htmlFor="sfx-vol-slider" className="text-xs font-bold text-[var(--ink-soft)]">
                      مستوى المؤثرات:
                    </label>
                    <input
                      id="sfx-vol-slider"
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={settings.sfxVolumePct}
                      onChange={(e) => patchSettings({ sfxVolumePct: Number(e.target.value) })}
                      className="flex-1 accent-[var(--gold-dark)]"
                    />
                    <span dir="ltr" className="text-xs font-bold tabular-nums">{settings.sfxVolumePct}%</span>
                  </div>
                </div>

                {/* Store-wide Ambient Audio Upload to Cloud Storage */}
                <div className="rounded-[14px] border border-[var(--sand-border)] bg-[var(--sand-bg)] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Music className="h-4 w-4 text-[var(--gold-dark)]" />
                      <div>
                        <p className="text-xs font-bold text-[var(--ink)]">ملف الصوت الافتراضي للمتجر (يظهر للجميع)</p>
                        <p className="text-[11px] text-[var(--ink-soft)]">
                          {settings.storeAudioUrl
                            ? `الملف الحالي: ${settings.storeAudioName || 'صوت المتجر'}`
                            : 'لم يُرفع ملف صوتي عام بعد — يُرفع تلقائياً إلى حاوية malahfa-media عند ربط السحابة.'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={storeAudioInputRef}
                        type="file"
                        accept="audio/*"
                        onChange={handleUploadStoreAudio}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => storeAudioInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-3.5 py-1.5 text-xs font-bold text-[var(--sand-card)] cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>رفع ملف صوتي</span>
                      </button>
                      {settings.storeAudioUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            patchSettings({ storeAudioUrl: undefined, storeAudioName: undefined })
                          }
                          className="rounded-full border border-[var(--sand-border)] bg-white px-3 py-1.5 text-xs font-medium text-red-700 cursor-pointer"
                        >
                          إزالة
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Dynamic Quantity Pricing & Hidden Discount Manager */}
              <div className="rounded-[18px] border border-[var(--sand-border)] bg-white p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-[var(--ink)]">باقات الكميات والتسعير</h3>
                  <p className="text-xs text-[var(--ink-soft)]">
                    تُحسب الباقات تلقائياً وتُعرض للزبونة بمبلغ «ناقص X درهم» فقط (تُخفى نسب % تماماً عن الزبونات).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-[14px] bg-[var(--sand-bg)] p-3 space-y-2">
                    <p className="text-xs font-bold text-[var(--ink)]">الباقة الأولى (عادي)</p>
                    <div>
                      <label htmlFor="t1-qty" className="block text-[11px] text-[var(--ink-soft)] mb-0.5">
                        الكمية (بياسة)
                      </label>
                      <input
                        id="t1-qty"
                        type="number"
                        min={1}
                        max={20}
                        value={settings.pricingConfig.tier1Qty}
                        onChange={(e) =>
                          patchSettings({
                            pricingConfig: {
                              ...settings.pricingConfig,
                              tier1Qty: Math.max(1, Number(e.target.value) || 1),
                            },
                          })
                        }
                        className="w-full rounded-[10px] border border-[var(--sand-border)] bg-white px-2.5 py-1.5 text-sm font-bold tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="rounded-[14px] bg-[var(--sand-bg)] p-3 space-y-2">
                    <p className="text-xs font-bold text-[var(--ink)]">الباقة الثانية</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="t2-qty" className="block text-[11px] text-[var(--ink-soft)] mb-0.5">
                          الكمية
                        </label>
                        <input
                          id="t2-qty"
                          type="number"
                          min={2}
                          max={50}
                          value={settings.pricingConfig.tier2Qty}
                          onChange={(e) =>
                            patchSettings({
                              pricingConfig: {
                                ...settings.pricingConfig,
                                tier2Qty: Math.max(2, Number(e.target.value) || 5),
                              },
                            })
                          }
                          className="w-full rounded-[10px] border border-[var(--sand-border)] bg-white px-2.5 py-1.5 text-sm font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="t2-disc" className="block text-[11px] text-[var(--ink-soft)] mb-0.5">
                          نسبة التوفير الخفية %
                        </label>
                        <input
                          id="t2-disc"
                          type="number"
                          min={0}
                          max={50}
                          step={0.5}
                          value={settings.pricingConfig.tier2HiddenDiscountPct}
                          onChange={(e) =>
                            patchSettings({
                              pricingConfig: {
                                ...settings.pricingConfig,
                                tier2HiddenDiscountPct: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                              },
                            })
                          }
                          className="w-full rounded-[10px] border border-[var(--sand-border)] bg-white px-2.5 py-1.5 text-sm font-bold tabular-nums"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[14px] bg-[var(--sand-bg)] p-3 space-y-2">
                    <p className="text-xs font-bold text-[var(--ink)]">الباقة الثالثة (الجملة)</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="t3-qty" className="block text-[11px] text-[var(--ink-soft)] mb-0.5">
                          الكمية
                        </label>
                        <input
                          id="t3-qty"
                          type="number"
                          min={3}
                          max={100}
                          value={settings.pricingConfig.tier3Qty}
                          onChange={(e) =>
                            patchSettings({
                              pricingConfig: {
                                ...settings.pricingConfig,
                                tier3Qty: Math.max(3, Number(e.target.value) || 10),
                              },
                            })
                          }
                          className="w-full rounded-[10px] border border-[var(--sand-border)] bg-white px-2.5 py-1.5 text-sm font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="t3-disc" className="block text-[11px] text-[var(--ink-soft)] mb-0.5">
                          نسبة التوفير الخفية %
                        </label>
                        <input
                          id="t3-disc"
                          type="number"
                          min={0}
                          max={50}
                          step={0.5}
                          value={settings.pricingConfig.tier3HiddenDiscountPct}
                          onChange={(e) =>
                            patchSettings({
                              pricingConfig: {
                                ...settings.pricingConfig,
                                tier3HiddenDiscountPct: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                              },
                            })
                          }
                          className="w-full rounded-[10px] border border-[var(--sand-border)] bg-white px-2.5 py-1.5 text-sm font-bold tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: GOOGLE ADSENSE & POLICY PAGES */}
          {tab === 'ads-policies' && (
            <div className="space-y-6">
              <div className="space-y-4 rounded-[18px] border border-[var(--sand-border)] bg-white p-4">
                <h3 className="text-sm font-bold text-[var(--ink)]">إعلانات Google AdSense</h3>
                <label className="flex items-center justify-between rounded-[12px] border border-[var(--sand-border)] bg-[var(--sand-bg)] px-4 py-2.5 cursor-pointer">
                  <span className="text-xs sm:text-sm font-bold text-[var(--ink)]">تفعيل إعلانات Google AdSense</span>
                  <input
                    type="checkbox"
                    checked={settings.adsense.enabled}
                    onChange={(e) =>
                      patchSettings({ adsense: { ...settings.adsense, enabled: e.target.checked } })
                    }
                    className="h-5 w-5 accent-[var(--gold-dark)]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="ad-pub" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
                      Publisher ID
                    </label>
                    <input
                      id="ad-pub"
                      type="text"
                      dir="ltr"
                      value={settings.adsense.publisherId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAdError(
                          isValidAdSensePublisherId(val)
                            ? null
                            : 'يجب أن يبدأ بـ ca-pub- متبوعاً بأرقام.',
                        );
                        patchSettings({ adsense: { ...settings.adsense, publisherId: val } });
                      }}
                      placeholder="ca-pub-1234567890123456"
                      className="w-full rounded-[12px] border border-[var(--sand-border)] bg-[var(--sand-bg)] px-3 py-2 text-xs text-left"
                    />
                    {adError && <p className="mt-1 text-[11px] font-medium text-red-700">{adError}</p>}
                  </div>
                  <div>
                    <label htmlFor="ad-below" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
                      Below Wardrobe Slot ID
                    </label>
                    <input
                      id="ad-below"
                      type="text"
                      dir="ltr"
                      value={settings.adsense.belowWardrobeSlotId}
                      onChange={(e) =>
                        patchSettings({
                          adsense: { ...settings.adsense, belowWardrobeSlotId: e.target.value },
                        })
                      }
                      placeholder="1234567890"
                      className="w-full rounded-[12px] border border-[var(--sand-border)] bg-[var(--sand-bg)] px-3 py-2 text-xs text-left"
                    />
                  </div>
                  <div>
                    <label htmlFor="ad-side" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
                      Desktop Sidebar Slot ID
                    </label>
                    <input
                      id="ad-side"
                      type="text"
                      dir="ltr"
                      value={settings.adsense.desktopSidebarSlotId}
                      onChange={(e) =>
                        patchSettings({
                          adsense: { ...settings.adsense, desktopSidebarSlotId: e.target.value },
                        })
                      }
                      placeholder="0987654321"
                      className="w-full rounded-[12px] border border-[var(--sand-border)] bg-[var(--sand-bg)] px-3 py-2 text-xs text-left"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4 rounded-[18px] border border-[var(--sand-border)] bg-white p-4">
                <h3 className="text-sm font-bold text-[var(--ink)]">الصفحات القانونية والتعريفية</h3>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { key: 'about', label: 'من نحن' },
                      { key: 'privacy', label: 'سياسة الخصوصية' },
                      { key: 'terms', label: 'شروط الاستخدام' },
                      { key: 'contact', label: 'اتصل بنا' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setPolicyTab(p.key)}
                      className={`rounded-full px-4 py-1.5 text-xs font-bold border cursor-pointer ${
                        policyTab === p.key
                          ? 'border-[var(--gold-dark)] bg-[var(--gold)]/20 text-[var(--ink)]'
                          : 'border-[var(--sand-border)] bg-[var(--sand-bg)] text-[var(--ink-soft)]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-3">
                  <div>
                    <label htmlFor="pol-title" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
                      عنوان الصفحة
                    </label>
                    <input
                      id="pol-title"
                      type="text"
                      value={settings.policies[policyTab].title}
                      onChange={(e) =>
                        patchSettings({
                          policies: {
                            ...settings.policies,
                            [policyTab]: { ...settings.policies[policyTab], title: e.target.value },
                          },
                        })
                      }
                      className="w-full rounded-[12px] border border-[var(--sand-border)] bg-[var(--sand-bg)] px-3.5 py-2 text-sm font-bold text-[var(--ink)]"
                    />
                  </div>

                  <div>
                    <label htmlFor="pol-body" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
                      محتوى الصفحة
                    </label>
                    <textarea
                      id="pol-body"
                      rows={6}
                      value={settings.policies[policyTab].content}
                      onChange={(e) =>
                        patchSettings({
                          policies: {
                            ...settings.policies,
                            [policyTab]: { ...settings.policies[policyTab], content: e.target.value },
                          },
                        })
                      }
                      className="w-full rounded-[12px] border border-[var(--sand-border)] bg-[var(--sand-bg)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink)]"
                    />
                  </div>

                  {policyTab === 'contact' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="pol-email" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
                          البريد الإلكتروني للتواصل
                        </label>
                        <input
                          id="pol-email"
                          type="email"
                          dir="ltr"
                          value={settings.policies.contact.email}
                          onChange={(e) =>
                            patchSettings({
                              policies: {
                                ...settings.policies,
                                contact: { ...settings.policies.contact, email: e.target.value },
                              },
                            })
                          }
                          className="w-full rounded-[12px] border border-[var(--sand-border)] bg-[var(--sand-bg)] px-3.5 py-2 text-sm text-left"
                        />
                      </div>
                      <div>
                        <label htmlFor="pol-city" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
                          المدينة / العنوان
                        </label>
                        <input
                          id="pol-city"
                          type="text"
                          value={settings.policies.contact.city}
                          onChange={(e) =>
                            patchSettings({
                              policies: {
                                ...settings.policies,
                                contact: { ...settings.policies.contact, city: e.target.value },
                              },
                            })
                          }
                          className="w-full rounded-[12px] border border-[var(--sand-border)] bg-[var(--sand-bg)] px-3.5 py-2 text-sm"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: SUPABASE CLOUD SYNC, SQL HELPER, SECURITY & BACKUP */}
          {tab === 'security' && (
            <div className="space-y-6">
              {/* Cloud Status & Sync Card */}
              <div
                data-testid="supabase-cloud-panel"
                className="space-y-4 rounded-[18px] border border-[var(--sand-border)] bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Database className="h-4.5 w-4.5 text-[var(--gold-dark)]" />
                    <div>
                      <h3 className="text-sm font-bold text-[var(--ink)]">
                        المزامنة السحابية الفورية (Supabase)
                      </h3>
                      <p className="text-[11px] text-[var(--ink-soft)]">
                        مزامنة الملاحف، الصور (4 وضعيات + الشعار + الخلفية)، الواجهة، AdSense، والصفحات لحظياً عبر جميع الأجهزة.
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      cloudStatus === 'connected'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : cloudStatus === 'connecting'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : cloudStatus === 'error'
                            ? 'bg-red-50 text-red-800 border border-red-200'
                            : 'bg-[var(--sand-bg)] text-[var(--ink-soft)] border border-[var(--sand-border)]'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        cloudStatus === 'connected'
                          ? 'bg-emerald-500'
                          : cloudStatus === 'connecting'
                            ? 'bg-amber-500 animate-pulse'
                            : cloudStatus === 'error'
                              ? 'bg-red-500'
                              : 'bg-stone-400'
                      }`}
                    />
                    {cloudStatus === 'connected'
                      ? 'متصل بالسحابة'
                      : cloudStatus === 'connecting'
                        ? 'جارٍ الاتصال...'
                        : cloudStatus === 'error'
                          ? 'تنبيه في الاتصال السحابي'
                          : 'الوضع المحلي (IndexedDB)'}
                  </span>
                </div>

                <form onSubmit={handleSaveCloudCredentials} noValidate className="space-y-3 rounded-[14px] bg-[var(--sand-bg)] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[var(--ink)]">
                      إعدادات المشروع (VITE_SUPABASE_URL &amp; VITE_SUPABASE_ANON_KEY)
                    </p>
                    <span className="text-[11px] text-[var(--ink-soft)]">
                      المصدر الحالي:{' '}
                      {getSupabaseConfig().source === 'runtime'
                        ? 'إعداد مخصص في المتصفح'
                        : getSupabaseConfig().source === 'env'
                          ? 'متغيرات البيئة (.env)'
                          : 'إعداد السحابة الافتراضي المدمج'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="supa-url" className="block text-[11px] font-bold text-[var(--ink-soft)] mb-1">
                        Supabase Project URL
                      </label>
                      <input
                        id="supa-url"
                        type="text"
                        inputMode="url"
                        dir="ltr"
                        value={supaUrlInput}
                        onChange={(e) => setSupaUrlInput(e.target.value)}
                        placeholder={DEFAULT_SUPABASE_URL}
                        className="w-full rounded-[10px] border border-[var(--sand-border)] bg-white px-3 py-2 text-xs text-left focus:border-[var(--gold-dark)] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="supa-key" className="block text-[11px] font-bold text-[var(--ink-soft)] mb-1">
                        Supabase Anon Public Key
                      </label>
                      <input
                        id="supa-key"
                        type="text"
                        dir="ltr"
                        value={supaKeyInput}
                        onChange={(e) => setSupaKeyInput(e.target.value)}
                        placeholder="eyJhbGciOi... أو sb_publishable_..."
                        className="w-full rounded-[10px] border border-[var(--sand-border)] bg-white px-3 py-2 text-xs text-left focus:border-[var(--gold-dark)] focus:outline-none"
                      />
                    </div>
                  </div>

                  {supaTestNote && (
                    <p
                      data-testid="supabase-test-note"
                      className="rounded-[10px] border border-[var(--sand-border)] bg-white px-3 py-2 text-xs font-medium text-[var(--ink)]"
                    >
                      {supaTestNote}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      disabled={supaBusy}
                      data-testid="save-supabase-config-btn"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-4 py-2 text-xs font-bold text-[var(--sand-card)] disabled:opacity-60 cursor-pointer"
                    >
                      <Cloud className="h-3.5 w-3.5" />
                      <span>حفظ وربط السحابة</span>
                    </button>
                    <button
                      type="button"
                      disabled={supaBusy}
                      onClick={() => void handleTestCloudConnection()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sand-border)] bg-white px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:bg-[var(--sand-muted)] cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${supaBusy ? 'animate-spin' : ''}`} />
                      <span>اختبار الاتصال</span>
                    </button>
                    {onSyncAllToCloud && isSupabaseConfigured() && (
                      <button
                        type="button"
                        disabled={supaBusy}
                        onClick={async () => {
                          setSupaBusy(true);
                          try {
                            await onSyncAllToCloud();
                          } finally {
                            setSupaBusy(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold)] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>رفع الكتالوج الحالي للسحابة</span>
                      </button>
                    )}
                    {getSupabaseConfig().source === 'runtime' && (
                      <button
                        type="button"
                        onClick={() => {
                          clearRuntimeSupabaseConfig();
                          const fallbackCfg = getSupabaseConfig();
                          setSupaUrlInput(fallbackCfg.url);
                          setSupaKeyInput(fallbackCfg.anonKey);
                          setSupaTestNote('تمت استعادة إعدادات السحابة الافتراضية المدمجة.');
                          onCloudConfigChanged?.(true);
                          onNotify('تمت استعادة الإعدادات الافتراضية للسحابة');
                        }}
                        className="rounded-full border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 cursor-pointer"
                      >
                        استعادة الإعداد الافتراضي
                      </button>
                    )}
                  </div>
                </form>

                {/* 1-Click SQL Setup Helper */}
                <div className="space-y-2.5 rounded-[14px] border border-[var(--gold)]/45 bg-[#FAF6EE] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[var(--ink)]">
                        إعداد قاعدة البيانات والحاوية بنقرة واحدة (PostgreSQL + RLS + Realtime)
                      </p>
                      <p className="text-[11px] text-[var(--ink-soft)]">
                        ينشئ جدول <span dir="ltr">malahfas</span> و<span dir="ltr">site_config</span> وحاوية <span dir="ltr">malahfa-media</span> مع سياسات الأمان والبث المباشر.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="copy-supabase-sql-btn"
                      onClick={() => void handleCopySql()}
                      className="inline-flex flex-1 min-w-[230px] items-center justify-center gap-2 rounded-[12px] border border-[var(--ink)]/25 bg-white px-4 py-2.5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--sand-muted)] cursor-pointer"
                    >
                      {sqlCopied ? (
                        <Check className="h-4 w-4 text-[#5D7A41] shrink-0" />
                      ) : (
                        <Copy className="h-4 w-4 text-[var(--gold-dark)] shrink-0" />
                      )}
                      <span>📋 نسخ كود إنشاء جداول Supabase (SQL)</span>
                    </button>
                    <button
                      type="button"
                      data-testid="toggle-supabase-sql-preview"
                      onClick={() => setShowSqlPreview((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-[12px] border border-[var(--sand-border)] bg-white px-3.5 py-2.5 text-xs font-bold text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      {showSqlPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      <span>{showSqlPreview ? 'إخفاء SQL' : 'معاينة SQL'}</span>
                    </button>
                  </div>

                  {showSqlPreview && (
                    <pre
                      dir="ltr"
                      data-testid="supabase-sql-preview-box"
                      className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-[12px] border border-[var(--sand-border)] bg-white p-3 text-left font-mono text-[11px] leading-relaxed text-[var(--ink)] select-all"
                    >
                      {SUPABASE_SETUP_SQL}
                    </pre>
                  )}
                </div>
              </div>

              <form
                onSubmit={handleUpdateSupabasePassword}
                className="space-y-3 rounded-[18px] border border-[var(--sand-border)] bg-white p-4"
              >
                <h3 className="text-sm font-bold text-[var(--ink)]">
                  تحديث كلمة مرور حساب الإدارة (Supabase Auth)
                </h3>
                <p className="text-xs text-[var(--ink-soft)]">
                  يحدّث كلمة مرور حساب <span dir="ltr">daanon77@gmail.com</span> مباشرة في خوادم Supabase Auth عبر جلسة الدخول الموحدة.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="password"
                    dir="ltr"
                    value={nextPassword}
                    onChange={(e) => setNextPassword(e.target.value)}
                    placeholder="كلمة المرور الجديدة (6 أحرف فأكثر)"
                    aria-label="كلمة المرور الجديدة"
                    className="rounded-[12px] border border-[var(--sand-border)] bg-[var(--sand-bg)] px-3.5 py-2 text-sm text-left focus:border-[var(--gold-dark)] focus:outline-none"
                  />
                  <input
                    type="password"
                    dir="ltr"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="تأكيد كلمة المرور الجديدة"
                    aria-label="تأكيد كلمة المرور الجديدة"
                    className="rounded-[12px] border border-[var(--sand-border)] bg-[var(--sand-bg)] px-3.5 py-2 text-sm text-left focus:border-[var(--gold-dark)] focus:outline-none"
                  />
                </div>
                {passwordError && <p className="text-xs font-bold text-red-700">{passwordError}</p>}
                <button
                  type="submit"
                  disabled={passwordSaving}
                  className="rounded-full bg-[var(--ink)] px-5 py-2 text-xs font-bold text-[var(--sand-card)] disabled:opacity-60 cursor-pointer"
                >
                  {passwordSaving ? 'جارٍ التحديث...' : 'حفظ كلمة المرور الجديدة'}
                </button>
              </form>

              <div className="space-y-3 rounded-[18px] border border-[var(--sand-border)] bg-white p-4">
                <h3 className="text-sm font-bold text-[var(--ink)]">النسخ الاحتياطي والاستعادة (JSON)</h3>
                <p className="text-xs text-[var(--ink-soft)]">
                  صدّري جميع إعدادات المتجر والملاحف وصورها المرفوعة في ملف واحد للاحتفاظ بها أو نقلها.
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold)] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    <span>تصدير نسخة احتياطية JSON</span>
                  </button>
                  <input
                    ref={importInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ink)] px-4 py-2 text-xs font-bold text-[var(--ink)] hover:bg-[var(--sand-muted)] cursor-pointer"
                  >
                    <Upload className="h-4 w-4" />
                    <span>استيراد نسخة احتياطية</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 rounded-[18px] border border-red-200/80 bg-red-50/40 p-4">
                <h3 className="text-sm font-bold text-red-900">استعادة المجموعة الافتراضية</h3>
                <p className="text-xs text-red-800/80">
                  يعيد الخزانة إلى المجموعة الأصلية وإعدادات المتجر الافتراضية.
                </p>
                {confirmRestore ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="confirm-restore-defaults-btn"
                      onClick={() => {
                        onRestoreDefaults();
                        setConfirmRestore(false);
                      }}
                      className="rounded-full bg-red-700 px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      نعم، استعادة الكل
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRestore(false)}
                      className="rounded-full bg-white px-4 py-1.5 text-xs font-medium text-[var(--ink)] border border-[var(--sand-border)] cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="restore-defaults-btn"
                    onClick={() => setConfirmRestore(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-white px-4 py-2 text-xs font-bold text-red-800 hover:bg-red-50 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>استعادة الإعدادات والمجموعة الأصلية</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
