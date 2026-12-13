import type { StoryChoiceOption, StoryEffects, StoryNode } from '../types/game';

interface RawCh2Node {
  id: string;
  section?: string;
  type: string;
  bg?: string;
  bgm?: string;
  speaker?: string;
  text?: string;
  title?: string;
  battleId?: string;
  cgId?: string;
  subtype?: string;
  next?: string | null;
}

/**
 * Detect internal director/program instruction lines or design-doc markdown bullet lines
 * that must never be displayed as dialogue or narration to players.
 */
function isCh2InternalInstruction(raw: RawCh2Node): boolean {
  const txt = (raw.text || '').trim();
  if (!txt) return false;
  // c2_n0505 is an actual story beat accidentally prefixed with "* " — keep & clean it later
  if (raw.id === 'c2_n0505') return false;
  if (raw.type === 'cg_cutin' || raw.type === 'battle_trigger' || raw.type === 'system_notice') {
    return false;
  }
  if (/^\*\s+/.test(txt)) return true;
  if (
    /^【(?:界面切换|场景\s*\/?\s*BG|场景|BG|BGM|SE|立绘|特效|战斗切换|战斗关键转折演出|CG切入|开发备注|剧本元信息|战斗结算与收网|第二章\s*[·・]?\s*第.+节完)/.test(
      txt
    )
  ) {
    return true;
  }
  if (
    /形态\s*1\s*[：:]\s*虚假圣辉|BATTLE_VIEW_HORIZONTAL|metaState\.|runState\.story_flags|runState\.macro\.|theater_queue\[/.test(
      txt
    )
  ) {
    return true;
  }
  return false;
}

function mergeStoryEffects(base?: StoryEffects, extra?: StoryEffects): StoryEffects | undefined {
  if (!base && !extra) return undefined;
  if (!base) return extra;
  if (!extra) return base;
  return {
    ...base,
    ...extra,
    flags: { ...(base.flags || {}), ...(extra.flags || {}) },
    storyFlagsAdd: [...new Set([...(base.storyFlagsAdd || []), ...(extra.storyFlagsAdd || [])])],
    addClues: [...new Set([...(base.addClues || []), ...(extra.addClues || [])])],
    unlockDistricts: [...new Set([...(base.unlockDistricts || []), ...(extra.unlockDistricts || [])])],
    affection: { ...(base.affection || {}), ...(extra.affection || {}) },
    trust: { ...(base.trust || {}), ...(extra.trust || {}) },
    district_intel: { ...(base.district_intel || {}), ...(extra.district_intel || {}) },
    macro: { ...(base.macro || {}), ...(extra.macro || {}) },
    protagonist: { ...(base.protagonist || {}), ...(extra.protagonist || {}) },
    addInventory: { ...(base.addInventory || {}), ...(extra.addInventory || {}) },
    consumeInventory: { ...(base.consumeInventory || {}), ...(extra.consumeInventory || {}) },
    advanceTimeline: extra.advanceTimeline || base.advanceTimeline,
  };
}

/**
 * Strip parenthetical stat/reward hints from option text so choices remain spoiler-free.
 */
function cleanOptionLabel(raw: string): string {
  return raw
    .replace(/^选项\s*[0-9A-Za-z]+\s*[：:]\s*/, '')
    .replace(/[（(][^）)]*(?:信任|好感|银币|磨损|觉醒|愚忠|警戒|民心|情报|获得|消耗|AP|\+\d|-\d)[^）)]*[）)]/g, '')
    .trim();
}

/**
 * Parse Chapter 2 screenplay `state_delta` text into structured silent StoryEffects.
 * Example:
 * （系统结算：funds -5 银币，trust['ticta'] +15，awakening +5，loyal_tendency -5，royal_alert -5%，district_intel['black_market'] +15，获得 item_armor_piercer_proto ×1）
 */
