import { useEffect, useState } from 'react';
import type { MetaState, RunState } from '../types/game';

export interface PseudoLive2DPivot {
  x: number;
  y: number;
}

export interface PseudoLive2DBreath {
  scaleYMin: number;
  scaleYMax: number;
  scaleXMin: number;
  scaleXMax: number;
  translateYMaxPx: number;
  periodMs: number;
}

export interface PseudoLive2DSway {
  rotateDegMax: number;
  periodMs: number;
}

export interface PseudoLive2DBlink {
  minIntervalMs: number;
  maxIntervalMs: number;
  durationMs: number;
  doubleBlinkChance: number;
}

export interface PseudoLive2DClickReaction {
  expression: 'happy' | 'blink' | 'base';
  durationMs: number;
  jumpPx: number;
  squashScaleX: number;
  squashScaleY: number;
}

export interface PseudoLive2DDefaults {
  pivot: PseudoLive2DPivot;
  breath: PseudoLive2DBreath;
  sway: PseudoLive2DSway;
  blink: PseudoLive2DBlink;
  clickReaction: PseudoLive2DClickReaction;
}

export interface MiliaOutfitSprites {
  base: string;
  blink: string;
  happy: string;
}

export interface MiliaOutfitSpec {
  id: string;
  name: string;
  ageStage: string;
  unlockCondition: string;
  unlockKey: string;
  spoilerGuard: boolean;
  lockedDisplayName?: string;
  sprites: MiliaOutfitSprites;
  bubbles: string[];
}

export interface MiliaWardrobeManifest {
  version: string;
  character: string;
  displayName: string;
  canvasSize: [number, number];
  defaultOutfitId: string;
  pseudoLive2DDefaults: PseudoLive2DDefaults;
  outfits: MiliaOutfitSpec[];
}

export const MILIA_WARDROBE_MANIFEST_URL = '/assets/mascots/milia/milia_wardrobe_manifest.json';

const SELECTED_OUTFIT_STORAGE_KEY = 'crimson_scar_milia_wardrobe_selected_v1';
const DEBUG_UNLOCK_STORAGE_KEY = 'crimson_scar_milia_wardrobe_debug_unlock_v1';

export const FALLBACK_MILIA_MANIFEST: MiliaWardrobeManifest = {
  version: '1.0.0',
  character: 'milia',
  displayName: '米蕾',
  canvasSize: [512, 512],
  defaultOutfitId: 'milia_01_bread',
  pseudoLive2DDefaults: {
    pivot: { x: 0.5, y: 0.96 },
    breath: {
      scaleYMin: 0.985,
      scaleYMax: 1.018,
      scaleXMin: 0.992,
      scaleXMax: 1.01,
      translateYMaxPx: -3.5,
      periodMs: 2800,
    },
    sway: {
      rotateDegMax: 1.8,
      periodMs: 4200,
    },
    blink: {
      minIntervalMs: 2800,
      maxIntervalMs: 5600,
      durationMs: 130,
      doubleBlinkChance: 0.22,
    },
    clickReaction: {
      expression: 'happy',
      durationMs: 1400,
      jumpPx: -14,
      squashScaleX: 1.06,
      squashScaleY: 0.93,
    },
  },
  outfits: [
    {
      id: 'milia_01_bread',
      name: '雨巷抱面包小米蕾',
      ageStage: '幼年波波头期（第1～2年）',
      unlockCondition: '初始默认解锁',
      unlockKey: 'default',
      spoilerGuard: false,
      sprites: {
        base: '/assets/mascots/milia/sd_milia_01_bread_base.webp',
        blink: '/assets/mascots/milia/sd_milia_01_bread_blink.webp',
        happy: '/assets/mascots/milia/sd_milia_01_bread_happy.webp',
      },
      bubbles: [
        '大哥哥！面包还是热乎的！',
        '咬一小口……就一小口哦！',
        '有米蕾在，今天也要加油！',
      ],
    },
  ],
};

// Module-level manifest cache & reactive preference pub/sub
let cachedManifest: MiliaWardrobeManifest | null = null;
let pendingFetch: Promise<MiliaWardrobeManifest> | null = null;
const preloadedUrls = new Set<string>();
const stateListeners = new Set<() => void>();

