import {
  resolveCharacterBySpeaker,
  resolveCharacterBySpriteId,
  type CharacterAssetEntry,
} from '../config/assetRegistry';

export const MAX_STAGE_SLOTS = 5;

/**
 * Adaptive horizontal slot percentages (left: X%) for 1..5 on-stage characters.
 */
export const STAGE_SLOT_PERCENTAGES: Record<number, readonly number[]> = {
  1: [50],
  2: [28, 72],
  3: [20, 50, 80],
  4: [15, 38, 62, 85],
  5: [11, 30.5, 50, 69.5, 89],
};

export type StagePos = 'left' | 'center' | 'right';

export interface StageRosterEntry {
  /** Stable canonical character key used as React key (never array index or expression ID). */
  charKey: string;
  /** Resolved character asset descriptor (transparent WebP portrait or baroque nameplate card). */
  char: CharacterAssetEntry;
  /** Monotonically increasing sequence tracking most recent turn this character spoke/appeared. */
  lastSpokeSeq: number;
  /** Initial blocking preference weight: left (0) < center (1) < right (2). */
  posWeight: number;
  /** Most recent raw sprite ID from `node.sprites` (e.g. `SPR_FIDELIA_STRICT`) for same-outfit expression cues. */
  lastSpriteId?: string;
}

export interface StageRosterState {
  sceneBg: string | null;
  sceneKey: string | null;
  seq: number;
  entries: StageRosterEntry[];
}

export interface StageRosterUpdateInput {
  bg?: string;
  /** Internal scene identifier (e.g. "Scene 2-1-2"); changing sceneKey clears stale portraits even on the same BG. */
  sceneKey?: string;
  /** Explicitly reset all portraits on stage when entering this beat. */
  resetStageRoster?: boolean;
  /** Canonical charKeys that explicitly leave the scene on this beat (e.g. retreating behind a closed door). */
  exitCharKeys?: string[];
  sprites?: Array<{ id: string; pos?: StagePos }>;
  speaker?: string;
  speakerId?: string;
  adultAwakened?: boolean;
  /** True for non-dialogue screens like choice/system_notice where roster should persist unless bg/scene changes. */
  preserveOnly?: boolean;
}

export function createEmptyStageRoster(): StageRosterState {
  return {
    sceneBg: null,
    sceneKey: null,
    seq: 0,
    entries: [],
  };
}

export function getPosWeight(pos?: StagePos): number {
  if (pos === 'left') return 0;
  if (pos === 'right') return 2;
  return 1;
}

/**
 * Compute fixed horizontal percentage coordinate for a given slot index and total on-stage count (1..5).
 */
export function getSlotLeftPercent(index: number, totalCount: number): number {
  const clampedCount = Math.max(1, Math.min(MAX_STAGE_SLOTS, totalCount));
  const layout = STAGE_SLOT_PERCENTAGES[clampedCount];
  return layout[index] ?? 50;
}

const BOSS_ALIAS_CANONICAL_KEY: Record<string, string> = {
  boss_01_scar: 'boss_skar',
  boss_02_jager: 'boss_jager',
  boss_03_victor: 'boss_victor',
  boss_04_marcus: 'marcus',
  boss_12_king_rex: 'king_rex',
};

/**
 * Extract a stable canonical character key from sprite IDs (e.g. "SPR_KAREN_ANGRY" -> "karen",
 * "CHAR_MILIA_CHILD" -> "milia") so switching expressions NEVER remounts the DOM node.
 */
export function extractCanonicalCharKey(
  rawIdOrChar: string | CharacterAssetEntry,
  adultAwakened = false
): string {
  if (typeof rawIdOrChar !== 'string') {
    return BOSS_ALIAS_CANONICAL_KEY[rawIdOrChar.id] || rawIdOrChar.id;
  }
  const lower = rawIdOrChar.trim().toLowerCase();
  if (BOSS_ALIAS_CANONICAL_KEY[lower]) {
    return BOSS_ALIAS_CANONICAL_KEY[lower];
  }
  const resolved = resolveCharacterBySpriteId(rawIdOrChar, adultAwakened);
  if (resolved) return BOSS_ALIAS_CANONICAL_KEY[resolved.id] || resolved.id;

  // Fallback stripping common SPR_/CHAR_ prefixes and trailing expression suffixes
  const cleaned = rawIdOrChar
    .trim()
    .replace(/^(SPR|CHAR|PORTRAIT)_/i, '')
    .split('_')[0]
    .toLowerCase();
  return cleaned || rawIdOrChar.toLowerCase();
}

/**
 * Find the least-recently-spoken (LRU) slot index in a full 5-slot stage roster.
 * Protected keys (e.g., other characters explicitly present on the same incoming beat) are skipped if possible.
 */
function findLruSlotIndex(entries: StageRosterEntry[], protectedKeys: Set<string>): number {
  let lruIdx = -1;
  let minSeq = Infinity;

  for (let i = 0; i < entries.length; i++) {
    if (protectedKeys.has(entries[i].charKey)) continue;
    if (entries[i].lastSpokeSeq < minSeq) {
      minSeq = entries[i].lastSpokeSeq;
      lruIdx = i;
    }
  }

  if (lruIdx !== -1) return lruIdx;

  // Fallback: absolute minimum lastSpokeSeq across all 5 slots
  lruIdx = 0;
  minSeq = entries[0]?.lastSpokeSeq ?? 0;
  for (let i = 1; i < entries.length; i++) {
    if (entries[i].lastSpokeSeq < minSeq) {
      minSeq = entries[i].lastSpokeSeq;
      lruIdx = i;
    }
  }
  return lruIdx;
}

