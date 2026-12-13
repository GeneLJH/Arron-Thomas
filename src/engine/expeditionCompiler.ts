import expeditionRaw from '../data/crimson_scar_y2_y3_expedition_v1.json';
import type {
  CampBuffOption,
  ExpeditionDef,
  ExpeditionStageDef,
  MetaState,
  PermanentPartyGrowth,
  RunState,
  StoryEffects,
  StoryNode,
  TheaterQueueVignette,
  TimelineState,
} from '../types/game';

export const DEFAULT_CAMP_BUFF_OPTIONS: CampBuffOption[] = [
  {
    id: 'buff_break_plus1',
    name: '破盾压制',
    desc: '本副本内全员所有弱点攻击额外削盾 +1',
  },
  {
    id: 'buff_crit_15',
    name: '锋刃蓄势',
    desc: '本副本内全员暴击率 +15%，暴击伤害 +15%',
  },
  {
    id: 'buff_regen_12',
    name: '战地炊烟',
    desc: '本副本内全员每回合开始回复 12% 最大 HP',
  },
];

export const EXPEDITION_ORDER: ExpeditionDef[] = (expeditionRaw.expeditions as any[]).map((exp) => ({
  expeditionId: exp.expeditionId,
  order: exp.order,
  title: exp.title,
  date: exp.date,
  category: exp.category,
  bg: exp.bg || 'BG-25',
  bgm: exp.bgm || 'BGM-04',
  summary: exp.summary || '',
  totalStages: exp.totalStages || exp.stages?.length || 0,
  ngPlusEliteSkipStages: Array.isArray(exp.ngPlusEliteSkipStages) ? exp.ngPlusEliteSkipStages : [],
  theaterQueueSlot: exp.theaterQueueSlot || 'S1',
  recommendedLv: exp.recommendedLv || 10,
  stages: (exp.stages || []).map((st: any): ExpeditionStageDef => ({
    stage: st.stage,
    battleId: st.battleId,
    name: st.name,
    stageType: st.stageType || 'normal',
    fixedExpPool: st.fixedExpPool || 400,
    midBossReward: st.midBossReward || null,
  })),
  rewards: {
    meritsDelta: exp.rewards?.meritsDelta ?? 1,
    funds: exp.rewards?.funds ?? 260,
    felisSilverBonusCap: exp.rewards?.felisSilverBonusCap ?? 150,
    affection: 0,
    trust: 0,
    permanentPartyGrowth: exp.rewards?.permanentPartyGrowth || {},
    skillUpgrades: Array.isArray(exp.rewards?.skillUpgrades) ? exp.rewards.skillUpgrades : [],
    items: Array.isArray(exp.rewards?.items) ? exp.rewards.items : [],
  },
}));

export const EXPEDITION_DEFS: Record<string, ExpeditionDef> = Object.fromEntries(
  EXPEDITION_ORDER.map((e) => [e.expeditionId, e])
);

export const EXPEDITION_RAW_BATTLES: Record<string, any> = (expeditionRaw.battles as Record<string, any>) || {};

export const INTERMISSION_SKIP_TARGETS: Record<string, string> = {
  INT_Y2_SUMMER_01: 'int_y2_summer_01_n0129',
  INT_Y2_WINTER_02: 'int_y2_winter_02_n0118',
  INT_Y3_SUMMER_03: 'int_y3_summer_03_n0134',
  INT_Y3_WINTER_04: 'int_y3_winter_04_n0083',
};

export const INTERMISSION_TITLES: Record<string, string> = {
  INT_Y2_SUMMER_01: '换季间章一：冰镇酸梅汤与屋顶观星',
  INT_Y2_WINTER_02: '换季间章二：红毛衣、壁炉热红酒与漫天初雪',
  INT_Y3_SUMMER_03: '换季间章三：萤火虫市集与工坊制冷机失控',
  INT_Y3_WINTER_04: '换季间章四：滚烫羊肉锅与受诏前夜',
};

