import { createDefaultMetaState } from '../engine/storyEngine';
import type { MetaState, RunState, SaveSlotRecord } from '../types/game';

const META_KEY = 'crimson_scar_v2_meta';
const AUTOSAVE_KEY = 'crimson_scar_v2_autosave';
const SLOTS_KEY = 'crimson_scar_v2_slots';

export const SAVE_SCREEN_NOTE =
  '正常保存与下次继续冒险不会产生任何代价；但若在战败后或向过去回溯，胸前的青铜子盘会悄悄索取微弱的代价……';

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

export function loadMetaState(): MetaState {
  const store = safeStorage();
  if (!store) return createDefaultMetaState();
  try {
    const raw = store.getItem(META_KEY);
    if (!raw) return createDefaultMetaState();
    return { ...createDefaultMetaState(), ...JSON.parse(raw) };
  } catch {
    return createDefaultMetaState();
  }
}

export function saveMetaState(meta: MetaState): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // ignore quota errors
  }
}

export function resetMetaState(): MetaState {
  const fresh = createDefaultMetaState();
  saveMetaState(fresh);
  return fresh;
}

/**
 * Auto-save run state. Strictly 0 soul wear cost!
 */
export function saveAutoRun(record: SaveSlotRecord): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.setItem(AUTOSAVE_KEY, JSON.stringify(record));
  } catch {
    // ignore quota errors
  }
}

export function loadAutoRun(): SaveSlotRecord | null {
  const store = safeStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SaveSlotRecord;
  } catch {
    return null;
  }
}

export function loadManualSlots(): Record<string, SaveSlotRecord> {
  const store = safeStorage();
  if (!store) return {};
  try {
    const raw = store.getItem(SLOTS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, SaveSlotRecord>;
  } catch {
    return {};
  }
}

/**
 * Manual save into slot_1 / slot_2 / slot_3. Strictly 0 soul wear cost!
 */
export function saveToManualSlot(slotId: string, record: SaveSlotRecord): Record<string, SaveSlotRecord> {
  const all = loadManualSlots();
  all[slotId] = { ...record, slotId };
  const store = safeStorage();
  if (store) {
    try {
      store.setItem(SLOTS_KEY, JSON.stringify(all));
    } catch {
      // ignore
    }
  }
  return all;
}

export function deleteManualSlot(slotId: string): Record<string, SaveSlotRecord> {
  const all = loadManualSlots();
  delete all[slotId];
  const store = safeStorage();
  if (store) {
    try {
      store.setItem(SLOTS_KEY, JSON.stringify(all));
    } catch {
      // ignore
    }
  }
  return all;
}

/**
 * Pure helper applying hidden rewind soul wear (+8 pre-Ch4, 0 post-Ch4 or normal save).
 */
export function applyRewindSoulWear(run: RunState, isPreCh4 = true): RunState {
  if (!isPreCh4) return run;
  return {
    ...run,
    protagonist: {
      ...run.protagonist,
      soul_wear: Math.min(100, run.protagonist.soul_wear + 8),
    },
  };
}
