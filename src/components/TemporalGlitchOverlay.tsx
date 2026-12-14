import React, { useEffect, useRef, useState } from 'react';
import {
  TEMPORAL_GLITCH_PRESETS,
  subscribeTemporalGlitch,
  type TemporalGlitchEvent,
  type TemporalGlitchLevel,
} from '../utils/temporalGlitch';
import { resolveAssetUrl } from '../config/assetRegistry';
import { soundEngine } from '../utils/soundEngine';

interface TemporalGlitchOverlayProps {
  /** When true (True Ending 1v1 or Light Harem afterstories), non-debug triggers are strictly suppressed. */
  exempt?: boolean;
  /** Notifies parent stage of active shake level ('medium' = ±4px, 'heavy' = ±10px, null = idle). */
  onActiveLevelChange?: (level: TemporalGlitchLevel | null, eventId: number) => void;
}

// Session-level cache for optional hot-plug textures under public/assets/vfx/*.webp
const textureImageCache = new Map<TemporalGlitchLevel, HTMLImageElement | null>();
const textureProbeInflight = new Map<TemporalGlitchLevel, Promise<HTMLImageElement | null>>();

/**
 * Safely probe optional hot-plug snow glitch textures in `public/assets/vfx/`.
 * Rejects SPA HTML fallbacks (`text/html`) and missing files silently with zero console errors.
 */
async function probeOptionalGlitchTexture(level: TemporalGlitchLevel): Promise<HTMLImageElement | null> {
  if (textureImageCache.has(level)) {
    return textureImageCache.get(level) ?? null;
  }
  const pending = textureProbeInflight.get(level);
  if (pending) return pending;

  const preset = TEMPORAL_GLITCH_PRESETS[level];
  const url = resolveAssetUrl(preset.texturePath);

  const task = (async (): Promise<HTMLImageElement | null> => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined' || typeof Image === 'undefined') {
      textureImageCache.set(level, null);
      return null;
    }
    try {
      const res = await fetch(url, { cache: 'force-cache' });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.toLowerCase().startsWith('image/')) {
        textureImageCache.set(level, null);
        return null;
      }
      const blob = await res.blob();
      if (blob.size < 64) {
        textureImageCache.set(level, null);
        return null;
      }
      const objectUrl = URL.createObjectURL(blob);
      const img = await new Promise<HTMLImageElement | null>((resolve) => {
        const el = new Image();
        el.onload = () => resolve(el.naturalWidth > 2 ? el : null);
        el.onerror = () => resolve(null);
        el.src = objectUrl;
      });
      textureImageCache.set(level, img);
      return img;
    } catch {
      textureImageCache.set(level, null);
      return null;
    }
  })();

  textureProbeInflight.set(level, task);
  try {
    return await task;
  } finally {
    textureProbeInflight.delete(level);
  }
}

/**
 * <TemporalGlitchOverlay />
 * Full-stage procedural temporal pocket-watch & soul-wear glitch VFX system.
 *
 * Strictly diegetic: ZERO modern error text (ERROR/BUG/404/SYSTEM FAILURE) and ZERO numeric readouts.
 * Four composited visual layers rendered inside a zero-setState-churn rAF Canvas loop:
 *   a) Full-screen high-frequency B&W + dark crimson (#9E1B32) micro-grain snow
 *   b) 2-6 randomized horizontal scanline tear slices (Horizontal Slice Offset)
 *   c) Short dual-channel Red / Cyan RGB chromatic aberration shift
 *   d) Dark-crimson edge vignette pulse (+ optional hot-plug WebP overlay in public/assets/vfx/)
 */
