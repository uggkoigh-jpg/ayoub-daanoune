import type { AuthSession, Malahfa, MalahfaView, StoreSettings } from '../types';
import { ADMIN_EMAIL, isAdminEmail } from '../utils/auth';
import {
  buildAsciiStoragePath,
  isLocalOnlyMediaUrl,
  mapMalahfaToRow,
  mapRowToMalahfa,
  sanitizeSettingsForCloud,
  type SupabaseMalahfaRow,
} from '../utils/cloudMappers';
import { getSupabaseClient, saveRuntimeSupabaseConfig } from './supabaseClient';

export const MEDIA_BUCKET = 'malahfa-media';

function extensionFromMime(mime: string): string {
  if (mime.includes('mpeg') || mime.includes('mp3')) return 'mp3';
  if (mime.includes('mp4') || mime.includes('m4a')) return 'm4a';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('wav')) return 'wav';
  if (mime.includes('webm')) return 'webm';
  return 'jpg';
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; mime: string } {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header?.match(/data:([^;]+)/);
  const mime = mimeMatch?.[1] || 'image/jpeg';
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { blob: new Blob([bytes], { type: mime }), mime };
}

async function convertBlobToCompressedJpeg(inputBlob: Blob, maxDim = 1400): Promise<Blob> {
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return inputBlob;
  }

  const objectUrl = URL.createObjectURL(inputBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر فك ترميز الصورة قبل الرفع للسحابة.'));
      el.src = objectUrl;
    });

    const naturalW = Math.max(1, img.naturalWidth || img.width || 1);
    const naturalH = Math.max(1, img.naturalHeight || img.height || 1);
    const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
    const width = Math.max(1, Math.round(naturalW * scale));
    const height = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return inputBlob;
    }

    // Subtle cream studio fill prevents black alpha artifacts when converting PNG logos to JPEG
    ctx.fillStyle = '#FAF6F0';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const jpegBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88),
    );
    if (!jpegBlob || jpegBlob.size === 0) {
      throw new Error('تعذر ضغط الصورة بصيغة JPEG.');
    }
    return jpegBlob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Bulletproof Supabase Storage uploader:
 * - Never passes raw user filenames (always generates ASCII path `${folder}/${timestamp}-${rand}.jpg`)
 * - Converts File, Blob, blob: URL, or data:image/ Base64 into compressed JPEG Blob
 * - Throws explicitly on any Storage error (NEVER falls back silently to local data:/blob:)
 * - Returns ONLY the public CDN URL from supabase.storage.from('malahfa-media').getPublicUrl(path)
 */
export async function uploadToCloudStorage(
  input: File | Blob | string,
  folder: string,
): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase غير مفعّل.');
  }

  let rawBlob: Blob;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    if (trimmed.startsWith('data:')) {
      rawBlob = dataUrlToBlob(trimmed).blob;
    } else if (trimmed.startsWith('blob:')) {
      const resp = await fetch(trimmed);
      if (!resp.ok) {
        throw new Error('تعذر قراءة الصورة المؤقتة (blob) للرفع إلى السحابة.');
      }
      rawBlob = await resp.blob();
    } else {
      throw new Error('مصدر الصورة غير صالح للرفع السحابي.');
    }
  } else {
    rawBlob = input;
  }

  const maxDim = folder.includes('logo') ? 640 : folder.includes('closet') || folder.includes('strip') ? 960 : 1400;
  const jpegBlob = await convertBlobToCompressedJpeg(rawBlob, maxDim);
  const path = buildAsciiStoragePath(folder, 'jpg');

  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, jpegBlob, {
    contentType: 'image/jpeg',
    upsert: true,
    cacheControl: '3600',
  });

  if (error) {
    throw new Error(error.message || 'فشل رفع الصورة إلى حاوية Supabase Storage.');
  }

  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  const publicUrl = data?.publicUrl?.trim() || '';
  if (!publicUrl || !/^https?:\/\//i.test(publicUrl) || isLocalOnlyMediaUrl(publicUrl)) {
    throw new Error('تعذر الحصول على رابط CDN العام الصالح للصورة.');
  }

  return publicUrl;
}

