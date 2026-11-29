// Hybrid Web Audio API + .mp3 AudioBuffer engine for Avantasia
// Automatically uses user-supplied .mp3 files from public/assets/audio/ when present,
// and seamlessly falls back to procedural Web Audio synthesis otherwise (zero 404s).

import {
  getAvailableAssetFiles,
  resolveAudioUrl,
  subscribeAssetManifest,
} from '../assets/assetManifest';

export type MusicTrackKey =
  | 'menu'
  | 'battle_undead'
  | 'battle_human'
  | 'victory'
  | 'defeat';

const MUSIC_TRACK_PATHS: Record<MusicTrackKey, string> = {
  menu: 'audio/music/tema_menu',
  battle_undead: 'audio/music/batalla_muertos_vivientes',
  battle_human: 'audio/music/batalla_humanos',
  victory: 'audio/music/victoria',
  defeat: 'audio/music/derrota',
};

class NecroticAudioEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private ambientNodes: AudioNode[] = [];
  private chimeIntervalId: number | null = null;
  private isAmbientRunning = false;
  private isAmbientUsingMp3 = false;
  private isInitialized = false;

  private audioBufferCache = new Map<string, AudioBuffer | null>();
  private loadingBuffers = new Map<string, Promise<AudioBuffer | null>>();

  private currentMusicKey: MusicTrackKey | null = null;
  private currentMusicSource: AudioBufferSourceNode | null = null;

  private config = {
    sfxEnabled: true,
    sfxVolume: 0.8,
    ambientEnabled: true,
    ambientVolume: 0.8,
    environmentEffectsEnabled: true,
    musicEnabled: true,
    musicVolume: 0.7,
    backgroundAudio: false,
  };

  constructor() {
    if (typeof window !== 'undefined') {
      subscribeAssetManifest(() => {
        this.preloadDiscoveredAudio();
        if (this.currentMusicKey && !this.currentMusicSource) {
          this.startMusicTrackIfAvailable(this.currentMusicKey);
        }
        if (
          this.isAmbientRunning &&
          !this.isAmbientUsingMp3 &&
          resolveAudioUrl('audio/ambient/niebla_necrotica')
        ) {
          this.stopNecroticAmbience();
          this.startNecroticAmbience();
        }
      });
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      // Mastering limiter/compressor prevents clipping even with x3 boosted gains
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-10, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(12, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.18, this.ctx.currentTime);

      this.ambientGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this.applyVolumes();
      this.isInitialized = true;
      this.preloadDiscoveredAudio();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => {
        if (this.config.ambientEnabled && !this.isAmbientRunning) {
          this.startNecroticAmbience();
        }
        if (
          this.config.musicEnabled &&
          this.currentMusicKey &&
          !this.currentMusicSource
        ) {
          this.startMusicTrackIfAvailable(this.currentMusicKey);
        }
      });
    }
    return this.ctx;
  }

  private preloadDiscoveredAudio(): void {
    if (!this.ctx) return;
    const files = getAvailableAssetFiles();
    for (const rel of files) {
      if (rel.startsWith('audio/') && rel.toLowerCase().endsWith('.mp3')) {
        void this.getOrLoadBuffer(`/assets/${rel}`);
      }
    }
  }

  private async getOrLoadBuffer(url: string): Promise<AudioBuffer | null> {
    if (this.audioBufferCache.has(url)) {
      return this.audioBufferCache.get(url) ?? null;
    }
    const existing = this.loadingBuffers.get(url);
    if (existing) return existing;

    const ctx = this.ctx;
    if (!ctx) return null;

    const promise = (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) {
          this.audioBufferCache.set(url, null);
          return null;
        }
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        this.audioBufferCache.set(url, decoded);
        return decoded;
      } catch {
        this.audioBufferCache.set(url, null);
        return null;
      } finally {
        this.loadingBuffers.delete(url);
      }
    })();

    this.loadingBuffers.set(url, promise);
    return promise;
  }

  /**
   * Attempts to play an .mp3 clip if present in public/assets/audio/.
   * Returns true if a custom .mp3 exists in the manifest (even if still decoding).
   */
  private playMp3Sfx(relativeAudioBase: string, volumeScale = 1): boolean {
    const url = resolveAudioUrl(relativeAudioBase);
    if (!url) return false;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return false;

    const startBuffer = (buffer: AudioBuffer) => {
      if (!this.ctx || !this.sfxGain) return;
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      src.buffer = buffer;
      gain.gain.setValueAtTime(volumeScale, this.ctx.currentTime);
      src.connect(gain);
      gain.connect(this.sfxGain);
      src.start();
    };

    const cached = this.audioBufferCache.get(url);
    if (cached) {
      startBuffer(cached);
      return true;
    }

    void this.getOrLoadBuffer(url).then((buf) => {
      if (buf && this.config.sfxEnabled) {
        startBuffer(buf);
      }
    });
    return true;
  }

  public unlockAndStart(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        if (this.config.ambientEnabled && !this.isAmbientRunning) {
          this.startNecroticAmbience();
        }
        if (
          this.config.musicEnabled &&
          this.currentMusicKey &&
          !this.currentMusicSource
        ) {
          this.startMusicTrackIfAvailable(this.currentMusicKey);
        }
      });
    } else {
      if (this.config.ambientEnabled && !this.isAmbientRunning) {
        this.startNecroticAmbience();
      }
      if (
        this.config.musicEnabled &&
        this.currentMusicKey &&
        !this.currentMusicSource
      ) {
        this.startMusicTrackIfAvailable(this.currentMusicKey);
      }
    }
    return ctx.state === 'running';
  }

  public handleVisibilityChange(isHidden: boolean): void {
    if (!this.ctx) return;
    if (isHidden && !this.config.backgroundAudio) {
      if (this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    } else if (!isHidden) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    }
  }

  public isRunning(): boolean {
    return (
      this.isInitialized &&
      this.ctx?.state === 'running' &&
      this.isAmbientRunning
    );
  }

  public updateSettings(opts: {
    sfxEnabled: boolean;
    sfxVolume: number;
    ambientEnabled: boolean;
    ambientVolume: number;
    environmentEffectsEnabled: boolean;
    musicEnabled: boolean;
    musicVolume: number;
    backgroundAudio: boolean;
  }): void {
    this.config.sfxEnabled = opts.sfxEnabled;
    this.config.sfxVolume = Math.max(0, Math.min(1, opts.sfxVolume / 100));
    this.config.ambientEnabled = opts.ambientEnabled;
    this.config.ambientVolume = Math.max(0, Math.min(1, opts.ambientVolume / 100));
    this.config.environmentEffectsEnabled = opts.environmentEffectsEnabled;
    this.config.musicEnabled = opts.musicEnabled;
    this.config.musicVolume = Math.max(0, Math.min(1, opts.musicVolume / 100));
    this.config.backgroundAudio = opts.backgroundAudio;

    this.applyVolumes();

    if (this.ctx && this.ctx.state === 'running') {
      if (opts.ambientEnabled && !this.isAmbientRunning) {
        this.startNecroticAmbience();
      } else if (!opts.ambientEnabled && this.isAmbientRunning) {
        this.stopNecroticAmbience();
      }

      if (opts.musicEnabled && this.currentMusicKey && !this.currentMusicSource) {
        this.startMusicTrackIfAvailable(this.currentMusicKey);
      } else if (!opts.musicEnabled && this.currentMusicSource) {
        this.stopMusicSourceOnly();
      }
    }
  }

  private applyVolumes(): void {
    if (
      !this.ctx ||
      !this.masterGain ||
      !this.ambientGain ||
      !this.sfxGain ||
      !this.musicGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(1.0, now, 0.05);

    const ambientLevel = this.config.ambientEnabled
      ? this.config.ambientVolume * 1.65
      : 0;
    const sfxActive =
      this.config.sfxEnabled && this.config.environmentEffectsEnabled;
    const sfxLevel = sfxActive ? this.config.sfxVolume * 2.25 : 0;
    const musicLevel = this.config.musicEnabled ? this.config.musicVolume : 0;

    this.ambientGain.gain.setTargetAtTime(ambientLevel, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(sfxLevel, now, 0.04);
    this.musicGain.gain.setTargetAtTime(musicLevel, now, 0.08);
  }

  public playMusicTrack(track: MusicTrackKey, loop = true): void {
    if (this.currentMusicKey === track && this.currentMusicSource) return;
    this.currentMusicKey = track;
    this.stopMusicSourceOnly();
    if (!this.config.musicEnabled) return;
    this.startMusicTrackIfAvailable(track, loop);
  }

  public stopMusicTrack(): void {
    this.currentMusicKey = null;
    this.stopMusicSourceOnly();
  }

  private stopMusicSourceOnly(): void {
    if (this.currentMusicSource) {
      try {
        this.currentMusicSource.stop();
        this.currentMusicSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.currentMusicSource = null;
    }
  }

  private startMusicTrackIfAvailable(track: MusicTrackKey, loop = true): void {
    const url = resolveAudioUrl(MUSIC_TRACK_PATHS[track]);
    if (!url) return;
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || ctx.state !== 'running') return;

    void this.getOrLoadBuffer(url).then((buf) => {
      if (
        !buf ||
        !this.ctx ||
        !this.musicGain ||
        !this.config.musicEnabled ||
        this.currentMusicKey !== track
      ) {
        return;
      }
      this.stopMusicSourceOnly();
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = loop;
      src.connect(this.musicGain);
      src.onended = () => {
        if (this.currentMusicSource === src) {
          this.currentMusicSource = null;
        }
      };
      src.start();
      this.currentMusicSource = src;
    });
  }

  public startNecroticAmbience(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.ambientGain || this.isAmbientRunning) return;

    this.isAmbientRunning = true;

    const customAmbientUrl = resolveAudioUrl('audio/ambient/niebla_necrotica');
    if (customAmbientUrl) {
      this.isAmbientUsingMp3 = true;
      void this.getOrLoadBuffer(customAmbientUrl).then((buf) => {
        if (!buf || !this.ctx || !this.ambientGain || !this.isAmbientRunning) {
          return;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.connect(this.ambientGain);
        src.start();
        this.ambientNodes.push(src);
      });
      return;
    }

    this.isAmbientUsingMp3 = false;
    const now = ctx.currentTime;

    // 1. Deep + mid-range necrotic magic choir/drone
    const droneFreqs = [55.0, 82.41, 110.0, 164.81, 220.0, 233.08];
    const droneGains = [0.34, 0.26, 0.24, 0.18, 0.12, 0.075];

    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(520, now);
    droneFilter.Q.setValueAtTime(3.2, now);

    const droneLfo = ctx.createOscillator();
    const droneLfoGain = ctx.createGain();
    droneLfo.type = 'sine';
    droneLfo.frequency.setValueAtTime(0.11, now);
    droneLfoGain.gain.setValueAtTime(220, now);
    droneLfo.connect(droneLfoGain);
    droneLfoGain.connect(droneFilter.frequency);
    droneLfo.start(now);

    droneFilter.connect(this.ambientGain);
    this.ambientNodes.push(droneFilter, droneLfo, droneLfoGain);

    droneFreqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx - 2.5) * 9, now);

      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(droneGains[idx], now + 1.2);

      osc.connect(g);
      g.connect(droneFilter);
      osc.start(now);
      this.ambientNodes.push(osc, g);
    });

    // 2. Spectral necrotic howling wind
    const bufferSize = ctx.sampleRate * 4;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = output[i];
      output[i] *= 3.4;
    }

    const windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(620, now);
    windFilter.Q.setValueAtTime(3.6, now);

    const windLfo = ctx.createOscillator();
    const windLfoGain = ctx.createGain();
    windLfo.type = 'sine';
    windLfo.frequency.setValueAtTime(0.08, now);
    windLfoGain.gain.setValueAtTime(340, now);
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start(now);

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.001, now);
    windGain.gain.exponentialRampToValueAtTime(0.62, now + 1.4);

    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.ambientGain);
    windSource.start(now);

    this.ambientNodes.push(windSource, windFilter, windLfo, windLfoGain, windGain);

    window.setTimeout(() => {
      if (this.isAmbientRunning && this.config.ambientEnabled) {
        this.triggerSoulShimmer();
      }
    }, 350);

    // 3. Periodic eerie emerald crystal / soul shimmer resonance
    this.chimeIntervalId = window.setInterval(() => {
      if (!this.ctx || !this.ambientGain || !this.config.ambientEnabled) return;
      if (this.ctx.state !== 'running') return;
      this.triggerSoulShimmer();
    }, 4200);
  }

  private triggerSoulShimmer(): void {
    if (!this.ctx || !this.ambientGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const scale = [329.63, 440, 466.16, 523.25, 659.25, 698.46];
    const freq = scale[Math.floor(Math.random() * scale.length)];

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 1.5, now);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 1.25, now);
    filter.Q.setValueAtTime(2.6, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 4.0);
    osc2.stop(now + 4.0);
  }

  public stopNecroticAmbience(): void {
    this.isAmbientRunning = false;
    this.isAmbientUsingMp3 = false;
    if (this.chimeIntervalId !== null) {
      window.clearInterval(this.chimeIntervalId);
      this.chimeIntervalId = null;
    }
    this.ambientNodes.forEach((node) => {
      try {
        if (
          'stop' in node &&
          typeof (node as AudioScheduledSourceNode).stop === 'function'
        ) {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    });
    this.ambientNodes = [];
  }

  public playChainTransition(direction: 'pull_out' | 'deploy_in'): void {
    if (!this.config.sfxEnabled || !this.config.environmentEffectsEnabled) {
      return;
    }
    const mp3Name =
      direction === 'pull_out'
        ? 'audio/sfx/ui/cadena_salida'
        : 'audio/sfx/ui/cadena_entrada';
    if (this.playMp3Sfx(mp3Name, 0.9)) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const linkCount = direction === 'pull_out' ? 7 : 6;
    const baseDelay = direction === 'pull_out' ? 0.032 : 0.042;

    for (let i = 0; i < linkCount; i++) {
      const t = now + i * baseDelay + (Math.random() * 0.014 - 0.007);
      const decay = 0.11 + Math.random() * 0.06;
      const intensity =
        direction === 'pull_out'
          ? 0.56 * (1 - i * 0.07)
          : 0.36 + (i / linkCount) * 0.34;

      this.playMetallicLink(ctx, t, decay, intensity);
    }

    const thudTime = direction === 'pull_out' ? now + 0.02 : now + 0.24;
    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = 'triangle';
    thudOsc.frequency.setValueAtTime(
      direction === 'pull_out' ? 140 : 115,
      thudTime
    );
    thudOsc.frequency.exponentialRampToValueAtTime(38, thudTime + 0.2);

    thudGain.gain.setValueAtTime(0.001, thudTime);
    thudGain.gain.linearRampToValueAtTime(0.85, thudTime + 0.012);
    thudGain.gain.exponentialRampToValueAtTime(0.001, thudTime + 0.24);

    thudOsc.connect(thudGain);
    thudGain.connect(this.sfxGain);
    thudOsc.start(thudTime);
    thudOsc.stop(thudTime + 0.26);
  }

  private playMetallicLink(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    volume: number
  ): void {
    if (!this.sfxGain) return;

    const freqs = [
      1150 + Math.random() * 280,
      1920 + Math.random() * 340,
      3050 + Math.random() * 480,
    ];

    const linkGain = ctx.createGain();
    linkGain.gain.setValueAtTime(0.0001, startTime);
    linkGain.gain.linearRampToValueAtTime(volume, startTime + 0.004);
    linkGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(750, startTime);

    linkGain.connect(hp);
    hp.connect(this.sfxGain);

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const partialGain = ctx.createGain();
      osc.type = idx === 0 ? 'square' : 'sine';
      osc.frequency.setValueAtTime(f, startTime);
      osc.frequency.exponentialRampToValueAtTime(
        f * 0.94,
        startTime + duration
      );
      partialGain.gain.setValueAtTime(idx === 0 ? 0.32 : 0.55, startTime);
      osc.connect(partialGain);
      partialGain.connect(linkGain);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.01);
    });

    const noiseLen = Math.floor(ctx.sampleRate * 0.05);
    const buf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (noiseLen * 0.32));
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400 + Math.random() * 900, startTime);
    bp.Q.setValueAtTime(2.8, startTime);

    noiseSrc.connect(bp);
    bp.connect(linkGain);
    noiseSrc.start(startTime);
  }

  public playHover(): void {
    if (!this.config.sfxEnabled) return;
    if (this.playMp3Sfx('audio/sfx/ui/hover', 0.6)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.05);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playClick(): void {
    if (!this.config.sfxEnabled) return;
    if (this.playMp3Sfx('audio/sfx/ui/click', 0.85)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    this.playMetallicLink(ctx, now, 0.085, 0.52);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
    gain.gain.setValueAtTime(0.62, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playSaveConfirm(): void {
    if (!this.config.sfxEnabled) return;
    if (this.playMp3Sfx('audio/sfx/ui/confirmar_guardado', 0.9)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [220, 329.63, 440].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      g.gain.setValueAtTime(0.001, now + i * 0.045);
      g.gain.linearRampToValueAtTime(0.45, now + i * 0.045 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.6);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.65);
    });
  }

  public playNecroticBookOpen(actIndex = 0): void {
    if (!this.config.sfxEnabled) return;
    if (this.playMp3Sfx('audio/sfx/ui/libro_campana', 0.95)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = 'triangle';
    thudOsc.frequency.setValueAtTime(128, now);
    thudOsc.frequency.exponentialRampToValueAtTime(40, now + 0.22);
    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.linearRampToValueAtTime(0.65, now + 0.012);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    thudOsc.connect(thudGain);
    thudGain.connect(this.sfxGain);
    thudOsc.start(now);
    thudOsc.stop(now + 0.27);

    const windLen = Math.floor(ctx.sampleRate * 0.55);
    const windBuf = ctx.createBuffer(1, windLen, ctx.sampleRate);
    const windData = windBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < windLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.05 * white) / 1.05;
      const env = Math.sin((i / windLen) * Math.PI);
      windData[i] = last * 3.2 * env;
    }
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = windBuf;

    const windBp = ctx.createBiquadFilter();
    windBp.type = 'bandpass';
    windBp.frequency.setValueAtTime(380, now);
    windBp.frequency.exponentialRampToValueAtTime(1380, now + 0.18);
    windBp.frequency.exponentialRampToValueAtTime(480, now + 0.54);
    windBp.Q.setValueAtTime(2.8, now);

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.001, now);
    windGain.gain.linearRampToValueAtTime(0.75, now + 0.09);
    windGain.gain.exponentialRampToValueAtTime(0.001, now + 0.54);

    windSrc.connect(windBp);
    windBp.connect(windGain);
    windGain.connect(this.sfxGain);
    windSrc.start(now);

    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(260, now);
    droneFilter.frequency.exponentialRampToValueAtTime(1150, now + 0.16);
    droneFilter.frequency.exponentialRampToValueAtTime(360, now + 0.65);
    droneFilter.Q.setValueAtTime(3.0, now);

    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.001, now);
    droneGain.gain.linearRampToValueAtTime(0.32, now + 0.08);
    droneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);

    droneFilter.connect(droneGain);
    droneGain.connect(this.sfxGain);

    const semitoneShift = Math.pow(2, ((actIndex % 5) - 2) / 12);
    [110.0, 164.81, 233.08].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 1 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq * semitoneShift, now);
      osc.connect(droneFilter);
      osc.start(now);
      osc.stop(now + 0.7);
    });

    const shimmerScale = [
      329.63, 440, 466.16, 523.25, 659.25, 698.46, 587.33, 493.88,
    ];
    const shimmerFreq = shimmerScale[actIndex % shimmerScale.length];
    const sOsc1 = ctx.createOscillator();
    const sOsc2 = ctx.createOscillator();
    const sFilter = ctx.createBiquadFilter();
    const sGain = ctx.createGain();

    sOsc1.type = 'sine';
    sOsc2.type = 'triangle';
    sOsc1.frequency.setValueAtTime(shimmerFreq, now + 0.05);
    sOsc2.frequency.setValueAtTime(shimmerFreq * 1.5, now + 0.05);

    sFilter.type = 'bandpass';
    sFilter.frequency.setValueAtTime(shimmerFreq * 1.2, now + 0.05);
    sFilter.Q.setValueAtTime(2.6, now + 0.05);

    sGain.gain.setValueAtTime(0.0001, now + 0.05);
    sGain.gain.linearRampToValueAtTime(0.34, now + 0.16);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

    sOsc1.connect(sFilter);
    sOsc2.connect(sFilter);
    sFilter.connect(sGain);
    sGain.connect(this.sfxGain);

    sOsc1.start(now + 0.05);
    sOsc2.start(now + 0.05);
    sOsc1.stop(now + 0.88);
    sOsc2.stop(now + 0.88);
  }

  // === Gameplay RTS SFX with .mp3 priority & Web Audio fallback ===

  public playUnitSelect(): void {
    if (!this.config.sfxEnabled) return;
    if (this.playMp3Sfx('audio/sfx/units/seleccion_unidad', 0.85)) return;
    this.playClick();
  }

  public playOrderMove(): void {
    if (!this.config.sfxEnabled) return;
    if (this.playMp3Sfx('audio/sfx/units/mover_orden', 0.85)) return;
    this.playHover();
  }

  public playOrderAttack(): void {
    if (!this.config.sfxEnabled) return;
    if (this.playMp3Sfx('audio/sfx/units/atacar_orden', 0.9)) return;
    this.playClick();
  }

  public playCombatHit(isRanged: boolean): void {
    if (!this.config.sfxEnabled) return;
    const path = isRanged
      ? 'audio/sfx/units/descarga_magica'
      : 'audio/sfx/units/ataque_espada';
    if (this.playMp3Sfx(path, 0.72)) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isRanged ? 'sine' : 'sawtooth';
    osc.frequency.setValueAtTime(isRanged ? 580 : 170, now);
    osc.frequency.exponentialRampToValueAtTime(isRanged ? 190 : 58, now + 0.08);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playGatherChop(): void {
    if (!this.config.sfxEnabled) return;
    if (this.playMp3Sfx('audio/sfx/units/talar_madera', 0.65)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.06);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playRepairTick(): void {
    if (!this.config.sfxEnabled) return;
    if (this.playMp3Sfx('audio/sfx/units/reparar', 0.65)) return;
  }

  public playBuildComplete(): void {
    if (!this.config.sfxEnabled) return;
    if (this.playMp3Sfx('audio/sfx/buildings/construccion_completa', 0.9)) return;
    this.playSaveConfirm();
  }

  public playTrainReady(): void {
    if (!this.config.sfxEnabled) return;
    if (this.playMp3Sfx('audio/sfx/buildings/entrenamiento_listo', 0.9)) return;
    this.playSaveConfirm();
  }

  /**
   * Plays an optional .mp3 voiceover clip from public/assets/audio/campaign/ if present.
   * Returns a stop function, or null when no custom audio file exists on disk.
   */
  public async playCinematicVoiceMp3(
    relativeAudioBase: string,
    volumeScale = 1.0
  ): Promise<(() => void) | null> {
    const url = resolveAudioUrl(relativeAudioBase);
    if (!url) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return null;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore autoplay restrictions
      }
    }

    const buf = await this.getOrLoadBuffer(url);
    if (!buf || !this.ctx || !this.masterGain) return null;

    const src = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    src.buffer = buf;
    gain.gain.setValueAtTime(volumeScale, this.ctx.currentTime);
    src.connect(gain);
    gain.connect(this.masterGain);
    src.start();

    return () => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already stopped
      }
    };
  }

  /**
   * Deep necrotic bell & sub-bass resonance for campaign cinematic transitions & title reveal.
   */
  public playCinematicBoom(): void {
    if (!this.config.sfxEnabled) return;
    if (this.playMp3Sfx('audio/sfx/ui/cinematica_impacto', 0.95)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 1.8);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.95, now + 0.04);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 2.25);

    [110, 164.81, 220, 329.63].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.04);
      g.gain.setValueAtTime(0.0001, now + 0.04);
      g.gain.linearRampToValueAtTime(0.24 / (idx + 1), now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + 0.04);
      osc.stop(now + 2.65);
    });
  }
}

export const necroticAudio = new NecroticAudioEngine();