const SECTION_TIMELINE_OVERRIDES: Record<string, Partial<TimelineState>> = {
  exp01_intro: { year: 2, month: 3, day: 19, seasonLabel: '初春', time_of_day: '清晨', customHeader: '' },
  int_y2_summer_01_n0001: { year: 2, month: 7, day: 14, seasonLabel: '盛夏', time_of_day: '午后', customHeader: '' },
  exp02_intro: { year: 2, month: 9, day: 8, seasonLabel: '深秋', time_of_day: '清晨', customHeader: '' },
  int_y2_winter_02_n0001: { year: 2, month: 12, day: 22, seasonLabel: '严冬', time_of_day: '傍晚', customHeader: '' },
  exp03_intro: { year: 3, month: 3, day: 28, seasonLabel: '初春', time_of_day: '清晨', customHeader: '' },
  int_y3_summer_03_n0001: { year: 3, month: 7, day: 19, seasonLabel: '仲夏', time_of_day: '午后', customHeader: '' },
  exp04_intro: { year: 3, month: 9, day: 2, seasonLabel: '深秋', time_of_day: '清晨', customHeader: '' },
  int_y3_winter_04_n0001: { year: 3, month: 12, day: 29, seasonLabel: '岁末', time_of_day: '傍晚', customHeader: '' },
};

const NG_PLUS_MICRO_PREFIX = /^【二周目限定极微特效[^】]*】[：:]\s*/;

function cleanDialogueForExpedition(text: string): string {
  let cleaned = (text || '')
    .replace(/魔潮暴民/g, '通魔暴民')
    .replace(/魔潮暴乱/g, '通魔暴乱')
    .replace(/杂鱼勇者/g, '杂鱼骑士')
    .replace(/【/g, '『')
    .replace(/】/g, '』');
  let prev = '';
  while (cleaned !== prev) {
    prev = cleaned;
    cleaned = cleaned.replace(/[（(][^（）()]*[）)]/g, '');
  }
  return cleaned
    .replace(/([\u4e00-\u9fff「」『』《》—…，。！？；：、])\s+([\u4e00-\u9fff「」『』《》—…，。！？；：、])/g, '$1$2')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/([「『“])\s*[，、；]+/g, '$1')
    .replace(/[，、]{2,}/g, '，')
    .replace(/，([。！？；])/g, '$1')
    .replace(/^[，、；\s]+/, '')
    .trim();
}

function formatIntermissionNoticeText(section?: string): string {
  const label = (section && INTERMISSION_TITLES[section]) || '换季间章';
  if (section === 'INT_Y3_WINTER_04') {
    return `【${label} · 圆满收官】炉火渐暖，奔波两载的疲惫悄然褪去。第 4 年初春已至，王宫偏殿受诏觐见在即。`;
  }
  return `【${label} · 暂歇】四季流转，安宁的暖意抚平了些许旅途疲惫。本段日常已收录至跨周目记忆目录。`;
}

/**
 * Resolve which stages are played in an expedition run.
 * When NG+ Elite Skip is active, only mid-bosses and the final boss are fought while full rewards still apply.
 */
export function getExpeditionStagePlan(
  expedition: ExpeditionDef,
  eliteSkipActive: boolean
): ExpeditionStageDef[] {
  if (!eliteSkipActive || expedition.ngPlusEliteSkipStages.length === 0) {
    return expedition.stages;
  }
  const allowed = new Set(expedition.ngPlusEliteSkipStages);
  const filtered = expedition.stages.filter((s) => allowed.has(s.stage));
  return filtered.length > 0 ? filtered : expedition.stages;
}

/**
 * Pure cumulative helper for PermanentPartyGrowth.
 */
export function mergePermanentPartyGrowth(
  base?: PermanentPartyGrowth,
  delta?: PermanentPartyGrowth
): PermanentPartyGrowth {
  if (!delta) return { ...(base || {}) };
  return {
    hp: (base?.hp || 0) + (delta.hp || 0),
    atk: (base?.atk || 0) + (delta.atk || 0),
    def: (base?.def || 0) + (delta.def || 0),
    spd: (base?.spd || 0) + (delta.spd || 0),
    mdefPct: (base?.mdefPct || 0) + (delta.mdefPct || 0),
    breakEfficiencyPct: (base?.breakEfficiencyPct || 0) + (delta.breakEfficiencyPct || 0),
  };
}

/**
 * Apply final expedition clear rewards strictly honoring 0 affection / 0 trust,
 * hidden merits +1, funds + Felis bonus cap, permanent party growth, skill upgrades, items, and cleared_dungeons.
 */
