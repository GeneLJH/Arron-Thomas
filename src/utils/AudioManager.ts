import { useEffect, useState } from 'react';

export interface BgmAudioDefaults {
  masterVolume: number;
  bgmVolume: number;
  fadeInMs: number;
  fadeOutMs: number;
  crossfadeMs: number;
  silentFallbackOnMissing: boolean;
}

export interface BgmTrackSpec {
  title: string;
  sourceWav?: string;
  src: string;
  fallbackWav?: string;
  fallbackTrackId?: string;
  status?: 'uploaded' | 'pending' | string;
  volume?: number;
  loop?: boolean;
}

export interface BgmManifest {
  version: string;
  standardTrackCount: number;
  uploadedCount: number;
  audioDefaults: BgmAudioDefaults;
  tracks: Record<string, BgmTrackSpec>;
  aliases: Record<string, string>;
  stopCommands: string[];
}

export type BgmPlaybackStatus =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'awaiting_gesture'
  | 'missing'
  | 'muted';

export interface AudioManagerSnapshot {
  manifestLoaded: boolean;
  manifest: BgmManifest;
  muted: boolean;
  bgmVolume: number; // 0..1 user slider
  masterVolume: number;
  status: BgmPlaybackStatus;
  requestedBgmKey: string | null;
  currentTrackId: string | null;
  currentTrackTitle: string | null;
  activeSrc: string | null;
  missingAudioDetected: boolean;
}

export const BGM_MANIFEST_URL = '/data/bgm_manifest.json';

const STORAGE_MUTED_KEY = 'crimson_scar_audio_muted_v1';
const STORAGE_BGM_VOLUME_KEY = 'crimson_scar_audio_bgm_volume_v1';

/** Crisp crossfade timing constants (zero-latency fade-out + smooth fade-in) */
export const CROSSFADE_OUT_MS = 700; // 600ms~800ms immediate outgoing fade-out
export const CROSSFADE_IN_MS = 800; // 800ms incoming fade-in synced to live volume slider

export const FALLBACK_BGM_MANIFEST: BgmManifest = {
  version: '2.0.0',
  standardTrackCount: 28,
  uploadedCount: 9,
  audioDefaults: {
    masterVolume: 0.8,
    bgmVolume: 0.75,
    fadeInMs: 800,
    fadeOutMs: 700,
    crossfadeMs: 800,
    silentFallbackOnMissing: true,
  },
  tracks: {
    'BGM-01': {
      title: '王座上的谎言',
      sourceWav: '01-王座上的谎言.wav',
      src: '/assets/audio/bgm/01_throne_of_lies.mp3',
      fallbackWav: '/assets/audio/bgm/01-王座上的谎言.wav',
      status: 'uploaded',
      volume: 0.78,
      loop: true,
    },
    'BGM-02': {
      title: '白昼王都的巡礼',
      sourceWav: '02-白昼王都的巡礼.wav',
      src: '/assets/audio/bgm/02_daylight_capital.mp3',
      fallbackWav: '/assets/audio/bgm/02-白昼王都的巡礼.wav',
      status: 'uploaded',
      volume: 0.75,
      loop: true,
    },
    'BGM-03': {
      title: '灰烬与铁锈的街道',
      sourceWav: '03-灰烬与铁锈的街道.wav',
      src: '/assets/audio/bgm/03_ash_and_rust_streets.mp3',
      fallbackWav: '/assets/audio/bgm/03-灰烬与铁锈的街道.wav',
      status: 'uploaded',
      volume: 0.78,
      loop: true,
    },
    'BGM-04': {
      title: '午夜微醺',
      sourceWav: '04.-午夜微醺.wav',
      src: '/assets/audio/bgm/04_midnight_tipsy.mp3',
      fallbackWav: '/assets/audio/bgm/04.-午夜微醺.wav',
      status: 'uploaded',
      volume: 0.75,
      loop: true,
    },
    'BGM-05': {
      title: '红披风下的暖阳',
      sourceWav: '05.-红披风下的暖阳.wav',
      src: '/assets/audio/bgm/05_warmth_under_crimson.mp3',
      fallbackWav: '/assets/audio/bgm/05.-红披风下的暖阳.wav',
      status: 'uploaded',
      volume: 0.75,
      loop: true,
    },
    'BGM-06': {
      title: '绯红讨伐曲',
      sourceWav: '06-绯红讨伐曲.wav',
      src: '/assets/audio/bgm/06_crimson_crusade.mp3',
      fallbackWav: '/assets/audio/bgm/06-绯红讨伐曲.wav',
      status: 'uploaded',
      volume: 0.72,
      loop: true,
    },
    'BGM-07': {
      title: '醒悟之刃',
      sourceWav: '07-醒悟之刃.wav',
      src: '/assets/audio/bgm/07_blade_of_awakening.mp3',
      fallbackWav: '/assets/audio/bgm/07-醒悟之刃.wav',
      status: 'uploaded',
      volume: 0.74,
      loop: true,
    },
    'BGM-08': {
      title: '高塔的铁壁',
      sourceWav: '08-高塔的铁壁.wav',
      src: '/assets/audio/bgm/08_iron_wall_of_tower.mp3',
      fallbackWav: '/assets/audio/bgm/08-高塔的铁壁.wav',
      status: 'uploaded',
      volume: 0.74,
      loop: true,
    },
    'BGM-09': {
      title: '斩断沙漏之刻',
      sourceWav: '09-斩断沙漏之刻.wav',
      src: '/assets/audio/bgm/09_sever_the_hourglass.mp3',
      fallbackWav: '/assets/audio/bgm/09-斩断沙漏之刻.wav',
      status: 'uploaded',
      volume: 0.78,
      loop: true,
    },
  },
  aliases: {},
  stopCommands: ['STOP', 'NONE', 'SILENCE'],
};

