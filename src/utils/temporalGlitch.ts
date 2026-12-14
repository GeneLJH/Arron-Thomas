import type { StoryNode } from '../types/game';

export type TemporalGlitchLevel = 'light' | 'medium' | 'heavy';

export interface TemporalGlitchPreset {
  level: TemporalGlitchLevel;
  label: string;
  durationMs: number;
  opacity: number;
  sliceCountMin: number;
  sliceCountMax: number;
  rgbOffsetPx: number;
  shakePx: number;
  playAudio: boolean;
  audioDurationSec: number;
  texturePath: string;
  blendMode: 'screen' | 'overlay';
}

export interface TemporalGlitchEvent {
  id: number;
  level: TemporalGlitchLevel;
  reason?: string;
  bypassExemption?: boolean;
}

export const TEMPORAL_GLITCH_PRESETS: Record<TemporalGlitchLevel, TemporalGlitchPreset> = {
  light: {
    level: 'light',
    label: '轻度',
    durationMs: 220,
    opacity: 0.2,
    sliceCountMin: 2,
    sliceCountMax: 3,
    rgbOffsetPx: 2.5,
    shakePx: 0,
    playAudio: false,
    audioDurationSec: 0,
    texturePath: './assets/vfx/vfx_glitch_snow_light.webp',
    blendMode: 'screen',
  },
  medium: {
    level: 'medium',
    label: '中度',
    durationMs: 550,
    opacity: 0.45,
    sliceCountMin: 3,
    sliceCountMax: 5,
    rgbOffsetPx: 5.5,
    shakePx: 4,
    playAudio: false,
    audioDurationSec: 0,
    texturePath: './assets/vfx/vfx_glitch_snow_medium.webp',
    blendMode: 'screen',
  },
  heavy: {
    level: 'heavy',
    label: '重度',
    durationMs: 1100,
    opacity: 0.82,
    sliceCountMin: 4,
    sliceCountMax: 6,
    rgbOffsetPx: 10,
    shakePx: 10,
    playAudio: true,
    audioDurationSec: 0.25,
    texturePath: './assets/vfx/vfx_glitch_snow_heavy.webp',
    blendMode: 'overlay',
  },
};

// ============================================================
// IMPERATIVE TRIGGER BUS (triggerTemporalGlitch API)
// ============================================================
type GlitchListener = (event: TemporalGlitchEvent) => void;
const listeners = new Set<GlitchListener>();
let nextGlitchEventId = 1;

export function triggerTemporalGlitch(
  level: TemporalGlitchLevel,
  options?: { reason?: string; bypassExemption?: boolean }
): void {
  const event: TemporalGlitchEvent = {
    id: nextGlitchEventId++,
    level,
    reason: options?.reason,
    bypassExemption: options?.bypassExemption,
  };
  for (const listener of listeners) {
    listener(event);
  }
}

