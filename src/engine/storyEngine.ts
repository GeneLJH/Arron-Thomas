import prologueRaw from '../data/crimson_scar_prologue_v4_galgame.json';
import ch1Raw from '../data/crimson_scar_ch1_v5_galgame.json';
import ch2Raw from '../data/crimson_scar_ch2_v1.json';
import { ASSIGNMENT_TASKS, SUPPORT_CARD_CATALOG, expRequiredForNextLevel } from '../data/gameCatalog';
import { compileChapter2Script } from './chapter2Compiler';
import { compileExpeditionChapter, mergePermanentPartyGrowth } from './expeditionCompiler';
import { getCachedStoryScript, getStoryRegistryEntry } from '../config/storyRegistry';
import type {
  ActiveAssignment,
  ChapterId,
  MetaState,
  RunState,
  StoryChoiceOption,
  StoryEffects,
  StoryNode,
  TimelineState,
} from '../types/game';

/**
 * Remove any accidental parenthetical stat previews so player decides on action alone.
 */
export function sanitizeChoiceLabel(label: string): string {
  return label
    .replace(/[（(][^）)]*(?:信任度?|好感度?|银币|磨损|觉醒|愚忠|警戒|民心|情报|获热肉饼|获得|消耗|\+\d|-\d)[^）)]*[）)]/g, '')
    .trim();
}

/**
 * Detect internal director/system instruction lines or design-doc spoiler notes
 * that must NEVER be rendered into the dialogue box or history backlog.
 */
export function isDirectorInstructionLine(text?: string): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (/^\*\s+/.test(trimmed)) return true;
  if (/^旁白[：:]\s*$/.test(trimmed)) return true;
  if (/^《绯红刻痕[^》]*》/.test(trimmed) && trimmed.length <= 72) return true;
  if (
    /^【(?:界面切换|场景\s*\/?\s*BG|场景环境|场景|光影与色调|镜头|演出|BG|BGM|SE|立绘|特效|战斗切换|战斗关键转折演出|CG切入|开发备注|剧本元信息|战斗结算与收网|第二章\s*[·・]?\s*第.+节完)/.test(
      trimmed
    )
  ) {
    return true;
  }
  if (
    /形态\s*1\s*[：:]\s*虚假圣辉|BATTLE_VIEW_HORIZONTAL|metaState\.|runState\.story_flags|runState\.macro\.|theater_queue\[/.test(
      trimmed
    )
  ) {
    return true;
  }
  return false;
}

/**
 * Normalize global revised terminology in narration/dialogue text.
 */
export function normalizeStoryTerms(text: string): string {
  if (!text) return '';
  return text
    .replace(/魔潮暴民/g, '通魔暴民')
    .replace(/魔潮暴乱/g, '通魔暴乱')
    .replace(/杂鱼勇者/g, '杂鱼骑士');
}

/**
 * Remove all Chinese `（...）` and English `(...)` parentheticals from character dialogue text,
 * unify `【】` brackets to `『』`, normalize revised terminology, and keep fluent punctuation.
 */
export function sanitizeDialogueText(text: string): string {
  if (!text) return '';
  let cleaned = normalizeStoryTerms(text).replace(/【/g, '『').replace(/】/g, '』');
  let prev = '';
  // Loop handles any nested parentheses safely
  while (cleaned !== prev) {
    prev = cleaned;
    cleaned = cleaned.replace(/[（(][^（）()]*[）)]/g, '');
  }
  return cleaned
    // Remove stray spaces between CJK characters left after removing inline parentheticals
    .replace(/([\u4e00-\u9fff「」『』【】《》—…，。！？；：、])\s+([\u4e00-\u9fff「」『』【】《》—…，。！？；：、])/g, '$1$2')
    // Collapse multiple horizontal spaces
    .replace(/[ \t]{2,}/g, ' ')
    // Clean orphan punctuation left immediately after opening quotes or duplicated delimiters
    .replace(/([「『“])\s*[，、；]+/g, '$1')
    .replace(/[，、]{2,}/g, '，')
    .replace(/，([。！？；])/g, '$1')
    .replace(/^[，、；\s]+/, '')
    .trim();
}

/**
 * Convert Ch1 dot-path effects (e.g. "heroines.fidelia.trust": 5) into structured StoryEffects.
 */
export function normalizeDotPathEffects(rawEffects?: Record<string, unknown>): StoryEffects {
  if (!rawEffects) return {};
  const effects: StoryEffects = {};
  const affection: Record<string, number> = {};
  const trust: Record<string, number> = {};
  const districtIntel: Record<string, number> = {};
  const macro: NonNullable<StoryEffects['macro']> = {};
  const protagonist: NonNullable<StoryEffects['protagonist']> = {};

  for (const [k, v] of Object.entries(rawEffects)) {
    if (typeof v !== 'number') continue;
    if (k.startsWith('heroines.')) {
      const [, heroId, stat] = k.split('.');
      if (stat === 'affection') affection[heroId] = (affection[heroId] || 0) + v;
      if (stat === 'trust') trust[heroId] = (trust[heroId] || 0) + v;
    } else if (k.startsWith('macro.district_intel.')) {
      const dist = k.replace('macro.district_intel.', '');
      districtIntel[dist] = (districtIntel[dist] || 0) + v;
    } else if (k === 'macro.funds') {
      macro.funds = (macro.funds || 0) + v;
    } else if (k === 'macro.royal_alert') {
      macro.royal_alert = (macro.royal_alert || 0) + v;
    } else if (k === 'macro.slum_morale') {
      macro.slum_morale = (macro.slum_morale || 0) + v;
    } else if (k.startsWith('protagonist.')) {
      const stat = k.replace('protagonist.', '') as keyof NonNullable<StoryEffects['protagonist']>;
      protagonist[stat] = (protagonist[stat] || 0) + v;
    }
  }

  if (Object.keys(affection).length) effects.affection = affection;
  if (Object.keys(trust).length) effects.trust = trust;
  if (Object.keys(districtIntel).length) effects.district_intel = districtIntel;
  if (Object.keys(macro).length) effects.macro = macro;
  if (Object.keys(protagonist).length) effects.protagonist = protagonist;
  return effects;
}