export function applyExpeditionFinalRewards(
  run: RunState,
  meta: MetaState,
  expedition: ExpeditionDef,
  felisActive: boolean
): { nextRun: RunState; nextMeta: MetaState; felisBonusSilver: number } {
  const rw = expedition.rewards;
  const felisBonusSilver = felisActive ? Math.min(rw.funds, rw.felisSilverBonusCap) : 0;
  const nextInventory = { ...run.inventory };
  let awakeningBonus = 0;

  for (const item of rw.items || []) {
    nextInventory[item.id] = (nextInventory[item.id] || 0) + (item.qty || 1);
    if (meta.ng_plus_active && item.ngPlusAwakeningBonus) {
      awakeningBonus += item.ngPlusAwakeningBonus;
    }
  }

  const nextGrowth = mergePermanentPartyGrowth(run.permanentPartyGrowth, rw.permanentPartyGrowth);
  const nextUpgrades = [...new Set([...(run.skillUpgrades || []), ...(rw.skillUpgrades || [])])];

  const nextRun: RunState = {
    ...run,
    macro: {
      ...run.macro,
      merits: run.macro.merits + rw.meritsDelta,
      funds: run.macro.funds + rw.funds + felisBonusSilver,
    },
    protagonist: {
      ...run.protagonist,
      awakening: Math.min(100, run.protagonist.awakening + awakeningBonus),
    },
    inventory: nextInventory,
    permanentPartyGrowth: nextGrowth,
    skillUpgrades: nextUpgrades,
  };

  const nextMeta: MetaState = {
    ...meta,
    cleared_dungeons: [...new Set([...(meta.cleared_dungeons || []), expedition.expeditionId])],
  };

  return { nextRun, nextMeta, felisBonusSilver };
}

// ============================================================
// THEATER QUEUE DIFFERENTIAL MINI-THEATERS (SLOTS S1..S4)
// Formula: count = min(2, max(1, ceil(Q / S)))
// ============================================================
export const THEATER_QUEUE_VIGNETTES: TheaterQueueVignette[] = [
  {
    id: 'theater_fidelia_scabbard',
    heroineId: 'fidelia',
    heroineName: '菲德莉娅',
    title: '营火小剧场 · 白银剑鞘上的擦痕',
    subtitle: '信赖羁绊差分幕间',
    bg: 'BG-25',
    lines: [
      { text: '远征回营的夜风有些凉。菲德莉娅坐在篝火边，正用浸过松节油的细布反复擦拭长剑护手上的缺口。' },
      {
        speaker: '菲德莉娅',
        text: '「督察使，今日突阵时你又习惯性地把左翼露给了我……倒不是责怪你，只是若换作刚认识那时，你绝不会把后背交得这么干脆。」',
      },
      {
        speaker: '雷文',
        text: '「因为我知道副团长的剑锋永远比敌人的冷箭快半步。」',
      },
      {
        speaker: '菲德莉娅',
        text: '「……油嘴滑舌。不过既然你这么说，下一仗的左翼，依然由我替你守着便是。」',
      },
    ],
  },
  {
    id: 'theater_karen_whetstone',
    heroineId: 'karen',
    heroineName: '卡莲',
    title: '营火小剧场 · 半块烤饼与粗磨石',
    subtitle: '信赖羁绊差分幕间',
    bg: 'BG-25',
    lines: [
      { text: '火星在铁锅底下噼啪作响。卡莲把沉重的大剑横在膝头，一边啃着烤得焦香的麦饼，一边斜眼打量你。' },
      {
        speaker: '卡莲',
        text: '「喂，老实交代，刚才那一记合击是不是故意把收尾让给我砍的？我可不需要谁让着我刷战功。」',
      },
      {
        speaker: '雷文',
        text: '「那是你的大剑破防最利索。再说，早点收工，晚上还能赶上热汤。」',
      },
      {
        speaker: '卡莲',
        text: '「嘁，算你会说话。喏，锅里最大那块肉我给你留着了，别等会儿跟猫丫头抢输了哭鼻子。」',
      },
    ],
  },
  {
    id: 'theater_felis_coin',
    heroineId: 'felis',
    heroineName: '菲莉丝',
    title: '营火小剧场 · 银铃与多出来的一枚银币',
    subtitle: '信赖羁绊差分幕间',
    bg: 'BG-07',
    lines: [
      { text: '清点完战利品账本后，菲莉丝屈指一弹，一枚擦得锃亮的银币在油灯下划出一道银弧，稳稳落进你掌心。' },
      {
        speaker: '菲莉丝',
        text: '「别瞪眼呀督察官大人，这可不是顺来的赃款——是刚才黑市行商听说是咱们清的道，硬塞的茶水钱。」',
      },
      {
        speaker: '菲莉丝',
        text: '「按规矩归公，不过要是大人肯拿它请我喝一杯加蜜的暖酒，我下次替你多盯两倍的暗哨也行哦？」',
      },
    ],
  },
  {
    id: 'theater_aurelia_ledger',
    heroineId: 'aurelia',
    heroineName: '奥蕾莉亚',
    title: '营火小剧场 · 折扇后的商路账本',
    subtitle: '信赖羁绊差分幕间',
    bg: 'BG-07',
    lines: [
      { text: '奥蕾莉亚合上描金折扇，指尖轻轻点在刚核对完的商队补给清单上，眉梢带着一丝不易察觉的笑意。' },
      {
        speaker: '奥蕾莉亚',
        text: '「这一趟远征的损耗比我预估的少了三成。督察使，你倒是比内务府那些只会盖红章的老爷们划算得多。」',
      },
      {
        speaker: '奥蕾莉亚',
        text: '「既如此，下季度的补给马车我会多压两箱上等伤药。可别辜负了多尔商会的长期投资。」',
      },
    ],
  },
  {
    id: 'theater_milia_cloak',
    heroineId: 'milia',
    heroineName: '米蕾',
    title: '安全屋小剧场 · 叠好的红披风与暖手炉',
    subtitle: '羁绊差分幕间',
    bg: 'BG-05',
    lines: [
      { text: '推开安全屋阁楼的木门时，暖灯下正飘着烤麦饼的香气。米蕾把烘得温热的红披风认真折好，轻轻递到你手里。' },
      {
        speaker: '米蕾',
        text: '「雷文，外头的风还很冷吧？披风下摆沾的泥点我已经刷干净了，炭炉里也给你留了热水。」',
      },
      {
        speaker: '米蕾',
        text: '「每次听见你上楼梯的脚步声，我就会觉得……不管外面的路有多长，这里永远不会熄灯。」',
      },
    ],
  },
  {
    id: 'theater_anima_poultice',
    heroineId: 'anima',
    heroineName: '安妮玛',
    title: '安全屋小剧场 · 苦艾药膏与静默祈祷',
    subtitle: '羁绊差分幕间',
    bg: 'BG-03',
    lines: [
      { text: '安妮玛把研好的淡绿色草药膏装进小陶罐，指尖沾着清苦的艾草香，轻声递到你手边。' },
      {
        speaker: '安妮玛',
        text: '「远征归来的人总习惯把旧伤藏在袖口里。这罐药膏不刺痛，夜里肩胛发酸时记得涂一点。」',
      },
      {
        speaker: '安妮玛',
        text: '「愿下一次推开门时，大家都能比今天更平安地回来。」',
      },
    ],
  },
];