export function subscribeTemporalGlitch(listener: GlitchListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// ============================================================
// PURE RULE ENGINE: EXEMPTION ZONES & AUTO-TRIGGER DETECTION
// ============================================================
const EXEMPT_ID_PATTERNS = [
  'TRUE_ENDING_1V1_AFTERSTORIES',
  'LIGHT_HAREM_AFTERSTORY',
  'TE1V1_',
  'LH_ACT_',
  'LH_VOL_',
  'LH_PATCH_',
];

const EARLY_LIGHT_CHAPTERS = new Set(['PROLOGUE', 'CHAPTER_03']);
const EARLY_DEFEAT_CHAPTERS = new Set([
  'PROLOGUE',
  'CHAPTER_01',
  'CHAPTER_02',
  'CHAPTER_03',
  'EXPEDITION_Y2_Y3',
]);
const MEDIUM_CHAPTER_PREFIXES = [
  'CHAPTER_04',
  'CHAPTER_05B',
  'CHAPTER_06B',
  'CHAOS_END_D',
  'ENDING_CHAOS_D',
  'CHAOS_AFTERSTORY',
];
const HEAVY_TRAGIC_PREFIXES = [
  'BRANCH_ESCAPE',
  'BRANCH_LOYAL',
  'BRANCH_LONE',
  'BE_AFTERSTORY_',
  'CHAPTER_05C',
];

const LIGHT_KEYWORDS_RE = /怀表|逆转|重影|刺痛|既视感/;
const MEDIUM_KEYWORDS_RE = /子盘碎裂|耳鸣|裂纹|磨损/;
const TRAGIC_TRANSITION_RE = /BE_AFTERSTORY_|后日谈|悲剧|终局|残响|尾声|END_/i;

function normalizeUpper(val?: string | null): string {
  return (val || '').trim().toUpperCase();
}

/**
 * Absolute exemption zone: True Ending 1v1 personal afterstories & Light Harem afterstory
 * permanently disable all temporal glitch overlays so the epilogue stays completely lucid.
 */
export function isTemporalGlitchExempt(
  chapterId?: string | null,
  node?: Pick<StoryNode, 'id' | 'section' | 'endingId' | 'title'> | null
): boolean {
  const candidates = [
    normalizeUpper(chapterId),
    normalizeUpper(node?.id),
    normalizeUpper(node?.section),
    normalizeUpper(node?.endingId),
    normalizeUpper(node?.title),
  ];
  for (const cand of candidates) {
    if (!cand) continue;
    for (const pattern of EXEMPT_ID_PATTERNS) {
      if (cand.includes(pattern)) return true;
    }
  }
  return false;
}

/**
 * Determine whether a battle defeat rewind (non-sleep retry) should trigger the light temporal glitch.
 */
export function resolveDefeatRewindGlitch(chapterId?: string | null): TemporalGlitchLevel | null {
  if (isTemporalGlitchExempt(chapterId, null)) return null;
  const upper = normalizeUpper(chapterId);
  if (!upper || EARLY_DEFEAT_CHAPTERS.has(upper)) {
    return 'light';
  }
  return null;
}

/**
 * Pure helper: determine if entering a story node should automatically trigger a temporal glitch
 * based on (1) absolute exemption, (2) explicit `node.vfxGlitch`, and (3) chapter/keyword fallback rules.
 */
export function resolveAutoTemporalGlitch(params: {
  chapterId?: string | null;
  node?: StoryNode | null;
  prevNode?: StoryNode | null;
  isChapterStart?: boolean;
}): TemporalGlitchLevel | null {
  const { chapterId, node, prevNode, isChapterStart } = params;
  if (!node) return null;

  // 1) Absolute exemption zone overrides everything (including explicit fields)
  if (isTemporalGlitchExempt(chapterId, node)) {
    return null;
  }

  // 2) Explicit JSON field trigger (`vfxGlitch?: 'light' | 'medium' | 'heavy'`)
  if (node.vfxGlitch === 'light' || node.vfxGlitch === 'medium' || node.vfxGlitch === 'heavy') {
    return node.vfxGlitch;
  }

  const upperChapter = normalizeUpper(chapterId || node.chapterId);
  const upperSection = normalizeUpper(node.section);
  const upperPrevSection = normalizeUpper(prevNode?.section);
  const combinedText = `${node.title || ''} ${node.subtitle || ''} ${node.text || ''}`;

  // 3) Mid-branch BE (BRANCH_ESCAPE / BRANCH_LOYAL / BRANCH_LONE / BE_AFTERSTORY_*) & Lone Wolf (CHAPTER_05C): heavy
  const isHeavyTragicChapter =
    HEAVY_TRAGIC_PREFIXES.some((prefix) => upperChapter.startsWith(prefix)) ||
    upperSection.startsWith('BE_AFTERSTORY_');
  if (isHeavyTragicChapter) {
    const isEnteringEndingOrAfterstory =
      node.type === 'ending' ||
      node.type === 'chapter_end' ||
      (Boolean(isChapterStart) && upperChapter.startsWith('BE_AFTERSTORY_')) ||
      (upperSection !== upperPrevSection &&
        (upperSection.startsWith('BE_AFTERSTORY_') || TRAGIC_TRANSITION_RE.test(node.section || ''))) ||
      (Boolean(isChapterStart) &&
        (upperChapter.startsWith('BRANCH_ESCAPE') ||
          upperChapter.startsWith('BRANCH_LOYAL') ||
          upperChapter.startsWith('BRANCH_LONE'))) ||
      TRAGIC_TRANSITION_RE.test(node.title || '') ||
      node.effect === 'snow_glitch';
    if (isEnteringEndingOrAfterstory) {
      return 'heavy';
    }
  }

  // 4) Chapter 4 & Chaos routes (CHAPTER_04 / CHAPTER_05B / CHAPTER_06B / ENDING_CHAOS_D / CHAOS_END_D): medium
  const isMediumChapter = MEDIUM_CHAPTER_PREFIXES.some((prefix) => upperChapter.startsWith(prefix));
  if (isMediumChapter) {
    const isClimaxOrKeyword =
      MEDIUM_KEYWORDS_RE.test(combinedText) ||
      node.type === 'ending' ||
      node.effect === 'time_freeze' ||
      node.effect === 'crimson_watch_pulse' ||
      node.effect === 'snow_glitch' ||
      node.effect === 'shake_heavy' ||
      (Boolean(isChapterStart) &&
        (upperChapter.startsWith('CHAOS_END_D') ||
          upperChapter.startsWith('ENDING_CHAOS_D') ||
          upperChapter.startsWith('CHAPTER_06B')));
    if (isClimaxOrKeyword) {
      return 'medium';
    }
  }

  // 5) Prologue & Chapter 3 key moments: light
  if (EARLY_LIGHT_CHAPTERS.has(upperChapter)) {
    const isKeyMoment =
      LIGHT_KEYWORDS_RE.test(combinedText) ||
      node.effect === 'time_freeze' ||
      node.effect === 'crimson_watch_pulse' ||
      node.effect === 'snow_glitch';
    if (isKeyMoment) {
      return 'light';
    }
  }

  return null;
}
