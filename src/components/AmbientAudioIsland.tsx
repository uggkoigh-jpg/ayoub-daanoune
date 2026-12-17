import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Headphones,
  Loader2,
  Music,
  Pause,
  Play,
  Upload,
  Volume2,
  Wind,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { FALLBACK_RECITERS, FALLBACK_SURAHS } from '../data/seedMalahfas';
import {
  buildSurahAudioUrl,
  buildSurahFallbackUrl,
  fetchQuranCatalog,
} from '../services/quranApi';
import { soundEngine } from '../services/sound';
import type { AudioMode, ReciterOption, SurahOption } from '../types';

interface AmbientAudioIslandProps {
  /** Softly tuck away on mobile while SpotlightModal or drawers are open (audio keeps playing uninterrupted) */
  dimOnMobile: boolean;
  externalToggleSignal?: number;
  storeAudioUrl?: string;
  storeAudioName?: string;
  onPlayingChange?: (playing: boolean) => void;
  onPlayTap: () => void;
}

export function AmbientAudioIsland({
  dimOnMobile,
  externalToggleSignal = 0,
  storeAudioUrl,
  storeAudioName,
  onPlayingChange,
  onPlayTap,
}: AmbientAudioIslandProps) {
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState<AudioMode>('quran');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.55);

  const [reciters, setReciters] = useState<ReciterOption[]>(FALLBACK_RECITERS);
  const [surahs, setSurahs] = useState<SurahOption[]>(FALLBACK_SURAHS);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [reciterId, setReciterId] = useState<string>(FALLBACK_RECITERS[0].id);
  const [surahNumber, setSurahNumber] = useState<number>(55);

  const [customUrl, setCustomUrl] = useState<string | null>(null);
  const [customName, setCustomName] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const triedFallbackRef = useRef(false);

  const activeReciter = reciters.find((r) => r.id === reciterId) ?? reciters[0];
  const activeSurah = surahs.find((s) => s.number === surahNumber) ?? surahs[0];

  useEffect(() => {
    onPlayingChange?.(isPlaying);
  }, [isPlaying, onPlayingChange]);

  useEffect(() => {
    if (externalToggleSignal > 0) {
      setExpanded((prev) => !prev);
    }
  }, [externalToggleSignal]);

  useEffect(() => {
    if (!expanded || catalogLoaded) return;
    let active = true;
    setCatalogLoaded(true);
    fetchQuranCatalog().then((data) => {
      if (!active) return;
      setReciters(data.reciters);
      setSurahs(data.surahs);
    });
    return () => {
      active = false;
    };
  }, [expanded, catalogLoaded]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
    soundEngine.setAmbientVolume(volume);
  }, [volume]);

  useEffect(() => {
    return () => {
      soundEngine.stopAmbient();
      if (customUrl) URL.revokeObjectURL(customUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopAll = useCallback(() => {
    soundEngine.stopAmbient();
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
    setIsLoading(false);
  }, []);

  const effectiveCustomUrl = customUrl || storeAudioUrl || null;
  const effectiveCustomName = customUrl
    ? customName
    : storeAudioName || (storeAudioUrl ? 'صوت المتجر الافتراضي' : '');

  const playCurrent = useCallback(
    async (
      targetMode: AudioMode = mode,
      targetReciter: ReciterOption = activeReciter,
      targetSurah: number = surahNumber,
      targetCustomUrl: string | null = effectiveCustomUrl,
    ) => {
      setStatusNote(null);

      if (targetMode === 'ambient') {
        if (audioRef.current) audioRef.current.pause();
        setIsLoading(false);
        const started = soundEngine.startAmbient(volume);
        setIsPlaying(started);
        if (!started) {
          setStatusNote('المتصفح لا يدعم الصوت المدمج.');
        }
        return;
      }

      soundEngine.stopAmbient();
      const audio = audioRef.current;
      if (!audio) return;

      if (targetMode === 'custom') {
        if (!targetCustomUrl) {
          setStatusNote('اختاري ملفاً صوتياً من جهازكِ لتشغيله.');
          setIsPlaying(false);
          return;
        }
        audio.src = targetCustomUrl;
        audio.loop = true;
        setIsLoading(true);
        try {
          await audio.play();
          setIsPlaying(true);
          setIsLoading(false);
        } catch {
          setIsPlaying(false);
          setIsLoading(false);
          setStatusNote('تعذر تشغيل هذا الملف الصوتي.');
        }
        return;
      }

      triedFallbackRef.current = false;
      audio.loop = false;
      const primaryUrl = buildSurahAudioUrl(targetReciter, targetSurah);
      if (audio.src !== primaryUrl) {
        audio.src = primaryUrl;
      }
      setIsLoading(true);
      try {
        await audio.play();
        setIsPlaying(true);
        setIsLoading(false);
      } catch {
        setIsLoading(false);
        setIsPlaying(false);
        setStatusNote('اضغطي تشغيل مرة أخرى أو جرّبي وضع الأجواء الهادئة عند ضعف الاتصال.');
      }
    },
    [activeReciter, effectiveCustomUrl, mode, surahNumber, volume],
  );

  const handleTogglePlay = () => {
    onPlayTap();
    if (isPlaying) {
      stopAll();
    } else {
      void playCurrent();
    }
  };

  const handleModeSwitch = (nextMode: AudioMode) => {
    onPlayTap();
    setMode(nextMode);
    setStatusNote(null);
    if (isPlaying) {
      if (nextMode === 'custom' && !effectiveCustomUrl) {
        stopAll();
      } else {
        void playCurrent(nextMode);
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customUrl) URL.revokeObjectURL(customUrl);
    const nextUrl = URL.createObjectURL(file);
    setCustomUrl(nextUrl);
    setCustomName(file.name.replace(/\.[^.]+$/, ''));
    setMode('custom');
    setStatusNote(null);
    void playCurrent('custom', activeReciter, surahNumber, nextUrl);
    e.target.value = '';
  };

  const handleAudioError = () => {
    const audio = audioRef.current;
    if (!audio || mode !== 'quran') {
      setIsLoading(false);
      setIsPlaying(false);
      return;
    }
    if (!triedFallbackRef.current) {
      triedFallbackRef.current = true;
      audio.src = buildSurahFallbackUrl(activeReciter, surahNumber);
      audio.play().catch(() => {
        setIsLoading(false);
        setIsPlaying(false);
        setStatusNote('تعذر الاتصال بخادم التلاوة حالياً — يمكنكِ تشغيل الأجواء الهادئة أو ملف خاص.');
      });
      return;
    }
    setIsLoading(false);
    setIsPlaying(false);
    setStatusNote('تعذر الاتصال بخادم التلاوة حالياً — يمكنكِ تشغيل الأجواء الهادئة أو ملف خاص.');
  };

  const compactLabel = isPlaying
    ? mode === 'quran'
      ? `${activeSurah?.name ?? 'تلاوة'}`
      : mode === 'ambient'
        ? 'أجواء هادئة'
        : effectiveCustomName || 'ملف صوتي خاص'
    : 'استماع وأنت تتصفح';

  return (
    <div
      data-testid="ambient-audio-island"
      className={`fixed bottom-[max(12px,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 md:translate-x-0 md:left-5 md:bottom-5 z-40 flex flex-col items-center md:items-start transition-opacity duration-300 ${
        dimOnMobile ? 'opacity-0 pointer-events-none md:opacity-100 md:pointer-events-auto' : 'opacity-100'
      }`}
    >
      <audio
        ref={audioRef}
        preload="none"
        onEnded={() => setIsPlaying(false)}
        onError={handleAudioError}
        onCanPlay={() => setIsLoading(false)}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        onChange={handleFileUpload}
        className="hidden"
        aria-label="اختيار ملف صوتي خاص"
      />

      {/* Expanded Dynamic-Island Popover (opens smoothly upward on all viewports) */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            role="region"
            aria-label="مشغل الصوتيات — استماع وأنت تتصفح"
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            className="liquid-glass-dark mb-2.5 w-[min(92vw,340px)] overflow-hidden rounded-[24px] p-4 text-[var(--sand-card)]"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/12">
              <div className="flex items-center gap-2 min-w-0">
                <Headphones className="h-4 w-4 text-[var(--gold-light)] shrink-0" />
                <span className="text-sm font-bold truncate">استماع وأنت تتصفح</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onPlayTap();
                  setExpanded(false);
                }}
                aria-label="تصغير مشغل الصوت"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/12 text-[var(--sand-card)] hover:bg-white/20 cursor-pointer"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-1 rounded-full bg-black/35 p-1">
              {(
                [
                  { id: 'quran', label: 'القرآن', icon: Headphones },
                  { id: 'ambient', label: 'أجواء هادئة', icon: Wind },
                  { id: 'custom', label: 'ملف خاص', icon: Music },
                ] as const
              ).map((tab) => {
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleModeSwitch(tab.id)}
                    className={`rounded-full py-1.5 px-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--gold)] text-[#23150C] font-bold shadow-sm'
                        : 'text-[var(--sand-card)]/80 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-3.5 space-y-2.5">
              {mode === 'quran' && (
                <>
                  <div>
                    <label htmlFor="quran-reciter" className="block text-[11px] text-[var(--sand-card)]/70 mb-1">
                      القارئ
                    </label>
                    <select
                      id="quran-reciter"
                      value={reciterId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setReciterId(nextId);
                        const nextRec = reciters.find((r) => r.id === nextId);
                        if (isPlaying && nextRec) {
                          void playCurrent('quran', nextRec, surahNumber);
                        }
                      }}
                      className="w-full rounded-[12px] border border-white/15 bg-white/10 px-3 py-2 text-xs text-[var(--sand-card)] focus:border-[var(--gold)] focus:outline-none"
                    >
                      {reciters.map((r) => (
                        <option key={r.id} value={r.id} className="bg-[#2A1C13] text-[#FAF6F0]">
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="quran-surah" className="block text-[11px] text-[var(--sand-card)]/70 mb-1">
                      السورة
                    </label>
                    <select
                      id="quran-surah"
                      value={surahNumber}
                      onChange={(e) => {
                        const nextNum = Number(e.target.value);
                        setSurahNumber(nextNum);
                        if (isPlaying) {
                          void playCurrent('quran', activeReciter, nextNum);
                        }
                      }}
                      className="w-full rounded-[12px] border border-white/15 bg-white/10 px-3 py-2 text-xs text-[var(--sand-card)] focus:border-[var(--gold)] focus:outline-none"
                    >
                      {surahs.map((s) => (
                        <option key={s.number} value={s.number} className="bg-[#2A1C13] text-[#FAF6F0]">
                          {s.number}. {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {mode === 'ambient' && (
                <p className="rounded-[12px] bg-white/[0.08] px-3 py-2.5 text-xs leading-relaxed text-[var(--sand-card)]/85">
                  نغمة مدمجة هادئة ودافئة تعمل بدون إنترنت لترافقكِ أثناء تصفح الملاحف.
                </p>
              )}

              {mode === 'custom' && effectiveCustomName && (
                <p className="truncate rounded-[10px] bg-white/[0.08] px-3 py-1.5 text-xs text-[var(--gold-light)]">
                  الملف الحالي: {effectiveCustomName}
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  onPlayTap();
                  fileInputRef.current?.click();
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-[12px] border border-dashed border-[var(--gold)]/55 bg-[var(--gold)]/12 px-3 py-2 text-xs font-medium text-[var(--gold-light)] transition-colors hover:bg-[var(--gold)]/22 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
                <span>+ تشغيل ملف صوتي / موسيقى خاصة</span>
              </button>

              {statusNote && (
                <p className="text-[11px] leading-relaxed text-[#F5C97B]">{statusNote}</p>
              )}
            </div>

            <div className="mt-3.5 flex items-center gap-3 pt-3 border-t border-white/12">
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل الصوت'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--gold)] text-[#23150C] shadow-md transition-transform active:scale-92 cursor-pointer"
              >
                {isLoading ? (
                  <Loader2 className="h-4.5 w-4.5 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="h-4.5 w-4.5 fill-current" />
                ) : (
                  <Play className="h-4.5 w-4.5 fill-current -mr-0.5" />
                )}
              </button>

              <div className="flex flex-1 items-center gap-2">
                <Volume2 className="h-4 w-4 text-[var(--sand-card)]/70 shrink-0" />
                <label htmlFor="ambient-volume" className="sr-only">
                  مستوى الصوت
                </label>
                <input
                  id="ambient-volume"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="h-1.5 w-full accent-[var(--gold)] cursor-pointer"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compact Collapsible Liquid-Glass Dynamic Island Pill */}
      <div className="liquid-glass-dark flex items-center gap-1 rounded-full p-1 pr-3 text-[var(--sand-card)]">
        <button
          type="button"
          onClick={() => {
            onPlayTap();
            setExpanded((v) => !v);
          }}
          aria-expanded={expanded}
          aria-label="فتح مشغل الصوتيات — استماع وأنت تتصفح"
          className="flex items-center gap-2 py-1 pl-2 text-xs sm:text-[13px] font-medium whitespace-nowrap cursor-pointer focus-visible:outline-none"
        >
          {isPlaying ? (
            <span aria-hidden="true" className="flex h-3.5 items-end gap-[2px]">
              <span className="eq-bar-1 h-full w-[2.5px] rounded-full bg-[var(--gold-light)]" />
              <span className="eq-bar-2 h-full w-[2.5px] rounded-full bg-[var(--gold-light)]" />
              <span className="eq-bar-3 h-full w-[2.5px] rounded-full bg-[var(--gold-light)]" />
            </span>
          ) : (
            <Headphones className="h-3.5 w-3.5 text-[var(--gold-light)] shrink-0" strokeWidth={2} />
          )}
          <span className="max-w-[148px] truncate">{compactLabel}</span>
        </button>

        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? 'إيقاف الصوت مؤقتاً' : 'تشغيل الصوت'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--gold)] text-[#23150C] transition-transform hover:brightness-105 active:scale-90 cursor-pointer"
        >
          {isLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-3.5 w-3.5 fill-current" />
          ) : (
            <Play className="h-3.5 w-3.5 fill-current -mr-0.5" />
          )}
        </button>
      </div>
    </div>
  );
}
