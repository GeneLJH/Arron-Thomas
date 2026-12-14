import { parseCh2StateDelta } from './chapter2Compiler';
import { extractTitleBanner } from './scriptNormalizer';
import {
  isDirectorInstructionLine,
  normalizeStoryTerms,
  sanitizeChoiceLabel,
} from './storyEngine';
import type { StoryRegistryEntry } from '../config/storyRegistry';
import type {
  ChapterId,
  StoryChoiceOption,
  StoryEffects,
  StoryNode,
  UiTheme,
} from '../types/game';

interface WorkingNode {
  id: string;
  section?: string;
  sceneId?: string;
  resetStageRoster?: boolean;
  type: StoryNode['type'];
  bg?: string;
  bgm?: string;
  se?: string;
  effect?: string;
  vfx?: string;
  vfxGlitch?: 'light' | 'medium' | 'heavy';
  theme?: UiTheme;
  speaker?: string;
  speakerId?: string;
  portraitId?: string;
  expression?: string;
  emotion?: string;
  mood?: string;
  costume?: string;
  sprites?: Array<{ id: string; pos: 'left' | 'right' | 'center' }>;
  text?: string;
  title?: string;
  subtitle?: string;
  bannerOverline?: string;
  bannerTitle?: string;
  paragraphs?: string[];
  next?: string | null;
  nextChapterId?: ChapterId;
  choices?: StoryChoiceOption[];
  prompt?: string;
  battleId?: string;
  sandboxTurnId?: string;
  condition?: StoryNode['condition'];
  trueNext?: string;
  falseNext?: string;
  cgId?: string;
  cgCaption?: string;
  hideSprites?: boolean;
  silentEffects?: StoryEffects;
  endingId?: string;
  endingCategory?: StoryNode['endingCategory'];
  rewindTargetNodeId?: string;
  unlocks?: string[];
  unlockNgPlus?: boolean;
}

const HEROINE_NAME_TO_ID: Array<[string, string]> = [
  ['米蕾', 'milia'],
  ['菲德莉娅', 'fidelia'],
  ['梅莫莉亚', 'memoria'],
  ['菲莉丝', 'felis'],
  ['布兰琪', 'blanche'],
  ['安妮玛', 'anima'],
  ['卡莲', 'karen'],
  ['奥蕾莉亚', 'aurelia'],
  ['努尔', 'noor'],
  ['蒂克塔', 'ticta'],
  ['伊芙蕾丝', 'ivresse'],
  ['埃琳娜', 'elena'],
  ['克莱尔', 'claire'],
  ['索莱尔', 'soleil'],
  ['露娜', 'luna'],
];

const ALL_HEROINE_IDS = HEROINE_NAME_TO_ID.map(([, id]) => id);

function mergeEffects(a?: StoryEffects, b?: StoryEffects): StoryEffects | undefined {
  if (!a && !b) return undefined;
  if (!a) return b;
  if (!b) return a;
  return {
    ...a,
    ...b,
    flags: { ...(a.flags || {}), ...(b.flags || {}) },
    storyFlagsAdd: [...new Set([...(a.storyFlagsAdd || []), ...(b.storyFlagsAdd || [])])],
    addClues: [...new Set([...(a.addClues || []), ...(b.addClues || [])])],
    unlockDistricts: [...new Set([...(a.unlockDistricts || []), ...(b.unlockDistricts || [])])],
    affection: { ...(a.affection || {}), ...(b.affection || {}) },
    trust: { ...(a.trust || {}), ...(b.trust || {}) },
    district_intel: { ...(a.district_intel || {}), ...(b.district_intel || {}) },
    macro: { ...(a.macro || {}), ...(b.macro || {}) },
    protagonist: { ...(a.protagonist || {}), ...(b.protagonist || {}) },
    addInventory: { ...(a.addInventory || {}), ...(b.addInventory || {}) },
    consumeInventory: { ...(a.consumeInventory || {}), ...(b.consumeInventory || {}) },
    advanceTimeline: b.advanceTimeline || a.advanceTimeline,
  };
}

function parseRichEffects(text: string): StoryEffects {
  const base = parseCh2StateDelta(text);
  const affection: Record<string, number> = { ...(base.affection || {}) };
  const trust: Record<string, number> = { ...(base.trust || {}) };
  const flags: Record<string, boolean | number | string> = { ...(base.flags || {}) };
  const protagonist: NonNullable<StoryEffects['protagonist']> = { ...(base.protagonist || {}) };
  const macro: NonNullable<StoryEffects['macro']> = { ...(base.macro || {}) };

  const allAff = text.match(/全员好感(?:度)?\s*([+-]\d+)/);
  if (allAff) {
    const val = parseInt(allAff[1], 10);
    for (const id of ALL_HEROINE_IDS) affection[id] = (affection[id] || 0) + val;
  }
  const allTrust = text.match(/全员信赖(?:度)?\s*([+-]\d+)/);
  if (allTrust) {
    const val = parseInt(allTrust[1], 10);
    for (const id of ALL_HEROINE_IDS) trust[id] = (trust[id] || 0) + val;
  }

  for (const [cn, id] of HEROINE_NAME_TO_ID) {
    const affM = text.match(new RegExp(`${cn}好感(?:度)?\\s*([+-]\\d+)`));
    if (affM) affection[id] = (affection[id] || 0) + parseInt(affM[1], 10);
    const trustM = text.match(new RegExp(`${cn}信赖(?:度)?\\s*([+-]\\d+)`));
    if (trustM) trust[id] = (trust[id] || 0) + parseInt(trustM[1], 10);
  }

  const awakenCn = text.match(/觉醒(?:值|度)?\s*([+-]\d+)/);
  if (awakenCn && protagonist.awakening === undefined) {
    protagonist.awakening = parseInt(awakenCn[1], 10);
  }
  const loyalCn = text.match(/(?:王室忠诚|愚忠倾向)\s*(?:loyal_tendency\s*)?([+-]\d+)/);
  if (loyalCn && protagonist.loyal_tendency === undefined) {
    protagonist.loyal_tendency = parseInt(loyalCn[1], 10);
  }
  const corruptCn = text.match(/腐化度?\s*(?:corruption\s*)?([+-]\d+)/);
  if (corruptCn && protagonist.corruption === undefined) {
    protagonist.corruption = parseInt(corruptCn[1], 10);
  }
  const moraleCn = text.match(/底层民心\s*(?:slum_morale\s*)?([+-]\d+)/);
  if (moraleCn && macro.slum_morale === undefined) {
    macro.slum_morale = parseInt(moraleCn[1], 10);
  }

  for (const m of text.matchAll(/\b(flag_[a-z0-9_]+)\s*=\s*(True|true|False|false)/g)) {
    flags[m[1]] = m[2].toLowerCase() === 'true';
  }

  const out: StoryEffects = { ...base };
  if (Object.keys(affection).length) out.affection = affection;
  if (Object.keys(trust).length) out.trust = trust;
  if (Object.keys(flags).length) out.flags = flags;
  if (Object.keys(protagonist).length) out.protagonist = protagonist;
  if (Object.keys(macro).length) out.macro = macro;
  return out;
}

function extractSpritesFromLine(text: string): Array<{ id: string; pos: 'left' | 'right' | 'center' }> | undefined {
  if (!/^【立绘】/.test(text)) return undefined;
  const slots: Array<{ id: string; pos: 'left' | 'right' | 'center' }> = [];
  for (const m of text.matchAll(/(左|中|右)[：:]\s*([A-Z0-9_]+)/g)) {
    const pos = m[1] === '左' ? 'left' : m[1] === '右' ? 'right' : 'center';
    slots.push({ id: m[2], pos });
  }
  return slots.length > 0 ? slots : undefined;
}

function extractBgToken(text: string): string | undefined {
  const m = text.match(/\b(BG-\d+b?(?:_[A-Za-z0-9_.-]+)?)\b/i);
  return m ? m[1] : undefined;
}

function extractCgCue(text: string): { action: 'enter' | 'exit' | 'ignore'; cgId?: string } | null {
  if (/^【CG退出】/.test(text) || /^【CG切换】切回/i.test(text)) {
    return { action: 'exit' };
  }
  if (/切入\s*CG-E01/i.test(text) || /^【CG切入】.*CG-E01/i.test(text)) {
    return { action: 'enter', cgId: 'CG-E01' };
  }
  if (/^【CG切入】|^【CG差分切换】/.test(text)) {
    if (/CG-M01\b/i.test(text)) {
      return { action: 'ignore' };
    }
    if (/CG-M03\b/i.test(text)) {
      return { action: 'enter', cgId: 'CG-M03_FILTER' };
    }
    if (/CG-M04\b/i.test(text)) {
      if (/差分\s*3|暗红警告/.test(text)) return { action: 'enter', cgId: 'CG-P02c' };
      if (/差分\s*2|抬头怔住/.test(text)) return { action: 'enter', cgId: 'CG-P02b' };
      return { action: 'enter', cgId: 'CG-P02a' };
    }
    const m = text.match(/\b(CG-[A-Z0-9-]+)\b/i);
    if (m) return { action: 'enter', cgId: m[1].toUpperCase() };
  }
  return null;
}