function normalizeStructuredNodes(rawNodes: any[], chapterId: ChapterId): Record<string, StoryNode> {
  const map: Record<string, StoryNode> = {};
  let lastBg: string | undefined;
  for (const raw of rawNodes) {
    if (raw.bg && raw.bg !== 'BLACK') {
      lastBg = raw.bg;
    }
    const choices: StoryChoiceOption[] | undefined = Array.isArray(raw.choices)
      ? raw.choices.map((c: any, idx: number) => ({
          id: c.id || `${raw.id}_opt_${idx}`,
          key: c.key,
          label: sanitizeChoiceLabel(c.sub ? `${c.label} — ${c.sub}` : c.label || ''),
          next: c.next || '',
          glitchReject: Boolean(c.locked || c.glitchReject),
          rejectHint: c.glitchError || c.rejectHint,
          theme: c.theme,
          effects:
            c.effects && typeof c.effects === 'object'
              ? normalizeDotPathEffects(c.effects)
              : undefined,
          setFlags: c.setFlags,
          addInventory: c.addInventory,
          addClues: c.addClues,
        }))
      : undefined;

    // Normalize Ch1 dates ("霜月（深秋）" -> exact date), global revised terms, and strip parentheticals/【】 from dialogue text
    let text = raw.text;
    let title = raw.title;
    if (typeof text === 'string') {
      text = normalizeStoryTerms(
        text.replace(/霜月（深秋）/g, '11 月 15 日（深秋）').replace(/霜月/g, '11 月')
      );
      if (raw.type === 'dialogue') {
        text = sanitizeDialogueText(text);
      }
    }
    if (typeof title === 'string') {
      title = normalizeStoryTerms(
        title.replace(/霜月（深秋）/g, '11 月 15 日（深秋）').replace(/霜月/g, '11 月')
      );
    }

    const isPrologueEarlyBadEnd = raw.id === 'p3_short_end_01' || raw.endingId === 'SHORT_END_01';
    const isChapterClear =
      raw.endingId === 'PROLOGUE_CLEAR' ||
      raw.endingId === 'CHAPTER_01_CLEAR' ||
      raw.endingId === 'CHAPTER_02_CLEAR';
    const resolvedEndingCategory: StoryNode['endingCategory'] =
      raw.type !== 'ending'
        ? undefined
        : isPrologueEarlyBadEnd
        ? 'early_bad_end'
        : raw.endingCategory
        ? raw.endingCategory
        : isChapterClear
        ? 'chapter_clear'
        : 'mid_branch';

    const resolvedEndingId = isPrologueEarlyBadEnd ? 'BAD_END_00' : raw.endingId;
    const resolvedTitle = isPrologueEarlyBadEnd ? 'BAD END 00：换皮的火海' : title;
    const resolvedUnlocks = isPrologueEarlyBadEnd
      ? ['结局图鉴已点亮：BAD_END_00《换皮的火海》']
      : raw.unlocks;

    // In Prologue, clear the burning-throne era header upon completing the watch rewind into 7 years earlier (PROLOGUE_02)
    const prologueSection2Reset: StoryEffects | undefined =
      chapterId === 'PROLOGUE' && (raw.id === 'p2_001' || raw.id === 'p2_001b')
        ? {
            advanceTimeline: {
              customHeader: '',
              year: 1,
              month: 11,
              day: 14,
              seasonLabel: '深秋雨夜',
              time_of_day: '雨夜',
            },
          }
        : undefined;

    map[raw.id] = {
      id: raw.id,
      chapterId,
      section: raw.section,
      type: raw.type,
      bg: raw.bg || lastBg,
      bgm: raw.bgm,
      se: raw.se,
      effect: raw.effect || raw.fx,
      vfx: typeof raw.vfx === 'string' ? raw.vfx : undefined,
      vfxGlitch:
        raw.vfxGlitch === 'light' || raw.vfxGlitch === 'medium' || raw.vfxGlitch === 'heavy'
          ? raw.vfxGlitch
          : undefined,
      theme: raw.theme || raw.uiTheme,
      speaker: raw.speaker,
      speakerId: typeof raw.speakerId === 'string' ? raw.speakerId : undefined,
      sprites: Array.isArray(raw.sprites) ? raw.sprites : undefined,
      text,
      title: resolvedTitle,
      subtitle: raw.subtitle,
      paragraphs: raw.paragraphs,
      next: raw.next,
      choices,
      prompt: raw.prompt,
      battleId: raw.battleId,
      sandboxTurnId: raw.sandboxTurnId,
      condition: raw.condition,
      trueNext: raw.trueNext,
      falseNext: raw.falseNext,
      cgId: raw.cg || raw.cgId || undefined,
      hideSprites: Boolean(raw.hideSprites),
      silentEffects: prologueSection2Reset,
      recruitHeroine: raw.recruitHeroine,
      addFrontline: raw.addFrontline,
      addSupport: raw.addSupport,
      addClues: raw.addClues,
      advanceTurn: raw.advanceTurn,
      endingId: resolvedEndingId,
      endingCategory: resolvedEndingCategory,
      rewindTargetNodeId: isPrologueEarlyBadEnd ? 'p3_four_choice' : raw.rewindTargetNodeId,
      unlocks: resolvedUnlocks,
      // Strict NG+ policy: ONLY final_chapter endings auto-unlock ng_plus_active
      unlockNgPlus: resolvedEndingCategory === 'final_chapter',
    };
  }
  return map;
}

// Compile all 4 playable chapter scripts once at module load
export const PROLOGUE_GRAPH = normalizeStructuredNodes(prologueRaw.nodes as any[], 'PROLOGUE');
export const CHAPTER1_GRAPH = normalizeStructuredNodes(ch1Raw.nodes as any[], 'CHAPTER_01');
export const CHAPTER2_GRAPH = compileChapter2Script(ch2Raw.nodes as any[]);
export const EXPEDITION_Y2_Y3_GRAPH = compileExpeditionChapter();