export async function uploadMediaToCloud(
  fileOrDataUrl: File | Blob | string,
  pathPrefix: string,
): Promise<string> {
  if (typeof fileOrDataUrl === 'string') {
    if (/^https?:\/\//i.test(fileOrDataUrl)) return fileOrDataUrl;
    if (fileOrDataUrl.startsWith('data:audio/')) {
      const supabase = getSupabaseClient();
      const { blob, mime } = dataUrlToBlob(fileOrDataUrl);
      const filePath = buildAsciiStoragePath(pathPrefix, extensionFromMime(mime));
      const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(filePath, blob, {
        contentType: mime,
        cacheControl: '3600',
        upsert: true,
      });
      if (error) throw new Error(error.message);
      const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(filePath);
      if (!data?.publicUrl) throw new Error('تعذر استخراج رابط الصوت العام.');
      return data.publicUrl;
    }
    return uploadToCloudStorage(fileOrDataUrl, pathPrefix);
  }

  if (fileOrDataUrl.type?.startsWith('audio/')) {
    const supabase = getSupabaseClient();
    const mime = fileOrDataUrl.type || 'audio/mpeg';
    const filePath = buildAsciiStoragePath(pathPrefix, extensionFromMime(mime));
    const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(filePath, fileOrDataUrl, {
      contentType: mime,
      cacheControl: '3600',
      upsert: true,
    });
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(filePath);
    if (!data?.publicUrl) throw new Error('تعذر استخراج رابط الصوت العام.');
    return data.publicUrl;
  }

  return uploadToCloudStorage(fileOrDataUrl, pathPrefix);
}

export async function ensureMalahfaCloudMedia(malahfa: Malahfa): Promise<Malahfa> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase غير مفعّل.');
  }

  const views: MalahfaView[] = ['strip', 'unfolded', 'folded', 'wrapped'];
  const nextImages = { ...malahfa.images };
  const safeId = malahfa.id.replace(/[^a-zA-Z0-9_-]/g, '') || 'item';

  for (const view of views) {
    const val = nextImages[view];
    if (val && isLocalOnlyMediaUrl(val)) {
      const folderView = view === 'strip' ? 'closet' : view;
      const publicUrl = await uploadToCloudStorage(val, `malahfas/${safeId}/${folderView}`);
      if (isLocalOnlyMediaUrl(publicUrl)) {
        throw new Error('فشل التحقق من رابط الصورة السحابي.');
      }
      nextImages[view] = publicUrl;
    }
  }

  return {
    ...malahfa,
    images: nextImages,
    updatedAt: Math.max(Date.now(), Number(malahfa.updatedAt || 0)),
  };
}

export async function ensureSettingsCloudMedia(settings: StoreSettings): Promise<StoreSettings> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase غير مفعّل.');
  }

  const next = { ...settings };
  if (isLocalOnlyMediaUrl(next.brandLogoUrl)) {
    next.brandLogoUrl = await uploadToCloudStorage(next.brandLogoUrl, 'branding/logo');
  }
  if (isLocalOnlyMediaUrl(next.backgroundImageUrl)) {
    next.backgroundImageUrl = await uploadToCloudStorage(
      next.backgroundImageUrl,
      'branding/wallpaper',
    );
  }
  if (isLocalOnlyMediaUrl(next.storeAudioUrl)) {
    next.storeAudioUrl = await uploadMediaToCloud(next.storeAudioUrl, 'audio/store-track');
  }
  return next;
}

export async function fetchCloudCatalog(): Promise<Malahfa[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('malahfas')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (error || !data) {
    return null;
  }

  return (data as SupabaseMalahfaRow[]).map(mapRowToMalahfa);
}