export interface AudioElementLike {
  src: string;
  loop: boolean;
  preload: string;
  volume: number;
  paused: boolean;
  ended: boolean;
  currentTime: number;
  play: () => Promise<void> | void;
  pause: () => void;
  load: () => void;
  removeAttribute?: (name: string) => void;
  addEventListener: (
    event: string,
    handler: () => void,
    options?: { once?: boolean }
  ) => void;
  removeEventListener: (event: string, handler: () => void) => void;
}

interface AudioDeck {
  id: 'A' | 'B';
  audio: AudioElementLike;
  trackId: string | null;
  resolvedPlayTrackId: string | null;
  src: string | null;
  trackVolume: number;
  fadeCancel: (() => void) | null;
  errorCleanup: (() => void) | null;
}

interface CandidateAudioSource {
  url: string;
  resolvedPlayTrackId: string;
  trackVolume: number;
  loop: boolean;
}

export interface AudioManagerOptions {
  manifest?: BgmManifest;
  skipAutoFetch?: boolean;
  audioFactory?: () => AudioElementLike;
}

function clamp01(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(1, val));
}

function safeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function loadStoredMuted(): boolean {
  const store = safeStorage();
  if (!store) return false;
  try {
    return store.getItem(STORAGE_MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

function loadStoredBgmVolume(defaultVol: number): number {
  const store = safeStorage();
  if (!store) return defaultVol;
  try {
    const raw = store.getItem(STORAGE_BGM_VOLUME_KEY);
    if (raw === null) return defaultVol;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clamp01(parsed) : defaultVol;
  } catch {
    return defaultVol;
  }
}

export class AudioManager {
  private manifest: BgmManifest;
  private manifestLoaded = false;
  private manifestPromise: Promise<BgmManifest> | null = null;
  private audioFactory: (() => AudioElementLike) | null = null;

  private muted: boolean = loadStoredMuted();
  private bgmVolume: number;
  private status: BgmPlaybackStatus;
  private requestedBgmKey: string | null = null;
  private currentTrackId: string | null = null;
  private currentTrackTitle: string | null = null;
  private activeSrc: string | null = null;
  private missingAudioDetected = false;

  // Dual-deck persistent HTMLAudioElements (Deck A / Deck B, both loop = true)
  private deckA: AudioDeck | null = null;
  private deckB: AudioDeck | null = null;
  private activeDeck: AudioDeck | null = null;

  // Monotonically increasing transition guard to cancel superseded fades / async callbacks
  private transitionId = 0;

  private missingUrlCache = new Set<string>();
  private availableUrlCache = new Set<string>();
  private preloadedAudioMap = new Map<string, AudioElementLike>();
  private pendingPreloadKeys = new Set<string>();

  private listeners = new Set<() => void>();
  private cachedSnapshot: AudioManagerSnapshot | null = null;
  private gestureUnlocked = false;
  private onMuteChangeCallback: ((muted: boolean) => void) | null = null;

  constructor(options?: AudioManagerOptions) {
    this.manifest = options?.manifest || FALLBACK_BGM_MANIFEST;
    this.manifestLoaded = Boolean(options?.manifest);
    this.audioFactory = options?.audioFactory || null;
    this.bgmVolume = loadStoredBgmVolume(this.manifest.audioDefaults.bgmVolume);
    this.status = this.muted ? 'muted' : 'idle';

    if (!options?.skipAutoFetch && typeof window !== 'undefined') {
      void this.initManifest();
    }
  }

  private createAudioElement(): AudioElementLike | null {
    if (this.audioFactory) {
      return this.audioFactory();
    }
    if (typeof Audio !== 'undefined') {
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      return el;
    }
    return null;
  }

  private ensureDecks(): { deckA: AudioDeck; deckB: AudioDeck } | null {
    if (this.deckA && this.deckB) {
      return { deckA: this.deckA, deckB: this.deckB };
    }
    const audioA = this.createAudioElement();
    const audioB = this.createAudioElement();
    if (!audioA || !audioB) return null;

    audioA.loop = true;
    audioA.preload = 'auto';
    audioA.volume = 0;

    audioB.loop = true;
    audioB.preload = 'auto';
    audioB.volume = 0;

    this.deckA = {
      id: 'A',
      audio: audioA,
      trackId: null,
      resolvedPlayTrackId: null,
      src: null,
      trackVolume: 0.75,
      fadeCancel: null,
      errorCleanup: null,
    };
    this.deckB = {
      id: 'B',
      audio: audioB,
      trackId: null,
      resolvedPlayTrackId: null,
      src: null,
      trackVolume: 0.75,
      fadeCancel: null,
      errorCleanup: null,
    };
    return { deckA: this.deckA, deckB: this.deckB };
  }

  public bindMuteSync(cb: (muted: boolean) => void): void {
    this.onMuteChangeCallback = cb;
    cb(this.muted);
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    this.cachedSnapshot = null;
    this.listeners.forEach((fn) => fn());
  }

  public getSnapshot(): AudioManagerSnapshot {
    if (!this.cachedSnapshot) {
      this.cachedSnapshot = {
        manifestLoaded: this.manifestLoaded,
        manifest: this.manifest,
        muted: this.muted,
        bgmVolume: this.bgmVolume,
        masterVolume: this.manifest.audioDefaults.masterVolume,
        status: this.status,
        requestedBgmKey: this.requestedBgmKey,
        currentTrackId: this.currentTrackId,
        currentTrackTitle: this.currentTrackTitle,
        activeSrc: this.activeSrc,
        missingAudioDetected: this.missingAudioDetected,
      };
    }
    return this.cachedSnapshot;
  }

  /**
   * Fetch `/data/bgm_manifest.json` on boot; cached singleton with safe fallback.
   */
  public async initManifest(): Promise<BgmManifest> {
    if (this.manifestLoaded) return this.manifest;
    if (this.manifestPromise) return this.manifestPromise;

    this.manifestPromise = (async () => {
      try {
        const res = await fetch(BGM_MANIFEST_URL, { cache: 'no-cache' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as Partial<BgmManifest>;
        if (!data || !data.tracks || typeof data.tracks !== 'object') {
          throw new Error('Invalid bgm_manifest.json structure');
        }
        const defaults: BgmAudioDefaults = {
          ...FALLBACK_BGM_MANIFEST.audioDefaults,
          ...(data.audioDefaults || {}),
        };
        this.manifest = {
          version: data.version || FALLBACK_BGM_MANIFEST.version,
          standardTrackCount: data.standardTrackCount || Object.keys(data.tracks).length,
          uploadedCount: data.uploadedCount || 9,
          audioDefaults: defaults,
          tracks: data.tracks,
          aliases: data.aliases || {},
          stopCommands:
            Array.isArray(data.stopCommands) && data.stopCommands.length > 0
              ? data.stopCommands
              : FALLBACK_BGM_MANIFEST.stopCommands,
        };
        const store = safeStorage();
        if (!store || store.getItem(STORAGE_BGM_VOLUME_KEY) === null) {
          this.bgmVolume = clamp01(defaults.bgmVolume);
        }
        this.manifestLoaded = true;
        this.emit();

        // Flush any queued chapter preloads now that aliases & fallbackTrackIds are known
        if (this.pendingPreloadKeys.size > 0) {
          const queued = Array.from(this.pendingPreloadKeys);
          this.pendingPreloadKeys.clear();
          this.preloadBgms(queued);
        }

        // If a track was requested before manifest finished loading, re-evaluate cleanly
        if (this.requestedBgmKey && (!this.activeDeck || !this.activeDeck.src)) {
          void this.playBgm(this.requestedBgmKey, { forceRetry: false });
        }
        return this.manifest;
      } catch {
        this.manifestLoaded = true;
        this.emit();
        return this.manifest;
      } finally {
        this.manifestPromise = null;
      }
    })();

    return this.manifestPromise;
  }

  public isStopCommand(rawKey: string | null | undefined): boolean {
    if (!rawKey) return true;
    const trimmed = rawKey.trim();
    if (!trimmed) return true;
    const upper = trimmed.toUpperCase();
    return this.manifest.stopCommands.some((cmd) => cmd.trim().toUpperCase() === upper);
  }

  /**
   * Resolves a raw BGM identifier through `aliases` to a canonical track ID in `tracks`.
   */
  public resolveTrackId(rawKey: string | null | undefined): string | null {
    if (!rawKey || this.isStopCommand(rawKey)) return null;
    const trimmed = rawKey.trim();
    const visited = new Set<string>();
    let current = trimmed;

    while (current && !visited.has(current)) {
      visited.add(current);
      if (this.manifest.tracks[current]) {
        return current;
      }
      if (this.manifest.aliases[current]) {
        current = this.manifest.aliases[current];
        continue;
      }
      const upper = current.toUpperCase();
      const ciAliasKey = Object.keys(this.manifest.aliases).find(
        (k) => k.toUpperCase() === upper
      );
      if (ciAliasKey) {
        current = this.manifest.aliases[ciAliasKey];
        continue;
      }
      const ciTrackKey = Object.keys(this.manifest.tracks).find(
        (k) => k.toUpperCase() === upper
      );
      if (ciTrackKey) {
        return ciTrackKey;
      }
      break;
    }

    return null;
  }

  /**
   * Builds the ordered, synchronous candidate chain for a canonical track ID.
   * For `pending` tracks that declare a `fallbackTrackId` (whose `.mp3` is already uploaded),
   * resolves directly to the uploaded fallback `.mp3` first with ZERO network-probe delay.
   */
  public buildCandidateSources(
    trackId: string,
    includePendingPrimary = false
  ): CandidateAudioSource[] {
    const candidates: CandidateAudioSource[] = [];
    const seenUrls = new Set<string>();
    const visitedTracks = new Set<string>();

    const pushCandidate = (
      url: string | undefined,
      resolvedPlayTrackId: string,
      trackVolume: number,
      loop: boolean
    ) => {
      if (!url || seenUrls.has(url)) return;
      seenUrls.add(url);
      candidates.push({ url, resolvedPlayTrackId, trackVolume, loop });
    };

    let curId: string | undefined = trackId;
    while (curId && !visitedTracks.has(curId)) {
      visitedTracks.add(curId);
      const spec: BgmTrackSpec | undefined = this.manifest.tracks[curId];
      if (!spec) break;

      const vol = typeof spec.volume === 'number' ? clamp01(spec.volume) : 0.75;
      const loop = spec.loop !== false;
      const isPendingWithFallback =
        spec.status === 'pending' &&
        Boolean(spec.fallbackTrackId) &&
        !this.availableUrlCache.has(spec.src) &&
        !includePendingPrimary;

      if (!isPendingWithFallback) {
        pushCandidate(spec.src, curId, vol, loop);
        pushCandidate(spec.fallbackWav, curId, vol, loop);
      }

      curId = spec.fallbackTrackId;
    }

    // If everything was skipped (e.g. pending track whose fallback didn't exist), include primary spec.src last
    if (candidates.length === 0) {
      const spec = this.manifest.tracks[trackId];
      if (spec) {
        const vol = typeof spec.volume === 'number' ? clamp01(spec.volume) : 0.75;
        const loop = spec.loop !== false;
        pushCandidate(spec.src, trackId, vol, loop);
        pushCandidate(spec.fallbackWav, trackId, vol, loop);
      }
    }

    return candidates;
  }

  /**
   * Synchronously resolves a raw BGM key (through `aliases` and `fallbackTrackId`)
   * to its final playable `.mp3` path.
   */
  public resolveFinalAudioPath(rawKey: string | null | undefined): string | null {
    const canonicalId = this.resolveTrackId(rawKey);
    if (!canonicalId) return null;
    const candidates = this.buildCandidateSources(canonicalId, false);
    const viable = candidates.find((c) => !this.missingUrlCache.has(c.url));
    return viable?.url || candidates[0]?.url || null;
  }

  /**
   * Background-warms deduplicated final `.mp3` files (`preload = 'auto'`) for a chapter
   * or upcoming scenes so switches happen with zero network/decode stall.
   */
  public preloadBgms(
    rawKeys: Array<string | null | undefined>,
    maxCount?: number
  ): string[] {
    if (!this.manifestLoaded) {
      for (const key of rawKeys) {
        if (key && key.trim()) this.pendingPreloadKeys.add(key.trim());
      }
    }

    const urlsToWarm: string[] = [];
    const seen = new Set<string>();

    for (const rawKey of rawKeys) {
      const url = this.resolveFinalAudioPath(rawKey);
      if (!url || seen.has(url) || this.missingUrlCache.has(url)) continue;
      seen.add(url);
      urlsToWarm.push(url);
      if (typeof maxCount === 'number' && maxCount > 0 && urlsToWarm.length >= maxCount) {
        break;
      }
    }

    const newlyPreloaded: string[] = [];
    for (const url of urlsToWarm) {
      if (this.preloadedAudioMap.has(url)) continue;
      const el = this.createAudioElement();
      if (!el) break;
      el.preload = 'auto';
      el.loop = true;
      el.volume = 0;
      const onError = () => {
        this.missingUrlCache.add(url);
        this.preloadedAudioMap.delete(url);
      };
      const onReady = () => {
        this.availableUrlCache.add(url);
      };
      el.addEventListener('error', onError, { once: true });
      el.addEventListener('canplay', onReady, { once: true });
      try {
        el.src = url;
        el.load();
      } catch {
        // Silent fallback in non-audio environments
      }
      this.preloadedAudioMap.set(url, el);
      newlyPreloaded.push(url);
    }

    return newlyPreloaded;
  }

  private computeEffectiveVolume(trackVolume: number): number {
    if (this.muted) return 0;
    const master = clamp01(this.manifest.audioDefaults.masterVolume);
    return clamp01(master * this.bgmVolume * clamp01(trackVolume));
  }

  private cancelDeckFade(deck: AudioDeck | null): void {
    if (!deck) return;
    if (deck.fadeCancel) {
      deck.fadeCancel();
      deck.fadeCancel = null;
    }
  }

  private clearDeckErrorListener(deck: AudioDeck | null): void {
    if (!deck) return;
    if (deck.errorCleanup) {
      deck.errorCleanup();
      deck.errorCleanup = null;
    }
  }

  /**
   * Smooth volume ramp with dynamic target evaluation (`getTargetVol`) so dragging the
   * top-right volume slider mid-fade stays 100% synced and never overshoots or hardcodes 1.0.
   */
  private rampDeckVolume(
    deck: AudioDeck,
    fromVol: number,
    getTargetVol: () => number,
    durationMs: number,
    onDone?: () => void
  ): void {
    this.cancelDeckFade(deck);

    const dur = Math.max(0, durationMs);
    const startVol = clamp01(fromVol);

    if (dur <= 16) {
      try {
        deck.audio.volume = clamp01(getTargetVol());
      } catch {
        // ignore
      }
      onDone?.();
      return;
    }

    const startAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let cancelled = false;
    let rafId: number | null = null;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      cancelled = true;
      if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(rafId);
      }
      if (timerId !== null) {
        clearTimeout(timerId);
      }
    };

    deck.fadeCancel = cleanup;

    const step = () => {
      if (cancelled) return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const progress = Math.min(1, (now - startAt) / dur);
      const eased =
        progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      const endVol = clamp01(getTargetVol());
      const nextVol = clamp01(startVol + (endVol - startVol) * eased);
      try {
        deck.audio.volume = nextVol;
      } catch {
        // ignore
      }

      if (progress >= 1) {
        deck.fadeCancel = null;
        onDone?.();
        return;
      }

      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        timerId = setTimeout(step, 35);
      } else if (typeof requestAnimationFrame !== 'undefined') {
        rafId = requestAnimationFrame(step);
      } else {
        timerId = setTimeout(step, 25);
      }
    };

    try {
      deck.audio.volume = startVol;
    } catch {
      // ignore
    }
    step();
  }

  /**
   * Immediately (0ms) fades out an outgoing deck over 600–800ms, then pauses and rewinds it.
   */
  private fadeOutAndStopDeck(deck: AudioDeck, durationMs: number): void {
    this.clearDeckErrorListener(deck);
    const startVol = clamp01(deck.audio.volume);

    // If already silent or paused, stop immediately
    if (deck.audio.paused || startVol <= 0.001) {
      this.cancelDeckFade(deck);
      try {
        deck.audio.volume = 0;
        deck.audio.pause();
        deck.audio.currentTime = 0;
      } catch {
        // ignore
      }
      deck.trackId = null;
      deck.resolvedPlayTrackId = null;
      deck.src = null;
      return;
    }

    this.rampDeckVolume(
      deck,
      startVol,
      () => 0,
      durationMs,
      () => {
        try {
          deck.audio.volume = 0;
          deck.audio.pause();
          deck.audio.currentTime = 0;
        } catch {
          // ignore
        }
        if (this.activeDeck !== deck) {
          deck.trackId = null;
          deck.resolvedPlayTrackId = null;
          deck.src = null;
        }
      }
    );
  }

  /**
   * Stops current BGM with immediate graceful fade-out (default 700ms).
   */
  public stopBgm(fadeOutMs?: number): void {
    this.transitionId += 1;
    const fadeMs = Math.max(
      150,
      Math.min(800, fadeOutMs ?? this.manifest.audioDefaults.fadeOutMs ?? CROSSFADE_OUT_MS)
    );
    this.requestedBgmKey = null;
    this.currentTrackId = null;
    this.currentTrackTitle = null;
    this.activeSrc = null;

    const outgoing = this.activeDeck;
    this.activeDeck = null;

    if (outgoing) {
      this.fadeOutAndStopDeck(outgoing, fadeMs);
    }
    // Ensure the standby deck is also cleanly silent
    const other = outgoing === this.deckA ? this.deckB : this.deckA;
    if (other) {
      this.fadeOutAndStopDeck(other, 200);
    }

    this.status = this.muted ? 'muted' : 'idle';
    this.emit();
  }

  /**
   * Zero-latency dual-deck BGM playback & crossfade entry point:
   * 1. Checks `stopCommands` -> immediately fades out over 700ms.
   * 2. Resolves `aliases` + `fallbackTrackId` synchronously to the final `.mp3` path.
   * 3. If the final `.mp3` path matches the currently active deck -> seamless continuity (never restarts).
   * 4. If different -> increments `transitionId`, cancels stale fades, starts fading out old deck at 0ms
   *    (600-800ms -> pause), and simultaneously mounts & fades in the standby deck over 800ms synced to live slider volume.
   */
  public async playBgm(
    rawKey: string | null | undefined,
    options?: { forceRetry?: boolean; isSoundRoom?: boolean }
  ): Promise<void> {
    if (!this.manifestLoaded) {
      await this.initManifest();
    }

    if (this.isStopCommand(rawKey)) {
      this.stopBgm(this.manifest.audioDefaults.fadeOutMs);
      return;
    }

    const trimmedKey = (rawKey || '').trim();
    const canonicalId = this.resolveTrackId(trimmedKey);
    if (!canonicalId) {
      return;
    }

    const track = this.manifest.tracks[canonicalId];
    const forceRetry = Boolean(options?.forceRetry);
    const candidates = this.buildCandidateSources(canonicalId, forceRetry).filter(
      (c) => forceRetry || !this.missingUrlCache.has(c.url)
    );

    if (candidates.length === 0) {
      this.handleMissingAudio(canonicalId);
      return;
    }

    const primaryCandidate = candidates[0];

    // Continuity rule: if the final resolved audio file path is IDENTICAL to what's already playing
    // (including aliases / fallbackTrackId mapping to the same .mp3), keep playing seamlessly!
    if (
      !forceRetry &&
      this.activeDeck &&
      this.activeDeck.src === primaryCandidate.url &&
      !this.activeDeck.audio.ended
    ) {
      this.requestedBgmKey = trimmedKey;
      this.currentTrackId = canonicalId;
      this.currentTrackTitle = track?.title || canonicalId;
      this.activeDeck.trackId = canonicalId;
      this.activeDeck.resolvedPlayTrackId = primaryCandidate.resolvedPlayTrackId;
      this.activeDeck.trackVolume = primaryCandidate.trackVolume;

      if (!this.muted) {
        if (this.activeDeck.audio.paused && this.gestureUnlocked) {
          void this.startDeckPlayback(this.activeDeck, CROSSFADE_IN_MS, this.transitionId);
        } else if (!this.activeDeck.audio.paused && !this.activeDeck.fadeCancel) {
          this.rampDeckVolume(
            this.activeDeck,
            this.activeDeck.audio.volume,
            () => this.computeEffectiveVolume(primaryCandidate.trackVolume),
            260
          );
        }
      }
      this.emit();
      return;
    }

    const decks = this.ensureDecks();
    this.requestedBgmKey = trimmedKey;
    this.currentTrackId = canonicalId;
    this.currentTrackTitle = track?.title || canonicalId;

    if (!decks) {
      this.activeSrc = primaryCandidate.url;
      this.status = this.muted ? 'muted' : 'idle';
      this.emit();
      return;
    }

    // Increment transitionId & cancel stale timers immediately (prevents rapid-click overlap/stutter)
    const myTransitionId = ++this.transitionId;
    const outgoingDeck = this.activeDeck;
    const incomingDeck = outgoingDeck === decks.deckA ? decks.deckB : decks.deckA;

    // 0ms ZERO-DELAY FADE OUT of the old deck — NEVER wait for the new track to load!
    if (outgoingDeck) {
      this.fadeOutAndStopDeck(outgoingDeck, CROSSFADE_OUT_MS);
    }

    // Prepare standby deck immediately at 0ms
    this.cancelDeckFade(incomingDeck);
    this.clearDeckErrorListener(incomingDeck);
    this.activeDeck = incomingDeck;
    this.mountCandidateOnDeck(incomingDeck, canonicalId, candidates, 0, myTransitionId);
  }

  private mountCandidateOnDeck(
    deck: AudioDeck,
    canonicalId: string,
    candidates: CandidateAudioSource[],
    candidateIdx: number,
    myTransitionId: number
  ): void {
    if (myTransitionId !== this.transitionId || this.activeDeck !== deck) return;
    if (candidateIdx < 0 || candidateIdx >= candidates.length) {
      this.handleMissingAudio(canonicalId);
      return;
    }

    const candidate = candidates[candidateIdx];
    this.clearDeckErrorListener(deck);

    deck.trackId = canonicalId;
    deck.resolvedPlayTrackId = candidate.resolvedPlayTrackId;
    deck.src = candidate.url;
    deck.trackVolume = candidate.trackVolume;
    this.activeSrc = candidate.url;

    const onError = () => {
      this.clearDeckErrorListener(deck);
      this.missingUrlCache.add(candidate.url);
      this.availableUrlCache.delete(candidate.url);
      if (myTransitionId !== this.transitionId || this.activeDeck !== deck) return;
      this.mountCandidateOnDeck(deck, canonicalId, candidates, candidateIdx + 1, myTransitionId);
    };

    deck.audio.addEventListener('error', onError, { once: true });
    deck.errorCleanup = () => {
      deck.audio.removeEventListener('error', onError);
    };

    try {
      deck.audio.pause();
      deck.audio.loop = candidate.loop;
      deck.audio.preload = 'auto';
      deck.audio.volume = 0;
      deck.audio.src = candidate.url;
      deck.audio.currentTime = 0;
    } catch {
      // ignore
    }

    if (this.muted) {
      this.status = 'muted';
      this.emit();
      return;
    }

    this.status = 'loading';
    this.emit();
    void this.startDeckPlayback(deck, CROSSFADE_IN_MS, myTransitionId);
  }

  private async startDeckPlayback(
    deck: AudioDeck,
    fadeInMs: number,
    myTransitionId: number
  ): Promise<void> {
    if (this.muted || this.activeDeck !== deck || myTransitionId !== this.transitionId) return;
    try {
      await deck.audio.play();
      if (this.activeDeck !== deck || myTransitionId !== this.transitionId || this.muted) {
        try {
          deck.audio.pause();
        } catch {
          // ignore
        }
        return;
      }
      this.gestureUnlocked = true;
      this.missingAudioDetected = false;
      if (deck.src) this.availableUrlCache.add(deck.src);
      this.status = 'playing';
      // Smoothly fade in over 800ms using LIVE volume slider value (never hardcoded 1.0)
      this.rampDeckVolume(
        deck,
        deck.audio.volume,
        () => this.computeEffectiveVolume(deck.trackVolume),
        fadeInMs
      );
      this.emit();
    } catch (err) {
      if (myTransitionId !== this.transitionId || this.activeDeck !== deck) return;
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError') {
        this.status = 'awaiting_gesture';
        this.emit();
      } else if (name === 'AbortError') {
        // Superseded by rapid navigation or load interruption — ignore silently
        return;
      } else {
        // Trigger error fallback quietly if media format/404 failed without firing error event
        if (deck.src) this.missingUrlCache.add(deck.src);
        this.handleMissingAudio(deck.trackId || this.currentTrackId || 'BGM');
      }
    }
  }

  private handleMissingAudio(trackId: string): void {
    const outgoing = this.activeDeck;
    this.activeDeck = null;
    if (outgoing) {
      this.fadeOutAndStopDeck(outgoing, CROSSFADE_OUT_MS);
    }
    this.activeSrc = null;
    this.missingAudioDetected = true;
    this.currentTrackId = trackId;
    this.currentTrackTitle = this.manifest.tracks[trackId]?.title || trackId;
    this.status = this.muted ? 'muted' : 'missing';
    this.emit();
  }

  /**
   * Called on the player's first click/touch/keydown gesture to satisfy browser autoplay policy
   * and seamlessly resume the current scene's BGM.
   */
  public unlockFromGesture(): void {
    this.gestureUnlocked = true;
    if (this.muted) return;

    if (this.activeDeck && this.activeDeck.src && this.activeDeck.audio.paused) {
      void this.startDeckPlayback(this.activeDeck, CROSSFADE_IN_MS, this.transitionId);
    } else if (this.requestedBgmKey && !this.activeDeck && this.status === 'awaiting_gesture') {
      void this.playBgm(this.requestedBgmKey);
    }
  }

  public setMuted(muted: boolean): void {
    if (this.muted === muted) return;
    this.muted = muted;
    const store = safeStorage();
    if (store) {
      try {
        store.setItem(STORAGE_MUTED_KEY, muted ? '1' : '0');
      } catch {
        // ignore
      }
    }
    this.onMuteChangeCallback?.(muted);

    if (muted) {
      if (this.activeDeck) {
        const deck = this.activeDeck;
        this.rampDeckVolume(deck, deck.audio.volume, () => 0, 220, () => {
          try {
            deck.audio.pause();
          } catch {
            // ignore
          }
        });
      }
      this.status = 'muted';
      this.emit();
      return;
    }

    // Unmuting
    if (this.activeDeck && this.activeDeck.src) {
      void this.startDeckPlayback(this.activeDeck, 320, this.transitionId);
    } else if (this.requestedBgmKey) {
      void this.playBgm(this.requestedBgmKey);
    } else {
      this.status = this.missingAudioDetected ? 'missing' : 'idle';
      this.emit();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setBgmVolume(volume: number): void {
    const clamped = clamp01(volume);
    this.bgmVolume = clamped;
    const store = safeStorage();
    if (store) {
      try {
        store.setItem(STORAGE_BGM_VOLUME_KEY, clamped.toFixed(3));
      } catch {
        // ignore
      }
    }

    if (clamped > 0 && this.muted) {
      this.setMuted(false);
      return;
    }

    if (this.activeDeck && !this.muted && !this.activeDeck.fadeCancel) {
      const targetVol = this.computeEffectiveVolume(this.activeDeck.trackVolume);
      try {
        this.activeDeck.audio.volume = targetVol;
      } catch {
        // ignore
      }
    }

    this.emit();
  }

  /**
   * Returns the uploaded primary tracks (BGM-01 ~ BGM-09) for the Sound Room (音乐室).
   */
  public getSoundRoomTracks(): Array<{ id: string; spec: BgmTrackSpec }> {
    return Object.entries(this.manifest.tracks)
      .filter(([, spec]) => spec.status === 'uploaded')
      .map(([id, spec]) => ({ id, spec }));
  }

  /** Internal diagnostic accessor for unit testing dual-deck transitions. */
  public getDebugDeckState(): {
    activeDeckId: 'A' | 'B' | null;
    transitionId: number;
    deckA: { src: string | null; volume: number; paused: boolean } | null;
    deckB: { src: string | null; volume: number; paused: boolean } | null;
    preloadedUrls: string[];
  } {
    return {
      activeDeckId: this.activeDeck?.id ?? null,
      transitionId: this.transitionId,
      deckA: this.deckA
        ? {
            src: this.deckA.src,
            volume: this.deckA.audio.volume,
            paused: this.deckA.audio.paused,
          }
        : null,
      deckB: this.deckB
        ? {
            src: this.deckB.src,
            volume: this.deckB.audio.volume,
            paused: this.deckB.audio.paused,
          }
        : null,
      preloadedUrls: Array.from(this.preloadedAudioMap.keys()),
    };
  }
}

export const audioManager = new AudioManager();

export function useAudioManager(): AudioManagerSnapshot {
  const [snap, setSnap] = useState<AudioManagerSnapshot>(() => audioManager.getSnapshot());
  useEffect(() => {
    setSnap(audioManager.getSnapshot());
    return audioManager.subscribe(() => {
      setSnap(audioManager.getSnapshot());
    });
  }, []);
  return snap;
}
