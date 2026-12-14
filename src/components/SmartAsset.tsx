import React, { useEffect, useState } from 'react';
import {
  resolveBgAsset,
  resolveCgAsset,
  resolveCharacterBySpeakerId,
  resolveMobAsset,
  CHARACTER_REGISTRY,
  UI_ASSETS,
  isRealAssetAvailable,
  type CharacterAssetEntry,
  type SilhouetteKind,
} from '../config/assetRegistry';
import { CharacterCrestSvg } from './SvgIcons';
import { isImageDecoded, isImageFailed, preloadAndDecodeImage } from '../utils/imagePreloader';

export type SmartAssetKind = 'bg' | 'map' | 'title_bg' | 'title_emblem' | 'sprite' | 'mob' | 'cg';

interface SmartAssetProps {
  kind: SmartAssetKind;
  assetKey?: string;
  srcOverride?: string;
  fallbackSrc?: string;
  characterOverride?: CharacterAssetEntry | null;
  alt?: string;
  caption?: string;
  poseTag?: string;
  className?: string;
  imgClassName?: string;
  objectTopCenter?: boolean;
  compactCard?: boolean;
  fullHeightPortrait?: boolean;
}

interface SeamlessImageState {
  status: 'ok' | 'missing';
  activeSrc: string | undefined;
  prevSrc: string | undefined;
}

/**
 * Decode-before-swap image hook backed by the global persistent Image Preloader.
 * - Never clears or unmounts the current <img> when switching expressions or backgrounds.
 * - Waits for `preloadAndDecodeImage(nextSrc)` (`img.decode()`) before swapping,
 *   retaining `prevSrc` briefly underneath for a crisp 180ms flicker-free crossfade.
 * - Automatically falls back to `fallbackSrc` (e.g. character base portrait) if an expression WebP fails to load.
 */
function useSeamlessImage(
  src?: string,
  enableDoubleBuffer = false,
  fallbackSrc?: string
): SeamlessImageState {
  const isUsable = (candidate?: string): candidate is string =>
    Boolean(candidate && isRealAssetAvailable(candidate) && !isImageFailed(candidate));

  const resolveInitialSrc = () => {
    if (isUsable(src)) return src;
    if (isUsable(fallbackSrc)) return fallbackSrc;
    return undefined;
  };

  const [state, setState] = useState<SeamlessImageState>(() => {
    const initial = resolveInitialSrc();
    if (!initial) {
      return { status: 'missing', activeSrc: undefined, prevSrc: undefined };
    }
    return { status: 'ok', activeSrc: initial, prevSrc: undefined };
  });

  useEffect(() => {
    const primary = isUsable(src) ? src : undefined;
    const backup = isUsable(fallbackSrc) && fallbackSrc !== primary ? fallbackSrc : undefined;
    const desired = primary || backup;

    if (!desired) {
      setState({ status: 'missing', activeSrc: undefined, prevSrc: undefined });
      return;
    }

    let cancelled = false;
    let settleTimer: number | undefined;

    const commitSwap = (nextUrl: string) => {
      if (cancelled) return;
      setState((cur) => {
        if (cur.status === 'ok' && cur.activeSrc === nextUrl) {
          return cur;
        }
        const canCrossfade = Boolean(
          enableDoubleBuffer && cur.status === 'ok' && cur.activeSrc && cur.activeSrc !== nextUrl
        );
        if (canCrossfade) {
          settleTimer = window.setTimeout(() => {
            if (!cancelled) {
              setState((latest) =>
                latest.activeSrc === nextUrl ? { ...latest, prevSrc: undefined } : latest
              );
            }
          }, 200);
        }
        return {
          status: 'ok',
          activeSrc: nextUrl,
          prevSrc: canCrossfade ? cur.activeSrc : undefined,
        };
      });
    };

    // Fast path: already loaded & decoded in persistent memory Map -> instant zero-flicker swap!
    if (isImageDecoded(desired)) {
      commitSwap(desired);
      return () => {
        cancelled = true;
        if (settleTimer !== undefined) window.clearTimeout(settleTimer);
      };
    }

    // First-paint optimistic display when nothing is rendered yet;
    // when swapping from an existing image (expression/BG switch), HOLD the old image until decode() finishes!
    setState((cur) => {
      if (cur.status === 'ok' && cur.activeSrc) {
        return cur;
      }
      return { status: 'ok', activeSrc: desired, prevSrc: undefined };
    });

    void preloadAndDecodeImage(desired).then((ok) => {
      if (cancelled) return;
      if (ok) {
        commitSwap(desired);
        return;
      }
      if (backup && desired !== backup) {
        void preloadAndDecodeImage(backup).then((backupOk) => {
          if (cancelled) return;
          if (backupOk) {
            commitSwap(backup);
          } else {
            setState((cur) =>
              !cur.activeSrc || cur.activeSrc === desired
                ? { status: 'missing', activeSrc: undefined, prevSrc: undefined }
                : cur
            );
          }
        });
        return;
      }
      setState((cur) =>
        !cur.activeSrc || cur.activeSrc === desired
          ? { status: 'missing', activeSrc: undefined, prevSrc: undefined }
          : cur
      );
    });

    return () => {
      cancelled = true;
      if (settleTimer !== undefined) window.clearTimeout(settleTimer);
    };
  }, [src, fallbackSrc, enableDoubleBuffer]);

  return state;
}

