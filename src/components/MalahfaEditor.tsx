import { useCallback, useMemo, useRef, useState } from 'react';
import Cropper, { type Area } from 'react-easy-crop';
import {
  ArrowRight,
  Check,
  Copy,
  Crop as CropIcon,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { FABRIC_SUBTYPES } from '../data/seedMalahfas';
import {
  clearMalahfaRenderCache,
  composeStripFromCropArea,
  compressUploadedImage,
  generateDerivedViewsFromPhoto,
  getMalahfaImageUrl,
  REFERENCE_MALAHFA_PHOTOS,
} from '../services/fabricRenderer';
import { autoExtractFabricCrop, type PixelBoundingBox } from '../services/smartCrop';
import type {
  Malahfa,
  MalahfaImages,
  MalahfaView,
  PricingEngineConfig,
  ShelfCategory,
} from '../types';
import {
  calculatePricingTiers,
  DEFAULT_PRICING_CONFIG,
  formatDirhams,
  formatSavingsLabel,
} from '../utils/pricing';
import {
  buildSingleViewPrompt,
  UNIFIED_GOOGLE_FLOW_AGENT_PROMPT,
} from '../utils/prompts';
import { validateMalahfaForm } from '../utils/validation';

interface MalahfaEditorProps {
  initial: Malahfa | null;
  categories: ShelfCategory[];
  pricingConfig?: PricingEngineConfig;
  nextOrderForShelf: (shelfId: string) => number;
  onCancel: () => void;
  onSave: (malahfa: Malahfa) => Promise<boolean | void> | boolean | void;
  onNotify: (text: string, tone?: 'gold' | 'ink' | 'error') => void;
}

const VIEW_SLOTS: Array<{ key: MalahfaView; label: string; hint: string }> = [
  { key: 'strip', label: 'في الخزانة', hint: 'شريط عمودي ضيق (1:3)' },
  { key: 'unfolded', label: 'مفرود', hint: 'معروض على القضيب (4:5)' },
  { key: 'folded', label: 'مطوي', hint: 'مطوي بشكل مرتب (4:5)' },
  { key: 'wrapped', label: 'ملفوف', hint: 'منسدل وملفوف (4:5)' },
];

export function MalahfaEditor({
  initial,
  categories,
  pricingConfig = DEFAULT_PRICING_CONFIG,
  nextOrderForShelf,
  onCancel,
  onSave,
  onNotify,
}: MalahfaEditorProps) {
  const rodCategories = useMemo(
    () => categories.filter((c) => c.isRod).sort((a, b) => a.order - b.order),
    [categories],
  );
  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.order - b.order),
    [categories],
  );

  const defaultShelf = initial?.shelfId || rodCategories[0]?.id || sortedCategories[0]?.id || 'gaz';

  const [name, setName] = useState(initial?.name ?? '');
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? defaultShelf);
  const [shelfId, setShelfId] = useState(defaultShelf);
  const [extraTags, setExtraTags] = useState<string[]>(initial?.tags ?? []);
  const [fabricSubtype, setFabricSubtype] = useState(initial?.fabricSubtype ?? FABRIC_SUBTYPES[0]);
  const [lengthMeters, setLengthMeters] = useState(initial?.lengthMeters ?? '4.5');
  const [unitPrice, setUnitPrice] = useState(String(initial?.unitPrice ?? 350));
  const [description, setDescription] = useState(
    initial?.description ?? 'نسيج قطني بارد وخفيف، جودة عالية، ملمس ناعم وألوان ثابتة.',
  );
  const [swatchColor, setSwatchColor] = useState(initial?.swatchColor ?? '#EAE6DF');
  const [images, setImages] = useState<MalahfaImages>({ ...(initial?.images ?? {}) });

  // Interactive react-easy-crop state for the closet strip
  const [cropSource, setCropSource] = useState<string>(
    initial?.images?.strip || initial?.images?.unfolded || REFERENCE_MALAHFA_PHOTOS.strip,
  );
  const [crop, setCrop] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [cropZoom, setCropZoom] = useState<number>(initial?.stripCrop?.zoom ?? 1.2);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<PixelBoundingBox | null>(
    initial?.stripCrop?.croppedAreaPixels ?? null,
  );
  const [chromaTolerance, setChromaTolerance] = useState<number>(
    initial?.stripCrop?.chromaTolerance ?? 24,
  );
  const [showInteractiveCropper, setShowInteractiveCropper] = useState<boolean>(false);

  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showFlowPromptPreview, setShowFlowPromptPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const singlePhotoInputRef = useRef<HTMLInputElement | null>(null);

  const previewTiers = useMemo(() => {
    const n = Number(unitPrice);
    return calculatePricingTiers(Number.isFinite(n) && n > 0 ? n : 0, pricingConfig);
  }, [unitPrice, pricingConfig]);

  const handleCopy = async (key: string, text: string, label: string, exactToast?: string) => {
    let copiedOk = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copiedOk = true;
      }
    } catch {
      copiedOk = false;
    }

    if (!copiedOk) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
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
      setCopiedKey(key);
      onNotify(exactToast ?? `تم نسخ ${label}`, 'gold');
      setTimeout(() => setCopiedKey(null), 1800);
    } else {
      onNotify('تعذر النسخ التلقائي من المتصفح', 'error');
    }
  };

  const handleSinglePhotoAutoGenerate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProcessing(true);
    setError(null);
    try {
      const compressed = await compressUploadedImage(file, 1100);
      setCropSource(compressed);
      const derived = await generateDerivedViewsFromPhoto(compressed, chromaTolerance);
      setImages(derived.images);
      setCroppedAreaPixels(derived.bbox);
      onNotify('تم استخراج الشريط العمودي وتعبئة الوضعيات الأربع من صورتكِ بنجاح');
    } catch {
      setError('تعذر معالجة الصورة المرفوعة. جرّبي صورة بصيغة JPG أو PNG أو WebP.');
    } finally {
      setProcessing(false);
    }
  };

  const handleSlotUpload = async (view: MalahfaView, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProcessing(true);
    setError(null);
    try {
      const compressed = await compressUploadedImage(file, view === 'strip' ? 960 : 1100);
      if (view === 'strip') {
        setCropSource(compressed);
        const { dataUrl, bbox } = await autoExtractFabricCrop(compressed, {
          tolerance: chromaTolerance,
        });
        setImages((prev) => ({ ...prev, strip: dataUrl }));
        setCroppedAreaPixels(bbox);
        setShowInteractiveCropper(true);
      } else {
        setImages((prev) => ({ ...prev, [view]: compressed }));
      }
      onNotify(`تم رفع صورة وضعية «${VIEW_SLOTS.find((s) => s.key === view)?.label ?? ''}»`);
    } catch {
      setError('تعذر قراءة الصورة المختارة.');
    } finally {
      setProcessing(false);
    }
  };

  const handleRunSmartAutoCrop = async (nextTolerance = chromaTolerance) => {
    const src = cropSource || images.unfolded || images.strip;
    if (!src) return;
    setProcessing(true);
    try {
      const { dataUrl, bbox } = await autoExtractFabricCrop(src, {
        tolerance: nextTolerance,
      });
      setImages((prev) => ({ ...prev, strip: dataUrl }));
      setCroppedAreaPixels(bbox);
      onNotify('تم قص حواف الخلفية تلقائياً وإبراز النسيج');
    } catch {
      onNotify('تعذر القص التلقائي لهذه الصورة', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const onCropComplete = useCallback((_: Area, areaPixels: Area) => {
    setCroppedAreaPixels({
      x: Math.round(areaPixels.x),
      y: Math.round(areaPixels.y),
      width: Math.round(areaPixels.width),
      height: Math.round(areaPixels.height),
    });
  }, []);

  const handleApplyInteractiveCrop = async () => {
    if (!cropSource || !croppedAreaPixels) return;
    setProcessing(true);
    try {
      const stripDataUrl = await composeStripFromCropArea(cropSource, croppedAreaPixels);
      setImages((prev) => ({ ...prev, strip: stripDataUrl }));
      onNotify('تم تطبيق القص اليدوي على شريط الخزانة بنجاح');
    } catch {
      onNotify('تعذر تطبيق القص اليدوي', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleImportSamplePhotos = async () => {
    setProcessing(true);
    try {
      setCropSource(REFERENCE_MALAHFA_PHOTOS.strip);
      const { dataUrl, bbox } = await autoExtractFabricCrop(REFERENCE_MALAHFA_PHOTOS.strip, {
        tolerance: chromaTolerance,
      });
      setImages({
        strip: dataUrl,
        unfolded: REFERENCE_MALAHFA_PHOTOS.unfolded,
        folded: REFERENCE_MALAHFA_PHOTOS.folded,
        wrapped: REFERENCE_MALAHFA_PHOTOS.wrapped,
      });
      setCroppedAreaPixels(bbox);
      onNotify('تم استيراد صور الاستوديو الاختبارية الأربع وتنظيف شريط الخزانة', 'gold');
    } catch {
      setImages({ ...REFERENCE_MALAHFA_PHOTOS });
    } finally {
      setProcessing(false);
    }
  };

  const toggleExtraTag = (id: string) => {
    setExtraTags((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateMalahfaForm({
      name,
      categoryId,
      shelfId,
      fabricSubtype,
      lengthMeters,
      description,
      unitPrice,
    });
    if (validationErr) {
      setError(validationErr);
      return;
    }

    const now = Date.now();
    const id = initial?.id ?? `custom-${now}`;
    if (initial) {
      clearMalahfaRenderCache(initial.id);
    }

    const saved: Malahfa = {
      id,
      name: name.trim(),
      categoryId,
      shelfId,
      tags: extraTags.filter((t) => t !== categoryId && t !== shelfId),
      order: initial
        ? initial.shelfId === shelfId
          ? initial.order
          : nextOrderForShelf(shelfId)
        : nextOrderForShelf(shelfId),
      fabricSubtype: fabricSubtype.trim(),
      lengthMeters: String(Number(lengthMeters)),
      description: description.trim(),
      unitPrice: Math.round(Number(unitPrice)),
      images,
      stripCrop: {
        focusX: initial?.stripCrop?.focusX ?? 50,
        zoom: cropZoom,
        croppedAreaPixels: croppedAreaPixels ?? undefined,
        chromaTolerance,
      },
      swatchColor,
      featured: initial?.featured,
      createdAt: initial?.createdAt ?? now,
      updatedAt: now,
    };

    setError(null);
    setSaving(true);
    try {
      const ok = await onSave(saved);
      if (ok === false) {
        setError('تعذر رفع الصور أو حفظ الملحفة في السحابة — راجعي رسالة التنبيه وأعيدي المحاولة.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر رفع الصور إلى السحابة.');
    } finally {
      setSaving(false);
    }
  };

  const previewRecord: Malahfa = {
    id: initial?.id ?? 'preview-draft',
    name: name || 'ملحفة جديدة',
    categoryId,
    shelfId,
    order: 0,
    fabricSubtype,
    lengthMeters,
    description,
    unitPrice: Number(unitPrice) || 350,
    images,
    stripCrop: {
      focusX: initial?.stripCrop?.focusX ?? 50,
      zoom: cropZoom,
      chromaTolerance,
    },
    swatchColor,
    createdAt: 0,
    updatedAt: initial?.updatedAt ?? 0,
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="flex items-center justify-between gap-3 border-b border-[var(--sand-border)] pb-3">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة للمخزون</span>
        </button>
        <h3 className="font-display text-xl font-bold text-[var(--ink)]">
          {initial ? 'تعديل الملحفة' : 'إضافة ملحفة جديدة'}
        </h3>
      </div>

      {error && (
        <p role="alert" className="rounded-[12px] border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700">
          {error}
        </p>
      )}

      {/* Core fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="sm:col-span-2">
          <label htmlFor="m-name" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
            اسم الملحفة
          </label>
          <input
            id="m-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="مثال: ملحفة شاش أبيض أصيل"
            className="w-full rounded-[12px] border border-[var(--sand-border)] bg-white px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--gold-dark)] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="m-subtype" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
            نوع القماش
          </label>
          <input
            id="m-subtype"
            type="text"
            list="fabric-subtypes-list"
            value={fabricSubtype}
            onChange={(e) => setFabricSubtype(e.target.value)}
            className="w-full rounded-[12px] border border-[var(--sand-border)] bg-white px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--gold-dark)] focus:outline-none"
          />
          <datalist id="fabric-subtypes-list">
            {FABRIC_SUBTYPES.map((st) => (
              <option key={st} value={st} />
            ))}
          </datalist>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="m-price" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
              السعر (درهم)
            </label>
            <input
              id="m-price"
              type="number"
              min={1}
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              className="w-full rounded-[12px] border border-[var(--sand-border)] bg-white px-3 py-2.5 text-sm text-[var(--ink)] tabular-nums focus:border-[var(--gold-dark)] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="m-length" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
              الطول (متر)
            </label>
            <input
              id="m-length"
              type="number"
              step="0.5"
              min={1}
              value={lengthMeters}
              onChange={(e) => setLengthMeters(e.target.value)}
              className="w-full rounded-[12px] border border-[var(--sand-border)] bg-white px-3 py-2.5 text-sm text-[var(--ink)] tabular-nums focus:border-[var(--gold-dark)] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="m-shelf" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
            الرف داخل الخزانة
          </label>
          <select
            id="m-shelf"
            value={shelfId}
            onChange={(e) => {
              setShelfId(e.target.value);
              setCategoryId(e.target.value);
            }}
            className="w-full rounded-[12px] border border-[var(--sand-border)] bg-white px-3 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--gold-dark)] focus:outline-none"
          >
            {(rodCategories.length > 0 ? rodCategories : sortedCategories).map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="m-swatch" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
            لون الخلفية السريعة
          </label>
          <div className="flex items-center gap-2.5 rounded-[12px] border border-[var(--sand-border)] bg-white px-3 py-1.5">
            <input
              id="m-swatch"
              type="color"
              value={swatchColor}
              onChange={(e) => setSwatchColor(e.target.value)}
              className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            <span dir="ltr" className="text-xs font-medium text-[var(--ink-soft)]">
              {swatchColor.toUpperCase()}
            </span>
          </div>
        </div>

        {sortedCategories.filter((c) => c.id !== shelfId).length > 0 && (
          <div className="sm:col-span-2">
            <p className="text-xs font-bold text-[var(--ink-soft)] mb-1.5">
              إظهار أيضاً ضمن التصنيفات:
            </p>
            <div className="flex flex-wrap gap-2">
              {sortedCategories
                .filter((c) => c.id !== shelfId)
                .map((cat) => {
                  const checked = extraTags.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleExtraTag(cat.id)}
                      className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                        checked
                          ? 'border-[var(--gold-dark)] bg-[var(--gold)]/20 text-[var(--ink)] font-bold'
                          : 'border-[var(--sand-border)] bg-white text-[var(--ink-soft)]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        <div className="sm:col-span-2">
          <label htmlFor="m-desc" className="block text-xs font-bold text-[var(--ink-soft)] mb-1">
            وصف مختصر للقماش
          </label>
          <textarea
            id="m-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-[12px] border border-[var(--sand-border)] bg-white px-3.5 py-2 text-sm text-[var(--ink)] focus:border-[var(--gold-dark)] focus:outline-none"
          />
        </div>
      </div>

      {/* Automatic 3-Tier Preview (Dirhams only, zero %) */}
      <div className="rounded-[14px] border border-[var(--sand-border)] bg-[var(--sand-bg)] p-3">
        <p className="text-xs font-bold text-[var(--ink-soft)] mb-2">
          معاينة الأسعار التلقائية للكميات:
        </p>
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          {previewTiers.map((t) => (
            <div key={t.quantity} className="rounded-[10px] bg-white px-2 py-2 border border-[var(--sand-border)]">
              <div className="text-[var(--ink-soft)]">{t.label}</div>
              <div className="font-extrabold text-[var(--ink)] tabular-nums mt-0.5">
                {formatDirhams(t.finalTotal)}
              </div>
              {t.savings > 0 && (
                <div className="text-[10px] font-bold text-[#7A6C38] mt-0.5 tabular-nums">
                  {formatSavingsLabel(t.savings)}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 4-Position Photo Studio + Smart Auto-Crop + Interactive react-easy-crop */}
      <div className="space-y-3 rounded-[18px] border border-[var(--sand-border)] bg-[var(--sand-bg)]/80 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-[var(--ink)]">استوديو الصور والقص الذكي</h4>
            <p className="text-xs text-[var(--ink-soft)]">
              ارفعي صورة واحدة أو 4 صور حقيقية مع إزالة حواف الجدار تلقائياً.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="quick-import-test-photos"
              disabled={processing}
              onClick={handleImportSamplePhotos}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--gold-dark)]/40 bg-white px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:bg-[var(--sand-muted)] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--gold-dark)]" />
              <span>استيراد صور الاختبار</span>
            </button>
            <input
              ref={singlePhotoInputRef}
              type="file"
              accept="image/*"
              onChange={handleSinglePhotoAutoGenerate}
              className="hidden"
            />
            <button
              type="button"
              disabled={processing}
              onClick={() => singlePhotoInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105 disabled:opacity-60 cursor-pointer"
            >
              {processing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
              <span>رفع صورة واحدة وتجهيز الـ 4 وضعيات</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {VIEW_SLOTS.map((slot) => {
            const hasCustom = Boolean(images[slot.key]);
            const previewSrc = hasCustom
              ? images[slot.key]
              : getMalahfaImageUrl(previewRecord, slot.key);
            const isStripSlot = slot.key === 'strip';

            return (
              <div
                key={slot.key}
                className="flex flex-col rounded-[14px] border border-[var(--sand-border)] bg-white p-2"
              >
                <div
                  className={`relative h-32 w-full overflow-hidden rounded-[10px] flex items-center justify-center ${
                    isStripSlot ? 'bg-[#2C1D13]' : 'bg-[#F4EEE3]'
                  }`}
                >
                  {isStripSlot && (
                    <div
                      aria-hidden="true"
                      className="brass-rod pointer-events-none absolute top-1.5 inset-x-0 z-10 h-1.5"
                    />
                  )}
                  <div
                    className={`relative h-full ${
                      isStripSlot
                        ? 'w-12 mt-2.5 overflow-hidden shadow-md z-15'
                        : 'w-full flex items-center justify-center'
                    }`}
                  >
                    {previewSrc && (
                      <img
                        src={previewSrc}
                        alt={slot.label}
                        className={`h-full w-full ${
                          isStripSlot ? 'object-cover' : 'object-contain'
                        }`}
                        style={
                          isStripSlot && previewSrc.startsWith('/assets/')
                            ? {
                                objectPosition: `${initial?.stripCrop?.focusX ?? 50}% 75%`,
                                transform: 'scale(1.22)',
                                transformOrigin: `${initial?.stripCrop?.focusX ?? 50}% 85%`,
                              }
                            : { objectPosition: '50% 50%' }
                        }
                      />
                    )}
                    {isStripSlot && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 inset-x-0 h-2.5 bg-gradient-to-b from-black/42 via-white/14 to-transparent"
                      />
                    )}
                  </div>
                  {hasCustom && (
                    <button
                      type="button"
                      onClick={() => {
                        setImages((prev) => {
                          const next = { ...prev };
                          delete next[slot.key];
                          return next;
                        });
                      }}
                      aria-label={`حذف صورة ${slot.label}`}
                      className="absolute top-1.5 left-1.5 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white hover:bg-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <p className="mt-1.5 text-xs font-bold text-[var(--ink)] text-center">{slot.label}</p>
                <p className="text-[10px] text-[var(--ink-soft)] text-center">{slot.hint}</p>

                <div className="mt-2 flex items-center gap-1">
                  <label className="flex flex-1 items-center justify-center gap-1 rounded-full border border-[var(--sand-border)] bg-[var(--sand-bg)] py-1 text-[11px] font-medium text-[var(--ink)] hover:bg-[var(--sand-muted)] cursor-pointer">
                    <ImagePlus className="h-3 w-3" />
                    <span>رفع</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleSlotUpload(slot.key, e)}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    title={`نسخ برومبت وضعية ${slot.label}`}
                    aria-label={`نسخ برومبت وضعية ${slot.label}`}
                    onClick={() =>
                      handleCopy(
                        `single-${slot.key}`,
                        buildSingleViewPrompt(slot.key, { name, fabricSubtype, description }),
                        `برومبت وضعية «${slot.label}»`,
                      )
                    }
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--sand-border)] bg-white text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    {copiedKey === `single-${slot.key}` ? (
                      <Check className="h-3 w-3 text-[#5D7A41]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Interactive react-easy-crop & Smart Bounding-Box Scanner Controls */}
        <div
          data-testid="smart-crop-studio"
          className="rounded-[16px] border border-[var(--sand-border)] bg-white p-3.5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[var(--ink)]">
                أداة القص الذكي والتعديل اليدوي لشريط الخزانة
              </p>
              <p className="text-[11px] text-[var(--ink-soft)]">
                تزيل الجدار والفراغ العلوي تلقائياً أو تتيح ضبط الإطار باليد فوق القضيب المعدني.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="smart-auto-crop-btn"
                disabled={processing}
                onClick={() => void handleRunSmartAutoCrop()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-3.5 py-1.5 text-xs font-bold text-[var(--sand-card)] hover:opacity-90 cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>قص ذكي تلقائي</span>
              </button>
              <button
                type="button"
                data-testid="toggle-easy-crop-btn"
                onClick={() => setShowInteractiveCropper((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sand-border)] bg-[var(--sand-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--sand-muted)] cursor-pointer"
              >
                <CropIcon className="h-3.5 w-3.5" />
                <span>{showInteractiveCropper ? 'إخفاء أداة القص اليدوي' : 'فتح أداة القص اليدوي'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-[var(--ink)] mb-1">
                <label htmlFor="chroma-tolerance-slider">حساسية إزالة الخلفية (Chroma Cleanup)</label>
                <span dir="ltr" className="tabular-nums text-[var(--gold-dark)]">
                  {chromaTolerance}
                </span>
              </div>
              <input
                id="chroma-tolerance-slider"
                type="range"
                min={10}
                max={70}
                step={2}
                value={chromaTolerance}
                onChange={(e) => setChromaTolerance(Number(e.target.value))}
                className="w-full h-1.5 accent-[var(--gold-dark)] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-[var(--ink)] mb-1">
                <label htmlFor="easy-crop-zoom-slider">نسبة التقريب داخل الشريط</label>
                <span dir="ltr" className="tabular-nums text-[var(--gold-dark)]">
                  {cropZoom.toFixed(2)}×
                </span>
              </div>
              <input
                id="easy-crop-zoom-slider"
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={cropZoom}
                onChange={(e) => setCropZoom(Number(e.target.value))}
                className="w-full h-1.5 accent-[var(--gold-dark)] cursor-pointer"
              />
            </div>
          </div>

          {showInteractiveCropper && cropSource && (
            <div className="space-y-3 pt-1">
              <div className="relative h-64 w-full overflow-hidden rounded-[14px] bg-[#24170F]">
                <Cropper
                  image={cropSource}
                  crop={crop}
                  zoom={cropZoom}
                  aspect={170 / 460}
                  onCropChange={setCrop}
                  onZoomChange={setCropZoom}
                  onCropComplete={onCropComplete}
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  data-testid="apply-easy-crop-btn"
                  disabled={processing}
                  onClick={() => void handleApplyInteractiveCrop()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold)] px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:brightness-105 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>اعتماد القص في الخزانة</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Strict Google Flow Agent Prompt Copy Button + Preview Toggle */}
        <div className="pt-1 space-y-2">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <button
              type="button"
              data-testid="copy-flow-batch-prompt"
              onClick={() =>
                handleCopy(
                  'batch',
                  UNIFIED_GOOGLE_FLOW_AGENT_PROMPT,
                  'برومبت Google Flow Agent الصارم',
                  'تم نسخ البرومبت بنجاح',
                )
              }
              className="flex flex-1 items-center justify-center gap-2 rounded-[12px] border border-[var(--ink)]/25 bg-white px-4 py-2.5 text-xs font-bold text-[var(--ink)] transition-colors hover:bg-[var(--sand-muted)] cursor-pointer"
            >
              {copiedKey === 'batch' ? (
                <Check className="h-4 w-4 text-[#5D7A41] shrink-0" />
              ) : (
                <Copy className="h-4 w-4 text-[var(--gold-dark)] shrink-0" />
              )}
              <span>📋 نسخ برومبت Google Flow Agent الصارم</span>
            </button>

            <button
              type="button"
              data-testid="toggle-flow-prompt-preview"
              aria-expanded={showFlowPromptPreview}
              onClick={() => setShowFlowPromptPreview((v) => !v)}
              className="inline-flex items-center justify-center gap-1.5 rounded-[12px] border border-[var(--sand-border)] bg-white px-3.5 py-2.5 text-xs font-bold text-[var(--ink-soft)] hover:bg-[var(--sand-muted)] hover:text-[var(--ink)] cursor-pointer shrink-0"
            >
              {showFlowPromptPreview ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>إخفاء المعاينة</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>معاينة البرومبت</span>
                </>
              )}
            </button>
          </div>

          {showFlowPromptPreview && (
            <pre
              dir="ltr"
              data-testid="flow-prompt-preview-box"
              className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-[12px] border border-[var(--sand-border)] bg-white p-3 text-left font-mono text-[11px] leading-relaxed text-[var(--ink)] select-all"
            >
              {UNIFIED_GOOGLE_FLOW_AGENT_PROMPT}
            </pre>
          )}
        </div>
      </div>

      {/* Save / Cancel */}
      <div className="flex items-center justify-end gap-2.5 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] rounded-full border border-[var(--sand-border)] bg-white px-5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--sand-muted)] cursor-pointer"
        >
          إلغاء
        </button>
        <button
          type="submit"
          disabled={processing || saving}
          data-testid="save-malahfa-btn"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[var(--ink)] px-7 text-sm font-bold text-[var(--sand-card)] shadow-md hover:opacity-92 disabled:opacity-60 cursor-pointer"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>
            {saving
              ? 'جارٍ الرفع والحفظ في السحابة...'
              : initial
                ? 'حفظ التعديلات'
                : 'إضافة إلى الخزانة'}
          </span>
        </button>
      </div>
    </form>
  );
}
