import { FALLBACK_RECITERS, FALLBACK_SURAHS } from '../data/seedMalahfas';
import type { ReciterOption, SurahOption } from '../types';

export function buildSurahAudioUrl(reciter: ReciterOption, surahNumber: number): string {
  const padded = String(surahNumber).padStart(3, '0');
  if (reciter.serverUrl) {
    const base = reciter.serverUrl.endsWith('/') ? reciter.serverUrl : `${reciter.serverUrl}/`;
    return `${base}${padded}.mp3`;
  }
  const edition = reciter.editionId || 'ar.alafasy';
  return `https://cdn.islamic.network/quran/audio-surah/128/${edition}/${surahNumber}.mp3`;
}

export function buildSurahFallbackUrl(reciter: ReciterOption, surahNumber: number): string {
  const edition = reciter.editionId || 'ar.alafasy';
  return `https://cdn.islamic.network/quran/audio-surah/128/${edition}/${surahNumber}.mp3`;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchQuranCatalog(): Promise<{
  reciters: ReciterOption[];
  surahs: SurahOption[];
}> {
  const [surahRes, reciterRes] = await Promise.all([
    fetchJsonWithTimeout<{
      data?: Array<{ number: number; name: string; revelationType?: string }>;
    }>('https://api.alquran.cloud/v1/surah'),
    fetchJsonWithTimeout<{
      reciters?: Array<{
        id: number;
        name: string;
        moshaf?: Array<{ server?: string; surah_total?: number }>;
      }>;
    }>('https://mp3quran.net/api/v3/reciters?language=ar'),
  ]);

  let surahs = FALLBACK_SURAHS;
  if (surahRes?.data && Array.isArray(surahRes.data) && surahRes.data.length >= 114) {
    surahs = surahRes.data.map((s) => ({
      number: s.number,
      name: s.name,
      revelationType: s.revelationType,
    }));
  }

  let reciters = FALLBACK_RECITERS;
  if (reciterRes?.reciters && Array.isArray(reciterRes.reciters)) {
    const featuredIds = new Set(FALLBACK_RECITERS.map((r) => r.name.split(' ')[0]));
    const mapped: ReciterOption[] = [];
    for (const r of reciterRes.reciters) {
      const fullMoshaf = r.moshaf?.find((m) => (m.surah_total ?? 0) >= 114 && m.server);
      if (!fullMoshaf?.server) continue;
      mapped.push({
        id: `mp3q-${r.id}`,
        name: r.name,
        serverUrl: fullMoshaf.server,
      });
    }
    if (mapped.length > 0) {
      // Keep popular built-in reciters first, then append curated selection
      const extra = mapped
        .filter((m) => !featuredIds.has(m.name.split(' ')[0]))
        .slice(0, 20);
      reciters = [...FALLBACK_RECITERS, ...extra];
    }
  }

  return { reciters, surahs };
}
