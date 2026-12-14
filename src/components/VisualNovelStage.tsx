import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  EyeOff,
  Eye,
  FastForward,
  History,
  Save,
  BookMarked,
  Home,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  UI_ASSETS,
  isOffscreenSpeaker,
  isRealAssetAvailable,
  resolveBgAsset,
  resolveCgAsset,
  resolveCharacterBySpeaker,
  resolveNgPlusRealityCg,
} from '../config/assetRegistry';
import { formatHudTimestamp, isDirectorInstructionLine, paginateDialogueText } from '../engine/storyEngine';
import { extractTitleBanner, isInternalPlannerNoteLine } from '../engine/scriptNormalizer';
import {
  createEmptyStageRoster,
  extractCanonicalCharKey,
  getSlotLeftPercent,
  updateStageRoster,
  type StageRosterState,
} from '../engine/stageRoster';
import { SmartAsset } from './SmartAsset';
import { ParticleCanvas } from './ParticleCanvas';
import { BaroqueFrame } from './BaroqueFrame';
import { MiliaSdSprite } from './MiliaSdSprite';
import { PocketWatchBadge } from './PocketWatchBadge';
import { TopAudioControl } from './TopAudioControl';
import { SilverCoinIcon } from './SvgIcons';
import {
  getFideliaOutfitOverride,
  resolveCharacterExpressionSprite,
  subscribeOutfitOverrides,
  type FideliaOutfitOverride,
  type ResolvedExpressionResult,
} from '../config/expressionRegistry';
import { isTemporalGlitchExempt } from '../utils/temporalGlitch';
import { isImageDecoded, preloadAndDecodeImage } from '../utils/imagePreloader';
import { ANDROID_BACK_MODAL_EVENT } from '../utils/androidBackHandler';
import type { MetaState, RunState, StoryChoiceOption, StoryNode } from '../types/game';

export interface HistoryEntry {
  id: string;
  speaker: string;
  text: string;
}

interface VisualNovelStageProps {
  node: StoryNode;
  runState: RunState;
  metaState: MetaState;
  history: HistoryEntry[];
  muted: boolean;
  sensoryWhisper: string | null;
  onAdvance: () => void;
  onSelectChoice: (choice: StoryChoiceOption) => void;
  onOpenDossier: () => void;
  onOpenSaveLoad: () => void;
  onOpenMiliaWardrobe?: () => void;
  onOpenDebugPanel?: () => void;
  onToggleMute: () => void;
  onReturnTitle: () => void;
  onSkipSeenIntermission?: () => void;
}

