import type { Malahfa, StoreBackupPayload, StoreSettings } from '../types';

export interface MalahfaFormValues {
  name: string;
  categoryId: string;
  shelfId: string;
  fabricSubtype: string;
  lengthMeters: string;
  description: string;
  unitPrice: string;
}

export function validateMalahfaForm(values: MalahfaFormValues): string | null {
  if (!values.name.trim() || values.name.trim().length < 2) {
    return 'يرجى إدخال اسم الملحفة (حرفان على الأقل).';
  }
  if (!values.fabricSubtype.trim()) {
    return 'يرجى تحديد نوع القماش (مثل: كاز تركي أصلي أو نيلة حرة).';
  }
  const price = Number(values.unitPrice);
  if (!Number.isFinite(price) || price <= 0 || price > 100000) {
    return 'يرجى إدخال سعر صحيح بالدرهم.';
  }
  const len = Number(values.lengthMeters);
  if (!Number.isFinite(len) || len <= 0 || len > 20) {
    return 'يرجى إدخال طول صحيح بالمتر (مثلاً 4.5).';
  }
  if (!values.categoryId.trim() || !values.shelfId.trim()) {
    return 'يرجى اختيار التصنيف والرف المناسبين.';
  }
  return null;
}

export function isSafeHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function isValidAdSensePublisherId(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^ca-pub-\d{10,20}$/.test(trimmed);
}

export function validatePasswordUpdate(
  nextPassword: string,
  confirmPassword: string,
): string | null {
  const clean = nextPassword.trim();
  if (clean.length < 6 || clean.length > 128) {
    return 'يجب أن تتكون كلمة المرور الجديدة من 6 أحرف على الأقل.';
  }
  if (clean !== confirmPassword.trim()) {
    return 'كلمة المرور وتأكيدها غير متطابقتين.';
  }
  return null;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function validateBackupPayload(
  raw: unknown,
): { ok: true; data: StoreBackupPayload } | { ok: false; error: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'ملف النسخة الاحتياطية غير صالح.' };
  }
  if (typeof raw.version !== 'number' || !isPlainObject(raw.settings) || !Array.isArray(raw.malahfas)) {
    return { ok: false, error: 'بنية ملف النسخة الاحتياطية غير مكتملة.' };
  }

  const settings = raw.settings as Partial<StoreSettings>;
  if (typeof settings.storeName !== 'string' || !settings.storeName.trim()) {
    return { ok: false, error: 'اسم المتجر مفقود داخل النسخة الاحتياطية.' };
  }
  if (!Array.isArray(settings.categories) || settings.categories.length === 0) {
    return { ok: false, error: 'قائمة التصنيفات مفقودة داخل النسخة الاحتياطية.' };
  }

  const validMalahfas: Malahfa[] = [];
  for (const item of raw.malahfas) {
    if (!isPlainObject(item)) continue;
    if (
      typeof item.id !== 'string' ||
      typeof item.name !== 'string' ||
      typeof item.unitPrice !== 'number' ||
      !Number.isFinite(item.unitPrice)
    ) {
      continue;
    }
    validMalahfas.push(item as unknown as Malahfa);
  }

  if (validMalahfas.length === 0) {
    return { ok: false, error: 'لا توجد ملاحف صالحة للاستيراد في هذا الملف.' };
  }

  return {
    ok: true,
    data: {
      version: raw.version,
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
      settings: raw.settings as unknown as StoreSettings,
      malahfas: validMalahfas,
    },
  };
}