export function getBundledChapterFallback(
  fallbackId: 'PROLOGUE' | 'CHAPTER_01' | 'CHAPTER_02' | 'EXPEDITION_Y2_Y3'
): { nodes: Record<string, StoryNode>; entryNode: string } {
  if (fallbackId === 'PROLOGUE') return { nodes: PROLOGUE_GRAPH, entryNode: 'p1_001' };
  if (fallbackId === 'CHAPTER_01') return { nodes: CHAPTER1_GRAPH, entryNode: 'c1_s1_001' };
  if (fallbackId === 'CHAPTER_02') return { nodes: CHAPTER2_GRAPH, entryNode: 'c2_n0001' };
  return { nodes: EXPEDITION_Y2_Y3_GRAPH, entryNode: 'exp01_intro' };
}

export function getChapterGraph(chapterId: ChapterId): Record<string, StoryNode> {
  const cached = getCachedStoryScript(chapterId);
  if (cached && Object.keys(cached.nodes).length > 0) {
    return cached.nodes;
  }
  if (chapterId === 'PROLOGUE') return PROLOGUE_GRAPH;
  if (chapterId === 'CHAPTER_01') return CHAPTER1_GRAPH;
  if (chapterId === 'CHAPTER_02') return CHAPTER2_GRAPH;
  if (chapterId === 'EXPEDITION_Y2_Y3') return EXPEDITION_Y2_Y3_GRAPH;
  return {};
}

export function getStoryNode(chapterId: ChapterId, nodeId: string): StoryNode | null {
  return getChapterGraph(chapterId)[nodeId] || null;
}

export const PROLOGUE_FALL_OF_CAPITAL_HEADER = '王历 742 年 · 霜月 · 王城陷落之夜';

export function formatExactDate(t: TimelineState): string {
  if (t.customHeader) return t.customHeader;
  return `第 ${t.year} 年 · ${t.month} 月 ${t.day} 日`;
}

export function formatHudTimestamp(t: TimelineState, currentNode?: Pick<StoryNode, 'section'> | null): string {
  if (currentNode?.section === 'PROLOGUE_01') {
    return PROLOGUE_FALL_OF_CAPITAL_HEADER;
  }
  if (t.customHeader) {
    return t.customHeader;
  }
  return `${formatExactDate(t)} · ${t.time_of_day}`;
}

export function createDefaultMetaState(): MetaState {
  return {
    loop_count: 1,
    ng_plus_active: false,
    awakening_floor: 0,
    inherited_clues: [],
    endings_unlocked: [],
    gallery_unlocked: [],
    cleared_dungeons: [],
    seen_scenes: [],
  };
}