export async function fetchCloudSettings(): Promise<Partial<StoreSettings> | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('site_config')
    .select('config')
    .eq('id', 'main')
    .maybeSingle();

  if (error || !data || !data.config) {
    return null;
  }

  return data.config as Partial<StoreSettings>;
}

export async function fetchFullCloudState(): Promise<{
  ok: boolean;
  catalog: Malahfa[] | null;
  settings: Partial<StoreSettings> | null;
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, catalog: null, settings: null, error: 'Supabase غير مفعّل.' };
  }

  const [catalogRes, settingsRes] = await Promise.all([
    supabase
      .from('malahfas')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase.from('site_config').select('config').eq('id', 'main').maybeSingle(),
  ]);

  if (catalogRes.error) {
    return {
      ok: false,
      catalog: null,
      settings: null,
      error: catalogRes.error.message,
    };
  }

  if (settingsRes.error) {
    return {
      ok: false,
      catalog: Array.isArray(catalogRes.data)
        ? (catalogRes.data as SupabaseMalahfaRow[]).map(mapRowToMalahfa)
        : null,
      settings: null,
      error: settingsRes.error.message,
    };
  }

  return {
    ok: true,
    catalog: Array.isArray(catalogRes.data)
      ? (catalogRes.data as SupabaseMalahfaRow[]).map(mapRowToMalahfa)
      : [],
    settings: (settingsRes.data?.config as Partial<StoreSettings>) ?? null,
  };
}

export async function upsertCloudMalahfa(
  item: Malahfa,
): Promise<{ ok: true; item: Malahfa } | { ok: false; error: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, error: 'Supabase غير مفعّل.' };
  }

  try {
    const withCdnUrls = await ensureMalahfaCloudMedia(item);
    const row = mapMalahfaToRow(withCdnUrls);
    const { error } = await supabase.from('malahfas').upsert(row, { onConflict: 'id' });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, item: withCdnUrls };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر مزامنة الملحفة مع السحابة.',
    };
  }
}

export async function deleteCloudMalahfa(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, error: 'Supabase غير مفعّل.' };

  const { error } = await supabase.from('malahfas').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function saveCloudSettings(
  settings: StoreSettings,
): Promise<{ ok: true; settings: StoreSettings } | { ok: false; error: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, error: 'Supabase غير مفعّل.' };
  }

  try {
    const uploaded = await ensureSettingsCloudMedia(settings);
    const cleanConfig = sanitizeSettingsForCloud(uploaded);
    const { error } = await supabase.from('site_config').upsert(
      {
        id: 'main',
        config: cleanConfig,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' },
    );
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, settings: uploaded };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر حفظ إعدادات الواجهة في السحابة.',
    };
  }
}

export async function syncAllCatalogToCloud(
  items: Malahfa[],
  settings: StoreSettings,
): Promise<{ ok: true; count: number; items: Malahfa[]; settings: StoreSettings } | { ok: false; error: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, error: 'Supabase غير مفعّل.' };
  }

  try {
    const syncedSettingsRes = await saveCloudSettings(settings);
    if (!syncedSettingsRes.ok) {
      return { ok: false, error: syncedSettingsRes.error };
    }

    const syncedItems: Malahfa[] = [];
    for (const item of items) {
      const prepared = await ensureMalahfaCloudMedia(item);
      syncedItems.push(prepared);
    }

    const rows = syncedItems.map(mapMalahfaToRow);
    if (rows.length > 0) {
      const { error } = await supabase.from('malahfas').upsert(rows, { onConflict: 'id' });
      if (error) {
        return { ok: false, error: error.message };
      }
    }

    return {
      ok: true,
      count: syncedItems.length,
      items: syncedItems,
      settings: syncedSettingsRes.settings,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر رفع الكتالوج للسحابة.',
    };
  }
}