function isMainlineSkippableText(text: string, nodeType: string): boolean {
  const t = text.trim();
  if (!t) return true;
  if (nodeType === 'subtitle') return true;
  if (isDirectorInstructionLine(t)) return true;

  // Chapter headers / meta / section closers / formulas / notes
  if (/^《绯红刻痕[^》]*》/.test(t)) return true;
  if (/^第[一二三四五六七八九十\d]+[章幕节]\s*[·・]/.test(t) && t.length <= 72) return true;
  if (/^(?:序章|第[一二三四五六终]+章[^：:]{0,20})完结?$/.test(t)) return true;
  if (
    /^【(?:全章|Scene\s+[0-9-]+|序章|第[一二三四五六]+章|RPG\s*互动分支|小剧场选项|命运决策|分支选择|分支\s*[A-Z0-9-]+|分支合流|若选择|小剧场\s+[A-Z0-9-]+|系统提示|系统教学弹窗|系统弹窗|多周目时空回环激活|结局结算界面|主线剧情里程碑|跨周目记忆继承|因果闭环彻底锁定|第三章完结|第四章完结|绯红之刻与燃烧王座|终章入轨状态|暗黑分支\s*[AB]\s*收束)/.test(
      t
    )
  ) {
    return true;
  }
  if (/^\[(?:Scene|分支|结局|孤勇|决策节点|菲德莉娅高好感差分)/.test(t)) return true;
  if (/^▶\s*分支/.test(t)) return true;
  if (/^[（(](?:系统记录|系统结算|系统判定|数值结算|跳转至|提示消失|开发备注|一周目|二周目)/.test(t)) {
    return true;
  }
  if (/^>\s*【系统跳转】/.test(t)) return true;
  if (/^\[ERROR\s+0x07\]/.test(t)) return true;
  if (/^选项\s*\d+-[A-Z]\]$/.test(t) || /^选项\s*\d+-[A-Z]\s*结算条目$/.test(t)) return true;
  if (/^(?:affection|trust|awakening|corruption|loyal_tendency|soul_wear|slum_morale|royal_alert|dominance_control)\s*(?:\[|[+-])/.test(t)) {
    return true;
  }
  if (/^(?:轨道一|轨道二)\s*[（(]/.test(t)) return true;
  if (/^(?:触发条件|结局判定项|结局名称|结局性质|画廊收录|跨周目真结局指引|下一阶段)[：:]?$/.test(t)) {
    return true;
  }
  if (/^触发条件[：:]/.test(t)) return true;
  if (/^\*\s*(?:节点编号|对应时间线|调用美术|调用音频|叙事红线|系统节点|核心玩法|核心衔接|状态栏|当前时间|本回合剩余|当前资金|王室警戒度|战略委任|当前已开放|地点\s*[A-C]|玩法说明|完整度|终章衔接|主干完整度|独立终局对齐|规范校验|战利品|获得关键|基础战利品|战斗背景|我方阵型|敌方阵型|画面高亮|教学文案|系统提示|永久解锁|按钮|王室五爪|破局双器|全员战力|下一章入口|分流[一二]|激活单周目|flag_|【|跨文档跳转|接下来|查看\s)/.test(t)) {
    return true;
  }
  if (/^\*\s*(?:米蕾·桑德尔|菲德莉娅·冯·凯特|卡莲·菲尔|菲莉丝·克莱|奥蕾莉亚·多尔|站位|解锁|战术支援卡|全局被动|战略委任专长|历法推进|时间推进)/.test(t)) {
    return true;
  }
  if (/^[1-4]\.\s*(?:章节时间|核心人物|关键里程碑|下一章主线|原内嵌)/.test(t)) return true;
  if (/^——\s*全主线剧本/.test(t)) return true;
  if (/^\*\s*$/.test(t)) return true;
  return false;
}

function cleanBracketOptionLabel(raw: string): string {
  return sanitizeChoiceLabel(
    raw
      .replace(/^\*\s*(?:【选项\s*[A-Za-z0-9-]+】|选项\s*[A-Za-z0-9-]+\s*[：:]?|[A-D]\s*[：:]?)\s*/, '')
      .replace(/^选项\s*[0-9]+-[A-Z]\s*(?:（[^）]*）)?\s*[：:]\s*/, '')
      .replace(/\s*[（(][^）)]*(?:系统暗记|稳健战备|守护担当|真·反叛|Chaos|孤勇守护|推进主线|进入避世|进入愚忠|flag_[a-z0-9_]+|awakening|slum_morale|royal_alert|corruption|dominance_control|affection|trust)[^）)]*[）)]\s*/g, '')
  ).trim();
}

const INLINE_DIALOGUE_SPLIT_RE =
  /^([^\s：:「『（）()【】《》*]{1,12})(?:[（(][^）)]{1,80}[）)])?[：:]\s*([「『“"][\s\S]+)$/;

export function compileMainlineProseGraph(
  rawNodesInput: any[],
  entry: StoryRegistryEntry,
  rawSectionEntryNodes?: Record<string, string>
): {
  nodes: StoryNode[];
  entryNode: string;
  sectionEntryNodes?: Record<string, string>;
} {
  // 0. Pre-pass split trailing 【RPG 互动分支｜...】 from dialogue nodes (e.g. p0_n0050)
  const expandedRaw: any[] = [];
  for (const r of rawNodesInput) {
    if (!r) continue;
    const rawText = typeof r.text === 'string' ? normalizeStoryTerms(r.text) : '';
    const splitMatch = rawText.match(/^([\s\S]+?[」』”"])\s*(【RPG\s*互动分支[｜|][^】]+】)$/);
    if (splitMatch) {
      expandedRaw.push({ ...r, text: splitMatch[1].trim() });
      expandedRaw.push({
        ...r,
        id: `${r.id}_rpg_hdr`,
        type: 'subtitle',
        text: splitMatch[2].trim(),
      });
    } else {
      expandedRaw.push({ ...r, text: rawText });
    }
  }

  // 1. Visual/audio/sprite/CG extraction + Prologue section tagging
  const rawIdxById = new Map<string, number>();
  expandedRaw.forEach((r, idx) => rawIdxById.set(r.id, idx));

  let activeBg = 'BG-05_safehouse_attic.webp';
  let activeBgm: string | undefined;
  let prevRawBg: string | undefined;
  let prevRawBgm: string | undefined;
  let activeCg: string | undefined;
  let activeTheme: UiTheme | undefined;
  let activeSceneId = `${entry.id}_S0`;
  let pendingSprites: Array<{ id: string; pos: 'left' | 'right' | 'center' }> | undefined;
  let pendingResetRoster = false;
  let prologueSection: 'PROLOGUE_01' | 'PROLOGUE_02' | 'PROLOGUE_03' = 'PROLOGUE_01';
  let prologueSection2ResetApplied = false;

  const working: WorkingNode[] = [];
  const skipSet = new Set<number>();

  for (let i = 0; i < expandedRaw.length; i++) {
    const r = expandedRaw[i];
    const t = (r.text || '').trim();

    if (entry.id === 'PROLOGUE') {
      if (r.id === 'p0_n0131' || /第二节[：:]/.test(t)) prologueSection = 'PROLOGUE_02';
      if (r.id === 'p0_n0365' || r.id === 'p0_n0366' || /PROLOGUE_03/.test(t)) prologueSection = 'PROLOGUE_03';
      if (r.id === 'p0_n0474') activeTheme = 'chaos_tyrant';
      if (r.id === 'p0_n0452') activeTheme = 'royal_illusion';
    }

    // Scene boundary detection
    if (/^【Scene\s+([^｜|】]+)/i.test(t)) {
      const m = t.match(/^【Scene\s+([^｜|】]+)/i);
      if (m) activeSceneId = `Scene ${m[1].trim()}`;
      pendingResetRoster = true;
    }

    // BG extraction (explicit directive overrides stale r.bg!)
    if (/^【(?:场景\s*\/?\s*BG|场景切换|CG切换|CG退出)/i.test(t)) {
      const extracted = extractBgToken(t);
      if (extracted) {
        if (extracted !== activeBg) {
          pendingResetRoster = true;
        }
        activeBg = extracted;
      }
    } else if (typeof r.bg === 'string' && r.bg.trim() && r.bg.trim() !== prevRawBg) {
      // Only follow raw r.bg transition when it actually changes AND wasn't stale behind a directive
      if (!prevRawBg || entry.category === 'mainline' && !['PROLOGUE', 'CHAPTER_01', 'CHAPTER_02'].includes(entry.id)) {
        activeBg = r.bg.trim();
      }
    }
    if (typeof r.bg === 'string' && r.bg.trim()) {
      prevRawBg = r.bg.trim();
    }

    // BGM extraction
    if (/^【BGM】/i.test(t)) {
      if (/骤停|彻底静默|STOP/i.test(t)) {
        activeBgm = 'STOP';
      } else {
        const bm = t.match(/\b(BGM-\d+)\b/i);
        if (bm) activeBgm = bm[1].toUpperCase();
      }
    } else if (typeof r.bgm === 'string' && r.bgm.trim() && r.bgm.trim() !== prevRawBgm) {
      if (!['PROLOGUE', 'CHAPTER_01', 'CHAPTER_02'].includes(entry.id)) {
        activeBgm = r.bgm.trim();
      }
    }
    if (typeof r.bgm === 'string' && r.bgm.trim()) {
      prevRawBgm = r.bgm.trim();
    }

    // Sprite directive
    const parsedSprites = extractSpritesFromLine(t);
    if (parsedSprites) {
      pendingSprites = parsedSprites;
    }

    // CG directive
    const cgCue = extractCgCue(t);
    if (cgCue) {
      if (cgCue.action === 'enter' && cgCue.cgId) {
        activeCg = cgCue.cgId;
      } else if (cgCue.action === 'exit') {
        activeCg = undefined;
      }
    } else if (/^【(?:场景\s*\/?\s*BG|场景切换|战斗切换)】/i.test(t) && !/切入\s*CG-/i.test(t)) {
      activeCg = undefined;
    }

    // Check inline dialogue ("Speaker（action）：「text」")
    let speaker: string | undefined =
      typeof r.speaker === 'string' && r.speaker.trim() && r.speaker.trim() !== '旁白'
        ? r.speaker.trim()
        : undefined;
    let text: string = t;
    let nodeType: StoryNode['type'] = r.type || 'narration';

    if (!speaker && text && nodeType === 'narration') {
      const m = text.match(INLINE_DIALOGUE_SPLIT_RE);
      if (m && m[1] !== '旁白' && !/^(时间|场景|光影|氛围|地点|结局|分流)/.test(m[1])) {
        speaker = m[1];
        text = m[2];
        nodeType = 'dialogue';
      }
    }

    const wn: WorkingNode = {
      id: r.id,
      section: entry.id === 'PROLOGUE' ? prologueSection : r.section,
      sceneId: activeSceneId,
      type: nodeType,
      bg: activeBg,
      bgm: activeBgm,
      se: typeof r.se === 'string' ? r.se : undefined,
      theme: activeTheme,
      speaker,
      speakerId: typeof r.speakerId === 'string' ? r.speakerId : undefined,
      sprites: undefined,
      text,
      cgId: activeCg,
      hideSprites: Boolean(activeCg),
      next: null,
    };

    const skippable = isMainlineSkippableText(text, nodeType);
    if (!skippable) {
      if (pendingResetRoster) {
        wn.resetStageRoster = true;
        pendingResetRoster = false;
      }
      if (pendingSprites && !activeCg) {
        wn.sprites = pendingSprites;
        pendingSprites = undefined;
      }
      if (entry.id === 'PROLOGUE' && prologueSection === 'PROLOGUE_02' && !prologueSection2ResetApplied) {
        prologueSection2ResetApplied = true;
        wn.silentEffects = {
          advanceTimeline: {
            customHeader: '',
            year: 1,
            month: 11,
            day: 14,
            seasonLabel: '深秋雨夜',
            time_of_day: '雨夜',
          },
        };
      }
    } else {
      const banner = extractTitleBanner({ type: nodeType, text });
      if (banner && !banner.skipWithoutBanner && (banner.title || banner.overline)) {
        wn.bannerOverline = banner.overline;
        wn.bannerTitle = banner.title;
      }
      skipSet.add(i);
    }

    working.push(wn);
  }

  // Helper to get index in working
  const idxOf = (id: string) => working.findIndex((n) => n.id === id);

  // Set default sequential next links
  for (let i = 0; i < working.length - 1; i++) {
    working[i].next = working[i + 1].id;
  }

  // Extra synthetic nodes to append (endings, sandbox_hub, condition_branch, chapter_end)
  const extraNodes: WorkingNode[] = [];
  const redirectBeforeSkip = new Map<string, string>(); // nodeId -> jump target

  // Helper: parse branch block effects from skipped nodes in [startIdx..endIdx]
  const collectBranchEffects = (startIdx: number, endIdx: number): StoryEffects => {
    let eff: StoryEffects = {};
    for (let k = startIdx; k <= endIdx && k < working.length; k++) {
      const txt = working[k].text || '';
      if (
        /（(?:系统记录|系统结算|系统判定)|^\*\s*（系统暗记|\(数值结算|affection|trust|awakening|slum_morale|royal_alert|corruption|dominance_control|funds\s*[+-]|item_|clue_|flag_/.test(
          txt
        )
      ) {
        eff = mergeEffects(eff, parseRichEffects(txt)) || eff;
      }
    }
    return eff;
  };

  // ==========================================================
  // 2. CHAPTER-SPECIFIC BATTLES, SANDBOXES, CONDITIONS & ENDINGS
  // ==========================================================

  const wireBattle = (triggerId: string, battleId: string, afterBattleId: string, mockStartId: string, mockEndId: string) => {
    const ti = idxOf(triggerId);
    const ms = idxOf(mockStartId);
    const me = idxOf(mockEndId);
    if (ti < 0) return;
    working[ti].type = 'battle';
    working[ti].battleId = battleId;
    working[ti].next = afterBattleId;
    working[ti].cgId = undefined;
    working[ti].hideSprites = false;
    working[ti].text = undefined;
    skipSet.delete(ti);
    if (ms >= 0 && me >= ms) {
      for (let k = ms; k <= me; k++) skipSet.add(k);
    }
  };

  if (entry.id === 'PROLOGUE') {
    wireBattle('p0_n0240', 'BATTLE_PROLOGUE_01', 'p0_n0312', 'p0_n0241', 'p0_n0311');

    // Clear PROLOGUE A/B ending before Branch C (`p0_n0474`)
    const pClearIdx = idxOf('p0_n0472');
    const pEndLoopIdx = idxOf('p0_n0473');
    if (pClearIdx >= 0) {
      working[pClearIdx].type = 'ending';
      working[pClearIdx].endingId = 'PROLOGUE_CLEAR';
      working[pClearIdx].endingCategory = 'chapter_clear';
      working[pClearIdx].title = '序章完结 · 绯红之刻与燃烧王座';
      working[pClearIdx].text = '红披风裹住了冻僵的少女，也悄然撬动了七年后的命盘。';
      working[pClearIdx].nextChapterId = 'CHAPTER_01';
      working[pClearIdx].unlocks = ['解锁第一章：红披风与黑夜集市', '米蕾·桑德尔（幼年态）加入后排支援'];
      working[pClearIdx].unlockNgPlus = false;
      working[pClearIdx].next = null;
      working[pClearIdx].silentEffects = mergeEffects(working[pClearIdx].silentEffects, {
        recruitHeroine: 'milia',
        addSupport: 'milia',
      });
      skipSet.delete(pClearIdx);
    }
    if (pEndLoopIdx >= 0) skipSet.add(pEndLoopIdx);

    // Branch C ends at BAD_END_00 (`p0_n0513`..`p0_n0519` converted to single ending node)
    const cEndIdx = idxOf('p0_n0513');
    if (cEndIdx >= 0) {
      working[cEndIdx].type = 'ending';
      working[cEndIdx].endingId = 'BAD_END_00';
      working[cEndIdx].endingCategory = 'early_bad_end';
      working[cEndIdx].title = 'BAD END 00：换皮的火海';
      working[cEndIdx].text = '杀意并未斩断王座的诅咒，火焰只是换了一副面孔再次吞噬王都。';
      working[cEndIdx].theme = 'chaos_tyrant';
      working[cEndIdx].cgId = 'CG-E01';
      working[cEndIdx].hideSprites = true;
      working[cEndIdx].rewindTargetNodeId = 'p0_n0399';
      working[cEndIdx].unlocks = ['结局图鉴已点亮：BAD_END_00《换皮的火海》'];
      working[cEndIdx].unlockNgPlus = false;
      working[cEndIdx].next = null;
      skipSet.delete(cEndIdx);
      for (let k = cEndIdx + 1; k < working.length; k++) skipSet.add(k);
    }
  }

  if (entry.id === 'CHAPTER_01') {
    wireBattle('c1_n0369', 'BATTLE_CH01_KAREN', 'c1_n0418', 'c1_n0370', 'c1_n0417');
    wireBattle('c1_n0667', 'BATTLE_CH01_SKAR', 'c1_n0728', 'c1_n0668', 'c1_n0727');

    // Sandbox Turn 1 (`c1_n0159`)
    const t1Idx = idxOf('c1_n0159');
    if (t1Idx >= 0) {
      working[t1Idx].type = 'sandbox_hub';
      working[t1Idx].sandboxTurnId = 'turn_1';
      working[t1Idx].text = undefined;
      working[t1Idx].silentEffects = {
        recruitHeroine: 'fidelia',
        addFrontline: 'fidelia',
      };
      skipSet.delete(t1Idx);
      for (let k = t1Idx + 1; k < idxOf('c1_n0177'); k++) skipSet.add(k);
    }

    // Turn 1 Spots return to `c1_n0159` + Spot A recruits Anima, Spot B grants item_hot_pie
    const sAEnd = idxOf('c1_n0229');
    if (sAEnd >= 0) {
      working[sAEnd].next = 'c1_n0159';
      working[sAEnd].silentEffects = mergeEffects(working[sAEnd].silentEffects, {
        recruitHeroine: 'anima',
        addSupport: 'anima',
      });
    }
    const sBEnd = idxOf('c1_n0286');
    if (sBEnd >= 0) {
      working[sBEnd].next = 'c1_n0159';
      working[sBEnd].silentEffects = mergeEffects(working[sBEnd].silentEffects, {
        addInventory: { item_hot_pie: 1 },
      });
    }
    const sCEnd = idxOf('c1_n0338');
    if (sCEnd >= 0) {
      working[sCEnd].next = 'c1_n0159';
    }

    // Condition branch 1: `c1_n0428` (`item_hot_pie`)
    const pieCondIdx = idxOf('c1_n0428');
    if (pieCondIdx >= 0) {
      working[pieCondIdx].type = 'condition_branch';
      working[pieCondIdx].condition = { hasInventory: 'item_hot_pie', minCount: 1 };
      working[pieCondIdx].trueNext = 'c1_n0429';
      working[pieCondIdx].falseNext = 'c1_n0446';
      working[pieCondIdx].text = undefined;
      skipSet.delete(pieCondIdx);
      const b3aEnd = idxOf('c1_n0445');
      if (b3aEnd >= 0) working[b3aEnd].next = 'c1_n0463';
    }

    // Sandbox Turn 2 right before `c1_n0487` (Karen joins frontline)
    const t2Spot1Idx = idxOf('c1_n0487');
    if (t2Spot1Idx >= 0) {
      extraNodes.push({
        id: 'c1_sandbox_t2',
        section: working[t2Spot1Idx].section,
        bg: 'BG-05_safehouse_attic.webp',
        type: 'sandbox_hub',
        sandboxTurnId: 'turn_2',
        silentEffects: {
          recruitHeroine: 'karen',
          addFrontline: 'karen',
          addClues: ['黑牙帮疑似持有王室红蜡印'],
          district_intel: { black_market: 15 },
          advanceTimeline: {
            year: 1,
            month: 11,
            day: 16,
            seasonLabel: '深秋',
            turn: 2,
            ap: 2,
            max_ap: 2,
            time_of_day: '白昼',
          },
        },
        next: 'c1_n0615',
      });
      // Wire c1_n0477 -> c1_sandbox_t2
      const preT2Idx = idxOf('c1_n0477');
      if (preT2Idx >= 0) working[preT2Idx].next = 'c1_sandbox_t2';

      // Spot 1 (`c1_n0487..c1_n0551`) -> Felis joins + item_backdoor_key -> c1_sandbox_t2
      const felisEnd = idxOf('c1_n0551');
      if (felisEnd >= 0) {
        working[felisEnd].next = 'c1_sandbox_t2';
        working[felisEnd].silentEffects = mergeEffects(working[felisEnd].silentEffects, {
          recruitHeroine: 'felis',
          addSupport: 'felis',
          addInventory: { item_backdoor_key: 1 },
        });
      }
      // Spot 2 (`c1_n0556..c1_n0609`) -> c1_sandbox_t2
      const garethEnd = idxOf('c1_n0609');
      if (garethEnd >= 0) {
        working[garethEnd].next = 'c1_sandbox_t2';
      }
    }

    // Condition branch 2: `c1_n0618` (`item_backdoor_key`)
    const keyCondIdx = idxOf('c1_n0618');
    if (keyCondIdx >= 0) {
      working[keyCondIdx].type = 'condition_branch';
      working[keyCondIdx].condition = { hasInventory: 'item_backdoor_key', minCount: 1 };
      working[keyCondIdx].trueNext = 'c1_n0619';
      working[keyCondIdx].falseNext = 'c1_n0637';
      working[keyCondIdx].text = undefined;
      skipSet.delete(keyCondIdx);
      const b5aEnd = idxOf('c1_n0636');
      if (b5aEnd >= 0) working[b5aEnd].next = 'c1_n0655';
    }

    // End of Ch1
    const ch1EndIdx = idxOf('c1_n0757_end');
    if (ch1EndIdx >= 0) {
      working[ch1EndIdx].type = 'chapter_end';
      working[ch1EndIdx].nextChapterId = 'CHAPTER_02';
      working[ch1EndIdx].next = null;
      skipSet.delete(ch1EndIdx);
    }
  }

  if (entry.id === 'CHAPTER_02') {
    wireBattle('c2_n0446', 'BATTLE_CH02_JAGER', 'c2_n0508', 'c2_n0447', 'c2_n0507');
    wireBattle('c2_n0628', 'BATTLE_CH02_VICTOR', 'c2_n0646', 'c2_n0629', 'c2_n0645');

    // Sandbox ch2_turn_1 (`c2_n0142`)
    const ch2T1Idx = idxOf('c2_n0142');
    if (ch2T1Idx >= 0) {
      working[ch2T1Idx].type = 'sandbox_hub';
      working[ch2T1Idx].sandboxTurnId = 'ch2_turn_1';
      working[ch2T1Idx].text = undefined;
      working[ch2T1Idx].silentEffects = {
        flags: { assignments_unlocked: true },
        unlockDistricts: ['merchant', 'old_nobles'],
      };
      skipSet.delete(ch2T1Idx);
      for (let k = ch2T1Idx + 1; k < idxOf('c2_n0165'); k++) skipSet.add(k);
    }

    // Spot A (`c2_n0165..c2_n0232`) recruits Elena & Claire -> back to `c2_n0142`
    const c2SpotAEnd = idxOf('c2_n0232');
    if (c2SpotAEnd >= 0) {
      working[c2SpotAEnd].next = 'c2_n0142';
      working[c2SpotAEnd].silentEffects = mergeEffects(working[c2SpotAEnd].silentEffects, {
        recruitHeroine: 'claire',
        addSupport: 'elena',
      });
    }
    // Spot B (`c2_n0233..c2_n0290`) recruits Ticta -> back to `c2_n0142`
    const c2SpotBEnd = idxOf('c2_n0290');
    if (c2SpotBEnd >= 0) {
      working[c2SpotBEnd].next = 'c2_n0142';
      working[c2SpotBEnd].silentEffects = mergeEffects(working[c2SpotBEnd].silentEffects, {
        recruitHeroine: 'ticta',
        addSupport: 'ticta',
      });
    }
    // Spot C (`c2_n0291..c2_n0344`) -> back to `c2_n0142`
    const c2SpotCEnd = idxOf('c2_n0344');
    if (c2SpotCEnd >= 0) {
      working[c2SpotCEnd].next = 'c2_n0142';
    }

    // Sandbox ch2_turn_2 before `c2_n0572` (Aurelia joins)
    const ch2T2Target = idxOf('c2_n0572');
    if (ch2T2Target >= 0) {
      extraNodes.push({
        id: 'ch2_sandbox_t2',
        section: working[ch2T2Target].section,
        bg: 'BG-10_d_or_guild_hall.webp',
        type: 'sandbox_hub',
        sandboxTurnId: 'ch2_turn_2',
        silentEffects: {
          recruitHeroine: 'aurelia',
          addSupport: 'aurelia',
          advanceTimeline: {
            year: 2,
            month: 1,
            day: 13,
            seasonLabel: '严冬',
            turn: 2,
            ap: 1,
            max_ap: 1,
            time_of_day: '破晓整备',
          },
        },
        next: 'c2_n0572',
      });
      const preC2T2 = idxOf('c2_n0557');
      if (preC2T2 >= 0) working[preC2T2].next = 'ch2_sandbox_t2';
    }

    // Condition branch `c2_n0646`: `item_armor_piercer_proto`
    const bombCondIdx = idxOf('c2_n0646');
    if (bombCondIdx >= 0) {
      working[bombCondIdx].type = 'condition_branch';
      working[bombCondIdx].condition = { hasInventory: 'item_armor_piercer_proto', minCount: 1 };
      working[bombCondIdx].trueNext = 'c2_n0647';
      working[bombCondIdx].falseNext = 'c2_n0670';
      working[bombCondIdx].text = undefined;
      skipSet.delete(bombCondIdx);
      const b4cEnd = idxOf('c2_n0669');
      if (b4cEnd >= 0) working[b4cEnd].next = 'c2_n0700';
    }

    // Ch2 Ending (`c2_n0882` -> `chapter_end` to EXPEDITION_Y2_Y3)
    const ch2TailIdx = idxOf('c2_n0882');
    if (ch2TailIdx >= 0) {
      extraNodes.push({
        id: 'c2_ending_clear',
        bg: working[ch2TailIdx].bg,
        bgm: working[ch2TailIdx].bgm,
        type: 'ending',
        endingId: 'CHAPTER_02_CLEAR',
        endingCategory: 'chapter_clear',
        title: '第二章完结 · 镀金铠甲与饥饿之冬',
        text: '北仓官粮如数倾出，维克多与马库斯的镀金假面在漫天飞雪中寸寸碎裂。',
        nextChapterId: 'EXPEDITION_Y2_Y3',
        unlocks: [
          '解锁【第 2～3 年四季战功远征与换季间章】',
          '解锁奥蕾莉亚、蒂克塔、埃琳娜、克莱尔战略支持',
        ],
        unlockNgPlus: false,
        next: null,
      });
      working[ch2TailIdx].next = 'c2_ending_clear';
      for (let k = ch2TailIdx + 1; k < working.length; k++) skipSet.add(k);
    }
  }

  // ==========================================================
  // 3. GENERIC GROUPED PROSE CHOICE COMPILER
  // Matches option lists (`* 选项 ...`, `* 【选项 ...】`, `* A：...`) followed by branch headers
  // ==========================================================
  const OPTION_LINE_RE =
    /^\*\s*(?:【选项\s*([A-Za-z0-9-]+)】|选项\s*([A-Za-z0-9-]+)|([A-D]))\s*[：:]?\s*(.+)$/;
  const BRANCH_HDR_RE =
    /^(?:【(?:若选择|小剧场|分支(?!合流)|分支\s*D\s*触发)|▶\s*分支\s*[A-Za-z0-9-]+\s*剧场)/;

  for (let i = 0; i < working.length; i++) {
    const m0 = (working[i].text || '').match(OPTION_LINE_RE);
    if (!m0) continue;

    // Collect contiguous option lines (allowing optional `* （系统暗记：...）` immediately after an option)
    const optionItems: Array<{
      optIdx: number;
      key: string;
      label: string;
      noteEffects?: StoryEffects;
    }> = [];
    let j = i;
    while (j < working.length) {
      const txt = (working[j].text || '').trim();
      const om = txt.match(OPTION_LINE_RE);
      if (om) {
        const key = (om[1] || om[2] || om[3] || String(optionItems.length + 1)).trim();
        const label = cleanBracketOptionLabel(om[4]);
        let noteEffects: StoryEffects | undefined;
        if (j + 1 < working.length && /^\*\s*[（(]系统暗记/.test(working[j + 1].text || '')) {
          noteEffects = parseRichEffects(working[j + 1].text || '');
          skipSet.add(j + 1);
          j += 1;
        }
        optionItems.push({ optIdx: j, key, label, noteEffects });
        skipSet.add(j);
        j += 1;
        continue;
      }
      break;
    }

    if (optionItems.length < 2) {
      i = j;
      continue;
    }

    // Look for branch headers starting at j
    const branchHdrIndices: number[] = [];
    let scan = j;
    while (scan < working.length) {
      const t = (working[scan].text || '').trim();
      if (BRANCH_HDR_RE.test(t) && !/^【分支合流/.test(t)) {
        branchHdrIndices.push(scan);
      }
      // Stop once we pass into a new Scene / section / next choice block after collecting >= optionItems.length branches
      if (
        branchHdrIndices.length >= optionItems.length &&
        scan > branchHdrIndices[branchHdrIndices.length - 1] &&
        (/^【(?:Scene\s+|章节|第.+节|RPG|小剧场选项|分支选择|沙盘踩点|第三章完结|第四章完结|终章|系统提示｜前排)/.test(
          t
        ) ||
          OPTION_LINE_RE.test(t))
      ) {
        break;
      }
      // Safety cap so we don't scan past 160 nodes
      if (scan - j > 160) break;
      scan += 1;
    }

    if (branchHdrIndices.length === 0) {
      i = j;
      continue;
    }

    // Separate active branches vs D-lockout glitch branch (Prologue D)
    const activeBranches: Array<{ hdrIdx: number; endIdx: number }> = [];
    let prologueLockEnd = -1;
    for (let b = 0; b < branchHdrIndices.length; b++) {
      const hdrIdx = branchHdrIndices[b];
      const hdrText = (working[hdrIdx].text || '').trim();
      const nextHdr = b + 1 < branchHdrIndices.length ? branchHdrIndices[b + 1] - 1 : scan - 1;
      if (/分支\s*D\s*触发|死锁态/.test(hdrText)) {
        for (let k = hdrIdx; k <= nextHdr; k++) skipSet.add(k);
        prologueLockEnd = Math.max(prologueLockEnd, nextHdr);
        continue;
      }
      activeBranches.push({ hdrIdx, endIdx: nextHdr });
    }

    // Determine exact merge node AFTER the last active branch
    let defaultMergeIdx = scan;
    // In Prologue four-choice (`p0_n0399`), A & B merge at `p0_n0452`, while C (`p0_n0474`) is an isolated ending!
    const isPrologueFourChoice = entry.id === 'PROLOGUE' && optionItems.length === 4;
    if (isPrologueFourChoice && activeBranches.length >= 3) {
      const abEnd = idxOf('p0_n0451');
      if (abEnd >= activeBranches[1].hdrIdx) {
        activeBranches[1].endIdx = abEnd;
        activeBranches[2].endIdx = working.length - 1;
      }
    }

    // Extract prompt from immediately preceding header line if present
    let promptText = '请做出抉择';
    if (i - 1 >= 0) {
      const prevTxt = (working[i - 1].text || '').trim();
      if (/【(?:RPG\s*互动分支|小剧场选项|命运决策|分支选择)[^】]*】/.test(prevTxt)) {
        const cleaned = prevTxt
          .replace(/^【(?:RPG\s*互动分支|小剧场选项\s*\d*|命运决策|分支选择\s*\d*)\s*[｜|:：]?\s*/, '')
          .replace(/】$/, '')
          .replace(/[（(][^）)]*(?:完整多轮|支线演出)[^）)]*[）)]/g, '')
          .trim();
        if (cleaned) promptText = cleaned;
        skipSet.add(i - 1);
      }
    }

    // Map each option to its branch
    let activePtr = 0;
    const builtChoices: StoryChoiceOption[] = [];
    const mergeNodeId = working[defaultMergeIdx]?.id || null;

    for (let o = 0; o < optionItems.length; o++) {
      const item = optionItems[o];
      if (isPrologueFourChoice && item.key.toUpperCase() === 'D') {
        builtChoices.push({
          id: `${working[i].id}_opt_D`,
          key: 'D',
          label: item.label,
          next: '',
          glitchReject: true,
          rejectHint: '认知回路权限不足，此选择暂被时空屏障封锁。',
        });
        continue;
      }

      const br = activeBranches[activePtr++];
      if (!br) {
        builtChoices.push({
          id: `${working[i].id}_opt_${item.key}`,
          key: item.key,
          label: item.label,
          next: mergeNodeId || '',
          effects: item.noteEffects,
        });
        continue;
      }

      // Wire branch tail -> merge (or special branch endings)
      let targetMergeId: string | null = mergeNodeId;
      if (isPrologueFourChoice && item.key.toUpperCase() === 'A') {
        targetMergeId = 'p0_n0452';
      } else if (isPrologueFourChoice && item.key.toUpperCase() === 'B') {
        targetMergeId = 'p0_n0452';
      } else if (isPrologueFourChoice && item.key.toUpperCase() === 'C') {
        targetMergeId = null; // Branch C ends at BAD_END_00 (`p0_n0513`)
      } else if (entry.id === 'CHAPTER_03' && working[br.hdrIdx].id === 'c3_n0473') {
        // 6-A jumps to Ch3 clear settlement (`c3_n0637`), skipping 6-B & 6-C
        const b6aEnd = idxOf('c3_n0485');
        if (b6aEnd >= br.hdrIdx) br.endIdx = b6aEnd;
        targetMergeId = 'c3_n0637';
      } else if (entry.id === 'CHAPTER_03' && working[br.hdrIdx].id === 'c3_n0486') {
        // 6-B Escape branch ends at BRANCH_ESCAPE_7ROUTES chapter_end
        const b6bEnd = idxOf('c3_n0577');
        if (b6bEnd >= br.hdrIdx) br.endIdx = b6bEnd;
        const escEndId = 'c3_end_escape_branch';
        extraNodes.push({
          id: escEndId,
          section: working[br.hdrIdx].section,
          bg: working[b6bEnd]?.bg || 'BG-25_wild_camp.webp',
          type: 'chapter_end',
          title: '分岔锁定 · 避世逃亡线',
          text: '你放弃了掀翻王座的漫长棋局，带着牵挂之人趁夜色悄然离开艾尔登王都。',
          nextChapterId: 'BRANCH_ESCAPE_7ROUTES',
          next: null,
        });
        targetMergeId = escEndId;
      } else if (entry.id === 'CHAPTER_03' && working[br.hdrIdx].id === 'c3_n0578') {
        // 6-C Loyal branch ends at BRANCH_LOYAL_5ROUTES chapter_end
        const b6cEnd = idxOf('c3_n0636');
        if (b6cEnd >= br.hdrIdx) br.endIdx = b6cEnd;
        const loyalEndId = 'c3_end_loyal_branch';
        extraNodes.push({
          id: loyalEndId,
          section: working[br.hdrIdx].section,
          bg: working[b6cEnd]?.bg || 'BG-21_royal_antechamber.webp',
          type: 'chapter_end',
          title: '分岔锁定 · 愚忠清洗线',
          text: '你压下胸中所有疑虑，选择继续服从王室密令，踏入无法回头的清洗长夜。',
          nextChapterId: 'BRANCH_LOYAL_5ROUTES',
          next: null,
        });
        targetMergeId = loyalEndId;
      }

      const branchEffects = mergeEffects(item.noteEffects, collectBranchEffects(br.hdrIdx, br.endIdx));
      if (targetMergeId !== undefined && !(isPrologueFourChoice && item.key.toUpperCase() === 'C')) {
        // Find last non-skipped node in [br.hdrIdx..br.endIdx] and override its `.next`
        let lastKept = br.endIdx;
        while (lastKept > br.hdrIdx && skipSet.has(lastKept)) lastKept -= 1;
        working[lastKept].next = targetMergeId;
        // Also redirect `br.endIdx` in case a trailing skipped node is checked
        working[br.endIdx].next = targetMergeId;
      }

      builtChoices.push({
        id: `${working[i].id}_opt_${item.key}`,
        key: item.key,
        label: item.label,
        next: working[br.hdrIdx + 1]?.id || working[br.hdrIdx].id,
        theme: isPrologueFourChoice && item.key.toUpperCase() === 'C' ? 'chaos_tyrant' : undefined,
        effects: branchEffects,
      });
    }

    // Create interactive choice node at working[i] (or `p0_n0399` for Prologue 4-choice so rewindTargetNodeId matches!)
    const choiceHostIdx = isPrologueFourChoice && idxOf('p0_n0399') >= 0 ? idxOf('p0_n0399') : i;
    skipSet.delete(choiceHostIdx);
    working[choiceHostIdx].type = isPrologueFourChoice ? 'four_choice' : 'choice';
    working[choiceHostIdx].prompt = promptText;
    working[choiceHostIdx].choices = builtChoices;
    working[choiceHostIdx].text = undefined;
    working[choiceHostIdx].next = null;

    // Ensure node immediately before choice block points straight to choiceHostIdx
    if (choiceHostIdx > i) {
      redirectBeforeSkip.set(working[i].id, working[choiceHostIdx].id);
    }

    i = Math.max(j, scan - 1);
  }

  // ==========================================================
  // 4. INLINE OPTIONS COMPILER (ch4_v3, ch5b_v2, ch5c_v2)
  // Pattern: `选项 N-A：...` -> body -> `选项 N-A]` -> stat lines -> `选项 N-B：...`
  // ==========================================================
  const INLINE_OPT_START_RE = /^选项\s*(\d+-[A-Z])(?:（[^）]*）)?[：:]\s*(.+)$/;
  const INLINE_OPT_END_RE = /^选项\s*\d+-[A-Z](?:\]|\s*结算条目)$/;

  for (let i = 0; i < working.length; i++) {
    const startMatch = (working[i].text || '').trim().match(INLINE_OPT_START_RE);
    if (!startMatch) continue;

    // Look back 1 node for `分支选择 N：...` or `主线核心分岔点 2：...` or `[分支选择 1：...]`
    const hostIdx =
      i - 1 >= 0 && /^(?:\[?分支选择|主线核心分岔点)/.test((working[i - 1].text || '').trim())
        ? i - 1
        : i;
    const prefix = startMatch[1].split('-')[0];
    const siblings: Array<{
      startIdx: number;
      bodyStartIdx: number;
      endMarkerIdx: number;
      blockEndIdx: number;
      key: string;
      label: string;
    }> = [];

    let cur = i;
    while (cur < working.length) {
      const sm = (working[cur].text || '').trim().match(INLINE_OPT_START_RE);
      if (!sm || !sm[1].startsWith(`${prefix}-`)) break;
      const optKey = sm[1].split('-')[1];
      const optLabel = cleanBracketOptionLabel(sm[2]);
      let endMarker = cur + 1;
      while (endMarker < working.length && !INLINE_OPT_END_RE.test((working[endMarker].text || '').trim())) {
        endMarker += 1;
      }
      let blockEnd = endMarker;
      while (
        blockEnd + 1 < working.length &&
        !INLINE_OPT_START_RE.test((working[blockEnd + 1].text || '').trim()) &&
        !/^\[?【?分支合流|^(?:第四章完结|\[?孤勇守护)/.test((working[blockEnd + 1].text || '').trim())
      ) {
        const nextTxt = (working[blockEnd + 1].text || '').trim();
        if (
          /^(?:affection|trust|awakening|corruption|loyal_tendency|soul_wear|slum_morale|royal_alert|dominance_control|flag_|\(系统判定|（系统)/.test(
            nextTxt
          )
        ) {
          skipSet.add(blockEnd + 1);
          blockEnd += 1;
        } else {
          break;
        }
      }
      skipSet.add(cur);
      if (endMarker < working.length) skipSet.add(endMarker);
      siblings.push({
        startIdx: cur,
        bodyStartIdx: cur + 1,
        endMarkerIdx: endMarker,
        blockEndIdx: blockEnd,
        key: optKey,
        label: optLabel,
      });
      cur = blockEnd + 1;
    }

    if (siblings.length < 2) continue;

    const mergeIdx = cur;
    const mergeId = working[mergeIdx]?.id || null;
    const choices: StoryChoiceOption[] = [];

    for (const sib of siblings) {
      const effects = collectBranchEffects(sib.endMarkerIdx, sib.blockEndIdx);
      let branchEndTarget = mergeId;

      if (entry.id === 'CHAPTER_04' && prefix === '5') {
        if (sib.key === 'A') {
          branchEndTarget = 'c4_n0468';
        } else if (sib.key === 'B') {
          extraNodes.push({
            id: 'c4_end_5b',
            section: working[sib.startIdx].section,
            bg: working[sib.bodyStartIdx]?.bg || 'BG-05_safehouse_dusk.webp',
            type: 'chapter_end',
            title: '分岔锁定 · Chaos 暗黑轨道（5-B）',
            text: '仁慈尽弃，你决定以最冷酷的铁血手段掀起阴影政变。',
            nextChapterId: 'CHAPTER_05B',
            next: null,
          });
          branchEndTarget = 'c4_end_5b';
        } else if (sib.key === 'C') {
          extraNodes.push({
            id: 'c4_end_5c',
            section: working[sib.startIdx].section,
            bg: working[sib.bodyStartIdx]?.bg || 'BG-05_safehouse_dusk.webp',
            type: 'chapter_end',
            title: '分岔锁定 · 孤勇守护线（5-C）',
            text: '你烧毁了牵连同伴的联络文书，独自披上残破红披风迎向高塔铁门。',
            nextChapterId: 'CHAPTER_05C',
            next: null,
          });
          branchEndTarget = 'c4_end_5c';
        }
      }

      if (entry.id === 'CHAPTER_05B' && prefix === '1' && sib.key === 'B') {
        effects.flags = { ...(effects.flags || {}), ch5b_cold_weapon_route: true };
      }

      let lastKept = sib.endMarkerIdx - 1;
      while (lastKept > sib.bodyStartIdx && skipSet.has(lastKept)) lastKept -= 1;
      if (lastKept >= sib.bodyStartIdx) {
        working[lastKept].next = branchEndTarget;
      }

      choices.push({
        id: `${working[hostIdx].id}_opt_${sib.key}`,
        key: sib.key,
        label: sib.label,
        next: working[sib.bodyStartIdx]?.id || '',
        effects,
      });
    }

    const hostTxt = (working[hostIdx].text || '').trim();
    const cleanPrompt = hostTxt
      .replace(/^\[?(?:分支选择\s*\d*|主线核心分岔点\s*\d*)[：:]\s*/, '')
      .replace(/\]$/, '')
      .trim();

    skipSet.delete(hostIdx);
    working[hostIdx].type = 'choice';
    working[hostIdx].prompt = cleanPrompt || '请做出抉择';
    working[hostIdx].choices = choices;
    working[hostIdx].text = undefined;
    working[hostIdx].next = null;

    i = cur - 1;
  }

  // ==========================================================
  // 5. CHAPTER 3, 4, 5A, 5B, 5C, 6A, 6B ENDINGS & BRANCH ROUTING
  // ==========================================================
  if (entry.id === 'CHAPTER_03') {
    const c3EndIdx = idxOf('c3_n0647_end');
    if (c3EndIdx >= 0) {
      working[c3EndIdx].type = 'chapter_end';
      working[c3EndIdx].nextChapterId = 'EXPEDITION_Y4';
      working[c3EndIdx].next = null;
      skipSet.delete(c3EndIdx);
    }
  }

  if (entry.id === 'CHAPTER_04') {
    const c4EndIdx = idxOf('c4_n0485_end');
    if (c4EndIdx >= 0) {
      working[c4EndIdx].type = 'chapter_end';
      working[c4EndIdx].nextChapterId = 'EXPEDITION_Y5';
      working[c4EndIdx].next = null;
      skipSet.delete(c4EndIdx);
    }
  }

  if (entry.id === 'CHAPTER_05A') {
    const c5aEndIdx = idxOf('c5a_n0584_end');
    if (c5aEndIdx >= 0) {
      working[c5aEndIdx].type = 'chapter_end';
      working[c5aEndIdx].nextChapterId = 'CHAPTER_06A';
      working[c5aEndIdx].next = null;
      skipSet.delete(c5aEndIdx);
    }
  }

  if (entry.id === 'CHAPTER_05B') {
    const condIdx = idxOf('c5b_n0139');
    if (condIdx >= 0) {
      working[condIdx].type = 'condition_branch';
      working[condIdx].condition = { hasFlag: 'ch5b_cold_weapon_route' };
      working[condIdx].trueNext = 'c5b_n0141';
      working[condIdx].falseNext = 'c5b_n0169';
      working[condIdx].text = undefined;
      skipSet.delete(condIdx);
    }
    const backlashEndIdx = idxOf('c5b_n0165');
    if (backlashEndIdx >= 0) {
      working[backlashEndIdx].type = 'ending';
      working[backlashEndIdx].endingId = 'CHAOS_BACKLASH_END';
      working[backlashEndIdx].endingCategory = 'early_bad_end';
      working[backlashEndIdx].title = '中段失控结局 · 反噬';
      working[backlashEndIdx].text = '既想以魔血铸造怪物，又没能锁死她的心。失去退路的伪暴君终被自己的造物吞噬。';
      working[backlashEndIdx].rewindTargetNodeId = 'c5b_n0046';
      working[backlashEndIdx].unlockNgPlus = false;
      working[backlashEndIdx].next = null;
      skipSet.delete(backlashEndIdx);
    }
    const sandChoiceIdx = idxOf('c5b_n0169');
    if (sandChoiceIdx >= 0) {
      skipSet.delete(sandChoiceIdx);
      working[sandChoiceIdx].type = 'choice';
      working[sandChoiceIdx].prompt = '猩红沙盘双分流决策 · 新王统治路线';
      working[sandChoiceIdx].text = undefined;
      working[sandChoiceIdx].next = null;
      working[sandChoiceIdx].choices = [
        {
          id: 'c5b_branch_a',
          key: 'A',
          label: '全城清场 · 独坐枯骨王座（斩草除根清除旧势力）',
          next: 'c5b_n0173',
          effects: { flags: { ch5b_harem_complete: false } },
        },
        {
          id: 'c5b_branch_b',
          key: 'B',
          label: '王座捕猎 · 阴影收编（将全员十五人尽数锁入阴影王宫）',
          next: 'c5b_n0200',
          effects: { flags: { ch5b_harem_complete: true } },
        },
      ];
      extraNodes.push({
        id: 'c5b_end_a',
        bg: 'BG-01_throne_hall_bloodmoon.webp',
        type: 'chapter_end',
        title: '第五章 B · 暗黑分支 A 收束',
        text: '血腥清场完毕，第 7 年攻城日的暮鼓正在王城外敲响。',
        nextChapterId: 'CHAPTER_06B',
        next: null,
      });
      const aTail = idxOf('c5b_n0195');
      if (aTail >= 0) working[aTail].next = 'c5b_end_a';

      const bEnd = idxOf('c5b_n0231_end');
      if (bEnd >= 0) {
        working[bEnd].type = 'chapter_end';
        working[bEnd].nextChapterId = 'CHAPTER_06B';
        working[bEnd].next = null;
        skipSet.delete(bEnd);
      }
      const bTail = idxOf('c5b_n0226');
      if (bTail >= 0) working[bTail].next = 'c5b_n0231_end';
    }
  }

  if (entry.id === 'CHAPTER_05C') {
    const c5cLastStory = idxOf('c5c_n0163');
    const c5cEndIdx = idxOf('c5c_n0174_end');
    if (c5cEndIdx >= 0) {
      working[c5cEndIdx].type = 'chapter_end';
      working[c5cEndIdx].title = '第五章 C · 孤勇守护线完结';
      working[c5cEndIdx].text = '孤身一人冲出废窑的尽头，等待着各自命定的孤勇终局。';
      working[c5cEndIdx].nextChapterId = 'BRANCH_LONE_3ROUTES';
      working[c5cEndIdx].next = null;
      skipSet.delete(c5cEndIdx);
      if (c5cLastStory >= 0) {
        working[c5cLastStory].next = 'c5c_n0174_end';
        for (let k = c5cLastStory + 1; k < c5cEndIdx; k++) skipSet.add(k);
      }
    }
  }

  if (entry.id === 'CHAPTER_06A') {
    const matrixIdx = idxOf('c6a_n0406');
    if (matrixIdx >= 0) {
      skipSet.delete(matrixIdx);
      working[matrixIdx].type = 'choice';
      working[matrixIdx].prompt = '终章终局矩阵 · 见证破晓时刻的命运归宿';
      working[matrixIdx].text = undefined;
      working[matrixIdx].next = null;
      working[matrixIdx].choices = [
        {
          id: 'c6a_true_harem',
          key: 'A',
          label: '终极真结局：绯红破晓（全员存活 · 光明新生）',
          next: 'c6a_n0467',
        },
        {
          id: 'c6a_sacrifice',
          key: 'B',
          label: '悲壮真结局：以命换命（只身卡停母盘 · 阳光废墟的红披风）',
          next: 'c6a_n0442',
        },
        {
          id: 'c6a_cold_victory',
          key: 'C',
          label: '普通结局：冰冷的胜利（王座崩塌，却弄丢了她的手）',
          next: 'c6a_n0424',
        },
        {
          id: 'c6a_lone_army',
          key: 'D',
          label: '败北回响：孤军末路（未结下城之网的惨痛教训）',
          next: 'c6a_n0409',
        },
      ];

      // Wire each ending's tail to its own `ending` node so none bleed into another!
      extraNodes.push(
        {
          id: 'c6a_end_lone_army',
          bg: working[idxOf('c6a_n0418')]?.bg || 'BG-19_white_avenue.webp',
          type: 'ending',
          endingId: 'CH6A_BAD_LONE_ARMY',
          endingCategory: 'early_bad_end',
          title: 'BAD END：孤军末路',
          text: '单靠一把剑砍不倒十年的高塔。带着这记教训，回到抉择之前重组破局之网吧。',
          rewindTargetNodeId: 'c6a_n0406',
          unlockNgPlus: false,
          next: null,
        },
        {
          id: 'c6a_end_cold_victory',
          bg: working[idxOf('c6a_n0438')]?.bg || 'BG-05_safehouse_dusk.webp',
          type: 'ending',
          endingId: 'CH6A_NORMAL_COLD_VICTORY',
          endingCategory: 'final_chapter',
          title: 'NORMAL END：冰冷的胜利',
          text: '你赢下了整座城，却唯独弄丢了最初在雪夜暗巷里拼命想要牵住的手。',
          unlocks: ['普通结局达成：冰冷的胜利', '已解锁多周目与后日谈选择'],
          unlockNgPlus: true,
          next: null,
        },
        {
          id: 'c6a_end_sacrifice',
          bg: working[idxOf('c6a_n0461')]?.bg || 'BG-26_sunset_wheatfield.webp',
          type: 'ending',
          endingId: 'CH6A_SACRIFICE_TRUE_END',
          endingCategory: 'final_chapter',
          title: '悲壮真结局：以命换命',
          text: '破晓一周年的太阳很暖和，大家全都好好活下来了。',
          unlocks: ['悲壮真结局达成：以命换命', '已解锁全主线通关二周目状态'],
          unlockNgPlus: true,
          next: null,
        }
      );

      const dTail = idxOf('c6a_n0418');
      if (dTail >= 0) working[dTail].next = 'c6a_end_lone_army';
      const cTail = idxOf('c6a_n0438');
      if (cTail >= 0) working[cTail].next = 'c6a_end_cold_victory';
      const bTail = idxOf('c6a_n0461');
      if (bTail >= 0) working[bTail].next = 'c6a_end_sacrifice';

      const trueEndIdx = idxOf('c6a_n0517_end');
      if (trueEndIdx >= 0) {
        working[trueEndIdx].type = 'ending';
        working[trueEndIdx].endingId = 'TRUE_END_HAREM';
        working[trueEndIdx].endingCategory = 'final_chapter';
        working[trueEndIdx].title = '终极真结局：绯红破晓 · 15 人光明后宫终极完全体';
        working[trueEndIdx].text = '再无倒计时与七年牢笼，十五张笑脸在春光庭院里共同迎来了自由的清晨。';
        working[trueEndIdx].nextChapterId = 'LIGHT_HAREM_AFTERSTORY';
        working[trueEndIdx].unlocks = [
          '真结局【绯红破晓】全主线圆满完结',
          '解锁真结局【光明后宫】后日谈与 15 人 1v1 独立后日谈',
        ];
        working[trueEndIdx].unlockNgPlus = true;
        working[trueEndIdx].next = null;
        skipSet.delete(trueEndIdx);
      }
    }
  }

  if (entry.id === 'CHAPTER_06B') {
    const routeNodeIdx = idxOf('c6b_n0026');
    if (routeNodeIdx >= 0) {
      skipSet.delete(routeNodeIdx);
      working[routeNodeIdx].type = 'choice';
      working[routeNodeIdx].prompt = '混沌终章 · 王座的轮回分歧';
      working[routeNodeIdx].text = undefined;
      working[routeNodeIdx].next = null;
      working[routeNodeIdx].choices = [
        {
          id: 'c6b_end1',
          key: 'A',
          label: '终局一 · 侧身放行（高控制 + 米蕾低好感）',
          next: 'c6b_n0029',
        },
        {
          id: 'c6b_end2',
          key: 'B',
          label: '终局二 · 空壳的护盾（高控制 + 米蕾高好感）',
          next: 'c6b_n0066',
        },
        {
          id: 'c6b_end3',
          key: 'C',
          label: '终局三 · 燃烧王座的共舞（布兰琪共犯破灭）',
          next: 'c6b_n0102',
        },
        {
          id: 'c6b_end4',
          key: 'D',
          label: '终局四 · 永夜暴君 · 阴影王座 15 人后宫 End',
          next: 'c6b_n0131',
        },
      ];

      const makeChaosEnd = (id: string, endingId: string, title: string, text: string): WorkingNode => ({
        id,
        bg: 'BG-01_throne_hall_bloodmoon.webp',
        theme: 'chaos_tyrant',
        type: 'ending',
        endingId,
        endingCategory: 'final_chapter',
        title,
        text,
        nextChapterId: 'CHAOS_END_D',
        unlocks: [`混沌终章达成：${title}`],
        unlockNgPlus: true,
        next: null,
      });

      extraNodes.push(
        makeChaosEnd('c6b_final_1', 'CHAOS_SIDE_STEP', '混沌终局 · 侧身放行', '王座上的暴君面具已碎，诺亚的红披风接过了余烬。'),
        makeChaosEnd('c6b_final_2', 'CHAOS_HOLLOW_SHIELD', '混沌终局 · 空壳的护盾', '哪怕被夺去一切，那道冰蓝的护盾仍本能地挡在了剑锋之前。'),
        makeChaosEnd('c6b_final_3', 'CHAOS_BURNING_WALTZ', '混沌终局 · 燃烧王座的共舞', '毒酒与烈焰共饮，共犯在燃烧王座的灰烬中一同落幕。')
      );

      const t1 = idxOf('c6b_n0053');
      if (t1 >= 0) working[t1].next = 'c6b_final_1';
      const t2 = idxOf('c6b_n0089');
      if (t2 >= 0) working[t2].next = 'c6b_final_2';
      const t3 = idxOf('c6b_n0118');
      if (t3 >= 0) working[t3].next = 'c6b_final_3';

      const e4Idx = idxOf('c6b_n0173_end');
      if (e4Idx >= 0) {
        working[e4Idx].type = 'ending';
        working[e4Idx].endingId = 'CHAOS_SHADOW_HAREM';
        working[e4Idx].endingCategory = 'final_chapter';
        working[e4Idx].title = '终极暗黑结局 · 永夜暴君 · 阴影王座 15 人后宫 End';
        working[e4Idx].text = '丝竹声里，阴影王宫的十五张面孔再无人眼中留存微光。';
        working[e4Idx].nextChapterId = 'CHAOS_END_D';
        working[e4Idx].unlocks = ['混沌终章达成：永夜暴君 · 阴影王座'];
        working[e4Idx].unlockNgPlus = true;
        working[e4Idx].next = null;
        skipSet.delete(e4Idx);
        const lastHaremNarr = idxOf('c6b_n0160');
        if (lastHaremNarr >= 0) working[lastHaremNarr].next = 'c6b_n0173_end';
      }
    }
  }

  // ==========================================================
  // 6. FILTER SKIPPED NODES WITH TRANSITIVE POINTER REDIRECTION
  // ==========================================================
  const allNodes = [...working, ...extraNodes];
  const kept: WorkingNode[] = [];
  const skipRedirect = new Map<string, string | null>();
  const keptSet = new Set<string>();

  let carriedOverline: string | undefined;
  let carriedTitle: string | undefined;
  let carriedSection: string | undefined = working[0]?.section;

  for (let i = 0; i < working.length; i++) {
    const wn = working[i];
    if (wn.section !== carriedSection) {
      carriedOverline = undefined;
      carriedTitle = undefined;
      carriedSection = wn.section;
    }
    if (skipSet.has(i)) {
      if (wn.bannerTitle || wn.bannerOverline) {
        if (carriedTitle && wn.bannerTitle && carriedTitle !== wn.bannerTitle) {
          carriedOverline = wn.bannerOverline || carriedOverline || carriedTitle;
          carriedTitle = wn.bannerTitle;
        } else {
          carriedOverline = wn.bannerOverline || carriedOverline;
          carriedTitle = wn.bannerTitle || carriedTitle;
        }
      }
      const explicitJump = redirectBeforeSkip.get(wn.id);
      skipRedirect.set(wn.id, explicitJump ?? wn.next ?? null);
    } else {
      if (carriedTitle || carriedOverline) {
        wn.bannerOverline = wn.bannerOverline || carriedOverline;
        wn.bannerTitle = wn.bannerTitle || carriedTitle;
        carriedOverline = undefined;
        carriedTitle = undefined;
      }
      kept.push(wn);
      keptSet.add(wn.id);
    }
  }
  for (const en of extraNodes) {
    kept.push(en);
    keptSet.add(en.id);
  }

  const resolveId = (target: string | null | undefined): string | null | undefined => {
    if (target === undefined || target === null || target === '') return target;
    let cur: string | null | undefined = target;
    const seen = new Set<string>();
    while (cur && !keptSet.has(cur) && skipRedirect.has(cur) && !seen.has(cur)) {
      seen.add(cur);
      cur = skipRedirect.get(cur);
    }
    if (cur && seen.has(cur)) return null;
    if (cur && !keptSet.has(cur)) return null;
    return cur;
  };

  const finalized: StoryNode[] = kept.map((n) => {
    const nextVal = resolveId(n.next);
    const trueNextVal = resolveId(n.trueNext);
    const falseNextVal = resolveId(n.falseNext);
    const rewindVal = resolveId(n.rewindTargetNodeId);
    const choicesVal = n.choices?.map((c) => {
      const resolved = resolveId(c.next);
      return {
        ...c,
        next: typeof resolved === 'string' ? resolved : '',
      };
    });
    return {
      ...n,
      chapterId: entry.id,
      next: nextVal,
      trueNext: typeof trueNextVal === 'string' ? trueNextVal : undefined,
      falseNext: typeof falseNextVal === 'string' ? falseNextVal : undefined,
      rewindTargetNodeId: typeof rewindVal === 'string' ? rewindVal : undefined,
      choices: choicesVal,
    };
  });

  const resolvedEntry = resolveId(working[0]?.id) || finalized[0]?.id || '';
  let resolvedSections: Record<string, string> | undefined;
  if (rawSectionEntryNodes) {
    resolvedSections = {};
    for (const [k, v] of Object.entries(rawSectionEntryNodes)) {
      const target = resolveId(v);
      if (typeof target === 'string' && target) {
        resolvedSections[k] = target;
      }
    }
  }

  return {
    nodes: finalized,
    entryNode: resolvedEntry,
    sectionEntryNodes: resolvedSections,
  };
}