export const VisualNovelStage: React.FC<VisualNovelStageProps> = ({
  node,
  runState,
  metaState,
  history,
  muted,
  sensoryWhisper,
  onAdvance,
  onSelectChoice,
  onOpenDossier,
  onOpenSaveLoad,
  onOpenMiliaWardrobe,
  onOpenDebugPanel,
  onToggleMute,
  onReturnTitle,
  onSkipSeenIntermission,
}) => {
  const [confirmSkipIntermission, setConfirmSkipIntermission] = useState(false);

  useEffect(() => {
    setConfirmSkipIntermission(false);
  }, [node.section]);

  const canSkipSeenIntermission = Boolean(
    onSkipSeenIntermission &&
      node.section &&
      node.section.startsWith('INT_') &&
      (metaState.seen_scenes || []).includes(node.section) &&
      node.type !== 'system_notice'
  );
  const fullText = useMemo(() => {
    if (node.type === 'montage' && node.paragraphs) return node.paragraphs.join('\n\n');
    return node.text || node.title || '';
  }, [node]);

  const textPages = useMemo(() => {
    if (node.type === 'dialogue' || node.type === 'narration') {
      return paginateDialogueText(fullText, 78);
    }
    return [fullText];
  }, [node.type, fullText]);

  const [pageIndex, setPageIndex] = useState(0);
  const [typedLen, setTypedLen] = useState(0);
  const [hideUi, setHideUi] = useState(false);
  const [fastForward, setFastForward] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    if (!showHistory) return;
    const onBackModal = (e: Event) => {
      e.preventDefault();
      setShowHistory(false);
    };
    window.addEventListener(ANDROID_BACK_MODAL_EVENT, onBackModal);
    return () => window.removeEventListener(ANDROID_BACK_MODAL_EVENT, onBackModal);
  }, [showHistory]);

  const [glitchError, setGlitchError] = useState<string | null>(null);
  const [shakeGlitchBtn, setShakeGlitchBtn] = useState(false);
  const [hoveredChoiceId, setHoveredChoiceId] = useState<string | null>(null);
  const activeCgEntry = useMemo(
    () => (node.cgId ? resolveCgAsset(node.cgId, node.cgCaption) : null),
    [node.cgId, node.cgCaption]
  );
  const hasRealActiveCg = Boolean(activeCgEntry && isRealAssetAvailable(activeCgEntry.src));
  const ngRealityCg = useMemo(
    () => resolveNgPlusRealityCg(activeCgEntry, metaState),
    [activeCgEntry, metaState]
  );
  const [ngRealityFlashing, setNgRealityFlashing] = useState(false);
  const shouldHideForegroundSprites = Boolean(node.cgId || node.hideSprites);

  // Double-buffered 180ms crossfade state for real CGs (seamless differential transitions P01a->P01b, P02a->P02b)
  const [cgCrossfade, setCgCrossfade] = useState<{ prevSrc: string | null; activeSrc: string | null }>({
    prevSrc: null,
    activeSrc: hasRealActiveCg && activeCgEntry ? activeCgEntry.src : null,
  });

  useEffect(() => {
    const nextSrc = hasRealActiveCg && activeCgEntry ? activeCgEntry.src : null;
    if (!nextSrc) {
      setCgCrossfade({ prevSrc: null, activeSrc: null });
      return;
    }

    let cancelled = false;
    let clearTimer: number | undefined;

    const commitCg = () => {
      if (cancelled) return;
      setCgCrossfade((cur) => {
        if (cur.activeSrc === nextSrc) return cur;
        return {
          prevSrc: cur.activeSrc,
          activeSrc: nextSrc,
        };
      });
      clearTimer = window.setTimeout(() => {
        if (!cancelled) {
          setCgCrossfade((cur) => (cur.activeSrc === nextSrc ? { prevSrc: null, activeSrc: nextSrc } : cur));
        }
      }, 220);
    };

    if (isImageDecoded(nextSrc)) {
      commitCg();
    } else {
      void preloadAndDecodeImage(nextSrc).then(() => commitCg());
    }

    return () => {
      cancelled = true;
      if (clearTimer !== undefined) window.clearTimeout(clearTimer);
    };
  }, [hasRealActiveCg, activeCgEntry]);

  // NG+ (loop >= 2 or ng_plus_active): briefly flash the true reality CG behind cognitive-filter illusion CGs
  useEffect(() => {
    if (!hasRealActiveCg || !ngRealityCg) {
      setNgRealityFlashing(false);
      return;
    }

    let cancelled = false;
    const timers: number[] = [];
    let repeatInterval: number | undefined;

    const scheduleFlashWindow = (delayMs: number, durationMs: number) => {
      const startTimer = window.setTimeout(() => {
        if (cancelled) return;
        setNgRealityFlashing(true);
        const endTimer = window.setTimeout(() => {
          if (!cancelled) setNgRealityFlashing(false);
        }, durationMs);
        timers.push(endTimer);
      }, delayMs);
      timers.push(startTimer);
    };

    const startSequence = () => {
      if (cancelled) return;
      scheduleFlashWindow(320, 280);
      scheduleFlashWindow(740, 340);
      repeatInterval = window.setInterval(() => {
        if (cancelled) return;
        setNgRealityFlashing(true);
        const endTimer = window.setTimeout(() => {
          if (!cancelled) setNgRealityFlashing(false);
        }, 300);
        timers.push(endTimer);
      }, 4600);
    };

    if (isImageDecoded(ngRealityCg.src)) {
      startSequence();
    } else {
      void preloadAndDecodeImage(ngRealityCg.src).then(() => startSequence());
    }

    return () => {
      cancelled = true;
      setNgRealityFlashing(false);
      for (const id of timers) window.clearTimeout(id);
      if (repeatInterval !== undefined) window.clearInterval(repeatInterval);
    };
  }, [hasRealActiveCg, ngRealityCg, node.id]);

  const [fideliaOutfitOverride, setFideliaOutfitOverrideState] = useState<FideliaOutfitOverride>(() =>
    getFideliaOutfitOverride()
  );

  useEffect(() => {
    return subscribeOutfitOverrides(() => {
      setFideliaOutfitOverrideState(getFideliaOutfitOverride());
    });
  }, []);

  const adultAwakened = Boolean(runState.flags.milia_adult_awakened);
  const bgAsset = useMemo(() => resolveBgAsset(node.bg), [node.bg]);
  const offscreenSpeaker = useMemo(() => isOffscreenSpeaker(node.speaker), [node.speaker]);
  const activeChar = useMemo(
    () => resolveCharacterBySpeaker(node.speaker, adultAwakened, node.speakerId),
    [node.speaker, adultAwakened, node.speakerId]
  );
  const activeSpeakerKey = useMemo(
    () => (activeChar ? extractCanonicalCharKey(activeChar, adultAwakened) : null),
    [activeChar, adultAwakened]
  );

  const computeExpressionMap = (
    prevMap: Record<string, ResolvedExpressionResult>,
    roster: StageRosterState,
    sceneReset: boolean
  ): Record<string, ResolvedExpressionResult> => {
    const baseMap: Record<string, ResolvedExpressionResult> = sceneReset ? {} : { ...prevMap };
    const nextMap: Record<string, ResolvedExpressionResult> = {};
    const text = node.text || '';

    for (const entry of roster.entries) {
      const charKey = entry.charKey;
      const isSpeaking = Boolean(activeSpeakerKey && charKey === activeSpeakerKey);
      const isNarratorTargetingChar =
        !activeSpeakerKey &&
        !offscreenSpeaker &&
        (roster.entries.length === 1 || (entry.char.name && text.includes(entry.char.name)));

      if (isSpeaking) {
        nextMap[charKey] = resolveCharacterExpressionSprite({
          charKey,
          baseSrc: entry.char.src,
          adultAwakened,
          chapterId: runState.chapterId,
          node,
          spriteId: entry.lastSpriteId,
          fideliaOutfitOverride,
        });
      } else if (isNarratorTargetingChar) {
        const candidate = resolveCharacterExpressionSprite({
          charKey,
          baseSrc: entry.char.src,
          adultAwakened,
          chapterId: runState.chapterId,
          node,
          spriteId: entry.lastSpriteId,
          fideliaOutfitOverride,
        });
        const prev = baseMap[charKey];
        const hasExplicitOrNonNeutral =
          Boolean(node.expression || node.emotion || node.mood) ||
          (candidate.expressionKey !== null &&
            candidate.expressionKey !== 'neutral' &&
            candidate.expressionKey !== 'calm');
        nextMap[charKey] = hasExplicitOrNonNeutral || !prev ? candidate : prev;
      } else if (baseMap[charKey]) {
        nextMap[charKey] = baseMap[charKey];
      } else {
        // Silent listener entering/present: initialize outfit/default expression without leaking speaker's dialogue text
        nextMap[charKey] = resolveCharacterExpressionSprite({
          charKey,
          baseSrc: entry.char.src,
          adultAwakened,
          chapterId: runState.chapterId,
          node: { bg: node.bg, section: node.section, costume: node.costume },
          spriteId: entry.lastSpriteId,
          fideliaOutfitOverride,
        });
      }
    }
    return nextMap;
  };

  const exitKeysStr = (node.exitCharKeys || []).join(',');
  const rosterBeatKey = `${runState.chapterId}|${node.id}|${node.bg ?? ''}|${node.sceneId ?? ''}|${node.speakerId ?? ''}|${node.expression ?? ''}|${node.emotion ?? ''}|${node.mood ?? ''}|${node.costume ?? ''}|${node.resetStageRoster ? 'r' : ''}|${exitKeysStr}|${shouldHideForegroundSprites ? 'cg' : 'sp'}|${adultAwakened ? '1' : '0'}|${fideliaOutfitOverride}`;

  const [rosterTrack, setRosterTrack] = useState<{
    lastKey: string;
    lastBg: string | undefined;
    roster: StageRosterState;
    expressions: Record<string, ResolvedExpressionResult>;
  }>(() => {
    const isDialogueBeat = (node.type === 'dialogue' || node.type === 'narration') && !shouldHideForegroundSprites;
    const initialRoster = updateStageRoster(createEmptyStageRoster(), {
      bg: node.bg,
      sceneKey: node.sceneId,
      resetStageRoster: node.resetStageRoster,
      exitCharKeys: node.exitCharKeys,
      sprites: node.sprites,
      speaker: node.speaker,
      speakerId: node.speakerId,
      adultAwakened,
      preserveOnly: !isDialogueBeat,
    });
    return {
      lastKey: rosterBeatKey,
      lastBg: node.bg,
      roster: initialRoster,
      expressions: computeExpressionMap({}, initialRoster, true),
    };
  });

  if (rosterTrack.lastKey !== rosterBeatKey) {
    const isDialogueBeat = (node.type === 'dialogue' || node.type === 'narration') && !shouldHideForegroundSprites;
    const nextRoster = updateStageRoster(rosterTrack.roster, {
      bg: node.bg,
      sceneKey: node.sceneId,
      resetStageRoster: node.resetStageRoster,
      exitCharKeys: node.exitCharKeys,
      sprites: node.sprites,
      speaker: node.speaker,
      speakerId: node.speakerId,
      adultAwakened,
      preserveOnly: !isDialogueBeat,
    });
    const sceneReset =
      Boolean(node.resetStageRoster) ||
      nextRoster.entries.length === 0 ||
      node.bg !== rosterTrack.lastBg;
    setRosterTrack({
      lastKey: rosterBeatKey,
      lastBg: node.bg,
      roster: nextRoster,
      expressions: computeExpressionMap(rosterTrack.expressions, nextRoster, sceneReset),
    });
  }
  const stageRoster = rosterTrack.roster;
  const stageExpressionMap = rosterTrack.expressions;
  const historyListRef = useRef<HTMLDivElement | null>(null);
  const isGlitchExempt = isTemporalGlitchExempt(runState.chapterId, node);
  const bannerKey =
    node.bannerTitle || node.bannerOverline
      ? `${runState.chapterId}|${node.id}|${node.bannerOverline ?? ''}|${node.bannerTitle ?? ''}`
      : null;
  const [visibleBanner, setVisibleBanner] = useState<{
    key: string;
    chapterId: string;
    overline?: string;
    title?: string;
  } | null>(null);

  useEffect(() => {
    setVisibleBanner((cur) => (cur && cur.chapterId !== runState.chapterId ? null : cur));
  }, [runState.chapterId]);

  useEffect(() => {
    if (!bannerKey) return;
    setVisibleBanner({
      key: bannerKey,
      chapterId: runState.chapterId,
      overline: node.bannerOverline,
      title: node.bannerTitle,
    });
    const timer = window.setTimeout(() => {
      setVisibleBanner((cur) => (cur?.key === bannerKey ? null : cur));
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [bannerKey, runState.chapterId, node.bannerOverline, node.bannerTitle]);

  // Reset pagination & typewriter when node changes
  useEffect(() => {
    setPageIndex(0);
    setTypedLen(0);
    setGlitchError(null);
    setHoveredChoiceId(null);
  }, [node.id]);

  // Auto-scroll dialogue history modal to the newest record whenever opened
  useEffect(() => {
    if (showHistory && historyListRef.current) {
      historyListRef.current.scrollTop = historyListRef.current.scrollHeight;
    }
  }, [showHistory, history.length]);

  const currentPageText = textPages[pageIndex] ?? '';

  // Typewriter timer
  useEffect(() => {
    if (node.type === 'choice' || node.type === 'four_choice') return;
    if (typedLen >= currentPageText.length) return;
    const speed = fastForward ? 6 : 22;
    const timer = window.setTimeout(() => {
      setTypedLen((prev) => Math.min(currentPageText.length, prev + (fastForward ? 5 : 1)));
    }, speed);
    return () => window.clearTimeout(timer);
  }, [typedLen, currentPageText, fastForward, node.type]);

  // Fast-forward auto-advance for non-choice nodes (respecting multi-page splits)
  useEffect(() => {
    if (!fastForward) return;
    if (node.type === 'choice' || node.type === 'four_choice' || node.type === 'system_notice') {
      setFastForward(false);
      return;
    }
    if (typedLen < currentPageText.length) return;
    const t = window.setTimeout(() => {
      if (pageIndex < textPages.length - 1) {
        setPageIndex((p) => p + 1);
        setTypedLen(0);
      } else {
        onAdvance();
      }
    }, 260);
    return () => window.clearTimeout(t);
  }, [fastForward, typedLen, currentPageText.length, pageIndex, textPages.length, node.type, onAdvance]);

  const handleStageAdvance = () => {
    if (hideUi) {
      setHideUi(false);
      return;
    }
    if (showHistory) return;
    if (node.type === 'choice' || node.type === 'four_choice') return;
    if (typedLen < currentPageText.length) {
      setTypedLen(currentPageText.length);
      return;
    }
    if (pageIndex < textPages.length - 1) {
      setPageIndex((p) => p + 1);
      setTypedLen(0);
      return;
    }
    onAdvance();
  };

  // Keyboard shortcuts (Space / Enter to advance)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showHistory) {
        if (e.key === 'Escape') setShowHistory(false);
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON') return;
        e.preventDefault();
        handleStageAdvance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleChoiceClick = (choice: StoryChoiceOption) => {
    if (choice.glitchReject) {
      setGlitchError(choice.rejectHint || '[ERROR 0x07] 权限不足，当前认知回路锁定。');
      setShakeGlitchBtn(true);
      window.setTimeout(() => setShakeGlitchBtn(false), 420);
      return;
    }
    setFastForward(false);
    onSelectChoice(choice);
  };

  const effectClass =
    node.effect === 'shake_heavy'
      ? 'fx-shake-heavy'
      : node.effect === 'shake_medium'
      ? 'fx-shake-medium'
      : node.effect === 'shake_light'
      ? 'fx-shake-light'
      : '';

  const isTyping = typedLen < currentPageText.length;
  const displayedText = currentPageText.slice(0, typedLen);

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#0B0507] select-none ${effectClass}`}
      data-testid="vn-stage"
      data-node-id={node.id}
      data-node-type={node.type}
    >
      {/* Background & Atmospheric Particles */}
      {node.bg === 'BLACK' ? (
        <div className="absolute inset-0 bg-[#050304]" />
      ) : (
        <SmartAsset kind="bg" assetKey={node.bg} className="absolute inset-0 h-full w-full" />
      )}

      {/* FULL-BLEED REAL EVENT CG LAYER (180ms Seamless Differential Crossfade; Iron Rule hides foreground sprites) */}
      {node.type !== 'cg_cutin' && hasRealActiveCg && cgCrossfade.activeSrc && (
        <div
          onClick={handleStageAdvance}
          data-testid="event-cg-stage"
          data-cg-id={activeCgEntry?.id}
          data-ng-reality-cg={ngRealityCg?.id}
          data-ng-reality-flashing={ngRealityCg ? (ngRealityFlashing ? 'true' : 'false') : undefined}
          className="absolute inset-0 z-[8] cursor-pointer overflow-hidden bg-[#090305]"
        >
          {cgCrossfade.prevSrc && cgCrossfade.prevSrc !== cgCrossfade.activeSrc && (
            <img
              src={cgCrossfade.prevSrc}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
            />
          )}
          <img
            key={cgCrossfade.activeSrc}
            src={cgCrossfade.activeSrc}
            alt={activeCgEntry?.title || '关键剧情 CG'}
            className="cg-crossfade-in pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
          />
          {ngRealityCg && (
            <>
              <img
                src={ngRealityCg.src}
                alt={ngRealityCg.title}
                data-testid="event-cg-ng-reality"
                className={`pointer-events-none absolute inset-0 h-full w-full object-cover select-none transition-opacity duration-75 ${
                  ngRealityFlashing ? 'opacity-100' : 'opacity-0'
                }`}
              />
              {ngRealityFlashing && (
                <div
                  aria-hidden="true"
                  className="fx-snow-overlay pointer-events-none absolute inset-0 opacity-30 mix-blend-screen"
                />
              )}
            </>
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#090305]/85 via-[#090305]/25 to-transparent" />
        </div>
      )}

      {/* UNPRODUCED EVENT CG BAROQUE PLACEHOLDER CARD (Upper stage above dialogue box; foreground sprites hidden) */}
      {node.type !== 'cg_cutin' && activeCgEntry && !hasRealActiveCg && !hideUi && (
        <div
          onClick={handleStageAdvance}
          data-testid="event-cg-placeholder-stage"
          data-cg-id={activeCgEntry.id}
          className="absolute inset-x-0 top-14 bottom-[205px] z-[11] flex items-center justify-center px-6 py-4 cursor-pointer"
        >
          <SmartAsset
            kind="cg"
            assetKey={activeCgEntry.id}
            caption={activeCgEntry.caption}
            className="h-full max-h-[420px] w-full max-w-3xl shadow-[0_18px_48px_rgba(0,0,0,0.88)]"
          />
        </div>
      )}

      <ParticleCanvas preset={node.bg === 'BLACK' ? 'NONE' : bgAsset.particlePreset} />

      {/* Special Scene VFX Overlays */}
      {node.effect === 'time_freeze' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="fx-time-freeze-overlay absolute inset-0 bg-[#F8F4EC]/70" />
          <div className="fx-clock-reverse h-52 w-52 rounded-full border-2 border-[#D4AF37]/70 opacity-50" />
        </div>
      )}
      {node.effect === 'crimson_watch_pulse' && (
        <div className="fx-crimson-pulse pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_center,rgba(200,35,51,0.34),transparent_70%)]" />
      )}
      {node.effect === 'snow_glitch' && !isGlitchExempt && (
        <div className="fx-snow-overlay pointer-events-none absolute inset-0 z-30 opacity-45" />
      )}

      {/* Top Compact Baroque HUD Strip */}
      {!hideUi && (
        <div className="pointer-events-none absolute top-0 right-0 left-0 z-40 flex items-center justify-between px-4 py-3">
          {/* Left: Date, Location & Silver */}
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-sm border border-[#A8842E]/70 bg-[#14070A]/88 px-3 py-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.65)]">
            <PocketWatchBadge hiddenSoulWear={runState.protagonist.soul_wear} size="sm" />
            <div className="leading-tight">
              <div
                data-testid="vn-hud-timestamp"
                className="font-display text-xs font-semibold tracking-wider text-[#F5DE98]"
              >
                {formatHudTimestamp(runState.timeline, node)}
              </div>
              <div className="text-[11px] text-[#CBBBA6]">{bgAsset.title}</div>
            </div>
            <div className="ml-2 flex items-center gap-1 border-l border-[#D4AF37]/30 pl-2.5">
              <SilverCoinIcon className="h-4 w-4" />
              <span className="font-num text-xs font-bold text-[#F3D98B]">{runState.macro.funds}</span>
            </div>
          </div>

          {/* Right: Utility Buttons */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            {canSkipSeenIntermission &&
              (!confirmSkipIntermission ? (
                <button
                  type="button"
                  data-testid="skip-seen-intermission-btn"
                  onClick={() => setConfirmSkipIntermission(true)}
                  className="baroque-interactive flex items-center gap-1 rounded-sm border border-[#F3D98B]/80 bg-[#2C0E15]/94 px-3 py-1.5 text-xs font-bold text-[#F5DE98] cursor-pointer"
                >
                  <FastForward className="h-3.5 w-3.5" />
                  <span>跳过已读间章</span>
                </button>
              ) : (
                <div className="flex items-center gap-1 rounded-sm border border-[#F3D98B] bg-[#2D0A12]/96 px-2 py-1 text-xs">
                  <span className="text-[#FFF4DC]">确认跳过？</span>
                  <button
                    type="button"
                    data-testid="confirm-skip-intermission-btn"
                    onClick={() => {
                      setConfirmSkipIntermission(false);
                      onSkipSeenIntermission?.();
                    }}
                    className="rounded-sm bg-[#9E1B32] px-2 py-0.5 font-bold text-white cursor-pointer"
                  >
                    确认
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmSkipIntermission(false)}
                    className="rounded-sm bg-[#241014] px-2 py-0.5 text-[#D8C7B2] cursor-pointer"
                  >
                    取消
                  </button>
                </div>
              ))}
            <button
              type="button"
              onClick={onOpenDossier}
              className="baroque-interactive flex items-center gap-1.5 rounded-sm border border-[#A8842E]/75 bg-[#1B090E]/92 px-3 py-1.5 text-xs font-medium text-[#F5DE98] cursor-pointer"
            >
              <BookMarked className="h-3.5 w-3.5" />
              <span>督察档案</span>
            </button>
            <button
              type="button"
              onClick={onOpenSaveLoad}
              className="baroque-interactive flex items-center gap-1.5 rounded-sm border border-[#A8842E]/75 bg-[#1B090E]/92 px-3 py-1.5 text-xs font-medium text-[#F5ECE0] cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>存档</span>
            </button>
            {onOpenDebugPanel && (
              <button
                type="button"
                data-testid="vn-debug-panel-btn"
                onClick={onOpenDebugPanel}
                aria-label="调试与章节直达面板"
                title="调试与章节直达面板"
                className="baroque-interactive flex items-center gap-1 rounded-sm border border-[#A8842E]/75 bg-[#1B090E]/92 px-2.5 py-1.5 text-xs font-medium text-[#F5DE98] cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">调试</span>
              </button>
            )}
            <TopAudioControl compact />
            <button
              type="button"
              onClick={onReturnTitle}
              aria-label="返回标题"
              title="返回标题"
              className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#A8842E]/65 bg-[#1B090E]/92 text-[#CBBBA6] hover:text-white cursor-pointer"
            >
              <Home className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Top 1.8s Semi-Transparent Gilded Chapter/Act Banner (Stripped from dialogue box & backlog) */}
      {visibleBanner && !hideUi && (
        <div
          key={visibleBanner.key}
          data-testid="vn-title-banner"
          className={`vn-title-banner-anim pointer-events-none fixed top-14 left-1/2 z-35 max-w-[90vw] -translate-x-1/2 md:absolute ${
            sensoryWhisper ? 'top-24' : 'top-14'
          }`}
        >
          <div className="flex flex-col items-center rounded-sm border-y border-[#D4AF37]/55 bg-gradient-to-r from-[#140609]/20 via-[#19070B]/74 to-[#140609]/20 px-8 py-1.5 text-center shadow-[0_6px_22px_rgba(0,0,0,0.5)] backdrop-blur-[2px]">
            {visibleBanner.overline && (
              <div className="truncate font-display text-[10px] tracking-[0.24em] text-[#D4AF37]/85">
                {visibleBanner.overline}
              </div>
            )}
            {visibleBanner.title && (
              <div className="truncate font-display text-xs font-semibold tracking-[0.2em] text-[#F5DE98] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] md:text-sm">
                {visibleBanner.title}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Subtle Diegetic Sensory Whisper (Never numeric!) */}
      {sensoryWhisper && !hideUi && (
        <div className="pointer-events-none absolute top-16 left-1/2 z-40 -translate-x-1/2 rounded-sm border border-[#9E1B32]/85 bg-[#1A060A]/94 px-4 py-2 font-story text-xs tracking-wider text-[#F4CDD3] shadow-[0_8px_24px_rgba(0,0,0,0.75)]">
          {sensoryWhisper}
        </div>
      )}

      {/* Stable Multi-Character Portrait Stage (z-10: strictly above BG, strictly below z-20 Dialogue Box; IRON RULE hides during CG/hideSprites) */}
      {(node.type === 'dialogue' || node.type === 'narration') && !hideUi && !shouldHideForegroundSprites && (
        <>
          <div
            onClick={handleStageAdvance}
            data-testid="portrait-stage"
            data-roster-count={stageRoster.entries.length}
            className="absolute inset-0 z-10 cursor-pointer overflow-hidden"
          >
            <div className="relative h-full w-full">
              {stageRoster.entries.map((entry, idx) => {
                const totalCount = stageRoster.entries.length;
                const leftPct = getSlotLeftPercent(idx, totalCount);
                const isReal = Boolean(entry.char.hasRealPortrait);
                const isOpaqueBoss = Boolean(isReal && entry.char.isOpaquePortrait);
                const isCutoutPortrait = isReal && !isOpaqueBoss;
                const isSpeaking = Boolean(activeSpeakerKey && entry.charKey === activeSpeakerKey);
                const motionClass =
                  isSpeaking && node.portraitMotion === 'hop'
                    ? 'portrait-hop'
                    : isSpeaking && node.portraitMotion === 'startle'
                    ? 'portrait-startle'
                    : '';

                // Pure visual focus inside the z-10 stacking context (never rises above z-20 Dialogue Box)
                const focusClass = activeSpeakerKey
                  ? isSpeaking
                    ? 'brightness-100 scale-[1.02] z-20'
                    : 'brightness-75 scale-100 z-10'
                  : 'brightness-95 scale-100 z-10';

                // Classic Galgame upper-body / mid-thigh framing for full-body transparent sprites:
                // height 115%~122% and bottom -26%~-29% keeps ~10%~15% headroom above head,
                // places dialogue box top edge cleanly at lower waist to mid-thigh, and hides boots completely.
                const realFrameClass =
                  totalCount === 1
                    ? 'h-[122%] -bottom-[29%]'
                    : totalCount === 2
                    ? 'h-[120%] -bottom-[28%]'
                    : totalCount === 3
                    ? 'h-[118%] -bottom-[27%]'
                    : 'h-[115%] -bottom-[26%]';

                // Framed Baroque cards (opaque boss portraits & unproduced NPC placeholders) remain cleanly above dialogue box
                const cardPositionClass = 'bottom-[242px] md:bottom-[254px]';
                const cardSizeClass = isOpaqueBoss
                  ? 'h-60 w-44 md:h-72 md:w-52'
                  : totalCount >= 4
                  ? 'h-52 w-36 md:h-60 md:w-44'
                  : 'h-56 w-44 md:h-64 md:w-48';

                const resolvedExpr =
                  stageExpressionMap[entry.charKey] ||
                  resolveCharacterExpressionSprite({
                    charKey: entry.charKey,
                    baseSrc: entry.char.src,
                    adultAwakened,
                    chapterId: runState.chapterId,
                    node,
                    spriteId: entry.lastSpriteId,
                    fideliaOutfitOverride,
                  });
                return (
                  <div
                    key={entry.charKey}
                    data-portrait-id={entry.charKey}
                    data-portrait-speaking={isSpeaking ? 'true' : 'false'}
                    data-portrait-expression={resolvedExpr?.expressionKey || 'base'}
                    data-slot-index={idx}
                    data-slot-left={leftPct}
                    style={{ left: `${leftPct}%` }}
                    className={[
                      'portrait-fade-in absolute -translate-x-1/2 origin-bottom transition-[left,transform,filter,opacity] duration-300 ease-out',
                      focusClass,
                      isCutoutPortrait ? `${realFrameClass} flex w-auto items-end justify-center` : cardPositionClass,
                    ].join(' ')}
                  >
                    {isOpaqueBoss ? (
                      <div
                        className={`${motionClass} ${cardSizeClass} relative overflow-hidden rounded-sm border-2 border-[#D4AF37]/85 bg-[#120508] shadow-[0_14px_36px_rgba(0,0,0,0.85)]`}
                      >
                        <SmartAsset
                          kind="sprite"
                          characterOverride={entry.char}
                          compactCard
                          objectTopCenter
                          className="h-full w-full"
                        />
                        <div className="pointer-events-none absolute inset-[3px] border border-[#F3D98B]/35" />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D0406]/95 via-[#0D0406]/70 to-transparent px-2.5 pt-6 pb-2 text-center">
                          <div className="truncate font-display text-xs font-bold tracking-[0.12em] text-[#FFF4DC]">
                            {entry.char.name}
                          </div>
                          <div className="truncate text-[10px] tracking-wider text-[#F3D98B]/90">
                            {entry.char.moniker}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className={`${motionClass} ${isCutoutPortrait ? 'h-full w-auto' : cardSizeClass}`}>
                        <SmartAsset
                          kind="sprite"
                          characterOverride={entry.char}
                          srcOverride={resolvedExpr?.isDifferential ? resolvedExpr.src : undefined}
                          fallbackSrc={resolvedExpr?.fallbackSrc || entry.char.src}
                          fullHeightPortrait={isCutoutPortrait}
                          className={isCutoutPortrait ? 'h-full w-auto' : 'h-full w-full'}
                          objectTopCenter
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          {/* Soft gothic floor vignette (z-15) between portraits (z-10) and dialogue box (z-20) to blend lower hem edges seamlessly */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-[15] h-32 bg-gradient-to-t from-[#090305]/85 via-[#090305]/35 to-transparent"
          />
        </>
      )}

      {/* Internal subtitle / Scene X-X-X nodes are strictly index-only and never displayed */}

      {/* CG CUTIN VIEW */}
      {node.type === 'cg_cutin' && (
        <div
          onClick={handleStageAdvance}
          className="relative z-20 flex h-full w-full flex-col items-center justify-center bg-black/75 px-8 py-16 cursor-pointer"
        >
          <SmartAsset
            kind="cg"
            assetKey={node.cgId}
            caption={node.cgCaption || node.text}
            className="h-[62%] w-full max-w-4xl shadow-[0_18px_50px_rgba(0,0,0,0.9)]"
          />
          <div className="mt-4 font-ui text-xs tracking-[0.2em] text-[#F3D98B]">
            点击任意处继续剧情 ▸
          </div>
        </div>
      )}

      {/* MONTAGE VIEW */}
      {node.type === 'montage' && (
        <button
          type="button"
          onClick={handleStageAdvance}
          className="relative z-20 flex h-full w-full flex-col items-center justify-center bg-[#0B0406]/82 px-8 text-center cursor-pointer"
        >
          <BaroqueFrame className="max-w-2xl px-8 py-7 text-left">
            {node.title && (
              <h3 className="mb-4 text-center font-display text-xl font-bold tracking-[0.18em] text-[#F5DE98]">
                {node.title}
              </h3>
            )}
            <p className="whitespace-pre-line font-story text-sm leading-loose text-[#F5ECE0] md:text-base">
              {displayedText}
            </p>
            <div className="mt-5 text-right text-xs tracking-[0.18em] text-[#D4AF37]">点击继续 ▸</div>
          </BaroqueFrame>
        </button>
      )}

      {/* SYSTEM NOTICE POPUP */}
      {node.type === 'system_notice' && (
        <div className="relative z-30 flex h-full w-full items-center justify-center bg-black/60 px-6">
          <BaroqueFrame crimsonHighlight className="w-full max-w-xl p-6 text-center">
            <div className="font-latin text-[11px] tracking-[0.3em] text-[#D4AF37]">SYSTEM CHRONICLE</div>
            <h3 className="mt-1.5 font-display text-xl font-bold tracking-[0.14em] text-[#FFF4DC]">
              {node.title || '系统提示'}
            </h3>
            <div className="mx-auto my-3 h-[1px] w-36 bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent" />
            <p className="font-story text-sm leading-relaxed text-[#F5ECE0] md:text-base">
              {node.text}
            </p>
            <button
              type="button"
              onClick={onAdvance}
              className="baroque-interactive mt-5 rounded-sm border border-[#F3D98B]/90 bg-[#8F192D] px-7 py-2 font-display text-sm font-bold tracking-[0.18em] text-[#FFF7E2] cursor-pointer"
            >
              确认并继续
            </button>
          </BaroqueFrame>
        </div>
      )}

      {/* CHOICE / FOUR-CHOICE OVERLAY */}
      {(node.type === 'choice' || node.type === 'four_choice') && (
        <div className="relative z-30 flex h-full w-full flex-col items-center justify-center overflow-y-auto bg-[#090305]/72 px-4 py-12 md:px-6 md:py-16">
          <BaroqueFrame crimsonHighlight className="w-full max-w-2xl p-6">
            <div className="text-center font-latin text-[10px] tracking-[0.3em] text-[#D4AF37]">
              DECISION POINT
            </div>
            <h3 className="mt-1 text-center font-display text-lg font-bold tracking-[0.1em] text-[#FFF4DC]">
              {node.prompt || '请做出抉择'}
            </h3>
            <div className="mx-auto my-3.5 h-[1px] w-44 bg-gradient-to-r from-transparent via-[#D4AF37]/80 to-transparent" />

            <div className={node.type === 'four_choice' ? 'grid grid-cols-1 gap-3 md:grid-cols-2' : 'space-y-3'}>
              {(node.choices || []).map((opt, idx) => {
                const isBadEnd00KillOption =
                  (node.id === 'p0_n0399' || node.id === 'p3_four_choice' || node.type === 'four_choice') &&
                  opt.key === 'C' &&
                  metaState.endings_unlocked.includes('BAD_END_00');
                const showSubconsciousHint = isBadEnd00KillOption && hoveredChoiceId === opt.id;

                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleChoiceClick(opt)}
                    onMouseEnter={() => setHoveredChoiceId(opt.id)}
                    onMouseLeave={() => setHoveredChoiceId((cur) => (cur === opt.id ? null : cur))}
                    onFocus={() => setHoveredChoiceId(opt.id)}
                    onBlur={() => setHoveredChoiceId((cur) => (cur === opt.id ? null : cur))}
                    className={[
                      'baroque-interactive group relative w-full rounded-sm border px-4 py-3 text-left cursor-pointer',
                      opt.glitchReject
                        ? `border-[#9E1B32]/85 bg-[#1B060B]/95 text-[#D49AA3] ${shakeGlitchBtn ? 'fx-glitch-shake' : ''}`
                        : 'border-[#A8842E]/85 bg-gradient-to-r from-[#230B11]/95 to-[#16070A]/95 text-[#F5ECE0]',
                    ].join(' ')}
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-[#D4AF37]/75 bg-[#3A0C16] font-latin text-xs font-bold text-[#F5DE98]">
                        {opt.key || idx + 1}
                      </span>
                      <div className="flex-1">
                        <span className="font-story text-sm leading-relaxed text-[#FFF4E0] group-hover:text-white">
                          {opt.label}
                        </span>
                        {showSubconsciousHint && (
                          <div
                            data-testid="subconscious-c-hint"
                            className="mt-1.5 font-story text-[11px] leading-snug text-[#9A9398]"
                          >
                            「握住剑柄的手指莫名发冷，总觉得这一剑斩下去，什么都不会改变」
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {glitchError && (
              <div
                role="alert"
                className="mt-4 rounded-sm border border-[#E11D48] bg-[#36070F]/95 px-3.5 py-2 font-mono text-xs text-[#FECDD3]"
              >
                {glitchError}
              </div>
            )}
          </BaroqueFrame>
        </div>
      )}

      {/* REAL WEBP BAROQUE DIALOGUE BOX + DOCKED CONTROLS + 4-FRAME ALIGNED MILIA SD */}
      {(node.type === 'dialogue' || node.type === 'narration') && !hideUi && (
        <div className="pointer-events-none absolute inset-x-0 bottom-1.5 z-20 flex justify-center px-2.5 md:bottom-2 md:px-6">
          <div
            data-testid="dialogue-box-container"
            className="vn-dialogue-frame pointer-events-auto relative w-full max-w-[1160px] aspect-[4.15/1] min-h-[164px] max-h-[252px]"
          >
            {/* Dark-crimson semi-transparent fallback backdrop behind ornate WebP frame */}
            <div
              data-testid="dialogue-box-fallback-bg"
              aria-hidden="true"
              className="pointer-events-none absolute top-[32.5%] right-[7.5%] bottom-[12%] left-[7.5%] rounded-sm border border-amber-500/30 bg-gradient-to-b from-[#230A11]/92 via-[#1A0B10]/94 to-[#120609]/95 shadow-[0_10px_28px_rgba(0,0,0,0.72)]"
            />
            {node.speaker && node.speaker !== '旁白' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[13.5%] left-[6.8%] h-[14.5%] w-[27.5%] rounded-sm border border-amber-500/30 bg-[#1A0B10]/90"
              />
            )}

            {/* Real Ornate Crimson-Gold Dialogue Frame WebP */}
            <img
              src={UI_ASSETS.dialogueBox}
              alt="巴洛克绯红鎏金对话框"
              data-testid="dialogue-box-png"
              className="pointer-events-none absolute inset-0 h-full w-full object-fill drop-shadow-[0_12px_28px_rgba(0,0,0,0.88)] select-none"
            />

            {/* Speaker Nameplate Overlay (Top-Left Gilded Ribbon) */}
            {node.speaker && node.speaker !== '旁白' && (
              <div className="pointer-events-none absolute top-[11%] left-[7.2%] flex h-[17%] w-[26.5%] items-center justify-center px-3">
                <span className="truncate font-display text-sm font-bold tracking-[0.14em] text-[#FFF3D1] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] md:text-base">
                  {node.speaker}
                </span>
              </div>
            )}

            {/* Main Dialogue Clickable Text Region (Strictly NO scrollbar; auto-paginated <= 78 chars) */}
            <div
              role="button"
              tabIndex={0}
              aria-label="推进对话"
              data-testid="dialogue-text-region"
              onClick={handleStageAdvance}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleStageAdvance();
                }
              }}
              className="absolute top-[37.5%] right-[14.5%] bottom-[16.5%] left-[9.5%] flex flex-col justify-between overflow-hidden px-3 py-0.5 cursor-pointer focus:outline-none"
            >
              <p className="vn-dialogue-text font-story text-[15px] leading-[1.64] tracking-[0.03em] text-[#F5ECE0] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] md:text-[16px]">
                {displayedText}
                {isTyping && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-[#D4AF37]" />}
              </p>

              {!isTyping && (
                <div className="self-end font-ui text-[11px] tracking-[0.16em] text-[#D4AF37]/90">
                  {textPages.length > 1
                    ? `(${pageIndex + 1}/${textPages.length}) 点击继续 ▾`
                    : '点击继续 ▾'}
                </div>
              )}
            </div>

            {/* Docked Controls hugging 4-6px above the right-hand top gold border of the dialogue frame */}
            <div
              data-testid="dialogue-dock-controls"
              className="absolute top-[15%] right-[9.5%] z-30 flex items-center gap-1.5"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setFastForward((v) => !v);
                }}
                aria-label="快进对话"
                className={[
                  'flex items-center gap-1 rounded-sm border px-2.5 py-1 text-[11px] shadow-[0_3px_10px_rgba(0,0,0,0.65)] cursor-pointer',
                  fastForward
                    ? 'border-[#F3D98B] bg-[#9E1B32] text-white'
                    : 'border-[#A8842E]/80 bg-[#18070B]/95 text-[#E5D3BC] hover:border-[#F3D98B] hover:text-white',
                ].join(' ')}
              >
                <FastForward className="h-3 w-3" />
                <span>{fastForward ? '快进中' : '快进'}</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowHistory(true);
                }}
                aria-label="历史回看"
                className="flex items-center gap-1 rounded-sm border border-[#A8842E]/80 bg-[#18070B]/95 px-2.5 py-1 text-[11px] text-[#E5D3BC] shadow-[0_3px_10px_rgba(0,0,0,0.65)] hover:border-[#F3D98B] hover:text-white cursor-pointer"
              >
                <History className="h-3 w-3" />
                <span>回看</span>
              </button>
              {onOpenMiliaWardrobe && (
                <button
                  type="button"
                  data-testid="vn-milia-wardrobe-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenMiliaWardrobe();
                  }}
                  aria-label="打开米蕾衣橱"
                  className="flex items-center gap-1 rounded-sm border border-[#D4AF37]/80 bg-[#220910]/95 px-2.5 py-1 text-[11px] text-[#FFF3D1] shadow-[0_3px_10px_rgba(0,0,0,0.65)] hover:border-[#F3D98B] hover:text-white cursor-pointer"
                >
                  <Sparkles className="h-3 w-3 text-[#F3D98B]" />
                  <span>衣橱</span>
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setHideUi(true);
                }}
                aria-label="隐藏 UI"
                className="flex items-center gap-1 rounded-sm border border-[#A8842E]/80 bg-[#18070B]/95 px-2.5 py-1 text-[11px] text-[#E5D3BC] shadow-[0_3px_10px_rgba(0,0,0,0.65)] hover:border-[#F3D98B] hover:text-white cursor-pointer"
              >
                <EyeOff className="h-3 w-3" />
                <span>隐藏</span>
              </button>
            </div>

            {/* Pseudo-Live2D Milia Mascot Anchored on Lower-Right Edge */}
            <div className="pointer-events-auto absolute -right-1 bottom-2 z-30 md:right-1">
              <MiliaSdSprite
                adultAwakened={adultAwakened}
                metaState={metaState}
                runState={runState}
                size="md"
              />
            </div>
          </div>
        </div>
      )}

      {/* Restore UI Floating Button when Hidden */}
      {hideUi && (
        <button
          type="button"
          onClick={() => setHideUi(false)}
          aria-label="恢复界面显示"
          className="absolute right-5 bottom-5 z-40 flex items-center gap-1.5 rounded-sm border border-[#D4AF37]/80 bg-[#17070A]/90 px-3 py-1.5 text-xs text-[#F5DE98] cursor-pointer"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>恢复 UI</span>
        </button>
      )}

      {/* Dialogue History Modal (Bounded max-h-[80vh], dark-gold scrollbar, auto-scrolls to newest) */}
      {showHistory && (
        <div
          data-testid="history-modal-backdrop"
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/78 p-6"
        >
          <BaroqueFrame
            className="flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden p-5"
            contentClassName="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#D4AF37]/35 pb-3">
              <h3 className="font-display text-lg font-bold tracking-[0.16em] text-[#F5DE98]">
                对话历史回看
              </h3>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                aria-label="关闭历史回看"
                className="rounded-sm border border-[#A8842E]/60 p-1 text-[#D8C7B2] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div
              ref={historyListRef}
              data-testid="history-scroll-list"
              className="history-scrollbar mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto pr-2"
            >
              {(() => {
                const visibleHistory = history.filter((item) => {
                  const trimmed = item.text.trim();
                  if (!trimmed) return false;
                  if (item.speaker === '幕间字幕') return false;
                  if (/^Scene\s+\d+-\d+/i.test(trimmed)) return false;
                  if (isDirectorInstructionLine(trimmed)) return false;
                  if (isInternalPlannerNoteLine(trimmed)) return false;
                  if (extractTitleBanner({ type: 'narration', text: trimmed })) return false;
                  return true;
                });
                if (visibleHistory.length === 0) {
                  return <p className="py-8 text-center text-xs text-[#9E8E7E]">暂无已记录的对话文本。</p>;
                }
                return visibleHistory.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-sm border border-[#D4AF37]/20 bg-[#14070A]/80 px-3.5 py-2.5"
                  >
                    <div className="font-display text-xs font-bold text-[#D4AF37]">
                      {item.speaker}
                    </div>
                    <div className="mt-1 font-story text-sm leading-relaxed text-[#F5ECE0]">
                      {item.text}
                    </div>
                  </div>
                ));
              })()}
            </div>
          </BaroqueFrame>
        </div>
      )}
    </div>
  );
};