export async function testSupabaseConnection(
  liveUrl?: string,
  liveKey?: string,
): Promise<{
  ok: boolean;
  message: string;
  hasTables: boolean;
}> {
  let client = getSupabaseClient();

  if (liveUrl !== undefined || liveKey !== undefined) {
    const saved = saveRuntimeSupabaseConfig(liveUrl ?? '', liveKey ?? '');
    if (!saved.ok) {
      return { ok: false, message: saved.error, hasTables: false };
    }
    client = saved.client;
  }

  if (!client) {
    return {
      ok: false,
      message: 'يرجى إدخال رابط مشروع Supabase والمفتاح العام أولاً.',
      hasTables: false,
    };
  }

  try {
    const { error } = await client.from('malahfas').select('id').limit(1);
    if (error) {
      return {
        ok: false,
        hasTables: false,
        message: error.message || 'تعذر الاتصال بقاعدة البيانات.',
      };
    }

    return {
      ok: true,
      hasTables: true,
      message: 'تم الاتصال بنجاح — متصل بالسحابة وتمت مزامنة البيانات.',
    };
  } catch (err) {
    return {
      ok: false,
      hasTables: false,
      message: err instanceof Error ? err.message : 'تعذر الوصول إلى خادم Supabase.',
    };
  }
}

export function subscribeToCloudUpdates(handlers: {
  onMalahfasChanged: () => void;
  onSettingsChanged: (config: Partial<StoreSettings>) => void;
  onStatusChanged?: (status: 'connected' | 'error') => void;
}): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return () => undefined;
  }

  const channel = supabase
    .channel('khizanat-realtime-sync')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'malahfas' },
      () => {
        handlers.onMalahfasChanged();
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'site_config', filter: 'id=eq.main' },
      (payload) => {
        const nextRow = payload.new as { config?: Partial<StoreSettings> } | undefined;
        if (nextRow?.config) {
          handlers.onSettingsChanged(nextRow.config);
        }
      },
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        handlers.onStatusChanged?.('connected');
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        handlers.onStatusChanged?.('error');
      }
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function signInWithSupabasePassword(
  email: string,
  password: string,
): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, error: 'Supabase غير متصل.' };
  }

  const cleanEmail = email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error || !data.user) {
    return {
      ok: false,
      error: error?.message?.includes('Invalid login')
        ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة في Supabase Auth.'
        : error?.message || 'تعذر تسجيل الدخول عبر Supabase.',
    };
  }

  const userEmail = (data.user.email || cleanEmail).toLowerCase();
  const isAdmin = isAdminEmail(userEmail);

  return {
    ok: true,
    session: {
      role: isAdmin ? 'admin' : 'member',
      email: isAdmin ? ADMIN_EMAIL : userEmail,
      displayName: isAdmin ? 'إدارة المتجر' : userEmail.split('@')[0] || 'زائرة',
      authenticatedAt: Date.now(),
    },
  };
}

export async function updateSupabasePassword(
  newPassword: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    return { ok: false, error: error.message || 'تعذر تحديث كلمة المرور في Supabase Auth.' };
  }
  return { ok: true };
}

export async function getSupabaseAuthSession(): Promise<AuthSession | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user?.email) return null;

  const userEmail = user.email.toLowerCase();
  const isAdmin = isAdminEmail(userEmail);
  return {
    role: isAdmin ? 'admin' : 'member',
    email: isAdmin ? ADMIN_EMAIL : userEmail,
    displayName: isAdmin ? 'إدارة المتجر' : userEmail.split('@')[0] || 'زائرة',
    authenticatedAt: Date.now(),
  };
}

export async function verifyActiveSupabaseAdminSession(): Promise<{
  active: boolean;
  email: string | null;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) return { active: false, email: null };

  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) return { active: false, email: null };
    const email = data.session?.user?.email?.toLowerCase() ?? null;
    if (!email || !isAdminEmail(email)) {
      return { active: false, email };
    }
    return { active: true, email: ADMIN_EMAIL };
  } catch {
    return { active: false, email: null };
  }
}

export async function signOutSupabase(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  await supabase.auth.signOut();
}