export function parseCh2StateDelta(rawText: string): StoryEffects {
  const effects: StoryEffects = {};
  if (!rawText) return effects;

  const affection: Record<string, number> = {};
  const trust: Record<string, number> = {};
  const districtIntel: Record<string, number> = {};
  const macro: NonNullable<StoryEffects['macro']> = {};
  const protagonist: NonNullable<StoryEffects['protagonist']> = {};
  const addInventory: Record<string, number> = {};
  const consumeInventory: Record<string, number> = {};
  const addClues: string[] = [];

  for (const m of rawText.matchAll(/affection\[['"]([a-z_]+)['"]\]\s*([+-]\d+)/g)) {
    affection[m[1]] = (affection[m[1]] || 0) + parseInt(m[2], 10);
  }
  for (const m of rawText.matchAll(/trust\[['"]([a-z_]+)['"]\]\s*([+-]\d+)/g)) {
    trust[m[1]] = (trust[m[1]] || 0) + parseInt(m[2], 10);
  }
  for (const m of rawText.matchAll(/district_intel\[['"]([a-z_]+)['"]\]\s*([+-]\d+)/g)) {
    const key = m[1] === 'merchant_guild' ? 'merchant' : m[1];
    districtIntel[key] = (districtIntel[key] || 0) + parseInt(m[2], 10);
  }

  const fundsMatch = rawText.match(/funds\s*([+-]\d+)/);
  if (fundsMatch) macro.funds = parseInt(fundsMatch[1], 10);

  const alertMatch = rawText.match(/royal_alert\s*([+-]\d+)/);
  if (alertMatch) macro.royal_alert = parseInt(alertMatch[1], 10);

  const moraleMatch = rawText.match(/slum_morale\s*([+-]\d+)/);
  if (moraleMatch) macro.slum_morale = parseInt(moraleMatch[1], 10);

  const awakenMatch = rawText.match(/awakening\s*([+-]\d+)/);
  if (awakenMatch) protagonist.awakening = parseInt(awakenMatch[1], 10);

  const loyalMatch = rawText.match(/loyal_tendency\s*([+-]\d+)/);
  if (loyalMatch) protagonist.loyal_tendency = parseInt(loyalMatch[1], 10);

  const wearMatch = rawText.match(/soul_wear\s*([+-]\d+)/);
  if (wearMatch) protagonist.soul_wear = parseInt(wearMatch[1], 10);

  // Inventory additions/consumptions
  for (const m of rawText.matchAll(/(消耗|获得|获赠|拾取)?[^，。]*?(item_[a-z0-9_]+)\s*[×x*]?\s*(\d+)?/g)) {
    const verb = m[1] || '';
    const itemId = m[2];
    const count = m[3] ? parseInt(m[3], 10) : 1;
    if (verb === '消耗') {
      consumeInventory[itemId] = (consumeInventory[itemId] || 0) + count;
    } else {
      addInventory[itemId] = (addInventory[itemId] || 0) + count;
    }
  }

  // Clues inside 【...】 following 线索
  for (const m of rawText.matchAll(/线索[：:\s]*【([^】]+)】/g)) {
    addClues.push(m[1]);
  }
  for (const m of rawText.matchAll(/clue_[a-z0-9_]+/g)) {
    if (!addClues.includes(m[0])) addClues.push(m[0]);
  }

  // Track branch 4A guard debuff flag for Victor battle
  if (rawText.includes('护卫') && (rawText.includes('士气动摇') || rawText.includes('护盾减半') || rawText.includes('战意'))) {
    effects.flags = { ...(effects.flags || {}), ch2_branch4a_guard_debuff: true };
  }

  if (Object.keys(affection).length) effects.affection = affection;
  if (Object.keys(trust).length) effects.trust = trust;
  if (Object.keys(districtIntel).length) effects.district_intel = districtIntel;
  if (Object.keys(macro).length) effects.macro = macro;
  if (Object.keys(protagonist).length) effects.protagonist = protagonist;
  if (Object.keys(addInventory).length) effects.addInventory = addInventory;
  if (Object.keys(consumeInventory).length) effects.consumeInventory = consumeInventory;
  if (addClues.length) effects.addClues = addClues;

  return effects;
}

/**
 * Compiles `crimson_scar_ch2_v1.json` (linear screenplay markup with choice_header,
 * choice_option, branch_start, state_delta, battle_trigger, cg_cutin, ng_plus_glitch)
 * into a 100% interactive branching StoryNode graph with zero duplicate branch playback
 * and zero raw debug strings.
 */
export function compileChapter2Script(rawNodes: RawCh2Node[]): Record<string, StoryNode> {
  const indexById = new Map<string, number>();
  rawNodes.forEach((n, idx) => indexById.set(n.id, idx));

  const out: Record<string, StoryNode> = {};

  // Precompute sceneId for every raw node from enclosing scene_header / subtitle boundaries.
  // Branch headers (branch_start) stay inside the SAME sceneId so choice branches NEVER wipe on-stage cast!
  const sceneIdByNodeId = new Map<string, string>();
  let activeSceneId = 'Scene 2-0';
  for (const n of rawNodes) {
    if (n.type === 'scene_header') {
      const cleanHdr = (n.text || n.id).replace(/[【】]/g, '').trim();
      activeSceneId = cleanHdr.split(/[｜|]/)[0]?.trim() || n.id;
    }
    sceneIdByNodeId.set(n.id, activeSceneId);
  }

  // Helper: find next non-structural playable node starting from idx
  const isSkippable = (n: RawCh2Node): boolean => {
    if (n.type === 'state_delta') return true;
    // Skip ALL stage_direction markers (both bg markers and parenthetical acting cues — never show as subjectless narration!)
    if (n.type === 'stage_direction') return true;
    // Skip raw chapter outline bullets c2_n0002..c2_n0006
    if (['c2_n0002', 'c2_n0003', 'c2_n0004', 'c2_n0005', 'c2_n0006'].includes(n.id)) return true;
    // Skip director instructions, UI transition spoiler lines, and markdown bullet design specs
    if (isCh2InternalInstruction(n)) return true;
    // Skip meta cross-doc links after c2_n0650
    const endBoundaryIdx = indexById.get('c2_n0650');
    if (endBoundaryIdx !== undefined && indexById.get(n.id)! >= endBoundaryIdx) return true;
    return false;
  };

  // Pre-compute branch end -> merge target map for all choice_header blocks
  const choiceMeta = new Map<
    string,
    {
      options: StoryChoiceOption[];
      branchRanges: Array<{ startIdx: number; endIdx: number; mergeId: string; effects: StoryEffects }>;
    }
  >();

  const branchEndRedirect = new Map<string, string>();
  const branchFirstEffects = new Map<string, StoryEffects>();

  for (let i = 0; i < rawNodes.length; i++) {
    const n = rawNodes[i];
    if (n.type !== 'choice_header') continue;

    // Collect immediate choice_option nodes
    const optNodes: RawCh2Node[] = [];
    let cursor = i + 1;
    while (cursor < rawNodes.length && rawNodes[cursor].type === 'choice_option') {
      optNodes.push(rawNodes[cursor]);
      cursor++;
    }

    // Collect corresponding branch_start blocks until next scene_header or subtitle
    const branchStartIndices: number[] = [];
    let scan = cursor;
    while (scan < rawNodes.length) {
      const cand = rawNodes[scan];
      if (cand.type === 'scene_header' || cand.type === 'subtitle' || cand.type === 'choice_header') {
        break;
      }
      if (cand.type === 'branch_start') {
        branchStartIndices.push(scan);
      }
      scan++;
    }

    const mergeNodeId = rawNodes[scan]?.id || 'c2_ending_clear';

    const options: StoryChoiceOption[] = [];
    const branchRanges: Array<{ startIdx: number; endIdx: number; mergeId: string; effects: StoryEffects }> = [];

    for (let b = 0; b < optNodes.length; b++) {
      const opt = optNodes[b];
      const bStart = branchStartIndices[b];
      const bEnd = (b + 1 < branchStartIndices.length ? branchStartIndices[b + 1] : scan) - 1;
      if (bStart === undefined) continue;

      // Parse state_delta inside this branch (usually right after branch_start)
      let mergedEffects: StoryEffects = {};
      for (let k = bStart; k <= bEnd; k++) {
        if (rawNodes[k].type === 'state_delta') {
          const parsed = parseCh2StateDelta(rawNodes[k].text || '');
          mergedEffects = {
            ...mergedEffects,
            ...parsed,
          };
        }
      }

      // First playable node inside branch (skip branch_start & state_delta)
      let entryIdx = bStart + 1;
      while (entryIdx <= bEnd && isSkippable(rawNodes[entryIdx])) {
        entryIdx++;
      }
      const entryId = entryIdx <= bEnd ? rawNodes[entryIdx].id : mergeNodeId;
      branchFirstEffects.set(entryId, mergedEffects);

      // Last playable node inside branch redirects to mergeNodeId
      let lastPlayableIdx = bEnd;
      while (lastPlayableIdx >= bStart && isSkippable(rawNodes[lastPlayableIdx])) {
        lastPlayableIdx--;
      }
      if (lastPlayableIdx >= bStart) {
        branchEndRedirect.set(rawNodes[lastPlayableIdx].id, mergeNodeId);
      }

      options.push({
        id: opt.id,
        label: cleanOptionLabel(opt.text || `选项 ${b + 1}`),
        next: entryId,
        effects: mergedEffects,
      });

      branchRanges.push({
        startIdx: bStart,
        endIdx: bEnd,
        mergeId: mergeNodeId,
        effects: mergedEffects,
      });
    }

    choiceMeta.set(n.id, { options, branchRanges });
  }

  // Special Ch2 Section 4 (Victor Battle 4-C vs 4-D auto condition branch on item_armor_piercer_proto)
  // c2_n0467 (4-C with proto bomb) -> merges before c2_n0503 (VICTORY notice)
  // c2_n0485 (4-D without proto bomb) -> merges at c2_n0503
  const idx4C = indexById.get('c2_n0467');
  const idx4D = indexById.get('c2_n0485');
  const idxVictory = indexById.get('c2_n0503');
  if (idx4C !== undefined && idx4D !== undefined && idxVictory !== undefined) {
    // End of 4-C (just before c2_n0485) jumps straight to c2_n0503
    let end4C = idx4D - 1;
    while (end4C > idx4C && isSkippable(rawNodes[end4C])) end4C--;
    if (end4C > idx4C) {
      branchEndRedirect.set(rawNodes[end4C].id, 'c2_n0503');
    }
    // Parse state deltas for 4-C and 4-D onto first non-skippable playable node inside each branch
    if (rawNodes[idx4C + 1]?.type === 'state_delta') {
      let first4C = idx4C + 2;
      while (first4C < idx4D && isSkippable(rawNodes[first4C])) first4C++;
      if (first4C < idx4D) {
        branchFirstEffects.set(rawNodes[first4C].id, parseCh2StateDelta(rawNodes[idx4C + 1].text || ''));
      }
    }
    if (rawNodes[idx4D + 1]?.type === 'state_delta') {
      let first4D = idx4D + 2;
      while (first4D < idxVictory && isSkippable(rawNodes[first4D])) first4D++;
      if (first4D < idxVictory) {
        branchFirstEffects.set(rawNodes[first4D].id, parseCh2StateDelta(rawNodes[idx4D + 1].text || ''));
      }
    }
  }

  // Special Ch2 Section 2 AP Exploration Spots return to ch2_sandbox_t1!
  // Spot A: c2_n0128 .. c2_n0182 -> return to ch2_sandbox_t1
  // Spot B: c2_n0183 .. c2_n0229 -> return to ch2_sandbox_t1
  // Spot C: c2_n0230 .. c2_n0275 -> return to ch2_sandbox_t1
  const spotEndBoundaries: Array<{ startId: string; nextSpotId: string }> = [
    { startId: 'c2_n0128', nextSpotId: 'c2_n0183' },
    { startId: 'c2_n0183', nextSpotId: 'c2_n0230' },
    { startId: 'c2_n0230', nextSpotId: 'c2_n0276' },
  ];

  // Override branch merges inside Section 2 spots so both branches of Spot A/B/C return to ch2_sandbox_t1!
  for (const { nextSpotId } of spotEndBoundaries) {
    for (const [endNodeId, target] of branchEndRedirect.entries()) {
      if (target === nextSpotId) {
        branchEndRedirect.set(endNodeId, 'ch2_sandbox_t1');
      }
    }
  }

  // Helper to resolve next playable node ID skipping skippable nodes
  const resolveNextPlayable = (fromIdx: number): string | null => {
    let j = fromIdx + 1;
    while (j < rawNodes.length) {
      const cand = rawNodes[j];
      if (cand.id === 'c2_n0650') return 'c2_ending_clear';
      if (!isSkippable(cand)) return cand.id;
      j++;
    }
    return 'c2_ending_clear';
  };

  // Explicit mid-scene character exits so departed NPCs never linger on screen
  const EXPLICIT_EXITS: Record<string, string[]> = {
    c2_n0044: ['marcus', 'boss_victor'],
    c2_n0060: ['marcus', 'boss_victor'],
    c2_n0151: ['npc_戈尔德'],
    c2_n0168: ['npc_戈尔德'],
  };

  // Explicit scene/branch cast guarantees so core characters stay visible even on pure narration beats
  const SCENE_CAST_SPRITES: Record<string, Array<{ id: string; pos: 'left' | 'right' | 'center' }>> = {
    // Scene 2-1-2 opening transition: Reven & Fidelia stand outside after Marcus/Victor exited
    c2_n0063_trans: [
      { id: 'SPR_REVEN', pos: 'left' },
      { id: 'SPR_FIDELIA', pos: 'right' },
    ],
    // Scene 2-1-2 Branch 2-A & 2-B opening narrations: keep Reven, Fidelia & Aurelia visible (especially when describing Aurelia waving her fan!)
    c2_n0082: [
      { id: 'SPR_REVEN', pos: 'left' },
      { id: 'SPR_FIDELIA', pos: 'center' },
      { id: 'SPR_AURELIA', pos: 'right' },
    ],
    c2_n0098: [
      { id: 'SPR_REVEN', pos: 'left' },
      { id: 'SPR_FIDELIA', pos: 'center' },
      { id: 'SPR_AURELIA', pos: 'right' },
    ],
  };

  // Emit compiled nodes
  for (let i = 0; i < rawNodes.length; i++) {
    const raw = rawNodes[i];
    if (isSkippable(raw)) continue;

    const nodeSceneId = sceneIdByNodeId.get(raw.id);
    let nextId = branchEndRedirect.get(raw.id) ?? resolveNextPlayable(i);

    // Wire Ch2 Turn 1 Sandbox Hub after the two natural assignment guidance beats (c2_n0112 -> c2_n0113 -> c2_n0114 -> ch2_sandbox_t1)
    if (raw.id === 'c2_n0114') {
      nextId = 'ch2_sandbox_t1';
    }
    // Wire Ch2 Turn 2 Prep Hub directly after c2_n0406 (Aurelia joined notice, since bullet docs c2_n0407..c2_n0410 are skipped)
    if (raw.id === 'c2_n0406') {
      nextId = 'ch2_sandbox_t2';
    }
    // Wire Victor Battle trigger -> automatic condition_branch checking item_armor_piercer_proto
    if (raw.id === 'c2_n0457') {
      nextId = 'ch2_victor_bomb_branch';
    }

    // Collect silent effects (including any loot/clue bullets skipped right after victory notices)
    let extraNoticeEffects: StoryEffects | undefined;
    if (raw.id === 'c2_n0112') {
      extraNoticeEffects = {
        flags: { assignments_unlocked: true },
        unlockDistricts: ['merchant', 'old_nobles'],
      };
    } else if (raw.id === 'c2_n0360') {
      extraNoticeEffects = mergeStoryEffects(
        parseCh2StateDelta(rawNodes[indexById.get('c2_n0361') ?? -1]?.text || ''),
        parseCh2StateDelta(rawNodes[indexById.get('c2_n0362') ?? -1]?.text || '')
      );
    } else if (raw.id === 'c2_n0503') {
      extraNoticeEffects = parseCh2StateDelta(rawNodes[indexById.get('c2_n0504') ?? -1]?.text || '');
    } else if (raw.id === 'c2_n0406') {
      extraNoticeEffects = {
        recruitHeroine: 'aurelia',
        addSupport: 'aurelia',
        advanceTimeline: { year: 2, month: 1, day: 13, seasonLabel: '严冬', time_of_day: '清晨' },
      };
    } else if (raw.id === 'c2_n0198' || raw.id === 'c2_n0212') {
      extraNoticeEffects = {
        recruitHeroine: 'ticta',
        addSupport: 'ticta',
      };
    } else if (raw.id === 'c2_n0144' || raw.id === 'c2_n0163') {
      extraNoticeEffects = {
        recruitHeroine: 'elena',
      };
    } else if (raw.id === 'c2_n0531') {
      extraNoticeEffects = {
        advanceTimeline: { year: 2, month: 1, day: 14, seasonLabel: '严冬', time_of_day: '清晨' },
      };
    } else if (raw.id === 'c2_n0597') {
      extraNoticeEffects = {
        advanceTimeline: { year: 2, month: 3, day: 18, seasonLabel: '初春融雪', time_of_day: '傍晚' },
      };
    }

    if (raw.type === 'choice_header') {
      const meta = choiceMeta.get(raw.id);
      out[raw.id] = {
        id: raw.id,
        chapterId: 'CHAPTER_02',
        section: raw.section,
        sceneId: nodeSceneId,
        type: 'choice',
        bg: raw.bg,
        bgm: raw.bgm,
        prompt: (raw.text || '请做出抉择').replace(/（完整多轮支线演出）/g, '').trim(),
        choices: meta?.options || [],
      };
      continue;
    }

    // Choice options are already consumed by choice_header
    if (raw.type === 'choice_option') continue;

    // Internal structural markers (subtitle / scene_header / branch_start): kept as internal graph indices ONLY
    // (auto-skipped transparently by enterNode; never displayed or recorded in Backlog)
    if (raw.type === 'branch_start' || raw.type === 'subtitle' || raw.type === 'scene_header') {
      out[raw.id] = {
        id: raw.id,
        chapterId: 'CHAPTER_02',
        section: raw.section,
        sceneId: nodeSceneId,
        resetStageRoster: raw.type === 'scene_header',
        type: 'subtitle',
        bg: raw.bg,
        bgm: raw.bgm,
        title: (raw.text || raw.title || '').replace(/[【】]/g, ''),
        next: nextId,
        silentEffects: extraNoticeEffects,
      };
      continue;
    }

    if (raw.type === 'battle_trigger') {
      out[raw.id] = {
        id: raw.id,
        chapterId: 'CHAPTER_02',
        section: raw.section,
        sceneId: nodeSceneId,
        type: 'battle',
        bg: raw.bg,
        bgm: raw.bgm,
        battleId: raw.battleId || 'BATTLE_CH02_JAGER',
        next: nextId,
      };
      continue;
    }

    if (raw.type === 'cg_cutin') {
      out[raw.id] = {
        id: raw.id,
        chapterId: 'CHAPTER_02',
        section: raw.section,
        sceneId: nodeSceneId,
        type: 'cg_cutin',
        bg: raw.bg,
        bgm: raw.bgm,
        cgId: raw.cgId || 'CG-M06',
        cgCaption: (raw.text || '').replace(/^【CG切入】\s*/, ''),
        text: (raw.text || '').replace(/^【CG切入】\s*/, ''),
        next: nextId,
      };
      continue;
    }

    if (raw.type === 'ng_plus_glitch') {
      out[raw.id] = {
        id: raw.id,
        chapterId: 'CHAPTER_02',
        section: raw.section,
        sceneId: nodeSceneId,
        type: 'narration',
        bg: raw.bg,
        bgm: raw.bgm,
        isNgPlusOnly: true,
        effect: 'snow_glitch',
        text: (raw.text || '').replace(/^【二周目限定特效[^】]*】[：:]\s*/, ''),
        next: nextId,
      };
      continue;
    }

    if (raw.type === 'system_notice') {
      out[raw.id] = {
        id: raw.id,
        chapterId: 'CHAPTER_02',
        section: raw.section,
        sceneId: nodeSceneId,
        type: 'system_notice',
        bg: raw.bg,
        bgm: raw.bgm,
        title: (raw.text || '').replace(/[【】]/g, '').slice(0, 32),
        text: raw.text || '',
        next: nextId,
        silentEffects: extraNoticeEffects,
      };
      continue;
    }

    // dialogue or narration
    const isRecoveredNarration = raw.id === 'c2_n0505';
    const isDialogue = raw.type === 'dialogue' && !isRecoveredNarration;
    let compiledText = (raw.text || '')
      .replace(/魔潮暴民/g, '通魔暴民')
      .replace(/魔潮暴乱/g, '通魔暴乱')
      .replace(/杂鱼勇者/g, '杂鱼骑士');

    if (isRecoveredNarration) {
      compiledText = compiledText.replace(/^\*\s+/, '').trim();
    }

    if (isDialogue && compiledText) {
      compiledText = compiledText.replace(/【/g, '『').replace(/】/g, '』');
      let prev = '';
      while (compiledText !== prev) {
        prev = compiledText;
        compiledText = compiledText.replace(/[（(][^（）()]*[）)]/g, '');
      }
      compiledText = compiledText
        .replace(/([\u4e00-\u9fff「」『』【】《》—…，。！？；：、])\s+([\u4e00-\u9fff「」『』【】《》—…，。！？；：、])/g, '$1$2')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/([「『“])\s*[，、；]+/g, '$1')
        .replace(/[，、]{2,}/g, '，')
        .replace(/，([。！？；])/g, '$1')
        .replace(/^[，、；\s]+/, '')
        .trim();
    }

    out[raw.id] = {
      id: raw.id,
      chapterId: 'CHAPTER_02',
      section: raw.section,
      sceneId: nodeSceneId,
      exitCharKeys: EXPLICIT_EXITS[raw.id],
      sprites: SCENE_CAST_SPRITES[raw.id],
      type: isDialogue ? 'dialogue' : 'narration',
      bg: raw.bg,
      bgm: raw.bgm,
      speaker: isRecoveredNarration ? '旁白' : raw.speaker || (raw.type === 'narration' ? '旁白' : undefined),
      text: compiledText,
      next: nextId,
      silentEffects: mergeStoryEffects(branchFirstEffects.get(raw.id), extraNoticeEffects),
    };
  }

  // Synthetic interactive nodes for Chapter 2 Sandboxes, Victor Condition Branch & Ch2 Clear Ending
  out['ch2_sandbox_t1'] = {
    id: 'ch2_sandbox_t1',
    chapterId: 'CHAPTER_02',
    section: 'CH02_02_REV',
    type: 'sandbox_hub',
    sandboxTurnId: 'ch2_turn_1',
    bg: 'BG-09_merchant_plaza_snow.webp',
    bgm: 'BGM-02',
  };

  out['ch2_sandbox_t2'] = {
    id: 'ch2_sandbox_t2',
    chapterId: 'CHAPTER_02',
    section: 'CH02_04_REV',
    type: 'sandbox_hub',
    sandboxTurnId: 'ch2_turn_2',
    bg: 'BG-14_riverside_snow_night.webp',
    bgm: 'BGM-02',
  };

  out['ch2_victor_bomb_branch'] = {
    id: 'ch2_victor_bomb_branch',
    chapterId: 'CHAPTER_02',
    section: 'CH02_04_REV',
    type: 'condition_branch',
    condition: {
      hasInventory: 'item_armor_piercer_proto',
      minCount: 1,
    },
    trueNext: 'c2_n0467',
    falseNext: 'c2_n0485',
  };

  out['c2_ending_clear'] = {
    id: 'c2_ending_clear',
    chapterId: 'CHAPTER_02',
    section: 'CH02_05_REV',
    type: 'ending',
    endingId: 'CHAPTER_02_CLEAR',
    endingCategory: 'chapter_clear',
    bg: 'BG-05_safehouse_spring.webp',
    title: '第二章：【镀金铠甲与饥饿之冬】—— 完',
    subtitle: '初春融雪已至，远征商道展开。第三章～第五章热插拔入口现已就绪。',
    unlocks: [
      '达成核心主线里程碑：多尔商会脱险与贫民窟平价开仓',
      '解锁【战略委任系统】与商会区 / 旧贵族区情报网',
      '第 2 年 · 春季远征与第三～五章热插拔接口已预留',
    ],
    silentEffects: {
      storyFlagsAdd: ['flag_aurelia_guild_secured', 'flag_felis_slum_saved'],
    },
  };

  return out;
}
