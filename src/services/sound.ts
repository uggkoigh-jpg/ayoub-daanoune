/**
 * Zero-dependency Web Audio API tactile SFX synthesizer and calm ambient pad.
 * Lazily unlocks on first user gesture and safely no-ops when muted or unsupported.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private sfxVolume = 0.85;
  private noiseBuffer: AudioBuffer | null = null;

  // Ambient calm drone nodes
  private ambientMaster: GainNode | null = null;
  private ambientOscs: OscillatorNode[] = [];
  private ambientLfo: OscillatorNode | null = null;
  private ambientActive = false;
  private ambientVolume = 0.35;

  setMuted(next: boolean): void {
    this.muted = next;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setSfxVolume(pct: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, pct / 100));
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Soft pink-ish noise
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 1.1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  /** Soft silk/fabric rustle when pulling a Malahfa or switching views */
  playFabricRustle(): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.getNoiseBuffer(ctx);

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(950, now);
    bandpass.frequency.exponentialRampToValueAtTime(2400, now + 0.11);
    bandpass.frequency.exponentialRampToValueAtTime(1150, now + 0.28);
    bandpass.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.095 * this.sfxVolume, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);

    source.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(ctx.destination);

    source.start(now);
    source.stop(now + 0.32);
  }

  /** Soft refined iOS glass tap on filters, tiers, and buttons */
  playGlassTap(): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.055);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045 * this.sfxVolume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /** Gentle warm two-note golden chime when adding to the shopping bag */
  playBagChime(): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [587.33, 880.0]; // D5 -> A5 warm interval
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.075;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.065 * this.sfxVolume, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  /** Start soft relaxing built-in Web Audio calm ambient tone */
  startAmbient(volume = this.ambientVolume): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    this.ambientVolume = volume;

    if (this.ambientActive && this.ambientMaster) {
      this.ambientMaster.gain.setTargetAtTime(volume * 0.14, ctx.currentTime, 0.25);
      return true;
    }

    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.Q.value = 0.7;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(volume * 0.14, now + 0.9);

    // Warm calm open-fifth D-minor/major-9 ambient pad frequencies
    const freqs = [146.83, 220.0, 293.66, 329.63];
    const oscs = freqs.map((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = (i - 1.5) * 4;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.45 : 0.24;
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      return osc;
    });

    filter.connect(master);
    master.connect(ctx.destination);

    this.ambientMaster = master;
    this.ambientOscs = oscs;
    this.ambientLfo = lfo;
    this.ambientActive = true;
    return true;
  }

  setAmbientVolume(volume: number): void {
    this.ambientVolume = Math.max(0, Math.min(1, volume));
    if (this.ambientActive && this.ambientMaster && this.ctx) {
      this.ambientMaster.gain.setTargetAtTime(this.ambientVolume * 0.14, this.ctx.currentTime, 0.15);
    }
  }

  stopAmbient(): void {
    if (!this.ambientActive || !this.ctx || !this.ambientMaster) return;
    const ctx = this.ctx;
    const master = this.ambientMaster;
    const oscs = this.ambientOscs;
    const lfo = this.ambientLfo;
    this.ambientActive = false;
    this.ambientMaster = null;
    this.ambientOscs = [];
    this.ambientLfo = null;

    const now = ctx.currentTime;
    try {
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0.0001, now, 0.15);
      setTimeout(() => {
        oscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // already stopped
          }
        });
        try {
          lfo?.stop();
        } catch {
          // already stopped
        }
      }, 450);
    } catch {
      // ignore cleanup error
    }
  }
}

export const soundEngine = new SoundEngine();
