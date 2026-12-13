import React, { useEffect, useRef } from 'react';
import type { ParticlePreset } from '../config/assetRegistry';

interface ParticleCanvasProps {
  preset: ParticlePreset;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

const POOL_SIZE = 64;

export const ParticleCanvas: React.FC<ParticleCanvasProps> = ({ preset, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const presetRef = useRef<ParticlePreset>(preset);
  presetRef.current = preset;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = canvas.clientWidth || 1280;
    let height = canvas.clientHeight || 720;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, Math.floor(rect.width));
      height = Math.max(180, Math.floor(rect.height));
      canvas.width = width;
      canvas.height = height;
    };
    syncSize();

    const pool: Particle[] = Array.from({ length: POOL_SIZE }, (_, i) => ({
      x: ((i * 73) % 100) * 0.01 * width,
      y: ((i * 41) % 100) * 0.01 * height,
      vx: ((i % 7) - 3) * 0.15,
      vy: 0.4 + (i % 5) * 0.25,
      size: 1.5 + (i % 4) * 0.9,
      alpha: 0.25 + (i % 6) * 0.11,
      phase: i * 0.65,
    }));

    let rafId = 0;
    let lastTime = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const mode = presetRef.current;

      ctx.clearRect(0, 0, width, height);
      if (mode === 'NONE') {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      const activeCount =
        mode === 'SLUM_RAIN' ? 56 : mode === 'WINTER_SNOW' ? 52 : mode === 'THRONE_BURNING' ? 46 : 30;

      for (let i = 0; i < activeCount; i++) {
        const p = pool[i];
        p.phase += dt * 1.6;

        if (!prefersReduced) {
          if (mode === 'THRONE_BURNING') {
            p.y -= (34 + p.size * 12) * dt;
            p.x += Math.sin(p.phase) * 18 * dt;
            if (p.y < -12) {
              p.y = height + 8;
              p.x = ((i * 97 + now * 0.03) % width);
            }
          } else if (mode === 'SLUM_RAIN') {
            p.y += (320 + p.size * 50) * dt;
            p.x -= 65 * dt;
            if (p.y > height + 16) {
              p.y = -16;
              p.x = ((i * 89 + now * 0.05) % (width + 120));
            }
          } else if (mode === 'WINTER_SNOW') {
            p.y += (26 + p.size * 14) * dt;
            p.x += Math.sin(p.phase * 0.9) * 22 * dt - 8 * dt;
            if (p.y > height + 10) {
              p.y = -10;
              p.x = ((i * 67 + now * 0.02) % width);
            }
            if (p.x < -10) p.x = width + 8;
          } else if (mode === 'TIME_REWIND') {
            p.y -= (18 + p.size * 8) * dt;
            p.x += Math.cos(p.phase) * 14 * dt;
            if (p.y < -10) {
              p.y = height + 10;
              p.x = ((i * 83 + now * 0.02) % width);
            }
          } else {
            // SAFEHOUSE_WARM / BLACKMARKET_DUSK
            p.y -= (10 + p.size * 5) * dt;
            p.x += Math.sin(p.phase * 0.7) * 10 * dt;
            if (p.y < -10) {
              p.y = height + 10;
              p.x = ((i * 71 + now * 0.01) % width);
            }
          }
        }

        if (mode === 'SLUM_RAIN') {
          ctx.strokeStyle = `rgba(182, 208, 238, ${p.alpha * 0.52})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 4.5, p.y + 16);
          ctx.stroke();
        } else if (mode === 'THRONE_BURNING') {
          const glow = 0.55 + Math.sin(p.phase * 2) * 0.35;
          ctx.fillStyle = i % 3 === 0 ? `rgba(243, 200, 108, ${p.alpha * glow})` : `rgba(232, 68, 52, ${p.alpha * glow})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.95, 0, Math.PI * 2);
          ctx.fill();
        } else if (mode === 'WINTER_SNOW') {
          ctx.fillStyle = `rgba(242, 246, 255, ${p.alpha * 0.8})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.85, 0, Math.PI * 2);
          ctx.fill();
        } else if (mode === 'TIME_REWIND') {
          ctx.fillStyle = i % 2 === 0 ? `rgba(212, 175, 55, ${p.alpha * 0.85})` : `rgba(220, 68, 88, ${p.alpha * 0.75})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (mode === 'SAFEHOUSE_WARM') {
          ctx.fillStyle = `rgba(243, 210, 132, ${p.alpha * 0.55})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.75, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // BLACKMARKET_DUSK
          ctx.fillStyle = i % 2 === 0 ? `rgba(216, 128, 152, ${p.alpha * 0.5})` : `rgba(212, 175, 55, ${p.alpha * 0.45})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const observer = new ResizeObserver(syncSize);
    observer.observe(canvas);
    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="particle-canvas"
      data-preset={preset}
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
};