function notifyWardrobeListeners(): void {
  stateListeners.forEach((fn) => fn());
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

export function loadSelectedMiliaOutfitId(): string | null {
  const store = safeStorage();
  if (!store) return null;
  try {
    return store.getItem(SELECTED_OUTFIT_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveSelectedMiliaOutfitId(outfitId: string): void {
  const store = safeStorage();
  if (store) {
    try {
      store.setItem(SELECTED_OUTFIT_STORAGE_KEY, outfitId);
    } catch {
      // ignore quota errors
    }
  }
  notifyWardrobeListeners();
}

export function loadMiliaWardrobeDebugUnlock(): boolean {
  const store = safeStorage();
  if (!store) return false;
  try {
    return store.getItem(DEBUG_UNLOCK_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setMiliaWardrobeDebugUnlock(enabled: boolean): void {
  const store = safeStorage();
  if (store) {
    try {
      store.setItem(DEBUG_UNLOCK_STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // ignore quota errors
    }
  }
  notifyWardrobeListeners();
}

export function subscribeMiliaWardrobe(listener: () => void): () => void {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

export function preloadOutfitSprites(outfit: MiliaOutfitSpec | null | undefined): void {
  if (!outfit || typeof window === 'undefined' || typeof Image === 'undefined') return;
  const urls = [outfit.sprites.base, outfit.sprites.blink, outfit.sprites.happy];
  for (const url of urls) {
    if (!url || preloadedUrls.has(url)) continue;
    preloadedUrls.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {
        // ignore decode error on missing/aborted image
      });
    }
  }
}

export async function fetchMiliaWardrobeManifest(): Promise<MiliaWardrobeManifest> {
  if (cachedManifest) return cachedManifest;
  if (pendingFetch) return pendingFetch;

  pendingFetch = (async () => {
    try {
      const res = await fetch(MILIA_WARDROBE_MANIFEST_URL, { cache: 'no-cache' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as Partial<MiliaWardrobeManifest>;
      if (!data || !Array.isArray(data.outfits) || data.outfits.length === 0) {
        throw new Error('Invalid manifest outfits');
      }
      const normalized: MiliaWardrobeManifest = {
        version: data.version || FALLBACK_MILIA_MANIFEST.version,
        character: data.character || FALLBACK_MILIA_MANIFEST.character,
        displayName: data.displayName || FALLBACK_MILIA_MANIFEST.displayName,
        canvasSize:
          Array.isArray(data.canvasSize) && data.canvasSize.length === 2
            ? [Number(data.canvasSize[0]) || 512, Number(data.canvasSize[1]) || 512]
            : FALLBACK_MILIA_MANIFEST.canvasSize,
        defaultOutfitId: data.defaultOutfitId || data.outfits[0].id,
        pseudoLive2DDefaults: {
          pivot: {
            ...FALLBACK_MILIA_MANIFEST.pseudoLive2DDefaults.pivot,
            ...(data.pseudoLive2DDefaults?.pivot || {}),
          },
          breath: {
            ...FALLBACK_MILIA_MANIFEST.pseudoLive2DDefaults.breath,
            ...(data.pseudoLive2DDefaults?.breath || {}),
          },
          sway: {
            ...FALLBACK_MILIA_MANIFEST.pseudoLive2DDefaults.sway,
            ...(data.pseudoLive2DDefaults?.sway || {}),
          },
          blink: {
            ...FALLBACK_MILIA_MANIFEST.pseudoLive2DDefaults.blink,
            ...(data.pseudoLive2DDefaults?.blink || {}),
          },
          clickReaction: {
            ...FALLBACK_MILIA_MANIFEST.pseudoLive2DDefaults.clickReaction,
            ...(data.pseudoLive2DDefaults?.clickReaction || {}),
          },
        },
        outfits: data.outfits,
      };
      cachedManifest = normalized;
      return normalized;
    } catch {
      cachedManifest = FALLBACK_MILIA_MANIFEST;
      return FALLBACK_MILIA_MANIFEST;
    } finally {
      pendingFetch = null;
    }
  })();

  return pendingFetch;
}

const POST_CH1_CHAPTERS = new Set([
  'CHAPTER_01',
  'CHAPTER_02',
  'EXPEDITION_Y2_Y3',
  'CHAPTER_03',
  'EXPEDITION_Y4',
  'CHAPTER_04',
  'EXPEDITION_Y5',
  'CHAPTER_05',
  'CHAPTER_05A',
  'CHAPTER_05B',
  'CHAPTER_05C',
  'CHAPTER_06A',
  'CHAPTER_06B',
  'TRUE_ENDING_1V1_AFTERSTORIES',
  'LIGHT_HAREM_AFTERSTORY',
]);

const POST_CH2_CHAPTERS = new Set([
  'EXPEDITION_Y2_Y3',
  'CHAPTER_03',
  'EXPEDITION_Y4',
  'CHAPTER_04',
  'EXPEDITION_Y5',
  'CHAPTER_05',
  'CHAPTER_05A',
  'CHAPTER_05B',
  'CHAPTER_05C',
  'CHAPTER_06A',
  'CHAPTER_06B',
  'TRUE_ENDING_1V1_AFTERSTORIES',
  'LIGHT_HAREM_AFTERSTORY',
]);

const POST_EXP2_CHAPTERS = new Set([
  'CHAPTER_03',
  'EXPEDITION_Y4',
  'CHAPTER_04',
  'EXPEDITION_Y5',
  'CHAPTER_05',
  'CHAPTER_05A',
  'CHAPTER_05B',
  'CHAPTER_05C',
  'CHAPTER_06A',
  'CHAPTER_06B',
  'TRUE_ENDING_1V1_AFTERSTORIES',
  'LIGHT_HAREM_AFTERSTORY',
]);

const POST_EXP4_CHAPTERS = new Set([
  'EXPEDITION_Y5',
  'CHAPTER_05',
  'CHAPTER_05A',
  'CHAPTER_05B',
  'CHAPTER_05C',
  'CHAPTER_06A',
  'CHAPTER_06B',
  'TRUE_ENDING_1V1_AFTERSTORIES',
  'LIGHT_HAREM_AFTERSTORY',
]);

export interface WardrobeProgressContext {
  meta?: MetaState | null;
  runState?: RunState | null;
  debugUnlockAll?: boolean;
}

/**
 * Evaluates whether a Milia wardrobe unlockKey is unlocked from persistent MetaState,
 * active RunState progression, or the developer one-click preview toggle.
 */
export function isMiliaOutfitUnlocked(
  outfit: Pick<MiliaOutfitSpec, 'unlockKey' | 'spoilerGuard'>,
  ctx: WardrobeProgressContext
): boolean {
  if (outfit.unlockKey === 'default') return true;
  if (ctx.debugUnlockAll) return true;

  const endings = ctx.meta?.endings_unlocked || [];
  const clearedDungeons = ctx.meta?.cleared_dungeons || [];
  const seenScenes = ctx.meta?.seen_scenes || [];
  const chapterId = ctx.runState?.chapterId || '';
  const storyFlags = ctx.runState?.storyFlags || [];
  const flags = ctx.runState?.flags || {};
  const visitedSpots = ctx.runState?.visitedSpots || [];

  const hasTrueEndingClear =
    endings.some((e) => /^(TRUE_END|CHAPTER_06A_CLEAR|ENDING_TRUE|ENDING_6A)/i.test(e)) ||
    seenScenes.some((s) => /^(CHAPTER_06A_COMPLETE|TRUE_ENDING_1V1|LIGHT_HAREM)/i.test(s)) ||
    chapterId === 'TRUE_ENDING_1V1_AFTERSTORIES' ||
    chapterId === 'LIGHT_HAREM_AFTERSTORY' ||
    Boolean(flags.true_ending_cleared);

  switch (outfit.unlockKey) {
    case 'milestone_safehouse_daily':
      return (
        hasTrueEndingClear ||
        endings.some((e) =>
          ['PROLOGUE_CLEAR', 'CHAPTER_01_CLEAR', 'CHAPTER_02_CLEAR', 'EXPEDITION_Y2_Y3_CLEAR'].includes(e)
        ) ||
        seenScenes.some((s) => /PROLOGUE_COMPLETE|CHAPTER_01_COMPLETE|safehouse|INT_Y/i.test(s)) ||
        visitedSpots.some((spot) => /safehouse/i.test(spot)) ||
        storyFlags.some((f) => /safehouse|milia_daily/i.test(f)) ||
        Boolean(flags.milestone_safehouse_daily || flags.safehouse_daily_done) ||
        POST_CH1_CHAPTERS.has(chapterId)
      );

    case 'clear_ch2_or_exp1':
      return (
        hasTrueEndingClear ||
        endings.includes('CHAPTER_02_CLEAR') ||
        endings.includes('EXPEDITION_Y2_Y3_CLEAR') ||
        clearedDungeons.includes('EXP_Y2_SPRING_01') ||
        seenScenes.some((s) => /CHAPTER_02_COMPLETE|EXP_Y2_SPRING_01|INT_Y2_SUMMER/i.test(s)) ||
        Boolean(flags.clear_ch2_or_exp1) ||
        POST_CH2_CHAPTERS.has(chapterId)
      );

    case 'clear_exp2_or_exp3':
      return (
        hasTrueEndingClear ||
        endings.includes('EXPEDITION_Y2_Y3_CLEAR') ||
        clearedDungeons.includes('EXP_Y2_AUTUMN_02') ||
        clearedDungeons.includes('EXP_Y3_SPRING_03') ||
        seenScenes.some((s) => /EXPEDITION_Y2_Y3_COMPLETE|EXP_Y2_AUTUMN_02|EXP_Y3_SPRING_03|INT_Y2_WINTER|INT_Y3_SUMMER/i.test(s)) ||
        Boolean(flags.clear_exp2_or_exp3) ||
        POST_EXP2_CHAPTERS.has(chapterId)
      );

    case 'clear_exp4_or_teaparty':
      return (
        hasTrueEndingClear ||
        endings.includes('EXPEDITION_Y2_Y3_CLEAR') ||
        clearedDungeons.includes('EXP_Y3_AUTUMN_04') ||
        seenScenes.some((s) => /EXP_Y3_AUTUMN_04|INT_Y3_WINTER|teaparty|tea_party|CHAPTER_05/i.test(s)) ||
        storyFlags.some((f) => /teaparty|tea_party|exp4/i.test(f)) ||
        Boolean(flags.clear_exp4_or_teaparty || flags.teaparty_unlocked) ||
        POST_EXP4_CHAPTERS.has(chapterId)
      );

    case 'clear_true_ending':
      return hasTrueEndingClear;

    default:
      return Boolean(flags[outfit.unlockKey]) || storyFlags.includes(outfit.unlockKey);
  }
}

export function resolveActiveMiliaOutfit(
  manifest: MiliaWardrobeManifest,
  selectedOutfitId: string | null,
  ctx: WardrobeProgressContext & { preferAdultAwakened?: boolean }
): MiliaOutfitSpec {
  const outfits = manifest.outfits;
  const fallback =
    outfits.find((o) => o.id === manifest.defaultOutfitId) || outfits[0] || FALLBACK_MILIA_MANIFEST.outfits[0];

  if (selectedOutfitId) {
    const chosen = outfits.find((o) => o.id === selectedOutfitId);
    if (chosen && isMiliaOutfitUnlocked(chosen, ctx)) {
      return chosen;
    }
  }

  if (ctx.preferAdultAwakened) {
    const awakened = outfits.find((o) => o.id === 'milia_06_awakened');
    if (awakened && isMiliaOutfitUnlocked(awakened, ctx)) {
      return awakened;
    }
  }

  return fallback;
}

export interface UseMiliaWardrobeResult {
  manifest: MiliaWardrobeManifest;
  isLoaded: boolean;
  selectedOutfitId: string | null;
  activeOutfit: MiliaOutfitSpec;
  debugUnlockAll: boolean;
  unlockedIds: Set<string>;
  selectOutfit: (outfitId: string) => void;
  setDebugUnlockAll: (enabled: boolean) => void;
}

export function useMiliaWardrobe(
  ctx: WardrobeProgressContext & { preferAdultAwakened?: boolean } = {}
): UseMiliaWardrobeResult {
  const [manifest, setManifest] = useState<MiliaWardrobeManifest>(
    () => cachedManifest || FALLBACK_MILIA_MANIFEST
  );
  const [isLoaded, setIsLoaded] = useState<boolean>(() => Boolean(cachedManifest));
  const [selectedOutfitId, setSelectedOutfitId] = useState<string | null>(() => loadSelectedMiliaOutfitId());
  const [debugUnlockAll, setDebugUnlockState] = useState<boolean>(() => loadMiliaWardrobeDebugUnlock());

  useEffect(() => {
    let active = true;
    void fetchMiliaWardrobeManifest().then((loaded) => {
      if (!active) return;
      setManifest(loaded);
      setIsLoaded(true);
    });
    const unsubscribe = subscribeMiliaWardrobe(() => {
      setSelectedOutfitId(loadSelectedMiliaOutfitId());
      setDebugUnlockState(loadMiliaWardrobeDebugUnlock());
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const effectiveDebug = ctx.debugUnlockAll ?? debugUnlockAll;
  const unlockedIds = new Set<string>();
  for (const outfit of manifest.outfits) {
    if (isMiliaOutfitUnlocked(outfit, { meta: ctx.meta, runState: ctx.runState, debugUnlockAll: effectiveDebug })) {
      unlockedIds.add(outfit.id);
    }
  }

  const activeOutfit = resolveActiveMiliaOutfit(manifest, selectedOutfitId, {
    meta: ctx.meta,
    runState: ctx.runState,
    debugUnlockAll: effectiveDebug,
    preferAdultAwakened: ctx.preferAdultAwakened,
  });

  useEffect(() => {
    preloadOutfitSprites(activeOutfit);
  }, [activeOutfit]);

  return {
    manifest,
    isLoaded,
    selectedOutfitId,
    activeOutfit,
    debugUnlockAll: effectiveDebug,
    unlockedIds,
    selectOutfit: saveSelectedMiliaOutfitId,
    setDebugUnlockAll: setMiliaWardrobeDebugUnlock,
  };
}