const SLOT_REMAINING_MAP: Record<'S1' | 'S2' | 'S3' | 'S4', number> = {
  S1: 4,
  S2: 3,
  S3: 2,
  S4: 1,
};

/**
 * Evaluate differential heroine mini-theaters for Theater Queue Slot S1..S4
 * using exact pacing formula: min(2, max(1, ceil(Q / S))).
 */
export function evaluateTheaterQueueForSlot(
  run: RunState,
  slotId: 'S1' | 'S2' | 'S3' | 'S4'
): { triggered: TheaterQueueVignette[]; remainingSlots: number; totalQueueSize: number } {
  const viewed = new Set(run.viewedTheaters || []);
  const eligible = THEATER_QUEUE_VIGNETTES.filter((v) => {
    if (viewed.has(v.id)) return false;
    const rel = run.heroines[v.heroineId];
    if (!rel || !rel.recruited) return false;
    return rel.affection >= 25 || rel.trust >= 30;
  });

  const S = SLOT_REMAINING_MAP[slotId] || 1;
  const Q = eligible.length;
  if (Q === 0) {
    return { triggered: [], remainingSlots: S, totalQueueSize: 0 };
  }
  const count = Math.min(2, Math.max(1, Math.ceil(Q / S)));
  return {
    triggered: eligible.slice(0, count),
    remainingSlots: S,
    totalQueueSize: Q,
  };
}

/**
 * Compile crimson_scar_y2_y3_expedition_v1.json into runtime StoryNode graph.
 */
