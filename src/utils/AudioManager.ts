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

export const FALLBACK_BGM_MANIFEST: BgmManifest = {
  version: '2.0.0',
  standardTrackCount: 28,
  uploadedCount: 9,
  audioDefaults: {
    masterVolume: 0.8,
    bgmVolume: 0.75,
    fadeInMs: 900,
    fadeOutMs: 700,
    crossfadeMs: 1000,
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

interface ActiveChannel {
  audio: HTMLAudioElement;
  trackId: string;
  resolvedPlayTrackId: string;
  src: string;
  trackVolume: number;
  fadeCancel: (() => void) | null;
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

interface CandidateAudioSource {
  url: string;
  resolvedPlayTrackId: string;
  trackVolume: number;
  loop: boolean;
}

export class AudioManager {
  private manifest: BgmManifest = FALLBACK_BGM_MANIFEST;
  private manifestLoaded = false;
  private manifestPromise: Promise<BgmManifest> | null = null;

  private muted: boolean = loadStoredMuted();
  private bgmVolume: number = loadStoredBgmVolume(FALLBACK_BGM_MANIFEST.audioDefaults.bgmVolume);
  private status: BgmPlaybackStatus = this.muted ? 'muted' : 'idle';
  private requestedBgmKey: string | null = null;
  private currentTrackId: string | null = null;
  private currentTrackTitle: string | null = null;
  private activeSrc: string | null = null;
  private missingAudioDetected = false;

  private activeChannel: ActiveChannel | null = null;
  private fadingChannels = new Set<ActiveChannel>();
  private missingUrlCache = new Set<string>();
  private availableUrlCache = new Set<string>();
  private requestToken = 0;

  private listeners = new Set<() => void>();
  private cachedSnapshot: AudioManagerSnapshot | null = null;
  private gestureUnlocked = false;
  private onMuteChangeCallback: ((muted: boolean) => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      void this.initManifest();
    }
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
        // If user never saved custom volume, honor manifest's default bgmVolume
        const store = safeStorage();
        if (!store || store.getItem(STORAGE_BGM_VOLUME_KEY) === null) {
          this.bgmVolume = clamp01(defaults.bgmVolume);
        }
        this.manifestLoaded = true;
        this.emit();

        // If a track was requested before manifest finished loading, re-evaluate cleanly
        if (this.requestedBgmKey && !this.activeChannel) {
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
      // Case-insensitive alias or track fallback lookup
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
   * Builds the ordered fallback source chain for a canonical track ID:
   * 1) track.src (.mp3)
   * 2) track.fallbackWav (.wav)
   * 3) track.fallbackTrackId -> src (.mp3) -> fallbackWav (.wav)
   */
  private buildCandidateSources(trackId: string): CandidateAudioSource[] {
    const candidates: CandidateAudioSource[] = [];
    const seenUrls = new Set<string>();
    const visitedTracks = new Set<string>();

    let curId: string | undefined = trackId;
    while (curId && !visitedTracks.has(curId)) {
      visitedTracks.add(curId);
      const spec: BgmTrackSpec | undefined = this.manifest.tracks[curId];
      if (!spec) break;

      const vol = typeof spec.volume === 'number' ? clamp01(spec.volume) : 0.75;
      const loop = spec.loop !== false;

      if (spec.src && !seenUrls.has(spec.src)) {
        seenUrls.add(spec.src);
        candidates.push({ url: spec.src, resolvedPlayTrackId: curId, trackVolume: vol, loop });
      }
      if (spec.fallbackWav && !seenUrls.has(spec.fallbackWav)) {
        seenUrls.add(spec.fallbackWav);
        candidates.push({
          url: spec.fallbackWav,
          resolvedPlayTrackId: curId,
          trackVolume: vol,
          loop,
        });
      }

      curId = spec.fallbackTrackId;
    }

    return candidates;
  }

  private computeEffectiveVolume(trackVolume: number): number {
    if (this.muted) return 0;
    const master = clamp01(this.manifest.audioDefaults.masterVolume);
    return clamp01(master * this.bgmVolume * clamp01(trackVolume));
  }

  /**
   * Lightweight HEAD check to detect 404 or SPA HTML fallback before spinning up HTMLAudioElement,
   * avoiding console noise and ensuring instant MP3 -> WAV -> silent skip fallback.
   */
  private async probeAudioUrl(url: string, bypassCache = false): Promise<boolean> {
    if (!bypassCache) {
      if (this.availableUrlCache.has(url)) return true;
      if (this.missingUrlCache.has(url)) return false;
    }
    if (typeof fetch === 'undefined') return true;
    try {
      const res = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
      if (!res.ok) {
        this.missingUrlCache.add(url);
        return false;
      }
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      // Vite / SPA dev servers may return 200 text/html for missing public files
      if (contentType.includes('text/html') || contentType.includes('application/json')) {
        this.missingUrlCache.add(url);
        return false;
      }
      this.missingUrlCache.delete(url);
      this.availableUrlCache.add(url);
      return true;
    } catch {
      // Network/file:// environments where HEAD may fail: allow HTMLAudioElement to try directly
      return true;
    }
  }

  /**
   * Smooth volume ramp with cancel handle (handles crossfade, fade-in, fade-out cleanly).
   */
  private rampChannelVolume(
    channel: ActiveChannel,
    fromVol: number,
    toVol: number,
    durationMs: number,
    onDone?: () => void
  ): void {
    if (channel.fadeCancel) {
      channel.fadeCancel();
      channel.fadeCancel = null;
    }

    const dur = Math.max(0, durationMs);
    const startVol = clamp01(fromVol);
    const endVol = clamp01(toVol);

    if (dur <= 16) {
      try {
        channel.audio.volume = endVol;
      } catch {
        // ignore
      }
      onDone?.();
      return;
    }

    const startAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let cancelled = false;
    let rafId: number | null = null;
    let timerId: number | null = null;

    const cleanup = () => {
      cancelled = true;
      if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(rafId);
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };

    channel.fadeCancel = cleanup;

    const step = () => {
      if (cancelled) return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const progress = Math.min(1, (now - startAt) / dur);
      // Equal-power-like gentle ease curve
      const eased = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      const nextVol = clamp01(startVol + (endVol - startVol) * eased);
      try {
        channel.audio.volume = nextVol;
      } catch {
        // ignore
      }

      if (progress >= 1) {
        channel.fadeCancel = null;
        onDone?.();
        return;
      }

      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        timerId = window.setTimeout(step, 40);
      } else if (typeof requestAnimationFrame !== 'undefined') {
        rafId = requestAnimationFrame(step);
      } else {
        timerId = window.setTimeout(step, 30);
      }
    };

    try {
      channel.audio.volume = startVol;
    } catch {
      // ignore
    }
    step();
  }

  private fadeOutAndDisposeChannel(channel: ActiveChannel, durationMs: number): void {
    this.fadingChannels.add(channel);
    const startVol = channel.audio.volume;
    this.rampChannelVolume(channel, startVol, 0, durationMs, () => {
      try {
        channel.audio.pause();
        channel.audio.currentTime = 0;
        channel.audio.removeAttribute('src');
        channel.audio.load();
      } catch {
        // ignore
      }
      this.fadingChannels.delete(channel);
    });
  }

  /**
   * Stops current BGM with graceful fade-out (default 700ms from manifest).
   */
  public stopBgm(fadeOutMs?: number): void {
    this.requestToken += 1;
    const fadeMs = fadeOutMs ?? this.manifest.audioDefaults.fadeOutMs ?? 700;
    this.requestedBgmKey = null;
    this.currentTrackId = null;
    this.currentTrackTitle = null;
    this.activeSrc = null;

    if (this.activeChannel) {
      const ch = this.activeChannel;
      this.activeChannel = null;
      this.fadeOutAndDisposeChannel(ch, fadeMs);
    }

    this.status = this.muted ? 'muted' : 'idle';
    this.emit();
  }

  /**
   * Main entry point for story nodes, battles, maps, and Sound Room playback.
   * - Checks `stopCommands` (fades out over 700ms).
   * - Resolves `aliases` to canonical track.
   * - Keeps playing uninterrupted if the same track is already active.
   * - Tries `.mp3` first, then `fallbackWav`, then `fallbackTrackId`, silently skipping if missing.
   * - Crossfades ~1000ms between distinct tracks.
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
      // Unknown track key: stay silent without breaking gameplay
      return;
    }

    const track = this.manifest.tracks[canonicalId];
    const forceRetry = Boolean(options?.forceRetry);

    // Continuity rule: same track across consecutive nodes MUST NOT restart from 0
    if (
      !forceRetry &&
      this.currentTrackId === canonicalId &&
      this.activeChannel &&
      this.activeChannel.trackId === canonicalId
    ) {
      if (!this.muted && this.activeChannel.audio.paused && this.gestureUnlocked) {
        void this.tryStartAudioElement(this.activeChannel, this.manifest.audioDefaults.fadeInMs);
      }
      return;
    }

    const myToken = ++this.requestToken;
    this.requestedBgmKey = trimmedKey;
    this.currentTrackId = canonicalId;
    this.currentTrackTitle = track?.title || canonicalId;

    if (typeof Audio === 'undefined') {
      this.status = 'idle';
      this.emit();
      return;
    }

    const candidates = this.buildCandidateSources(canonicalId);
    if (candidates.length === 0) {
      this.handleMissingAudio(canonicalId);
      return;
    }

    // If the resolved fallback candidate is ALREADY playing seamlessly, keep playing without restart!
    if (!forceRetry && this.activeChannel) {
      const currentPlayId = this.activeChannel.resolvedPlayTrackId;
      const firstExistingCandidate = candidates.find(
        (c) => this.availableUrlCache.has(c.url) && !this.missingUrlCache.has(c.url)
      );
      if (firstExistingCandidate && firstExistingCandidate.resolvedPlayTrackId === currentPlayId) {
        this.activeChannel.trackId = canonicalId;
        this.emit();
        return;
      }
    }

    this.status = this.muted ? 'muted' : 'loading';
    this.emit();

    let chosenCandidate: CandidateAudioSource | null = null;
    for (const candidate of candidates) {
      if (myToken !== this.requestToken) return;
      const exists = await this.probeAudioUrl(candidate.url, forceRetry);
      if (myToken !== this.requestToken) return;
      if (exists) {
        chosenCandidate = candidate;
        break;
      }
    }

    if (myToken !== this.requestToken) return;

    if (!chosenCandidate) {
      this.handleMissingAudio(canonicalId);
      return;
    }

    // Second continuity guard: if probing landed on the exact same audio URL already playing, keep it going!
    if (
      !forceRetry &&
      this.activeChannel &&
      this.activeChannel.src === chosenCandidate.url &&
      !this.activeChannel.audio.ended
    ) {
      this.activeChannel.trackId = canonicalId;
      this.activeChannel.trackVolume = chosenCandidate.trackVolume;
      const targetVol = this.computeEffectiveVolume(chosenCandidate.trackVolume);
      this.rampChannelVolume(this.activeChannel, this.activeChannel.audio.volume, targetVol, 350);
      this.status = this.muted
        ? 'muted'
        : this.activeChannel.audio.paused
        ? 'awaiting_gesture'
        : 'playing';
      this.emit();
      return;
    }

    await this.mountAndCrossfadeCandidate(canonicalId, candidates, candidates.indexOf(chosenCandidate), myToken);
  }

  private async mountAndCrossfadeCandidate(
    canonicalId: string,
    candidates: CandidateAudioSource[],
    startIdx: number,
    token: number
  ): Promise<void> {
    if (token !== this.requestToken) return;
    if (startIdx < 0 || startIdx >= candidates.length) {
      this.handleMissingAudio(canonicalId);
      return;
    }

    const candidate = candidates[startIdx];
    const audio = new Audio();
    audio.preload = 'auto';
    audio.loop = candidate.loop;
    audio.volume = 0;
    audio.src = candidate.url;

    const loadOk = await new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        audio.removeEventListener('canplay', onReady);
        audio.removeEventListener('loadeddata', onReady);
        audio.removeEventListener('error', onErr);
        window.clearTimeout(timeoutId);
        resolve(ok);
      };
      const onReady = () => finish(true);
      const onErr = () => finish(false);
      const timeoutId = window.setTimeout(() => finish(false), 6000);
      audio.addEventListener('canplay', onReady, { once: true });
      audio.addEventListener('loadeddata', onReady, { once: true });
      audio.addEventListener('error', onErr, { once: true });
      try {
        audio.load();
      } catch {
        finish(false);
      }
    });

    if (token !== this.requestToken) {
      try {
        audio.pause();
        audio.removeAttribute('src');
      } catch {
        // ignore
      }
      return;
    }

    if (!loadOk) {
      this.missingUrlCache.add(candidate.url);
      this.availableUrlCache.delete(candidate.url);
      // Try next candidate in fallback chain (.mp3 -> .wav -> fallbackTrack)
      let nextIdx = startIdx + 1;
      while (nextIdx < candidates.length) {
        const probeOk = await this.probeAudioUrl(candidates[nextIdx].url, false);
        if (token !== this.requestToken) return;
        if (probeOk) break;
        nextIdx += 1;
      }
      if (nextIdx < candidates.length) {
        await this.mountAndCrossfadeCandidate(canonicalId, candidates, nextIdx, token);
      } else {
        this.handleMissingAudio(canonicalId);
      }
      return;
    }

    this.availableUrlCache.add(candidate.url);
    this.missingAudioDetected = false;

    const newChannel: ActiveChannel = {
      audio,
      trackId: canonicalId,
      resolvedPlayTrackId: candidate.resolvedPlayTrackId,
      src: candidate.url,
      trackVolume: candidate.trackVolume,
      fadeCancel: null,
    };

    const previousChannel = this.activeChannel;
    this.activeChannel = newChannel;
    this.activeSrc = candidate.url;

    const fadeMs = previousChannel
      ? this.manifest.audioDefaults.crossfadeMs || 1000
      : this.manifest.audioDefaults.fadeInMs || 900;

    if (previousChannel) {
      this.fadeOutAndDisposeChannel(previousChannel, fadeMs);
    }

    if (this.muted) {
      this.status = 'muted';
      this.emit();
      return;
    }

    await this.tryStartAudioElement(newChannel, fadeMs);
  }

  private async tryStartAudioElement(channel: ActiveChannel, fadeInMs: number): Promise<void> {
    if (this.muted || this.activeChannel !== channel) return;
    try {
      const targetVol = this.computeEffectiveVolume(channel.trackVolume);
      await channel.audio.play();
      if (this.activeChannel !== channel) {
        channel.audio.pause();
        return;
      }
      this.gestureUnlocked = true;
      this.status = 'playing';
      this.rampChannelVolume(channel, channel.audio.volume, targetVol, fadeInMs);
      this.emit();
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'AbortError') {
        // Browser autoplay blocked until first user gesture; retain channel & resume on unlock()
        this.status = 'awaiting_gesture';
        this.emit();
      } else {
        this.handleMissingAudio(channel.trackId);
      }
    }
  }

  private handleMissingAudio(trackId: string): void {
    // Gracefully fade out previous track and remain completely silent (zero crash, zero alert)
    if (this.activeChannel) {
      const prev = this.activeChannel;
      this.activeChannel = null;
      this.fadeOutAndDisposeChannel(prev, this.manifest.audioDefaults.fadeOutMs || 700);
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

    if (this.activeChannel && this.activeChannel.audio.paused) {
      void this.tryStartAudioElement(
        this.activeChannel,
        this.manifest.audioDefaults.fadeInMs || 900
      );
    } else if (this.requestedBgmKey && !this.activeChannel && this.status === 'awaiting_gesture') {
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
      if (this.activeChannel) {
        const ch = this.activeChannel;
        this.rampChannelVolume(ch, ch.audio.volume, 0, 220, () => {
          try {
            ch.audio.pause();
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
    if (this.activeChannel) {
      void this.tryStartAudioElement(this.activeChannel, 320);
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

    // Auto-unmute if user raises volume slider above 0 while muted
    if (clamped > 0 && this.muted) {
      this.setMuted(false);
      return;
    }

    if (this.activeChannel && !this.muted) {
      const targetVol = this.computeEffectiveVolume(this.activeChannel.trackVolume);
      if (this.activeChannel.fadeCancel) {
        this.activeChannel.fadeCancel();
        this.activeChannel.fadeCancel = null;
      }
      try {
        this.activeChannel.audio.volume = targetVol;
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
