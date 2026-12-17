import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
}

export const DEFAULT_SUPABASE_URL = 'https://lmludnjmcxqvhdrzjcfh.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_oM1F12FwPYnL9N3d-EwhBw_JJu2NTB0';

const LS_SUPABASE_CONFIG_KEY = 'khizanat_supabase_config_v1';

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export function sanitizeSupabaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/rest\/v1\/?.*$/i, '')
    .replace(/\/+$/, '');
}

export function isValidSupabaseUrl(raw: string): boolean {
  const cleaned = sanitizeSupabaseUrl(raw);
  if (!cleaned) return false;
  try {
    const u = new URL(cleaned);
    return (
      u.protocol === 'https:' ||
      (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1'))
    );
  } catch {
    return false;
  }
}

export function isValidSupabaseKey(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 16) return false;
  return (
    trimmed.startsWith('eyJ') ||
    trimmed.startsWith('sb_publishable_') ||
    trimmed.length >= 20
  );
}

function readViteEnv(): Partial<SupabaseRuntimeConfig> {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    return {
      url: env?.VITE_SUPABASE_URL ? sanitizeSupabaseUrl(env.VITE_SUPABASE_URL) : '',
      anonKey: env?.VITE_SUPABASE_ANON_KEY?.trim() || '',
    };
  } catch {
    return {};
  }
}

export function readStoredRuntimeSupabaseConfig(): SupabaseRuntimeConfig | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LS_SUPABASE_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SupabaseRuntimeConfig>;
    const cleanUrl = typeof parsed.url === 'string' ? sanitizeSupabaseUrl(parsed.url) : '';
    const cleanKey = typeof parsed.anonKey === 'string' ? parsed.anonKey.trim() : '';
    if (isValidSupabaseUrl(cleanUrl) && isValidSupabaseKey(cleanKey)) {
      return { url: cleanUrl, anonKey: cleanKey };
    }
    return null;
  } catch {
    return null;
  }
}

export function getSupabaseConfig(): {
  url: string;
  anonKey: string;
  source: 'runtime' | 'env' | 'default';
} {
  const runtime = readStoredRuntimeSupabaseConfig();
  if (runtime) {
    return {
      url: runtime.url,
      anonKey: runtime.anonKey,
      source: 'runtime',
    };
  }
  const env = readViteEnv();
  if (env.url && env.anonKey && isValidSupabaseUrl(env.url) && isValidSupabaseKey(env.anonKey)) {
    return {
      url: env.url,
      anonKey: env.anonKey,
      source: 'env',
    };
  }
  return {
    url: DEFAULT_SUPABASE_URL,
    anonKey: DEFAULT_SUPABASE_ANON_KEY,
    source: 'default',
  };
}

export function isSupabaseConfigured(): boolean {
  const cfg = getSupabaseConfig();
  return isValidSupabaseUrl(cfg.url) && isValidSupabaseKey(cfg.anonKey);
}

function buildSupabaseClient(url: string, anonKey: string): SupabaseClient {
  return createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
    realtime: {
      params: {
        eventsPerSecond: 6,
      },
    },
  });
}

export function saveRuntimeSupabaseConfig(
  url: string,
  anonKey: string,
): { ok: true; client: SupabaseClient; url: string; anonKey: string } | { ok: false; error: string } {
  const cleanUrl = sanitizeSupabaseUrl(url);
  const cleanKey = anonKey.trim();
  if (!isValidSupabaseUrl(cleanUrl)) {
    return { ok: false, error: 'رابط مشروع Supabase غير صالح (يجب أن يبدأ بـ https://).' };
  }
  if (!isValidSupabaseKey(cleanKey)) {
    return { ok: false, error: 'مفتاح Supabase العام غير مكتمل (eyJ... أو sb_publishable_...).' };
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(
        LS_SUPABASE_CONFIG_KEY,
        JSON.stringify({ url: cleanUrl, anonKey: cleanKey }),
      );
    } catch {
      return { ok: false, error: 'تعذر حفظ إعدادات الاتصال في المتصفح.' };
    }
  }
  const nextSig = `${cleanUrl}::${cleanKey}`;
  if (!cachedClient || cachedSignature !== nextSig) {
    cachedClient = buildSupabaseClient(cleanUrl, cleanKey);
    cachedSignature = nextSig;
  }
  return { ok: true, client: cachedClient, url: cleanUrl, anonKey: cleanKey };
}

export function clearRuntimeSupabaseConfig(): void {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(LS_SUPABASE_CONFIG_KEY);
    } catch {
      // ignore
    }
  }
  cachedClient = null;
  cachedSignature = '';
}

export function getSupabaseClient(): SupabaseClient {
  const cfg = getSupabaseConfig();
  const sig = `${cfg.url}::${cfg.anonKey}`;
  if (cachedClient && cachedSignature === sig) {
    return cachedClient;
  }
  cachedClient = buildSupabaseClient(cfg.url, cfg.anonKey);
  cachedSignature = sig;
  return cachedClient;
}