export function createInitialRunState(chapterId: ChapterId, meta: MetaState): RunState {
  const isPostCh1 = chapterId === 'CHAPTER_02' || chapterId === 'EXPEDITION_Y2_Y3';
  const isPostCh2 = chapterId === 'EXPEDITION_Y2_Y3';
  const baseHeroines: RunState['heroines'] = {
    milia: { id: 'milia', affection: isPostCh2 ? 40 : 15, trust: isPostCh2 ? 45 : 15, recruited: chapterId !== 'PROLOGUE' },
    fidelia: { id: 'fidelia', affection: isPostCh2 ? 40 : isPostCh1 ? 25 : 10, trust: isPostCh2 ? 45 : isPostCh1 ? 30 : 10, recruited: chapterId !== 'PROLOGUE' },
    karen: { id: 'karen', affection: isPostCh2 ? 38 : isPostCh1 ? 25 : 5, trust: isPostCh2 ? 40 : isPostCh1 ? 25 : 5, recruited: isPostCh1 },
    felis: { id: 'felis', affection: isPostCh2 ? 35 : isPostCh1 ? 20 : 5, trust: isPostCh2 ? 35 : isPostCh1 ? 20 : 5, recruited: isPostCh1 },
    anima: { id: 'anima', affection: isPostCh2 ? 32 : isPostCh1 ? 20 : 5, trust: isPostCh2 ? 30 : isPostCh1 ? 15 : 5, recruited: isPostCh1 },
    ivresse: { id: 'ivresse', affection: isPostCh2 ? 25 : 10, trust: isPostCh2 ? 25 : 10, recruited: isPostCh2 },
    aurelia: { id: 'aurelia', affection: isPostCh2 ? 32 : 5, trust: isPostCh2 ? 36 : 5, recruited: isPostCh2 },
    ticta: { id: 'ticta', affection: isPostCh2 ? 28 : 5, trust: isPostCh2 ? 30 : 5, recruited: isPostCh2 },
    elena: { id: 'elena', affection: isPostCh2 ? 25 : 5, trust: isPostCh2 ? 25 : 5, recruited: isPostCh2 },
    claire: { id: 'claire', affection: isPostCh2 ? 22 : 5, trust: isPostCh2 ? 22 : 5, recruited: isPostCh2 },
  };

  if (chapterId === 'PROLOGUE') {
    return {
      chapterId: 'PROLOGUE',
      currentNodeId: 'p1_001',
      uiTheme: 'royal_illusion',
      flags: { ng_plus_active: meta.ng_plus_active },
      storyFlags: [],
      timeline: {
        year: 1,
        month: 11,
        day: 14,
        seasonLabel: '深秋雨夜',
        turn: 0,
        time_of_day: '雨夜',
        ap: 0,
        max_ap: 2,
        customHeader: PROLOGUE_FALL_OF_CAPITAL_HEADER,
      },
      macro: {
        funds: 40,
        royal_alert: 10,
        slum_morale: 30,
        merits: 0,
        district_intel: {
          slums: 10,
          black_market: 0,
          merchant: 0,
          old_nobles: 0,
          cathedral: 0,
          royal_palace: 0,
        },
        unlocked_districts: ['slums'],
      },
      protagonist: {
        soul_wear: 0,
        corruption: 0,
        awakening: meta.awakening_floor,
        loyal_tendency: 50,
      },
      progression: {
        level: 1,
        exp: 0,
        nextLevelExp: expRequiredForNextLevel(1),
      },
      party: {
        frontline: ['reven'],
        support: [],
        bench: [],
      },
      heroines: baseHeroines,
      skillModules: { reven: 'A', fidelia: 'A', karen: 'A' },
      equipment: {
        reven: { weaponId: 'wpn_reven_blade', weaponLevel: 1, accessoryId: 'acc_red_cloak_clasp' },
        fidelia: { weaponId: 'wpn_fidelia_lance', weaponLevel: 1, accessoryId: 'acc_silver_oath_seal' },
        karen: { weaponId: 'wpn_karen_greatsword', weaponLevel: 1, accessoryId: null },
      },
      ownedAccessories: ['acc_red_cloak_clasp', 'acc_silver_oath_seal'],
      clues: [...meta.inherited_clues],
      inventory: {
        item_herb_pack: 2,
        item_hot_pie: 1,
      },
      visitedSpots: [],
      assignmentsUnlocked: false,
      activeAssignments: [],
      patrolCompletedTurns: [],
    };
  }

  if (chapterId === 'CHAPTER_01') {
    return {
      chapterId: 'CHAPTER_01',
      currentNodeId: 'c1_s1_001',
      uiTheme: 'royal_illusion',
      flags: { ng_plus_active: meta.ng_plus_active },
      storyFlags: [],
      timeline: {
        year: 1,
        month: 11,
        day: 15,
        seasonLabel: '深秋',
        turn: 1,
        time_of_day: '清晨',
        ap: 2,
        max_ap: 2,
      },
      macro: {
        funds: 75,
        royal_alert: 15,
        slum_morale: 35,
        merits: 0,
        district_intel: {
          slums: 15,
          black_market: 10,
          merchant: 0,
          old_nobles: 0,
          cathedral: 0,
          royal_palace: 0,
        },
        unlocked_districts: ['slums', 'black_market'],
      },
      protagonist: {
        soul_wear: 0,
        corruption: 0,
        awakening: Math.max(5, meta.awakening_floor),
        loyal_tendency: 45,
      },
      progression: {
        level: 2,
        exp: 0,
        nextLevelExp: expRequiredForNextLevel(2),
      },
      party: {
        frontline: ['reven', 'fidelia'],
        support: ['milia'],
        bench: [],
      },
      heroines: baseHeroines,
      skillModules: { reven: 'A', fidelia: 'A', karen: 'A' },
      equipment: {
        reven: { weaponId: 'wpn_reven_blade', weaponLevel: 1, accessoryId: 'acc_red_cloak_clasp' },
        fidelia: { weaponId: 'wpn_fidelia_lance', weaponLevel: 1, accessoryId: 'acc_silver_oath_seal' },
        karen: { weaponId: 'wpn_karen_greatsword', weaponLevel: 1, accessoryId: null },
      },
      ownedAccessories: ['acc_red_cloak_clasp', 'acc_silver_oath_seal'],
      clues: [...new Set([...meta.inherited_clues, '赤金特派密令（艾尔登王室）'])],
      inventory: {
        item_herb_pack: 2,
        item_smoke_bomb: 1,
      },
      visitedSpots: [],
      assignmentsUnlocked: false,
      activeAssignments: [],
      patrolCompletedTurns: [],
    };
  }

  if (chapterId === 'EXPEDITION_Y2_Y3') {
    return {
      chapterId: 'EXPEDITION_Y2_Y3',
      currentNodeId: 'exp01_intro',
      uiTheme: 'royal_illusion',
      flags: { ng_plus_active: meta.ng_plus_active },
      storyFlags: ['ch1_completed', 'ch2_completed'],
      timeline: {
        year: 2,
        month: 3,
        day: 19,
        seasonLabel: '初春',
        turn: 1,
        time_of_day: '清晨',
        ap: 0,
        max_ap: 2,
      },
      macro: {
        funds: 360,
        royal_alert: 30,
        slum_morale: 72,
        merits: 0,
        district_intel: {
          slums: 85,
          black_market: 80,
          merchant: 75,
          old_nobles: 65,
          cathedral: 15,
          royal_palace: 10,
        },
        unlocked_districts: ['slums', 'black_market', 'merchant', 'old_nobles'],
      },
      protagonist: {
        soul_wear: 0,
        corruption: 0,
        awakening: Math.max(30, meta.awakening_floor),
        loyal_tendency: 25,
      },
      progression: {
        level: 10,
        exp: 0,
        nextLevelExp: expRequiredForNextLevel(10),
      },
      party: {
        frontline: ['reven', 'fidelia', 'karen'],
        support: ['milia', 'felis', 'aurelia'],
        bench: ['anima', 'ticta'],
      },
      heroines: baseHeroines,
      skillModules: { reven: 'A', fidelia: 'A', karen: 'A' },
      equipment: {
        reven: { weaponId: 'wpn_reven_blade', weaponLevel: 3, accessoryId: 'acc_ember_whetstone' },
        fidelia: { weaponId: 'wpn_fidelia_lance', weaponLevel: 3, accessoryId: 'acc_silver_oath_seal' },
        karen: { weaponId: 'wpn_karen_greatsword', weaponLevel: 3, accessoryId: 'acc_blackmarket_compass' },
      },
      ownedAccessories: [
        'acc_red_cloak_clasp',
        'acc_silver_oath_seal',
        'acc_blackmarket_compass',
        'acc_ember_whetstone',
      ],
      clues: [
        ...new Set([
          ...meta.inherited_clues,
          '马库斯商会真品蜡印运单',
          '黑牙帮疑似持有王室红蜡印',
          '镀金圣盾剥落铁片与北仓虚报粮册',
        ]),
      ],
      inventory: {
        item_herb_pack: 4,
        item_hot_pie: 3,
        item_smoke_bomb: 3,
        item_crimson_tonic: 2,
        item_absinthe_elixir: 2,
        item_shock_grenade: 2,
      },
      visitedSpots: [],
      assignmentsUnlocked: true,
      activeAssignments: [],
      patrolCompletedTurns: [],
      permanentPartyGrowth: {},
      skillUpgrades: [],
      viewedTheaters: [],
    };
  }

  if (chapterId === 'CHAPTER_02') {
    return {
      chapterId: 'CHAPTER_02',
      currentNodeId: 'c2_n0001',
      uiTheme: 'royal_illusion',
      flags: { ng_plus_active: meta.ng_plus_active },
      storyFlags: ['ch1_completed'],
      timeline: {
        year: 2,
        month: 1,
        day: 12,
        seasonLabel: '严冬',
        turn: 1,
        time_of_day: '清晨',
        ap: 2,
        max_ap: 2,
      },
      macro: {
        funds: 140,
        royal_alert: 25,
        slum_morale: 55,
        merits: 0,
        district_intel: {
          slums: 70,
          black_market: 65,
          merchant: 15,
          old_nobles: 10,
          cathedral: 0,
          royal_palace: 0,
        },
        unlocked_districts: ['slums', 'black_market', 'merchant', 'old_nobles'],
      },
      protagonist: {
        soul_wear: 0,
        corruption: 0,
        awakening: Math.max(20, meta.awakening_floor),
        loyal_tendency: 35,
      },
      progression: {
        level: 7,
        exp: 0,
        nextLevelExp: expRequiredForNextLevel(7),
      },
      party: {
        frontline: ['reven', 'fidelia', 'karen'],
        support: ['milia', 'felis', 'anima'],
        bench: [],
      },
      heroines: baseHeroines,
      skillModules: { reven: 'A', fidelia: 'A', karen: 'A' },
      equipment: {
        reven: { weaponId: 'wpn_reven_blade', weaponLevel: 2, accessoryId: 'acc_ember_whetstone' },
        fidelia: { weaponId: 'wpn_fidelia_lance', weaponLevel: 2, accessoryId: 'acc_silver_oath_seal' },
        karen: { weaponId: 'wpn_karen_greatsword', weaponLevel: 2, accessoryId: 'acc_blackmarket_compass' },
      },
      ownedAccessories: ['acc_red_cloak_clasp', 'acc_silver_oath_seal', 'acc_blackmarket_compass', 'acc_ember_whetstone'],
      clues: [...new Set([...meta.inherited_clues, '马库斯商会真品蜡印运单', '黑牙帮疑似持有王室红蜡印'])],
      inventory: {
        item_herb_pack: 3,
        item_hot_pie: 2,
        item_smoke_bomb: 2,
        item_crimson_tonic: 1,
        item_absinthe_elixir: 1,
      },
      visitedSpots: [],
      assignmentsUnlocked: true,
      activeAssignments: [],
      patrolCompletedTurns: [],
    };
  }

  // Generic dynamic v2.0 chapter / expedition / affection theater / mid-branch initial state
  const cached = getCachedStoryScript(chapterId);
  const regEntry = getStoryRegistryEntry(chapterId);
  const isLateAct =
    chapterId.startsWith('CHAPTER_05') ||
    chapterId.startsWith('CHAPTER_06') ||
    chapterId.startsWith('CHAOS_') ||
    chapterId === 'EXPEDITION_Y5';
  const isChaos = chapterId === 'CHAPTER_05B' || chapterId === 'CHAPTER_06B' || chapterId.startsWith('CHAOS_');
  const year =
    chapterId === 'CHAPTER_03' || chapterId === 'EXPEDITION_Y4'
      ? 4
      : chapterId === 'CHAPTER_04'
      ? 4
      : isLateAct
      ? 5
      : 3;

  return {
    chapterId,
    currentNodeId: cached?.entryNode || '',
    uiTheme: isChaos ? 'chaos_tyrant' : 'royal_illusion',
    flags: {
      ng_plus_active: meta.ng_plus_active,
      milia_adult_awakened: isLateAct,
    },
    storyFlags: ['ch1_completed', 'ch2_completed'],
    timeline: {
      year,
      month: chapterId === 'CHAPTER_04' ? 12 : 4,
      day: 10,
      seasonLabel: chapterId === 'CHAPTER_04' ? '深冬' : '流年',
      turn: 1,
      time_of_day: '黄昏',
      ap: 2,
      max_ap: 2,
      customHeader: regEntry?.eraLabel || undefined,
    },
    macro: {
      funds: 520,
      royal_alert: isLateAct ? 65 : 38,
      slum_morale: 78,
      merits: 0,
      district_intel: {
        slums: 90,
        black_market: 85,
        merchant: 80,
        old_nobles: 75,
        cathedral: isLateAct ? 70 : 35,
        royal_palace: isLateAct ? 60 : 20,
      },
      unlocked_districts: ['slums', 'black_market', 'merchant', 'old_nobles', 'cathedral', 'royal_palace'],
    },
    protagonist: {
      soul_wear: isLateAct ? 24 : 8,
      corruption: isChaos ? 60 : 0,
      awakening: Math.max(isLateAct ? 65 : 40, meta.awakening_floor),
      loyal_tendency: 20,
    },
    progression: {
      level: isLateAct ? 18 : 12,
      exp: 0,
      nextLevelExp: expRequiredForNextLevel(isLateAct ? 18 : 12),
    },
    party: {
      frontline: ['reven', 'fidelia', 'karen'],
      support: ['milia', 'felis', 'aurelia'],
      bench: ['anima', 'ticta'],
    },
    heroines: Object.fromEntries(
      Object.entries(baseHeroines).map(([k, v]) => [
        k,
        { ...v, affection: Math.max(v.affection, 60), trust: Math.max(v.trust, 60), recruited: true },
      ])
    ),
    skillModules: { reven: 'A', fidelia: 'A', karen: 'A' },
    equipment: {
      reven: { weaponId: 'wpn_reven_blade', weaponLevel: 4, accessoryId: 'acc_ember_whetstone' },
      fidelia: { weaponId: 'wpn_fidelia_lance', weaponLevel: 4, accessoryId: 'acc_silver_oath_seal' },
      karen: { weaponId: 'wpn_karen_greatsword', weaponLevel: 4, accessoryId: 'acc_blackmarket_compass' },
    },
    ownedAccessories: [
      'acc_red_cloak_clasp',
      'acc_silver_oath_seal',
      'acc_blackmarket_compass',
      'acc_ember_whetstone',
    ],
    clues: [...new Set([...meta.inherited_clues])],
    inventory: {
      item_herb_pack: 5,
      item_hot_pie: 3,
      item_smoke_bomb: 3,
      item_crimson_tonic: 3,
      item_absinthe_elixir: 3,
      item_shock_grenade: 3,
    },
    visitedSpots: [],
    assignmentsUnlocked: true,
    activeAssignments: [],
    patrolCompletedTurns: [],
    permanentPartyGrowth: {},
    skillUpgrades: [],
    viewedTheaters: [],
  };
}