/**
 * Pure state transition for the Galgame stage roster:
 * 1. Resets ONLY when `bg` genuinely changes to a different background.
 * 2. Never reorders characters already present in `stageRoster` when `speaker` switches.
 * 3. Inherits full `stageRoster` intact when `sprites` is omitted or empty `[]` on the same `bg`.
 * 4. Caps at 5 slots; when a 6th+ character enters, replaces ONLY the LRU slot in-place while
 *    keeping the other 4 characters at their exact indices and horizontal coordinates.
 */
export function updateStageRoster(
  prev: StageRosterState,
  input: StageRosterUpdateInput
): StageRosterState {
  const adultAwakened = Boolean(input.adultAwakened);
  const incomingBg = input.bg;
  const incomingSceneKey = input.sceneKey;
  const bgChanged = Boolean(incomingBg && prev.sceneBg !== null && incomingBg !== prev.sceneBg);
  const sceneChanged = Boolean(
    incomingSceneKey && prev.sceneKey !== null && incomingSceneKey !== prev.sceneKey
  );
  const shouldClearStage = bgChanged || sceneChanged || Boolean(input.resetStageRoster);

  const nextBg = incomingBg ?? prev.sceneBg;
  const nextSceneKey = incomingSceneKey ?? (bgChanged ? null : prev.sceneKey);

  let seq = prev.seq;
  let entries: StageRosterEntry[] = shouldClearStage ? [] : prev.entries.map((e) => ({ ...e }));

  // Remove any characters explicitly exiting on this beat (e.g. retreating inside and slamming the gate)
  if (Array.isArray(input.exitCharKeys) && input.exitCharKeys.length > 0 && entries.length > 0) {
    const exitSet = new Set(input.exitCharKeys.map((k) => extractCanonicalCharKey(k, adultAwakened)));
    entries = entries.filter((e) => !exitSet.has(e.charKey));
  }

  if (input.preserveOnly) {
    return {
      sceneBg: nextBg,
      sceneKey: nextSceneKey,
      seq,
      entries,
    };
  }

  // Gather incoming characters from explicit `sprites` and/or current `speaker`
  const incomingCandidates: Array<{
    charKey: string;
    char: CharacterAssetEntry;
    posWeight: number;
    isSpeaker: boolean;
    spriteId?: string;
  }> = [];
  const seenIncoming = new Set<string>();

  const activeSpeakerChar = resolveCharacterBySpeaker(input.speaker, adultAwakened, input.speakerId);
  const activeSpeakerKey = activeSpeakerChar ? extractCanonicalCharKey(activeSpeakerChar, adultAwakened) : null;

  if (Array.isArray(input.sprites) && input.sprites.length > 0) {
    for (const sp of input.sprites) {
      const resolved = resolveCharacterBySpriteId(sp.id, adultAwakened);
      if (!resolved) continue;
      const charKey = extractCanonicalCharKey(resolved, adultAwakened);
      if (seenIncoming.has(charKey)) continue;
      seenIncoming.add(charKey);
      incomingCandidates.push({
        charKey,
        char: resolved,
        posWeight: getPosWeight(sp.pos),
        isSpeaker: charKey === activeSpeakerKey,
        spriteId: sp.id,
      });
    }
  }

  if (activeSpeakerChar && activeSpeakerKey && !seenIncoming.has(activeSpeakerKey)) {
    seenIncoming.add(activeSpeakerKey);
    incomingCandidates.push({
      charKey: activeSpeakerKey,
      char: activeSpeakerChar,
      posWeight: 1, // center default if speaker has no explicit sprite pos
      isSpeaker: true,
    });
  }

  // If the roster is freshly empty (scene start / after bg change), sort the initial cast
  // by `pos` weight (`left < center < right`) while preserving declaration order on ties.
  const isFreshStage = entries.length === 0;
  const orderedCandidates = isFreshStage
    ? [...incomingCandidates].sort((a, b) => a.posWeight - b.posWeight)
    : incomingCandidates;

  // Protected keys: incoming characters already on stage (so an incoming newcomer won't evict
  // another character who is actively participating in the exact same beat, if an older LRU exists).
  const protectedKeys = new Set<string>();
  for (const c of orderedCandidates) {
    protectedKeys.add(c.charKey);
  }

  // First pass: update any existing on-stage members IN-PLACE (never altering their array index!)
  const newcomers: typeof orderedCandidates = [];
  for (const cand of orderedCandidates) {
    const existingIdx = entries.findIndex((e) => e.charKey === cand.charKey);
    if (existingIdx !== -1) {
      entries[existingIdx].char = cand.char;
      if (cand.spriteId) {
        entries[existingIdx].lastSpriteId = cand.spriteId;
      }
      if (cand.isSpeaker) {
        seq += 1;
        entries[existingIdx].lastSpokeSeq = seq;
      }
    } else {
      newcomers.push(cand);
    }
  }

  // Second pass: add newcomers (append while < 5; replace LRU slot in-place when === 5)
  for (const newcomer of newcomers) {
    seq += 1;
    const nextEntry: StageRosterEntry = {
      charKey: newcomer.charKey,
      char: newcomer.char,
      lastSpokeSeq: newcomer.isSpeaker ? seq + 1 : seq,
      posWeight: newcomer.posWeight,
      lastSpriteId: newcomer.spriteId,
    };
    if (newcomer.isSpeaker) seq += 1;

    if (entries.length < MAX_STAGE_SLOTS) {
      entries.push(nextEntry);
    } else {
      const lruIdx = findLruSlotIndex(entries, protectedKeys);
      entries[lruIdx] = nextEntry;
    }
  }

  return {
    sceneBg: nextBg,
    sceneKey: nextSceneKey,
    seq,
    entries,
  };
}