export const TemporalGlitchOverlay: React.FC<TemporalGlitchOverlayProps> = ({
  exempt = false,
  onActiveLevelChange,
}) => {
  const [activeEvent, setActiveEvent] = useState<TemporalGlitchEvent | null>(null);
  const [hasLoadedTexture, setHasLoadedTexture] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const exemptRef = useRef(exempt);
  const onActiveLevelRef = useRef(onActiveLevelChange);

  useEffect(() => {
    exemptRef.current = exempt;
  }, [exempt]);

  useEffect(() => {
    onActiveLevelRef.current = onActiveLevelChange;
  }, [onActiveLevelChange]);

  // Subscribe to global triggerTemporalGlitch() calls
  useEffect(() => {
    return subscribeTemporalGlitch((event) => {
      if (exemptRef.current && !event.bypassExemption) {
        return;
      }
      setActiveEvent(event);
    });
  }, []);

  // Zero-React-churn rAF Canvas loop for all 4 layers + optional hot-plug texture + Web Audio
  useEffect(() => {
    if (!activeEvent) {
      onActiveLevelRef.current?.(null, 0);
      return;
    }

    const preset = TEMPORAL_GLITCH_PRESETS[activeEvent.level];
    onActiveLevelRef.current?.(activeEvent.level, activeEvent.id);

    let cancelled = false;
    let rafId = 0;
    let optionalTexture: HTMLImageElement | null = textureImageCache.get(activeEvent.level) ?? null;
    setHasLoadedTexture(Boolean(optionalTexture));

    if (!textureImageCache.has(activeEvent.level)) {
      void probeOptionalGlitchTexture(activeEvent.level).then((img) => {
        if (!cancelled && img) {
          optionalTexture = img;
          setHasLoadedTexture(true);
        }
      });
    }

    // Heavy preset triggers 0.25s low electrostatic white noise (respects global mute switch)
    if (preset.playAudio) {
      soundEngine.playTemporalGlitchNoise(preset.audioDurationSec);
    }

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: true }) || null;
    const OUT_W = 640;
    const OUT_H = 360;
    const GRAIN_W = 256;
    const GRAIN_H = 144;

    if (canvas) {
      canvas.width = OUT_W;
      canvas.height = OUT_H;
    }

    // Dedicated offscreen grain buffer scaled crisply onto main 640x360 output canvas
    const grainCanvas = document.createElement('canvas');
    grainCanvas.width = GRAIN_W;
    grainCanvas.height = GRAIN_H;
    const grainCtx = grainCanvas.getContext('2d', { alpha: true });
    const grainImage = grainCtx ? grainCtx.createImageData(GRAIN_W, GRAIN_H) : null;
    const grainPixels = grainImage?.data || null;

    // Fast xorshift32 PRNG for sub-millisecond snow grain synthesis
    let seed = ((Date.now() ^ (activeEvent.id * 2654435761)) >>> 0) || 0x9e3779b9;
    const nextRand = () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return (seed >>> 0) / 4294967296;
    };

    const startTime = Date.now();
    let lastDrawAt = 0;
    let finished = false;

    const finishGlitch = () => {
      if (finished || cancelled) return;
      finished = true;
      window.cancelAnimationFrame(rafId);
      if (ctx) ctx.clearRect(0, 0, OUT_W, OUT_H);
      setActiveEvent(null);
      onActiveLevelRef.current?.(null, 0);
    };

    const renderFrame = (progress: number) => {
      if (!ctx || !grainCtx || !grainImage || !grainPixels) return;

      // Envelope: instant punch, organic flicker sustain, crisp fade-out
      let env = 1;
      if (progress < 0.08) {
        env = progress / 0.08;
      } else if (progress > 0.72) {
        env = Math.max(0, (1 - progress) / 0.28);
      } else {
        env = 0.82 + 0.18 * Math.sin(progress * Math.PI * 16);
      }
      const effectiveOpacity = Math.min(1, preset.opacity * env);

      // ------------------------------------------------------------
      // Layer A: High-Frequency B&W + Dark Crimson (#9E1B32) Snow Grain
      // ------------------------------------------------------------
      const baseAlpha = Math.min(255, Math.round(255 * Math.min(1, effectiveOpacity * 1.18)));
      const crimsonRate = preset.level === 'heavy' ? 0.25 : preset.level === 'medium' ? 0.21 : 0.16;

      for (let i = 0; i < grainPixels.length; i += 4) {
        const r = nextRand();
        if (r < crimsonRate) {
          // Dark crimson (#9E1B32 = rgb(158, 27, 50)) & brighter crimson spark grain
          const spark = r < crimsonRate * 0.34;
          grainPixels[i] = spark ? 214 : 158;
          grainPixels[i + 1] = spark ? 36 : 27;
          grainPixels[i + 2] = spark ? 64 : 50;
          grainPixels[i + 3] = Math.round(baseAlpha * (0.72 + nextRand() * 0.28));
        } else if (r < 0.65) {
          // Crisp monochrome snow grain
          const lum = r < 0.39 ? 222 + Math.floor(nextRand() * 33) : 14 + Math.floor(nextRand() * 44);
          grainPixels[i] = lum;
          grainPixels[i + 1] = lum;
          grainPixels[i + 2] = lum;
          grainPixels[i + 3] = Math.round(baseAlpha * (0.58 + nextRand() * 0.42));
        } else {
          grainPixels[i] = 10;
          grainPixels[i + 1] = 4;
          grainPixels[i + 2] = 7;
          grainPixels[i + 3] = preset.level === 'heavy' ? Math.round(baseAlpha * 0.52) : 0;
        }
      }
      grainCtx.putImageData(grainImage, 0, 0);

      ctx.clearRect(0, 0, OUT_W, OUT_H);
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(grainCanvas, 0, 0, OUT_W, OUT_H);

      // Optional Hot-Plug WebP Texture Compositing (screen / overlay) when present in public/assets/vfx/
      if (optionalTexture) {
        ctx.save();
        ctx.globalCompositeOperation = preset.blendMode;
        ctx.globalAlpha = Math.min(1, effectiveOpacity * 0.92);
        ctx.drawImage(optionalTexture, 0, 0, OUT_W, OUT_H);
        ctx.restore();
      }

      // ------------------------------------------------------------
      // Layer B: 2-6 Randomized Horizontal Scanline Tear Slices
      // ------------------------------------------------------------
      const sliceCount =
        preset.sliceCountMin +
        Math.floor(nextRand() * (preset.sliceCountMax - preset.sliceCountMin + 1));

      for (let s = 0; s < sliceCount; s += 1) {
        const sy = Math.floor(12 + nextRand() * (OUT_H - 38));
        const sh = Math.floor(7 + nextRand() * (preset.level === 'heavy' ? 28 : preset.level === 'medium' ? 20 : 12));
        const dir = nextRand() > 0.5 ? 1 : -1;
        const shiftX = Math.round(dir * (preset.rgbOffsetPx * 2.8) * (0.5 + nextRand()));

        // Blit displaced snow slice cleanly from offscreen grainCanvas (no self-blit!)
        const srcY = Math.min(GRAIN_H - 4, Math.floor((sy / OUT_H) * GRAIN_H));
        const srcH = Math.max(2, Math.min(GRAIN_H - srcY, Math.ceil((sh / OUT_H) * GRAIN_H)));
        ctx.drawImage(grainCanvas, 0, srcY, GRAIN_W, srcH, shiftX, sy, OUT_W, sh);

        // Translucent tear band highlight (crimson / cold white / cyan)
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const tintRoll = nextRand();
        if (tintRoll < 0.52) {
          ctx.fillStyle = `rgba(158, 27, 50, ${(effectiveOpacity * 0.74).toFixed(3)})`;
        } else if (tintRoll < 0.8) {
          ctx.fillStyle = `rgba(248, 240, 232, ${(effectiveOpacity * 0.44).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(56, 189, 248, ${(effectiveOpacity * 0.4).toFixed(3)})`;
        }
        ctx.fillRect(0, sy, OUT_W, sh);

        // Razor-thin tear edge scanlines
        ctx.fillStyle = `rgba(255, 255, 255, ${(effectiveOpacity * 0.58).toFixed(3)})`;
        ctx.fillRect(0, sy, OUT_W, 1);
        ctx.fillStyle = `rgba(158, 27, 50, ${(effectiveOpacity * 0.82).toFixed(3)})`;
        ctx.fillRect(0, sy + sh - 1, OUT_W, 1);
        ctx.restore();
      }

      // ------------------------------------------------------------
      // Layer C: Brief Red / Cyan Dual-Channel RGB Chromatic Aberration
      // ------------------------------------------------------------
      const rgbShift = Math.max(2, Math.round(preset.rgbOffsetPx * (0.75 + nextRand() * 0.55)));
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      // Red channel perimeter & dual-channel offset strips (+X)
      ctx.fillStyle = `rgba(225, 29, 72, ${(effectiveOpacity * 0.42).toFixed(3)})`;
      ctx.fillRect(rgbShift, 0, 14, OUT_H);
      ctx.fillRect(OUT_W - 14 - rgbShift, 0, 14, OUT_H);
      // Cyan channel perimeter (-X)
      ctx.fillStyle = `rgba(56, 189, 248, ${(effectiveOpacity * 0.36).toFixed(3)})`;
      ctx.fillRect(0, 0, Math.max(6, 14 - Math.round(rgbShift * 0.2)), OUT_H);
      ctx.fillRect(OUT_W - 12, 0, 12, OUT_H);

      // High-contrast Red/Cyan shifted scanline pairs
      const pairCount = preset.level === 'heavy' ? 14 : preset.level === 'medium' ? 10 : 6;
      for (let p = 0; p < pairCount; p += 1) {
        const py = Math.floor(nextRand() * (OUT_H - 4));
        const ph = preset.level === 'heavy' ? 2 : 1;
        ctx.fillStyle = `rgba(225, 29, 72, ${(effectiveOpacity * 0.36).toFixed(3)})`;
        ctx.fillRect(rgbShift, py, OUT_W, ph);
        ctx.fillStyle = `rgba(56, 189, 248, ${(effectiveOpacity * 0.32).toFixed(3)})`;
        ctx.fillRect(-rgbShift, py + 2, OUT_W, ph);
      }
      ctx.restore();

      // ------------------------------------------------------------
      // Layer D: Dark-Crimson Edge Vignette Pulse (#9E1B32)
      // ------------------------------------------------------------
      const pulse = 0.85 + 0.15 * Math.sin(progress * Math.PI * 10);
      const vig = ctx.createRadialGradient(
        OUT_W * 0.5,
        OUT_H * 0.5,
        OUT_H * 0.28,
        OUT_W * 0.5,
        OUT_H * 0.5,
        OUT_W * 0.62
      );
      vig.addColorStop(0, 'rgba(158, 27, 50, 0)');
      vig.addColorStop(0.68, `rgba(158, 27, 50, ${(Math.min(0.82, effectiveOpacity * 0.72 * pulse)).toFixed(3)})`);
      vig.addColorStop(1, `rgba(24, 3, 9, ${(Math.min(0.95, effectiveOpacity * 1.05 * pulse)).toFixed(3)})`);
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, OUT_W, OUT_H);
      ctx.restore();

      // Heavy Collapse: brief dark fade-out veil near tail end before cleanly resolving
      if (preset.level === 'heavy' && progress >= 0.64 && progress <= 0.92) {
        const localT = (progress - 0.64) / 0.28;
        const dipAlpha = Math.sin(localT * Math.PI) * 0.68;
        ctx.save();
        ctx.fillStyle = `rgba(7, 2, 4, ${dipAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, OUT_W, OUT_H);
        ctx.restore();
      }
    };

    const tick = () => {
      if (cancelled || finished) return;
      const now = Date.now();
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / preset.durationMs);
      if (progress >= 1) {
        finishGlitch();
        return;
      }
      // 24 FPS filmic glitch cadence (~42ms) keeps static crisp while staying ultra-lightweight
      if (now - lastDrawAt >= 42) {
        lastDrawAt = now;
        renderFrame(progress);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    // Hard safety timer guarantees exact duration termination even if rAF is throttled
    const endTimer = window.setTimeout(finishGlitch, preset.durationMs);

    // Draw frame 0 synchronously so even brief 220ms light glitches are visible immediately
    lastDrawAt = startTime;
    renderFrame(0.18);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.clearTimeout(endTimer);
      window.cancelAnimationFrame(rafId);
      onActiveLevelRef.current?.(null, 0);
    };
  }, [activeEvent]);

  const isActive = Boolean(activeEvent);

  return (
    <div
      aria-hidden="true"
      data-testid="temporal-glitch-overlay"
      data-glitch-active={isActive ? 'true' : 'false'}
      data-glitch-level={activeEvent?.level || 'none'}
      data-glitch-texture-loaded={hasLoadedTexture ? 'true' : 'false'}
      className={[
        'pointer-events-none absolute inset-0 z-[70] overflow-hidden select-none',
        isActive ? 'block' : 'hidden',
      ].join(' ')}
    >
      <canvas ref={canvasRef} className="temporal-glitch-canvas h-full w-full" />
    </div>
  );
};