/**
 * Pure state transition applier for StoryEffects.
 */
export function applyStoryEffects(state: RunState, effects?: StoryEffects): RunState {
  if (!effects) return state;
  const next: RunState = {
    ...state,
    flags: { ...state.flags },
    storyFlags: [...state.storyFlags],
    timeline: { ...state.timeline },
    macro: {
      ...state.macro,
      district_intel: { ...state.macro.district_intel },
      unlocked_districts: [...state.macro.unlocked_districts],
    },
    protagonist: { ...state.protagonist },
    party: {
      frontline: [...state.party.frontline],
      support: [...state.party.support],
      bench: [...state.party.bench],
    },
    heroines: { ...state.heroines },
    clues: [...state.clues],
    inventory: { ...state.inventory },
  };

  if (effects.flags) {
    Object.assign(next.flags, effects.flags);
    if (effects.flags.assignments_unlocked) next.assignmentsUnlocked = true;
  }
  if (effects.storyFlagsAdd) {
    for (const f of effects.storyFlagsAdd) {
      if (!next.storyFlags.includes(f)) next.storyFlags.push(f);
    }
  }
  if (effects.addClues) {
    for (const c of effects.addClues) {
      if (!next.clues.includes(c)) next.clues.push(c);
    }
  }
  if (effects.addInventory) {
    for (const [id, qty] of Object.entries(effects.addInventory)) {
      next.inventory[id] = (next.inventory[id] || 0) + qty;
    }
  }
  if (effects.consumeInventory) {
    for (const [id, qty] of Object.entries(effects.consumeInventory)) {
      next.inventory[id] = Math.max(0, (next.inventory[id] || 0) - qty);
    }
  }
  if (effects.macro) {
    if (effects.macro.funds) next.macro.funds = Math.max(0, next.macro.funds + effects.macro.funds);
    if (effects.macro.royal_alert) {
      next.macro.royal_alert = Math.max(0, Math.min(100, next.macro.royal_alert + effects.macro.royal_alert));
    }
    if (effects.macro.slum_morale) {
      next.macro.slum_morale = Math.max(0, Math.min(100, next.macro.slum_morale + effects.macro.slum_morale));
    }
    if (effects.macro.merits) {
      next.macro.merits = Math.max(0, next.macro.merits + effects.macro.merits);
    }
  }
  if (effects.district_intel) {
    for (const [dist, delta] of Object.entries(effects.district_intel)) {
      next.macro.district_intel[dist] = Math.max(0, Math.min(100, (next.macro.district_intel[dist] || 0) + delta));
    }
  }
  if (effects.unlockDistricts) {
    for (const d of effects.unlockDistricts) {
      if (!next.macro.unlocked_districts.includes(d)) next.macro.unlocked_districts.push(d);
    }
  }
  if (effects.protagonist) {
    if (effects.protagonist.soul_wear) {
      next.protagonist.soul_wear = Math.max(0, Math.min(100, next.protagonist.soul_wear + effects.protagonist.soul_wear));
    }
    if (effects.protagonist.corruption) {
      next.protagonist.corruption = Math.max(0, Math.min(100, next.protagonist.corruption + effects.protagonist.corruption));
    }
    if (effects.protagonist.awakening) {
      next.protagonist.awakening = Math.max(0, Math.min(100, next.protagonist.awakening + effects.protagonist.awakening));
    }
    if (effects.protagonist.loyal_tendency) {
      next.protagonist.loyal_tendency = Math.max(
        0,
        Math.min(100, next.protagonist.loyal_tendency + effects.protagonist.loyal_tendency)
      );
    }
  }
  if (effects.affection) {
    for (const [heroId, delta] of Object.entries(effects.affection)) {
      const cur = next.heroines[heroId] || { id: heroId, affection: 0, trust: 0, recruited: false };
      next.heroines[heroId] = { ...cur, affection: Math.max(0, Math.min(100, cur.affection + delta)) };
    }
  }
  if (effects.trust) {
    for (const [heroId, delta] of Object.entries(effects.trust)) {
      const cur = next.heroines[heroId] || { id: heroId, affection: 0, trust: 0, recruited: false };
      next.heroines[heroId] = { ...cur, trust: Math.max(0, Math.min(100, cur.trust + delta)) };
    }
  }
  if (effects.recruitHeroine) {
    const h = next.heroines[effects.recruitHeroine] || {
      id: effects.recruitHeroine,
      affection: 10,
      trust: 10,
      recruited: true,
    };
    next.heroines[effects.recruitHeroine] = { ...h, recruited: true };
  }
  if (effects.addFrontline && !next.party.frontline.includes(effects.addFrontline)) {
    if (next.party.frontline.length < 3) {
      next.party.frontline.push(effects.addFrontline);
    } else if (!next.party.bench.includes(effects.addFrontline)) {
      next.party.bench.push(effects.addFrontline);
    }
  }
  if (effects.addSupport) {
    const sid = effects.addSupport;
    if (sid === 'aurelia') {
      // Chapter 2 Victor BOSS default support trio: Milia, Felis, Aurelia (strictly max 3 slots; displaced cards like Anima stay unlocked in bench for pre-battle swap)
      const prevSupports = [...next.party.support];
      const desired = ['milia', 'felis', 'aurelia'].filter(
        (id) => id === 'aurelia' || prevSupports.includes(id) || Boolean(next.heroines[id]?.recruited)
      );
      for (const oldId of prevSupports) {
        if (!desired.includes(oldId) && !next.party.bench.includes(oldId)) {
          next.party.bench.push(oldId);
        }
      }
      next.party.support = desired.slice(0, 3);
      next.party.bench = next.party.bench.filter((id) => !next.party.support.includes(id));
    } else if (!next.party.support.includes(sid)) {
      if (next.party.support.length < 3) {
        next.party.support.push(sid);
        next.party.bench = next.party.bench.filter((id) => id !== sid);
      } else if (!next.party.bench.includes(sid)) {
        next.party.bench.push(sid);
      }
    }
  }
  if (effects.advanceTimeline) {
    next.timeline = { ...next.timeline, ...effects.advanceTimeline };
  }
  if (effects.permanentPartyGrowth) {
    next.permanentPartyGrowth = mergePermanentPartyGrowth(
      next.permanentPartyGrowth,
      effects.permanentPartyGrowth
    );
  }
  if (effects.skillUpgradesAdd && effects.skillUpgradesAdd.length > 0) {
    next.skillUpgrades = [...new Set([...(next.skillUpgrades || []), ...effects.skillUpgradesAdd])];
  }

  return next;
}