export function compileExpeditionChapter(): Record<string, StoryNode> {
  const rawNodes = (expeditionRaw.nodes as any[]) || [];
  const map: Record<string, StoryNode> = {};
  let lastBg = 'BG-25';
  let currentSceneId = 'EXP_Y2_SPRING_01';

  // Preprocess: merge stray single-quote line `int_y2_winter_02_n0112` ("」") into previous node cleanly
  const mergedRaw: any[] = [];
  for (let i = 0; i < rawNodes.length; i++) {
    const cur = { ...rawNodes[i] };
    const nextRaw = rawNodes[i + 1];
    if (
      nextRaw &&
      typeof nextRaw.text === 'string' &&
      nextRaw.text.trim() === '」' &&
      nextRaw.id === cur.next
    ) {
      cur.text = `${(cur.text || '').trimEnd()}」`;
      cur.next = nextRaw.next;
      mergedRaw.push(cur);
      i += 1; // skip the stray quote node
    } else {
      mergedRaw.push(cur);
    }
  }

  for (const raw of mergedRaw) {
    if (raw.bg) lastBg = raw.bg;

    let resetStageRoster = false;
    if (raw.type === 'subtitle' && typeof raw.text === 'string') {
      const sceneMatch = raw.text.match(/Scene\s+[A-Za-z0-9-]+/);
      if (sceneMatch) {
        currentSceneId = sceneMatch[0];
        resetStageRoster = true;
      } else if (raw.section) {
        currentSceneId = raw.section;
        resetStageRoster = true;
      }
    }

    const rawText: string = typeof raw.text === 'string' ? raw.text : '';
    const isNgMicro = NG_PLUS_MICRO_PREFIX.test(rawText);
    const cleanedText = isNgMicro ? rawText.replace(NG_PLUS_MICRO_PREFIX, '').trim() : rawText;

    const isNarrationSpeaker = raw.speaker === '旁白' || isNgMicro;
    let nodeType: StoryNode['type'] = raw.type;
    if (raw.type === 'chapter_end') {
      nodeType = 'ending';
    } else if (raw.type === 'dialogue' && isNarrationSpeaker) {
      nodeType = 'narration';
    }

    const finalText =
      nodeType === 'dialogue'
        ? cleanDialogueForExpedition(cleanedText)
        : nodeType === 'system_notice' && raw.effects?.recordSeenScene
        ? formatIntermissionNoticeText(raw.section)
        : cleanedText;

    const silentEffects: StoryEffects = {};
    if (SECTION_TIMELINE_OVERRIDES[raw.id]) {
      silentEffects.advanceTimeline = SECTION_TIMELINE_OVERRIDES[raw.id];
    }
    if (raw.effects && typeof raw.effects === 'object') {
      if (typeof raw.effects.soul_wear === 'number' && raw.effects.soul_wear !== 0) {
        silentEffects.protagonist = {
          ...(silentEffects.protagonist || {}),
          soul_wear: raw.effects.soul_wear,
        };
      }
    }

    const sprites: StoryNode['sprites'] = Array.isArray(raw.sprites)
      ? raw.sprites
          .map((s: any) =>
            typeof s === 'string'
              ? { id: s, pos: 'center' as const }
              : s && s.id
              ? { id: s.id, pos: (s.pos || 'center') as 'left' | 'right' | 'center' }
              : null
          )
          .filter(Boolean) as StoryNode['sprites']
      : undefined;

    if (nodeType === 'ending') {
      map[raw.id] = {
        id: raw.id,
        chapterId: 'EXPEDITION_Y2_Y3',
        section: raw.section,
        sceneId: currentSceneId,
        type: 'ending',
        bg: raw.bg || lastBg,
        bgm: raw.bgm,
        title: '第 2～3 年：四副本战功远征与换季间章 · 圆满收官',
        subtitle: finalText,
        endingId: 'EXPEDITION_Y2_Y3_CLEAR',
        endingCategory: 'chapter_clear',
        unlocks: [
          '四座远征副本全线告捷 · 隐藏战功满额达成（4/4）',
          '四季换季废萌间章已全部收录至跨周目已读目录',
          '正式锁定第 4 年初春 · 第三章《沙漏的裂纹与白衣之毒》热插拔入口',
        ],
        next: null,
      };
      continue;
    }

    map[raw.id] = {
      id: raw.id,
      chapterId: 'EXPEDITION_Y2_Y3',
      section: raw.section,
      sceneId: currentSceneId,
      resetStageRoster,
      type: nodeType,
      bg: raw.bg || lastBg,
      bgm: raw.bgm,
      se: raw.se,
      speaker: nodeType === 'dialogue' ? raw.speaker : undefined,
      sprites,
      text: finalText,
      next: raw.next ?? null,
      expeditionId: raw.expeditionId,
      allowNgPlusEliteSkip: Boolean(raw.allowNgPlusEliteSkip),
      ngPlusEliteSkipStages: Array.isArray(raw.ngPlusEliteSkipStages) ? raw.ngPlusEliteSkipStages : undefined,
      recordClearedDungeon: raw.effects?.recordClearedDungeon,
      recordSeenScene: raw.effects?.recordSeenScene,
      triggerTheaterQueueSlot: raw.effects?.triggerTheaterQueueSlot,
      isNgPlusOnly: isNgMicro,
      silentEffects: Object.keys(silentEffects).length > 0 ? silentEffects : undefined,
    };
  }

  return map;
}
