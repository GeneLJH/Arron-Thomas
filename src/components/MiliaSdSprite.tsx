import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  useMiliaWardrobe,
  type MiliaOutfitSpec,
  type PseudoLive2DDefaults,
} from '../utils/miliaWardrobe';
import type { MetaState, RunState } from '../types/game';

export interface MiliaSdSpriteProps {
  adultAwakened?: boolean;
  interactive?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  metaState?: MetaState | null;
  runState?: RunState | null;
  /** Optional explicit outfit override (used for wardrobe live preview). */
  outfitOverride?: MiliaOutfitSpec | null;
  /** Optional explicit pseudo-Live2D defaults override. */
  live2DDefaultsOverride?: PseudoLive2DDefaults | null;
  /** Render as pure black spoiler-guard silhouette (`filter: brightness(0)`). */
  silhouette?: boolean;
  /** Align speech bubble relative to mascot ('right' for bottom-right dock, 'center' for modal preview). */
  bubbleAlign?: 'right' | 'center';
}

type ExpressionKey = 'base' | 'blink' | 'happy';

export const MiliaSdSprite: React.FC<MiliaSdSpriteProps> = ({
  adultAwakened = false,
  interactive = true,
  size = 'md',
  className = '',
  metaState,
  runState,
  outfitOverride,
  live2DDefaultsOverride,
  silhouette = false,
  bubbleAlign = 'right',
}) => {
  const { manifest, activeOutfit } = useMiliaWardrobe({
    meta: metaState,
    runState,
    preferAdultAwakened: adultAwakened,
  });

  const outfit = outfitOverride || activeOutfit;
  const live2d = live2DDefaultsOverride || manifest.pseudoLive2DDefaults;

  const [isBlinking, setIsBlinking] = useState(false);
  const [isHappy, setIsHappy] = useState(false);
  const [bounceKey, setBounceKey] = useState(0);
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});

  const lastBubbleIdxRef = useRef<number>(-1);
  const isHappyRef = useRef<boolean>(false);
  const happyTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);

  isHappyRef.current = isHappy;

  // Reset transient reaction when switching outfits
  useEffect(() => {
    setIsBlinking(false);
    setIsHappy(false);
    setBubbleText(null);
    lastBubbleIdxRef.current = -1;
    if (happyTimerRef.current !== null) {
      window.clearTimeout(happyTimerRef.current);
      happyTimerRef.current = null;
    }
    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
  }, [outfit.id, silhouette]);

  // Randomized blink scheduler driven by pseudoLive2DDefaults.blink
  useEffect(() => {
    if (silhouette) {
      setIsBlinking(false);
      return;
    }

    const { minIntervalMs, maxIntervalMs, durationMs, doubleBlinkChance } = live2d.blink;
    const minMs = Math.max(800, minIntervalMs);
    const maxMs = Math.max(minMs + 200, maxIntervalMs);
    const blinkDur = Math.max(60, durationMs);
    const doubleChance = Math.min(1, Math.max(0, doubleBlinkChance));

    const timers: number[] = [];
    let disposed = false;

    const addTimer = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        if (!disposed) fn();
      }, ms);
      timers.push(id);
      return id;
    };

    const scheduleNextBlink = () => {
      const delay = minMs + Math.random() * (maxMs - minMs);
      addTimer(() => {
        if (isHappyRef.current) {
          scheduleNextBlink();
          return;
        }
        setIsBlinking(true);
        addTimer(() => {
          setIsBlinking(false);
          if (Math.random() < doubleChance && !isHappyRef.current) {
            // Natural second blink after brief 110ms open pause
            addTimer(() => {
              if (isHappyRef.current) {
                scheduleNextBlink();
                return;
              }
              setIsBlinking(true);
              addTimer(() => {
                setIsBlinking(false);
                scheduleNextBlink();
              }, blinkDur);
            }, 110);
          } else {
            scheduleNextBlink();
          }
        }, blinkDur);
      }, delay);
    };

    scheduleNextBlink();

    return () => {
      disposed = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [live2d.blink, outfit.id, silhouette]);

  // Clean up click timers on unmount
  useEffect(() => {
    return () => {
      if (happyTimerRef.current !== null) window.clearTimeout(happyTimerRef.current);
      if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
    };
  }, []);

  const pickRandomBubble = useCallback((bubbles: string[]): string | null => {
    if (!bubbles || bubbles.length === 0) return null;
    if (bubbles.length === 1) {
      lastBubbleIdxRef.current = 0;
      return bubbles[0];
    }
    let idx = Math.floor(Math.random() * bubbles.length);
    if (idx === lastBubbleIdxRef.current) {
      idx = (idx + 1 + Math.floor(Math.random() * (bubbles.length - 1))) % bubbles.length;
    }
    lastBubbleIdxRef.current = idx;
    return bubbles[idx];
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    if (!interactive || silhouette) return;
    e.stopPropagation();

    setBounceKey((k) => k + 1);
    setIsBlinking(false);
    setIsHappy(true);

    const happyDuration = Math.max(400, live2d.clickReaction.durationMs || 1400);
    if (happyTimerRef.current !== null) window.clearTimeout(happyTimerRef.current);
    happyTimerRef.current = window.setTimeout(() => {
      setIsHappy(false);
      happyTimerRef.current = null;
    }, happyDuration);

    const nextBubble = pickRandomBubble(outfit.bubbles);
    if (nextBubble) {
      setBubbleText(nextBubble);
      if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = window.setTimeout(() => {
        setBubbleText(null);
        bubbleTimerRef.current = null;
      }, Math.max(2600, happyDuration + 1200));
    }
  };

  const activeExpression: ExpressionKey = useMemo(() => {
    if (silhouette) return 'base';
    if (isHappy) {
      const target = live2d.clickReaction.expression || 'happy';
      return brokenUrls[outfit.sprites[target]] ? 'base' : target;
    }
    if (isBlinking) {
      return brokenUrls[outfit.sprites.blink] ? 'base' : 'blink';
    }
    return 'base';
  }, [silhouette, isHappy, isBlinking, live2d.clickReaction.expression, outfit.sprites, brokenUrls]);

  const pivotOrigin = `${(live2d.pivot.x * 100).toFixed(1)}% ${(live2d.pivot.y * 100).toFixed(1)}%`;

  const motionStyle = useMemo(
    () =>
      ({
        transformOrigin: pivotOrigin,
        '--milia-breath-sy-min': String(live2d.breath.scaleYMin),
        '--milia-breath-sy-max': String(live2d.breath.scaleYMax),
        '--milia-breath-sx-min': String(live2d.breath.scaleXMin),
        '--milia-breath-sx-max': String(live2d.breath.scaleXMax),
        '--milia-breath-ty': `${live2d.breath.translateYMaxPx}px`,
        '--milia-breath-period': `${live2d.breath.periodMs}ms`,
        '--milia-sway-deg': `${live2d.sway.rotateDegMax}deg`,
        '--milia-sway-period': `${live2d.sway.periodMs}ms`,
        '--milia-jump-y': `${live2d.clickReaction.jumpPx}px`,
        '--milia-squash-sx': String(live2d.clickReaction.squashScaleX),
        '--milia-squash-sy': String(live2d.clickReaction.squashScaleY),
      }) as React.CSSProperties,
    [live2d, pivotOrigin]
  );

  const sizeClass =
    size === 'sm'
      ? 'h-[82px] w-[82px]'
      : size === 'lg'
      ? 'h-[126px] w-[126px]'
      : size === 'xl'
      ? 'h-[176px] w-[176px]'
      : 'h-[112px] w-[112px]';

  const displayName = silhouette ? outfit.lockedDisplayName || '？？？' : outfit.name;

  const markBroken = (url: string) => {
    setBrokenUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  const innerSprite = (
    <div
      className={`relative shrink-0 ${sizeClass}`}
      data-testid="milia-sd-sprite"
      data-milia-outfit={outfit.id}
      data-milia-expression={activeExpression}
      data-milia-silhouette={silhouette ? 'true' : 'false'}
      style={motionStyle}
    >
      {/* Layer 1: Click Jelly Bounce */}
      <div
        key={bounceKey}
        className={`h-full w-full ${bounceKey > 0 ? 'milia-live2d-jelly' : ''}`}
        style={{ transformOrigin: pivotOrigin }}
      >
        {/* Layer 2: Subtle 4.2s Sway */}
        <div
          className={`h-full w-full ${silhouette ? '' : 'milia-live2d-sway'}`}
          style={{ transformOrigin: pivotOrigin }}
        >
          {/* Layer 3: 2.8s Breathing */}
          <div
            className={`relative h-full w-full ${silhouette ? '' : 'milia-live2d-breath'}`}
            style={{ transformOrigin: pivotOrigin }}
          >
            {(['base', 'blink', 'happy'] as ExpressionKey[]).map((expr) => {
              const src = outfit.sprites[expr];
              const isVisible = activeExpression === expr;
              if (silhouette && expr !== 'base') return null;
              return (
                <img
                  key={`${outfit.id}-${expr}`}
                  src={src}
                  alt={expr === 'base' ? displayName : ''}
                  aria-hidden={expr !== 'base'}
                  draggable={false}
                  onError={() => markBroken(src)}
                  className={[
                    'pointer-events-none absolute inset-0 h-full w-full object-contain select-none',
                    isVisible ? 'opacity-100' : 'opacity-0',
                    silhouette
                      ? 'brightness-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]'
                      : 'drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]',
                  ].join(' ')}
                  style={silhouette ? { filter: 'brightness(0)' } : undefined}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className={`relative inline-flex flex-col items-center ${className}`}>
      {bubbleText && !silhouette && (
        <div
          key={bubbleText}
          role="status"
          data-testid="milia-mascot-bubble"
          className={[
            'milia-bubble-pop pointer-events-none absolute -top-14 z-30 w-max max-w-[220px] rounded-sm border border-[#D4AF37]/85 bg-[#1B090E]/96 px-2.5 py-1.5 text-center font-story text-[11px] leading-snug text-[#FFF4DC] shadow-[0_6px_18px_rgba(0,0,0,0.78)]',
            bubbleAlign === 'center' ? 'left-1/2 -translate-x-1/2' : 'right-0',
          ].join(' ')}
        >
          {bubbleText}
          <span
            aria-hidden="true"
            className={[
              'absolute -bottom-1.5 h-2.5 w-2.5 rotate-45 border-r border-b border-[#D4AF37]/85 bg-[#1B090E]',
              bubbleAlign === 'center' ? 'left-1/2 -translate-x-1/2' : 'right-5',
            ].join(' ')}
          />
        </div>
      )}

      {interactive && !silhouette ? (
        <button
          type="button"
          onClick={handleClick}
          aria-label={`与${displayName}互动`}
          title={`轻点与${displayName}互动`}
          className="group relative cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF37]"
        >
          {innerSprite}
        </button>
      ) : (
        innerSprite
      )}
    </div>
  );
};

export const MiliaMascot = MiliaSdSprite;