export const MAX_SUPPORT_SLOTS = 3;

/**
 * Validate whether an ally can be assigned to a given strategic assignment slot.
 * Rules:
 * - Child Milia (`milia`) may ONLY perform hidden safehouse/slum interior logistics (`allowChildMilia === true`).
 * - Two slots cannot execute the same regional task simultaneously.
 * - One ally cannot occupy two slots at once.
 */
export function canAssignAllyToTask(
  allyId: string,
  taskId: string,
  activeAssignments: ActiveAssignment[],
  slotIndex: number
): { allowed: boolean; reason?: string } {
  const task = ASSIGNMENT_TASKS.find((t) => t.id === taskId);
  if (!task) {
    return { allowed: false, reason: '未找到对应的委任任务' };
  }
  if (allyId === 'milia' && !task.allowChildMilia) {
    return {
      allowed: false,
      reason: '幼年米蕾不可参与抛头露面的区域外勤，仅可负责安全屋隐蔽后勤',
    };
  }
  const otherSlots = activeAssignments.filter((a) => a.slotIndex !== slotIndex);
  if (otherSlots.some((a) => a.taskId === taskId)) {
    return { allowed: false, reason: '该区域委任已在另一槽位执行，不可重复派驻' };
  }
  if (otherSlots.some((a) => a.assigneeId === allyId)) {
    return { allowed: false, reason: '该同伴已在另一槽位执行委任' };
  }
  return { allowed: true };
}

