import React, { useEffect, useState } from 'react';
import { UI_ASSETS, isRealAssetAvailable } from '../config/assetRegistry';

interface PocketWatchBadgeProps {
  /** Hidden internal soul wear value. NEVER rendered as a number! */
  hiddenSoulWear: number;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Purely diegetic antique bronze pocket watch indicator.
 * Strictly forbids rendering numeric soul_wear values anywhere in the UI.
 * Displays 3 subtle visual states (0: intact, 1: faint hairline crack, 2: deeper crimson seepage).
 */
export const PocketWatchBadge: React.FC<PocketWatchBadgeProps> = ({
  hiddenSoulWear,
  size = 'sm',
  className = '',
}) => {
  const tier: 0 | 1 | 2 = hiddenSoulWear >= 40 ? 2 : hiddenSoulWear >= 16 ? 1 : 0;
  const [hasRealSheet, setHasRealSheet] = useState<boolean>(() =>
    isRealAssetAvailable(UI_ASSETS.pocketWatch3States)
  );

  useEffect(() => {
    if (!isRealAssetAvailable(UI_ASSETS.pocketWatch3States)) {
      setHasRealSheet(false);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setHasRealSheet(img.naturalWidth > 2);
    };
    img.onerror = () => {
      if (!cancelled) setHasRealSheet(false);
    };
    img.src = UI_ASSETS.pocketWatch3States;
    return () => {
      cancelled = true;
    };
  }, []);

  const dim = size === 'md' ? 'h-12 w-12' : 'h-9 w-9';
  const tooltip =
    tier === 0
      ? '青铜怀表 · 表盘完好，齿轮声沉稳如常'
      : tier === 1
      ? '青铜怀表 · 表镜边缘隐约浮现一道极细的发丝裂纹'
      : '青铜怀表 · 裂纹深处渗出微弱的绯红暗光，指针偶有迟滞';

  return (
    <div
      title={tooltip}
      aria-label={tooltip}
      data-watch-tier={tier}
      data-testid="pocket-watch-badge"
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full border border-[#D4AF37]/65 bg-[#16080B]/90 p-0.5 shadow-[0_0_12px_rgba(0,0,0,0.65)] ${dim} ${className}`}
    >
      {hasRealSheet ? (
        <div
          role="img"
          aria-label="青铜怀表"
          className="h-full w-full rounded-full bg-no-repeat"
          style={{
            backgroundImage: `url('${UI_ASSETS.pocketWatch3States}')`,
            backgroundSize: '300% 100%',
            backgroundPosition: `${tier * 50}% 50%`,
          }}
        />
      ) : (
        <svg viewBox="0 0 36 36" className="h-full w-full" fill="none" aria-hidden="true">
          <circle cx="18" cy="5" r="2.2" stroke="#D4AF37" strokeWidth="1.2" />
          <circle
            cx="18"
            cy="20"
            r="12"
            fill={tier === 2 ? '#2B0A11' : '#1A0A0E'}
            stroke={tier === 2 ? '#C8524A' : '#D4AF37'}
            strokeWidth="1.8"
          />
          <circle cx="18" cy="20" r="9.2" stroke="#A8842E" strokeOpacity="0.45" strokeWidth="0.9" />
          {/* Clock hands */}
          <line x1="18" y1="20" x2="18" y2="13" stroke="#F3D98B" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="18" y1="20" x2="23" y2="22" stroke="#D4AF37" strokeWidth="1.2" strokeLinecap="round" />
          {/* Tier 1: hairline crack */}
          {tier >= 1 && (
            <path d="M11 13L16 18L19 19" stroke="#E5C07B" strokeOpacity="0.78" strokeWidth="0.95" />
          )}
          {/* Tier 2: deeper crimson seepage */}
          {tier >= 2 && (
            <>
              <path d="M11 13L17 19L24 26" stroke="#E02E42" strokeWidth="1.25" />
              <path d="M17 19L14 25" stroke="#C82333" strokeWidth="1" />
              <circle cx="18" cy="20" r="2.2" fill="#E02E42" />
            </>
          )}
          {tier < 2 && <circle cx="18" cy="20" r="1.5" fill="#F3D98B" />}
        </svg>
      )}
    </div>
  );
};