const GothicSilhouetteSvg: React.FC<{ kind: SilhouetteKind; accentColor: string }> = ({
  kind,
  accentColor,
}) => (
  <svg
    viewBox="0 0 1200 675"
    preserveAspectRatio="xMidYMax slice"
    className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={`sil-${kind}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={accentColor} stopOpacity="0.22" />
        <stop offset="100%" stopColor="#090305" stopOpacity="0.96" />
      </linearGradient>
    </defs>
    {/* Distant gothic spires */}
    <path
      d={
        kind === 'throne'
          ? 'M0,675 L0,430 L120,390 L140,180 L165,390 L330,420 L380,260 L415,120 L450,260 L540,340 L600,90 L660,340 L750,260 L785,120 L820,260 L870,420 L1035,390 L1060,180 L1080,390 L1200,430 L1200,675 Z'
          : kind === 'clocktower' || kind === 'cathedral'
          ? 'M0,675 L0,470 L180,440 L240,290 L300,440 L510,410 L565,240 L600,70 L635,240 L690,410 L900,440 L960,290 L1020,440 L1200,470 L1200,675 Z'
          : kind === 'manor' || kind === 'snow_plaza'
          ? 'M0,675 L0,450 L140,420 L210,300 L280,420 L420,400 L420,280 L500,210 L580,280 L640,280 L700,210 L780,280 L780,400 L940,420 L1010,310 L1080,420 L1200,450 L1200,675 Z'
          : kind === 'workshop' || kind === 'warehouse'
          ? 'M0,675 L0,460 L90,460 L120,330 L320,330 L350,430 L480,430 L520,270 L700,270 L740,430 L880,410 L910,250 L960,250 L990,410 L1200,450 L1200,675 Z'
          : 'M0,675 L0,460 L110,420 L160,350 L230,420 L340,370 L420,430 L530,340 L620,410 L740,320 L830,400 L940,350 L1040,420 L1120,360 L1200,430 L1200,675 Z'
      }
      fill={`url(#sil-${kind})`}
    />
    {/* Gothic rose window / arch glow */}
    <circle cx="600" cy="240" r="108" fill="none" stroke={accentColor} strokeOpacity="0.18" strokeWidth="2" />
    <circle cx="600" cy="240" r="82" fill="none" stroke="#D4AF37" strokeOpacity="0.14" strokeWidth="1.2" strokeDasharray="6 6" />
  </svg>
);

const EldonVectorMapFallback: React.FC = () => (
  <div className="relative h-full w-full overflow-hidden bg-[radial-gradient(ellipse_at_54%_48%,#36121A_0%,#1C090D_56%,#0E0507_100%)]">
    <svg viewBox="0 0 1200 675" className="h-full w-full opacity-90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <pattern id="parchmentGrid" width="48" height="48" patternUnits="userSpaceOnUse">
          <path d="M48 0H0V48" fill="none" stroke="#D4AF37" strokeOpacity="0.08" strokeWidth="0.8" />
        </pattern>
      </defs>
      <rect width="1200" height="675" fill="url(#parchmentGrid)" />
      {/* Eldon River sweeping from West to Southeast */}
      <path
        d="M-40,560 C180,520 340,610 580,555 C820,500 980,585 1240,515"
        fill="none"
        stroke="#274762"
        strokeWidth="36"
        strokeOpacity="0.55"
      />
      <path
        d="M-40,560 C180,520 340,610 580,555 C820,500 980,585 1240,515"
        fill="none"
        stroke="#7BA9D1"
        strokeWidth="2"
        strokeOpacity="0.35"
        strokeDasharray="10 8"
      />
      {/* Concentric Eldon Capital Walls (High Palace -> Cathedral/Nobles -> Merchant -> Black Market/Slums) */}
      <ellipse cx="780" cy="230" rx="280" ry="165" fill="#2A0E15" fillOpacity="0.45" stroke="#D4AF37" strokeOpacity="0.32" strokeWidth="2" />
      <ellipse cx="640" cy="340" rx="440" ry="245" fill="none" stroke="#A8842E" strokeOpacity="0.3" strokeWidth="1.8" strokeDasharray="8 5" />
      <ellipse cx="520" cy="400" rx="560" ry="290" fill="none" stroke="#9E1B32" strokeOpacity="0.35" strokeWidth="1.5" />
      {/* Main Road Arteries connecting the 9 landmarks */}
      <g stroke="#D4AF37" strokeOpacity="0.28" strokeWidth="1.6" strokeDasharray="5 5" fill="none">
        <path d="M264,459 L408,513 L624,432 L528,324 L816,297 L912,189 L984,94" />
        <path d="M192,351 L264,459 L528,324 L672,148 L984,94" />
        <path d="M624,432 L816,297 L672,148" />
      </g>
      {/* Compass Rose in bottom-right */}
      <g transform="translate(1065, 575)" opacity="0.55">
        <circle cx="0" cy="0" r="46" fill="none" stroke="#D4AF37" strokeWidth="1.2" />
        <circle cx="0" cy="0" r="36" fill="none" stroke="#D4AF37" strokeWidth="0.8" strokeDasharray="3 4" />
        <polygon points="0,-42 7,-7 42,0 7,7 0,42 -7,7 -42,0 -7,-7" fill="#D4AF37" fillOpacity="0.35" stroke="#F3D98B" strokeWidth="1" />
        <text x="0" y="-49" textAnchor="middle" fill="#F3D98B" fontSize="11" fontFamily="Cinzel, serif">N</text>
      </g>
      {/* Subtle District Cartography Labels */}
      <text x="155" y="610" fill="#E8D8C2" fillOpacity="0.22" fontSize="18" fontFamily="Noto Serif SC, serif" letterSpacing="4">下城贫民窟</text>
      <text x="485" y="505" fill="#E8D8C2" fillOpacity="0.22" fontSize="18" fontFamily="Noto Serif SC, serif" letterSpacing="4">黑夜集市</text>
      <text x="745" y="375" fill="#F3D98B" fillOpacity="0.24" fontSize="18" fontFamily="Noto Serif SC, serif" letterSpacing="4">多尔商会区</text>
      <text x="860" y="255" fill="#A6C4EB" fillOpacity="0.24" fontSize="17" fontFamily="Noto Serif SC, serif" letterSpacing="4">旧贵族区</text>
      <text x="615" y="95" fill="#F3D98B" fillOpacity="0.26" fontSize="17" fontFamily="Noto Serif SC, serif" letterSpacing="4">圣辉教区 · 纯白王城</text>
    </svg>
    <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_90px_rgba(8,3,5,0.88)]" />
  </div>
);

const ShatteredWatchEmblemSvg: React.FC = () => (
  <svg viewBox="0 0 220 220" className="h-full w-full drop-shadow-[0_0_24px_rgba(200,35,51,0.45)]" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="watchFaceGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#2E1117" />
        <stop offset="70%" stopColor="#17070A" />
        <stop offset="100%" stopColor="#090304" />
      </radialGradient>
      <linearGradient id="bronzeGold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#F5DE98" />
        <stop offset="50%" stopColor="#B88E32" />
        <stop offset="100%" stopColor="#6E4E15" />
      </linearGradient>
    </defs>
    {/* Top crown ring */}
    <circle cx="110" cy="24" r="11" stroke="url(#bronzeGold)" strokeWidth="4" />
    <rect x="103" y="34" width="14" height="10" rx="2" fill="url(#bronzeGold)" />
    {/* Outer baroque gear halo */}
    <circle cx="110" cy="122" r="84" stroke="url(#bronzeGold)" strokeWidth="2" strokeDasharray="3 5" opacity="0.65" />
    <circle cx="110" cy="122" r="74" fill="url(#watchFaceGrad)" stroke="url(#bronzeGold)" strokeWidth="5.5" />
    <circle cx="110" cy="122" r="64" stroke="#D4AF37" strokeOpacity="0.5" strokeWidth="1.2" />
    {/* Roman numerals ticks */}
    {Array.from({ length: 12 }).map((_, i) => {
      const angle = (i * 30 * Math.PI) / 180;
      const x1 = 110 + Math.sin(angle) * 53;
      const y1 = 122 - Math.cos(angle) * 53;
      const x2 = 110 + Math.sin(angle) * 61;
      const y2 = 122 - Math.cos(angle) * 61;
      return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#F3D98B" strokeWidth={i % 3 === 0 ? 2.4 : 1.2} />;
    })}
    {/* Crimson crack scar across glass */}
    <path d="M62 78L94 114L108 119L134 150L158 172" stroke="#D92B3A" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M94 114L82 138M122 136L146 132" stroke="#C82333" strokeOpacity="0.85" strokeWidth="1.4" />
    {/* Reverse hands */}
    <line x1="110" y1="122" x2="110" y2="79" stroke="#F5DE98" strokeWidth="3.2" strokeLinecap="round" />
    <line x1="110" y1="122" x2="77" y2="138" stroke="#D92B3A" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="110" cy="122" r="6" fill="#C82333" stroke="#F5DE98" strokeWidth="1.8" />
  </svg>
);

export const SmartAsset: React.FC<SmartAssetProps> = ({
  kind,
  assetKey,
  srcOverride,
  fallbackSrc,
  characterOverride,
  alt = '',
  caption,
  poseTag,
  className = '',
  imgClassName = '',
  objectTopCenter = false,
  compactCard = false,
  fullHeightPortrait = false,
}) => {
  const bgEntry = kind === 'bg' ? resolveBgAsset(assetKey) : null;
  const charEntry =
    kind === 'sprite'
      ? characterOverride || (assetKey ? CHARACTER_REGISTRY[assetKey] || resolveCharacterBySpeakerId(assetKey, false, alt) : null)
      : null;
  const mobEntry = kind === 'mob' && assetKey ? resolveMobAsset(assetKey) : null;
  const cgEntry = kind === 'cg' ? resolveCgAsset(assetKey, caption) : null;

  const targetSrc =
    srcOverride ||
    (kind === 'bg' && bgEntry?.src) ||
    (kind === 'map' && UI_ASSETS.worldMapHub) ||
    (kind === 'title_bg' && UI_ASSETS.titleBg) ||
    (kind === 'title_emblem' && UI_ASSETS.titleEmblemWatch) ||
    (kind === 'sprite' && charEntry?.src) ||
    (kind === 'mob' && mobEntry?.src) ||
    (kind === 'cg' && cgEntry?.src) ||
    undefined;

  const effectiveFallbackSrc = fallbackSrc || (kind === 'sprite' ? charEntry?.src : undefined);
  const enableDoubleBuffer = kind === 'bg' || (kind === 'sprite' && !compactCard);
  const { status, activeSrc, prevSrc } = useSeamlessImage(targetSrc, enableDoubleBuffer, effectiveFallbackSrc);
  const [runtimeFallbackSrc, setRuntimeFallbackSrc] = useState<string | null>(null);
  useEffect(() => {
    setRuntimeFallbackSrc(null);
  }, [activeSrc]);
  const displaySrc = runtimeFallbackSrc || activeSrc;
  const posClass = /\b(absolute|fixed|sticky)\b/.test(className) ? '' : 'relative';

  if (status === 'ok' && displaySrc) {
    const isTransparentFullPortrait = kind === 'sprite' && !compactCard;
    const isTransparentFullMob = kind === 'mob' && !compactCard;
    const isTitleEmblem = kind === 'title_emblem';
    const isTransparentCutout = isTransparentFullPortrait || isTransparentFullMob || isTitleEmblem;
    const isSwapping = Boolean(prevSrc && prevSrc !== activeSrc);

    const baseImgClasses = [
      fullHeightPortrait && isTransparentFullPortrait
        ? 'block h-full w-auto max-w-none drop-shadow-[0_14px_28px_rgba(0,0,0,0.82)] select-none pointer-events-none'
        : isTransparentFullPortrait
        ? 'h-full w-full object-contain object-bottom drop-shadow-[0_14px_28px_rgba(0,0,0,0.82)] select-none pointer-events-none'
        : isTransparentFullMob
        ? 'h-full w-full object-contain object-bottom brightness-110 contrast-105 drop-shadow-[0_0_12px_rgba(243,217,139,0.28)] select-none pointer-events-none'
        : isTitleEmblem
        ? 'h-full w-full object-contain object-center drop-shadow-[0_8px_24px_rgba(0,0,0,0.85)] select-none pointer-events-none'
        : kind === 'mob' && compactCard
        ? 'h-full w-full object-cover brightness-115 contrast-105'
        : 'h-full w-full object-cover',
      !isTransparentCutout && (objectTopCenter ? 'object-top' : 'object-center'),
      imgClassName,
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div
        className={`${posClass} ${
          fullHeightPortrait && isTransparentFullPortrait
            ? 'flex h-full w-auto items-end justify-center'
            : isTransparentCutout
            ? 'flex items-end justify-center'
            : 'overflow-hidden'
        } ${className}`}
        data-real-portrait={isTransparentFullPortrait ? charEntry?.id || 'true' : undefined}
        data-real-mob={isTransparentFullMob ? mobEntry?.id || 'true' : undefined}
        data-real-asset={displaySrc}
      >
        {isSwapping && prevSrc && !runtimeFallbackSrc && (
          <img
            key={`prev-${prevSrc}`}
            src={prevSrc}
            alt=""
            aria-hidden="true"
            className={
              fullHeightPortrait && isTransparentFullPortrait
                ? 'pointer-events-none absolute bottom-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2 drop-shadow-[0_14px_28px_rgba(0,0,0,0.82)] select-none'
                : `pointer-events-none absolute inset-0 ${baseImgClasses}`
            }
          />
        )}
        <img
          key={displaySrc}
          src={displaySrc}
          alt={alt || bgEntry?.title || charEntry?.name || mobEntry?.name || cgEntry?.title || ''}
          onError={() => {
            if (effectiveFallbackSrc && displaySrc !== effectiveFallbackSrc) {
              setRuntimeFallbackSrc(effectiveFallbackSrc);
            }
          }}
          className={[
            baseImgClasses,
            isSwapping && !runtimeFallbackSrc ? 'portrait-swap-in relative z-[1]' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        />
      </div>
    );
  }

  // Fallback renderers (zero broken icons!)
  if (kind === 'bg' && bgEntry) {
    return (
      <div
        className={`${posClass} overflow-hidden ${className}`}
        style={{ background: bgEntry.gradient }}
        aria-label={bgEntry.title}
      >
        <GothicSilhouetteSvg kind={bgEntry.silhouette} accentColor={bgEntry.accentColor} />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0406]/85 via-transparent to-[#0A0406]/45" />
      </div>
    );
  }

  if (kind === 'map') {
    return (
      <div className={`${posClass} overflow-hidden ${className}`}>
        <EldonVectorMapFallback />
      </div>
    );
  }

  if (kind === 'title_bg') {
    return (
      <div
        className={`${posClass} overflow-hidden ${className}`}
        style={{
          background:
            'radial-gradient(ellipse at 52% 28%, #59111E 0%, #24070D 48%, #0E0406 82%, #070204 100%)',
        }}
      >
        <GothicSilhouetteSvg kind="throne" accentColor="#C82333" />
        {/* Subtle starfield dust */}
        <div
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              'radial-gradient(1.2px 1.2px at 18% 22%, #F3D98B, transparent), radial-gradient(1.5px 1.5px at 78% 18%, #F5ECE0, transparent), radial-gradient(1px 1px at 62% 36%, #F3D98B, transparent), radial-gradient(1.3px 1.3px at 32% 40%, #E06A78, transparent)',
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090305] via-transparent to-[#090305]/60" />
      </div>
    );
  }

  if (kind === 'title_emblem') {
    return (
      <div className={`${posClass} flex items-center justify-center ${className}`}>
        <ShatteredWatchEmblemSvg />
      </div>
    );
  }

  if (kind === 'cg' && cgEntry) {
    return (
      <div
        className={`${posClass} flex flex-col items-center justify-center overflow-hidden border border-[#D4AF37]/80 p-6 text-center ${className}`}
        style={{ background: cgEntry.gradient }}
      >
        <div className="pointer-events-none absolute inset-2 border border-[#D4AF37]/30" />
        <div className="font-latin text-[11px] tracking-[0.32em] text-[#F3D98B]/85 uppercase">{cgEntry.id}</div>
        <h3 className="mt-2 font-display text-2xl font-bold tracking-[0.14em] text-[#FFF4DC] drop-shadow">
          {cgEntry.title}
        </h3>
        <div className="my-3 h-[1px] w-40 bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent" />
        <p className="max-w-xl font-story text-sm leading-relaxed text-[#F5ECE0]/90">{cgEntry.caption}</p>
      </div>
    );
  }

  if (kind === 'mob') {
    const mob = mobEntry || {
      id: assetKey || 'mob',
      name: alt || '敌方单位',
      faction: '敌对势力',
      stance: poseTag || '迎战姿态',
      accentColor: '#9E1B32',
    };
    if (compactCard) {
      return (
        <div
          className={`${posClass} flex items-center justify-center overflow-hidden rounded-sm border border-[#C82333]/80 ${className}`}
          style={{
            background: `radial-gradient(circle at 50% 25%, ${mob.accentColor}99 0%, #19070B 78%)`,
          }}
          aria-label={mob.name}
        >
          <span className="font-display text-xs font-bold tracking-wider text-[#FFE8EC]">
            {mob.name.replace(/^[^·]*·\s*/, '').slice(0, 2)}
          </span>
        </div>
      );
    }
    return (
      <div
        className={`${posClass} flex flex-col items-center justify-between overflow-hidden rounded-sm border border-[#A8842E]/80 bg-gradient-to-b from-[#250A10]/95 via-[#16070B]/96 to-[#0B0406]/98 p-2.5 text-center shadow-[0_8px_20px_rgba(0,0,0,0.65)] ${className}`}
      >
        <div className="pointer-events-none absolute inset-[3px] border border-[#D4AF37]/25" />
        <span className="font-ui text-[10px] tracking-[0.16em] text-[#D4AF37]/80">{mob.faction}</span>
        <CharacterCrestSvg kind="skull" color={mob.accentColor} className="w-12 h-12 my-1.5" />
        <div className="w-full">
          <div className="truncate font-display text-xs font-bold text-[#F5ECE0]">{mob.name}</div>
          <div className="mt-0.5 truncate text-[10px] text-[#CBBBA6]/85">{poseTag || mob.stance}</div>
        </div>
      </div>
    );
  }

  // Sprite / Portrait Baroque Card Fallback
  const entry: CharacterAssetEntry = charEntry || {
    id: assetKey || 'unknown',
    src: '',
    name: alt || '未知人物',
    moniker: '艾尔登王都',
    faction: '阴影之中',
    roleTag: '人物',
    primaryColor: '#8B1E2E',
    secondaryColor: '#D4AF37',
    crestKind: 'blade',
    poseDefault: poseTag || '伫立',
  };

  if (compactCard) {
    return (
      <div
        className={`${posClass} flex items-center justify-center overflow-hidden rounded-sm border border-[#D4AF37]/70 ${className}`}
        style={{
          background: `radial-gradient(circle at 50% 25%, ${entry.primaryColor}88 0%, #16070B 78%)`,
        }}
        aria-label={entry.name}
      >
        <span className="font-display text-xs font-bold tracking-wider text-[#FFF6E5]">
          {entry.name.slice(0, 2)}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`${posClass} flex flex-col items-center justify-between overflow-hidden rounded-sm border border-[#D4AF37]/75 px-3 py-4 text-center shadow-[0_14px_34px_rgba(0,0,0,0.72)] ${className}`}
      style={{
        background: `linear-gradient(180deg, ${entry.primaryColor}48 0%, #1C080D 46%, #0D0507 100%)`,
      }}
    >
      {/* Baroque inner filigree border */}
      <div className="pointer-events-none absolute inset-[4px] border border-[#D4AF37]/30" />
      <div className="relative z-10 flex flex-col items-center">
        <span className="text-[10px] tracking-[0.2em] text-[#F3D98B]/85">{entry.faction}</span>
        <div className="mt-1 h-[1px] w-16 bg-gradient-to-r from-transparent via-[#D4AF37]/70 to-transparent" />
      </div>

      {/* Stylized Gothic Silhouette + Crest */}
      <div className="relative z-10 my-2 flex flex-col items-center">
        <div
          className="flex h-20 w-20 items-center justify-center rounded-full border border-[#D4AF37]/50 shadow-[0_0_24px_rgba(212,175,55,0.2)]"
          style={{ background: `radial-gradient(circle, ${entry.primaryColor}66 0%, #120608 75%)` }}
        >
          <CharacterCrestSvg kind={entry.crestKind} color={entry.primaryColor} className="w-14 h-14" />
        </div>
      </div>

      <div className="relative z-10 w-full">
        <div className="font-display text-base font-bold tracking-[0.12em] text-[#FFF5E4] drop-shadow">
          {entry.name}
        </div>
        <div className="mt-0.5 text-[11px] tracking-[0.1em] text-[#D4AF37]">{entry.moniker}</div>
        <div className="mt-2 border-t border-[#D4AF37]/25 pt-1.5 text-[10px] tracking-[0.08em] text-[#CBBBA6]/85">
          {poseTag || entry.poseDefault}
        </div>
      </div>
    </div>
  );
};