/**
 * Automatically settle active strategic assignments when a sandbox turn concludes
 * (AP exhausted or player advances to the next story phase).
 */
export function settleActiveAssignments(state: RunState): { nextState: RunState; summary: string | null } {
  if (!state.activeAssignments.length) {
    return { nextState: state, summary: null };
  }

  let next = state;
  let totalSilver = 0;
  let totalMorale = 0;
  let intelCount = 0;
  let itemCount = 0;

  for (const a of state.activeAssignments) {
    totalSilver += a.rewardSilver;
    totalMorale += a.rewardMorale || 0;
    if (a.rewardIntelDistrict && (a.rewardIntelAmount || 0) > 0) intelCount += 1;
    if (a.rewardItem) itemCount += 1;

    next = applyStoryEffects(next, {
      macro: { funds: a.rewardSilver, slum_morale: a.rewardMorale || 0 },
      district_intel: a.rewardIntelDistrict
        ? { [a.rewardIntelDistrict]: a.rewardIntelAmount || 0 }
        : undefined,
      addInventory: a.rewardItem ? { [a.rewardItem]: 1 } : undefined,
    });
  }

  next = { ...next, activeAssignments: [] };
  const parts: string[] = [];
  if (totalSilver > 0) parts.push(`+${totalSilver} 银币`);
  if (intelCount > 0) parts.push('辖区情报已汇总');
  if (totalMorale > 0) parts.push(`贫民窟民心 +${totalMorale}`);
  if (itemCount > 0) parts.push(`后勤物资 ×${itemCount} 已入库`);

  return {
    nextState: next,
    summary: `战略委任已随回合推进自动结算：${parts.join('，')}！`,
  };
}

/**
 * Equip or swap an unlocked support ally into one of the 3 active support slots (0..2).
 * Maintains strict 3-slot cap and moves displaced support cards to bench.
 */
export function setSupportSlot(state: RunState, slotIndex: number, supportId: string): RunState {
  if (slotIndex < 0 || slotIndex >= MAX_SUPPORT_SLOTS) return state;
  if (!SUPPORT_CARD_CATALOG[supportId]) return state;

  const isUnlocked =
    Boolean(state.heroines[supportId]?.recruited) ||
    state.party.support.includes(supportId) ||
    state.party.bench.includes(supportId);
  if (!isUnlocked) return state;

  const support = [...state.party.support].slice(0, MAX_SUPPORT_SLOTS);
  const bench = new Set(state.party.bench);

  const existingIdx = support.indexOf(supportId);
  if (existingIdx === slotIndex) return state;

  const displaced = support[slotIndex];
  if (existingIdx !== -1) {
    // Swap positions inside active support lineup
    if (displaced) {
      support[existingIdx] = displaced;
      support[slotIndex] = supportId;
    } else {
      support.splice(existingIdx, 1);
      support.push(supportId);
    }
  } else {
    if (displaced) {
      bench.add(displaced);
      support[slotIndex] = supportId;
    } else if (support.length < MAX_SUPPORT_SLOTS) {
      support.push(supportId);
    } else {
      const last = support[MAX_SUPPORT_SLOTS - 1];
      if (last) bench.add(last);
      support[MAX_SUPPORT_SLOTS - 1] = supportId;
    }
    bench.delete(supportId);
  }

  for (const activeId of support) {
    bench.delete(activeId);
  }

  return {
    ...state,
    party: {
      ...state.party,
      support: support.slice(0, MAX_SUPPORT_SLOTS),
      bench: [...bench],
    },
  };
}

/**
 * Evaluate a condition_branch node against current runState.
 */
export function evaluateConditionBranch(state: RunState, node: StoryNode): string | null {
  if (!node.condition) return node.falseNext || node.next || null;
  let passed = true;
  if (node.condition.hasInventory) {
    const qty = state.inventory[node.condition.hasInventory] || 0;
    const min = node.condition.minCount ?? 1;
    if (qty < min) passed = false;
  }
  if (node.condition.hasFlag) {
    if (!state.flags[node.condition.hasFlag] && !state.storyFlags.includes(node.condition.hasFlag)) {
      passed = false;
    }
  }
  return passed ? node.trueNext || null : node.falseNext || null;
}

/**
 * Subtle diegetic sensory whisper shown briefly after a pre-Ch4 rewind (+8 hidden wear).
 * Never mentions numbers, bars, or mechanics.
 */
export function getSoulWearSensoryWhisper(hiddenWear: number): string {
  if (hiddenWear >= 40) {
    return '胸前的青铜怀表滚烫了一瞬，耳畔掠过一阵尖锐的蜂鸣……视野边缘仿佛闪过极淡的雪白噪点。';
  }
  if (hiddenWear >= 16) {
    return '青铜指针倒转归位。太阳穴掠过一阵极轻的刺痛，像是忘了什么很重要的名字。';
  }
  return '青铜子盘发出几不可闻的咔嗒声，太阳穴掠过一阵极轻的蜂鸣……';
}

