import { audioManager } from './AudioManager';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private unlocked = false;

  constructor() {
    audioManager.bindMuteSync((muted) => {
      this.enabled = !muted;
    });
  }

  public setMuted(muted: boolean): void {
    this.enabled = !muted;
    audioManager.setMuted(muted);
  }

  /**
   * Unlock WebAudio AudioContext and resume any blocked HTMLAudio BGM on the first
   * user touch/pointer/key gesture (critical for browsers & mobile WebViews).
   */
  public unlockAudio(): void {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        if (!this.ctx) {
          this.ctx = new AudioCtx();
        }
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
        if (!this.unlocked && this.ctx) {
          // Play a 1-sample silent buffer to reliably unlock mobile WebView audio hardware
          const buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate || 22050);
          const source = this.ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(this.ctx.destination);
          source.start(0);
          this.unlocked = true;
        }
      }
      audioManager.unlockFromGesture();
    } catch {
      // Ignore audio hardware unlock errors
    }
  }

  public playSfx(seId: string): void {
    this.playSe(seId);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    audioManager.setMuted(!enabled);
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public playBgm(bgmId: string | null): void {
    void audioManager.playBgm(bgmId);
  }

  public stopBgm(fadeOutMs?: number): void {
    audioManager.stopBgm(fadeOutMs);
  }

  public playSe(seId: string): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    switch (seId) {
      case 'UI_CLICK':
        this.playTone(ctx, 580, 420, 0.055, 'triangle', 0.08, now);
        break;
      case 'UI_CONFIRM':
        this.playTone(ctx, 520, 740, 0.09, 'sine', 0.1, now);
        break;
      case 'SE_MAP_OPEN':
        this.playNoise(ctx, 0.2, 0.08, 1200, now);
        this.playTone(ctx, 420, 640, 0.16, 'triangle', 0.09, now + 0.04);
        break;
      case 'SE_BOOT_MARCH':
        this.playTone(ctx, 110, 65, 0.08, 'triangle', 0.12, now);
        this.playTone(ctx, 110, 65, 0.08, 'triangle', 0.12, now + 0.18);
        break;
      case 'SE_KNOCK_HEAVY':
        this.playTone(ctx, 150, 72, 0.1, 'sine', 0.18, now);
        this.playTone(ctx, 145, 70, 0.1, 'sine', 0.18, now + 0.16);
        this.playTone(ctx, 140, 68, 0.12, 'sine', 0.18, now + 0.32);
        break;
      case 'SE_WOOD_CREAK':
        this.playTone(ctx, 290, 210, 0.28, 'sawtooth', 0.06, now);
        break;
      case 'SE_COIN_JINGLE':
        this.playTone(ctx, 1850, 2100, 0.07, 'sine', 0.09, now);
        this.playTone(ctx, 2240, 2500, 0.08, 'sine', 0.08, now + 0.06);
        break;
      case 'SE_METAL_CLASH':
        this.playNoise(ctx, 0.2, 0.2, 2600, now);
        this.playTone(ctx, 1420, 580, 0.22, 'sawtooth', 0.12, now);
        break;
      case 'SE_BLIZZARD_WIND':
        this.playNoise(ctx, 0.85, 0.08, 650, now);
        this.playTone(ctx, 240, 180, 0.65, 'sine', 0.06, now + 0.08);
        break;
      case 'SE_BELL_ALARM':
        this.playTone(ctx, 220, 215, 0.75, 'sine', 0.16, now);
        this.playTone(ctx, 440, 430, 0.6, 'triangle', 0.08, now + 0.04);
        break;
      case 'SE_FIRE_ROAR':
      case 'SE_FIRE_BLAST':
      case 'SE_CROWD_SCREAM':
        this.playNoise(ctx, 0.38, 0.15, 420, now);
        this.playTone(ctx, 110, 48, 0.35, 'sawtooth', 0.12, now);
        break;
      case 'SE_CUP_SMASH':
      case 'SE_GLASS_SHATTER':
        this.playNoise(ctx, 0.25, 0.18, 2200, now);
        this.playTone(ctx, 1280, 420, 0.18, 'square', 0.07, now);
        break;
      case 'SE_METAL_DROP':
      case 'SE_WATCH_CLICK':
        this.playTone(ctx, 1120, 780, 0.07, 'triangle', 0.12, now);
        this.playTone(ctx, 1680, 1240, 0.05, 'sine', 0.07, now + 0.05);
        break;
      case 'SE_WATCH_HUM':
      case 'SE_WATCH_PULSE':
        this.playTone(ctx, 165, 220, 0.36, 'sine', 0.12, now);
        this.playTone(ctx, 330, 290, 0.32, 'triangle', 0.06, now + 0.06);
        break;
      case 'SE_TIME_WARP':
        this.playTone(ctx, 760, 140, 0.65, 'sine', 0.13, now);
        this.playTone(ctx, 380, 920, 0.5, 'triangle', 0.07, now + 0.1);
        break;
      case 'SE_SWORD_DRAW':
        this.playTone(ctx, 640, 1850, 0.18, 'sawtooth', 0.07, now);
        this.playNoise(ctx, 0.14, 0.08, 3400, now);
        break;
      case 'SE_SWORD_PIERCE':
      case 'BATTLE_SLASH':
        this.playNoise(ctx, 0.16, 0.2, 1800, now);
        this.playTone(ctx, 320, 95, 0.16, 'sawtooth', 0.14, now);
        break;
      case 'BATTLE_PIERCE':
        this.playTone(ctx, 980, 1820, 0.14, 'triangle', 0.12, now);
        this.playNoise(ctx, 0.12, 0.16, 3000, now + 0.02);
        break;
      case 'BATTLE_CLEAVE':
        this.playNoise(ctx, 0.26, 0.22, 1500, now);
        this.playTone(ctx, 440, 110, 0.24, 'sawtooth', 0.16, now);
        this.playTone(ctx, 880, 260, 0.2, 'triangle', 0.1, now + 0.04);
        break;
      case 'BATTLE_CUTIN':
        this.playTone(ctx, 340, 1280, 0.26, 'sawtooth', 0.15, now);
        this.playTone(ctx, 680, 1760, 0.24, 'triangle', 0.13, now + 0.06);
        this.playNoise(ctx, 0.28, 0.2, 2200, now + 0.1);
        break;
      case 'BATTLE_HEAL':
        this.playTone(ctx, 520, 780, 0.18, 'sine', 0.12, now);
        this.playTone(ctx, 660, 1040, 0.24, 'sine', 0.11, now + 0.09);
        break;
      case 'BATTLE_SMOKE':
        this.playNoise(ctx, 0.35, 0.16, 850, now);
        this.playTone(ctx, 260, 90, 0.22, 'triangle', 0.1, now);
        break;
      case 'BOSS_CHARGE':
        this.playTone(ctx, 110, 260, 0.45, 'sawtooth', 0.15, now);
        this.playTone(ctx, 220, 440, 0.4, 'square', 0.08, now + 0.08);
        break;
      case 'BATTLE_BREAK':
        this.playNoise(ctx, 0.32, 0.24, 2800, now);
        this.playTone(ctx, 980, 240, 0.28, 'square', 0.12, now);
        this.playTone(ctx, 1560, 620, 0.22, 'triangle', 0.1, now + 0.05);
        break;
      case 'BATTLE_HIT_ALLY':
        this.playTone(ctx, 150, 58, 0.2, 'sawtooth', 0.16, now);
        this.playNoise(ctx, 0.14, 0.14, 600, now);
        break;
      case 'GLITCH_STATIC':
        this.playNoise(ctx, 0.22, 0.24, 3200, now);
        this.playTone(ctx, 92, 46, 0.2, 'square', 0.14, now);
        this.playTone(ctx, 1420, 180, 0.18, 'sawtooth', 0.08, now + 0.02);
        break;
      case 'SE_RAIN_LOOP':
        this.playNoise(ctx, 0.32, 0.04, 900, now);
        break;
      default:
        this.playTone(ctx, 480, 420, 0.08, 'sine', 0.06, now);
        break;
    }
  }

  /**
   * Synthesize a 0.25s low-pitched electrostatic static burst for heavy temporal watch glitches.
   * Automatically respects global mute state (`this.enabled`).
   */
  public playTemporalGlitchNoise(durationSec = 0.25): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = Math.max(0.08, durationSec);
    try {
      const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i += 1) {
        const white = Math.random() * 2 - 1;
        // Blend crisp white static with warm brownian low-end crackle
        lastOut = (lastOut + 0.08 * white) / 1.08;
        data[i] = white * 0.52 + lastOut * 1.4;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(1650, now);
      lowpass.frequency.exponentialRampToValueAtTime(520, now + dur);

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.setValueAtTime(90, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      source.connect(lowpass);
      lowpass.connect(highpass);
      highpass.connect(gain);
      gain.connect(ctx.destination);
      source.start(now);
      source.stop(now + dur + 0.02);

      // Subtle low sub-hum underscoring the bronze pocket-watch tear
      this.playTone(ctx, 74, 38, dur, 'sawtooth', 0.08, now);
    } catch {
      // Ignore audio synthesis errors on locked WebViews
    }
  }

  private playTone(
    ctx: AudioContext,
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, endFreq),
      startTime + duration,
    );
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoise(
    ctx: AudioContext,
    duration: number,
    volume: number,
    filterFreq: number,
    startTime: number,
  ): void {
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(startTime);
    noise.stop(startTime + duration + 0.02);
  }
}

export const soundEngine = new SoundEngine();