export function transitionToNextChapter(currentRun: RunState, nextChapter: ChapterId, meta: MetaState): RunState {
  const fresh = createInitialRunState(nextChapter, meta);
  // Preserve earned progression, silver, equipment, clues, and relations when advancing continuously
  return {
    ...fresh,
    macro: {
      ...fresh.macro,
      funds: Math.max(fresh.macro.funds, currentRun.macro.funds),
      slum_morale: Math.max(fresh.macro.slum_morale, currentRun.macro.slum_morale),
      district_intel: {
        ...fresh.macro.district_intel,
        ...currentRun.macro.district_intel,
      },
    },
    protagonist: {
      ...fresh.protagonist,
      soul_wear: currentRun.protagonist.soul_wear,
      awakening: Math.max(fresh.protagonist.awakening, currentRun.protagonist.awakening),
      corruption: Math.max(fresh.protagonist.corruption, currentRun.protagonist.corruption),
    },
    progression:
      currentRun.progression.level >= fresh.progression.level ? currentRun.progression : fresh.progression,
    equipment: {
      ...fresh.equipment,
      ...currentRun.equipment,
    },
    ownedAccessories: [...new Set([...fresh.ownedAccessories, ...currentRun.ownedAccessories])],
    clues: [...new Set([...fresh.clues, ...currentRun.clues])],
    inventory: {
      ...fresh.inventory,
      ...currentRun.inventory,
    },
    heroines: {
      ...fresh.heroines,
      ...Object.fromEntries(
        Object.entries(currentRun.heroines).map(([k, v]) => [
          k,
          {
            ...fresh.heroines[k],
            ...v,
            recruited: Boolean(fresh.heroines[k]?.recruited || v.recruited),
          },
        ])
      ),
    },
    permanentPartyGrowth: mergePermanentPartyGrowth(
      fresh.permanentPartyGrowth,
      currentRun.permanentPartyGrowth
    ),
    skillUpgrades: [...new Set([...(fresh.skillUpgrades || []), ...(currentRun.skillUpgrades || [])])],
    viewedTheaters: [...new Set([...(fresh.viewedTheaters || []), ...(currentRun.viewedTheaters || [])])],
  };
}

/**
 * Resolve MetaState updates upon reaching an ending node under strict NG+ policy:
 * - early_bad_end (BAD_END_00): records achievement only; NEVER enables ng_plus_active.
 * - chapter_clear: records chapter clear only; NEVER enables ng_plus_active.
 * - mid_branch: records ending; does NOT auto-enable ng_plus_active (UI offers voluntary opt-in).
 * - final_chapter: records ending AND automatically unlocks ng_plus_active = true.
 */
export function resolveEndingMetaUpdate(
  currentMeta: MetaState,
  node: StoryNode
): { meta: MetaState; autoUnlockedNgPlus: boolean; offerVoluntaryNgPlus: boolean } {
  const category = node.endingCategory || 'chapter_clear';
  const nextEndings = node.endingId
    ? [...new Set([...currentMeta.endings_unlocked, node.endingId])]
    : [...currentMeta.endings_unlocked];

  const shouldAutoUnlockNgPlus = category === 'final_chapter';
  const nextMeta: MetaState = {
    ...currentMeta,
    ng_plus_active: currentMeta.ng_plus_active || shouldAutoUnlockNgPlus,
    endings_unlocked: nextEndings,
  };

  return {
    meta: nextMeta,
    autoUnlockedNgPlus: shouldAutoUnlockNgPlus,
    offerVoluntaryNgPlus: category === 'mid_branch',
  };
}

/**
 * Voluntary opt-in to NG+ after completing a mid-game branch ending.
 */
export function enableVoluntaryNgPlus(currentMeta: MetaState): MetaState {
  return {
    ...currentMeta,
    ng_plus_active: true,
  };
}

/**
 * Pure NG1 rewind from Early Bad End (e.g. BAD_END_00 back to p3_four_choice):
 * Restores target node and royal_illusion theme WITHOUT adding soul_wear,
 * WITHOUT setting ng_plus_active, and WITHOUT altering difficulty.
 */
export function rewindFromEarlyBadEnd(currentRun: RunState, targetNodeId: string): RunState {
  return {
    ...currentRun,
    currentNodeId: targetNodeId,
    uiTheme: 'royal_illusion',
  };
}

/**
 * Automatic dialogue pagination fallback:
 * Any dialogue/narration text exceeding `maxChars` (default 78) is split cleanly along
 * Chinese sentence punctuation (。！？……；) so the dialogue box never scrolls or clips.
 */
export function paginateDialogueText(text: string, maxChars = 78): string[] {
  const clean = (text || '').trim();
  if (!clean) return [''];
  if (clean.length <= maxChars) return [clean];

  // Tokenize into sentence chunks preserving trailing Chinese sentence punctuation & closing quotes
  const sentenceRegex = /[^。！？；…]+(?:……|[。！？；]+)?[”」』）)]*/g;
  const rawSentences = (clean.match(sentenceRegex) || [clean])
    .map((s) => s.trim())
    .filter(Boolean);

  // Split any single overly-long sentence at commas/dashes, or hard-wrap as last resort
  const pieces: string[] = [];
  for (const s of rawSentences) {
    if (s.length <= maxChars) {
      pieces.push(s);
    } else {
      const subChunks = (s.match(/[^，、—]+(?:——|[，、])?[”」』）)]*/g) || [s])
        .map((c) => c.trim())
        .filter(Boolean);
      for (const sub of subChunks) {
        if (sub.length <= maxChars) {
          pieces.push(sub);
        } else {
          for (let i = 0; i < sub.length; i += maxChars) {
            pieces.push(sub.slice(i, i + maxChars));
          }
        }
      }
    }
  }

  const pages: string[] = [];
  let current = '';
  for (const piece of pieces) {
    if (!current) {
      current = piece;
    } else if (current.length + piece.length <= maxChars) {
      current += piece;
    } else {
      pages.push(current);
      current = piece;
    }
  }
  if (current) pages.push(current);
  return pages.length > 0 ? pages : [clean];
}
