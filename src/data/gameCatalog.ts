import type {
  AccessoryDef,
  ChapterId,
  ConsumableDef,
  SandboxTurnConfig,
  SupportCardDef,
  UnitSkillDef,
  WeaponDef,
  WorldMapLandmark,
} from '../types/game';

// ============================================================
// 1. EXP & LEVEL PROGRESSION CURVE
// ============================================================
export function expRequiredForNextLevel(level: number): number {
  const safeLv = Math.max(1, Math.floor(level));
  return Math.round(60 * Math.pow(safeLv, 1.55));
}

export function applyExpGain(
  currentLevel: number,
  currentExp: number,
  expGain: number
): { level: number; exp: number; nextLevelExp: number; leveledUp: boolean } {
  let lv = currentLevel;
  let exp = currentExp + Math.max(0, Math.round(expGain));
  let req = expRequiredForNextLevel(lv);
  let leveledUp = false;
  while (exp >= req && lv < 30) {
    exp -= req;
    lv += 1;
    req = expRequiredForNextLevel(lv);
    leveledUp = true;
  }
  return { level: lv, exp, nextLevelExp: req, leveledUp };
}

// ============================================================
// 2. CHAPTER REGISTRY (PROLOGUE–CH2 PLAYABLE + CH3–CH5 HOT-PLUG SLOTS)
// ============================================================
export interface ChapterMetaInfo {
  id: ChapterId;
  shortLabel: string;
  title: string;
  eraLabel: string;
  playable: boolean;
  entryNode: string;
  reservedNote?: string;
}

export const CHAPTER_CATALOG: ChapterMetaInfo[] = [
  {
    id: 'PROLOGUE',
    shortLabel: '序章',
    title: '序章：绯红之刻与燃烧王座',
    eraLabel: '第 1 年 · 11 月 14 日 · 雨夜',
    playable: true,
    entryNode: 'p0_n0001',
  },
  {
    id: 'CHAPTER_01',
    shortLabel: '第一章',
    title: '第一章：红披风与黑夜集市',
    eraLabel: '第 1 年 · 11 月 15 日 · 深秋',
    playable: true,
    entryNode: 'c1_n0001',
  },
  {
    id: 'CHAPTER_02',
    shortLabel: '第二章',
    title: '第二章：镀金铠甲与饥饿之冬',
    eraLabel: '第 2 年 · 1 月 12 日 · 严冬',
    playable: true,
    entryNode: 'c2_n0001',
  },
  {
    id: 'EXPEDITION_Y2_Y3',
    shortLabel: '第 2～3 年远征与间章',
    title: '第 2～3 年：四副本战功远征与换季间章',
    eraLabel: '第 2 年初春 ～ 第 3 年岁末',
    playable: true,
    entryNode: 'exp01_intro',
  },
  {
    id: 'CHAPTER_03',
    shortLabel: '第三章',
    title: '第三章：沙漏的裂纹与白衣之毒',
    eraLabel: '第 4 年初春',
    playable: true,
    entryNode: 'c3_n0001',
  },
  {
    id: 'CHAPTER_04',
    shortLabel: '第四章',
    title: '第四章：圣辉裂隙与深冬审讯',
    eraLabel: '第 4 年 · 深冬',
    playable: true,
    entryNode: 'c4_n0001',
  },
  {
    id: 'CHAPTER_05A',
    shortLabel: '第五章 A',
    title: '第五章 A · 真反叛线',
    eraLabel: '第 5 年 · 决战前夜',
    playable: true,
    entryNode: 'c5a_n0001',
  },
];

// ============================================================
// 3. SIGNATURE WEAPONS (Lv 1–5 TEMPERING AT BLACKSMITH)
// ============================================================
export const WEAPON_CATALOG: Record<string, WeaponDef> = {
  wpn_reven_blade: {
    id: 'wpn_reven_blade',
    ownerId: 'reven',
    name: '督察逆刃 · 淬火长剑',
    baseAtk: 14,
    atkPerLevel: 7,
    bonusSpd: 1,
    passiveDesc: '精准命中弱点时额外回复 1 点个人 TP，强化至 Lv.3 起破盾效率提升。',
    temperCosts: [25, 45, 80, 130],
  },
  wpn_fidelia_lance: {
    id: 'wpn_fidelia_lance',
    ownerId: 'fidelia',
    name: '白银法典 · 圣银长剑',
    baseAtk: 11,
    atkPerLevel: 5,
    bonusDefPerLevel: 5,
    passiveDesc: '每级锻造同步提升防御力与剑锋穿刺力，稳固前排阵线。',
    temperCosts: [25, 45, 80, 130],
  },
  wpn_karen_greatsword: {
    id: 'wpn_karen_greatsword',
    ownerId: 'karen',
    name: '红莲焦土 · 重锋大剑',
    baseAtk: 17,
    atkPerLevel: 8,
    passiveDesc: '厚重剑脊对已破盾目标造成更高终结伤害。',
    temperCosts: [30, 50, 85, 140],
  },
};

// ============================================================
// 4. ACCESSORIES (EQUIP SLOT 2)
// ============================================================
export const ACCESSORY_CATALOG: Record<string, AccessoryDef> = {
  acc_red_cloak_clasp: {
    id: 'acc_red_cloak_clasp',
    name: '旧红披风铜扣',
    price: 0,
    hpBonus: 25,
    defBonus: 4,
    desc: '磨损却结实的军用铜扣，提升最大生命 +25、防御 +4。',
  },
  acc_silver_oath_seal: {
    id: 'acc_silver_oath_seal',
    name: '第一近卫队银徽',
    price: 45,
    defBonus: 10,
    hpBonus: 35,
    desc: '刻有白银法典纹章的佩徽，提升防御 +10、最大生命 +35。',
  },
  acc_blackmarket_compass: {
    id: 'acc_blackmarket_compass',
    name: '黑市夜行怀针',
    price: 50,
    spdBonus: 4,
    critBonus: 0.08,
    desc: '暗巷斥候偏爱的便携指北针，提升速度 +4、暴击率 +8%。',
  },
  acc_ember_whetstone: {
    id: 'acc_ember_whetstone',
    name: '赤锤余烬磨刀石',
    price: 55,
    atkBonus: 12,
    critBonus: 0.05,
    desc: '打铁老匠人留下的热锻砥石，提升攻击 +12、暴击率 +5%。',
  },
  acc_golden_scale_brooch: {
    id: 'acc_golden_scale_brooch',
    name: '黄金天平胸针',
    price: 75,
    atkBonus: 10,
    defBonus: 8,
    spdBonus: 2,
    desc: '多尔商会高级信物，均衡强化攻击 +10、防御 +8、速度 +2。',
  },
};

// ============================================================
// 5. 7 CORE CONSUMABLES (MAX 3 PER BATTLE, ZERO-LOSS REFUND ON DEFEAT)
// ============================================================
export const CONSUMABLE_CATALOG: Record<string, ConsumableDef> = {
  item_herb_pack: {
    id: 'item_herb_pack',
    name: '苦艾止血草药包',
    price: 12,
    iconKey: 'herb_pack',
    target: 'ally',
    healPct: 0.45,
    cleanse: true,
    shopAvailable: true,
    desc: '回复单体 45% 最大 HP 并清除 1 层异常状态。',
  },
  item_hot_pie: {
    id: 'item_hot_pie',
    name: '刚出炉的热肉饼',
    price: 15,
    iconKey: 'hot_pie',
    target: 'ally',
    healPct: 0.35,
    tpGain: 1,
    shopAvailable: true,
    desc: '回复单体 35% 最大 HP 并令其立刻获得 +1 TP（亦可在第一章触发关键剧情）。',
  },
  item_smoke_bomb: {
    id: 'item_smoke_bomb',
    name: '黑市硫磺烟雾弹',
    price: 18,
    iconKey: 'smoke_bomb',
    target: 'all_enemies',
    shieldDamage: 1,
    breakAttr: 'mental',
    atkDebuffPct: 0.2,
    shopAvailable: true,
    desc: '全体心理削盾 1 格，并降低敌方攻击 20%（可干扰蓄力）。',
  },
  item_crimson_tonic: {
    id: 'item_crimson_tonic',
    name: '绯红强心秘剂',
    price: 24,
    iconKey: 'tonic',
    target: 'ally',
    tpGain: 2,
    healHp: 45,
    shopAvailable: true,
    desc: '瞬间令单体获得 +2 TP 并回复 45 HP，用于抢占破盾窗口。',
  },
  item_absinthe_elixir: {
    id: 'item_absinthe_elixir',
    name: '安妮玛 · 苦艾全队合剂',
    price: 30,
    iconKey: 'antidote',
    target: 'all_allies',
    healPct: 0.35,
    cleanse: true,
    shopAvailable: true,
    desc: '全队回复 35% 最大 HP 并清除流血与束缚状态。',
  },
  item_shock_grenade: {
    id: 'item_shock_grenade',
    name: '蒂克塔 · 高频震爆弹',
    price: 32,
    iconKey: 'shock_grenade',
    target: 'enemy',
    damage: 95,
    shieldDamage: 2,
    breakAttr: 'magitech',
    shopAvailable: true,
    desc: '无视护甲造成 95 点魔导震荡伤害，并直接削减目标 2 格护盾。',
  },
  item_armor_piercer_proto: {
    id: 'item_armor_piercer_proto',
    name: '高频破甲原型弹',
    price: 0,
    iconKey: 'shock_grenade',
    target: 'enemy',
    damage: 140,
    shieldDamage: 5,
    breakAttr: 'magitech',
    defDebuffPct: 0.5,
    shopAvailable: false,
    desc: '蒂克塔特制原型弹：瞬间击碎目标 5 格护盾并永久削减 50% 防御。',
  },
};

export const SHOP_ITEM_IDS = [
  'item_herb_pack',
  'item_hot_pie',
  'item_smoke_bomb',
  'item_crimson_tonic',
  'item_absinthe_elixir',
  'item_shock_grenade',
];

// ============================================================
// 6. FRONTLINE UNITS BASE STATS & A/B SKILL MODULES
// ============================================================
export interface FrontlineHeroDef {
  id: string;
  name: string;
  moniker: string;
  roleLabel: string;
  baseHp: number;
  hpPerLv: number;
  baseAtk: number;
  atkPerLv: number;
  baseDef: number;
  defPerLv: number;
  baseSpd: number;
  primaryAttr: 'slash' | 'pierce';
  passiveName: string;
  passiveDesc: string;
  moduleLabels: { A: string; B: string };
  skills: UnitSkillDef[];
}

export const FRONTLINE_HEROES: Record<string, FrontlineHeroDef> = {
  reven: {
    id: 'reven',
    name: '雷文',
    moniker: '绯红刻痕 · 逆刃',
    roleLabel: '前排主力 · 斩击 / 破阵指挥',
    baseHp: 145,
    hpPerLv: 22,
    baseAtk: 24,
    atkPerLv: 4,
    baseDef: 15,
    defPerLv: 2.4,
    baseSpd: 18,
    primaryAttr: 'slash',
    passiveName: '逆时洞察',
    passiveDesc: '攻击命中敌方弱点时额外回复 1 点个人 TP；全队对破盾目标伤害稳定增幅。',
    moduleLabels: {
      A: 'A 模组 · 逆刃速破',
      B: 'B 模组 · 督察压制',
    },
    skills: [
      {
        id: 'reven_basic',
        name: '平斩 · 试探',
        module: 'BASE',
        tpCost: 0,
        attr: 'slash',
        mult: 1.0,
        shieldBreak: 1,
        target: 'enemy',
        desc: '斩击单体，回复 +1 TP（命中弱点额外 +1 TP）。',
      },
      {
        id: 'reven_a1',
        name: '绯红二连斩',
        module: 'A',
        tpCost: 2,
        attr: 'slash',
        mult: 1.55,
        shieldBreak: 2,
        target: 'enemy',
        desc: '双段快速斩击，对弱斩目标削盾 2 格。',
      },
      {
        id: 'reven_a2',
        name: '奥义 · 绯红刻痕终结',
        module: 'A',
        tpCost: 3,
        attr: 'slash',
        mult: 2.35,
        shieldBreak: 2,
        target: 'enemy',
        isUltimate: true,
        special: 'ignore_def_half',
        desc: '无视 50% 防御的重斩处决，破盾期爆发毁灭性伤害。',
      },
      {
        id: 'reven_b1',
        name: '赤金威压喝斥',
        module: 'B',
        tpCost: 2,
        attr: 'mental',
        mult: 1.15,
        shieldBreak: 2,
        target: 'all_enemies',
        special: 'armor_crack',
        desc: '以特派官威慑全体敌人，造成心理削盾并附加防御 -15%。',
      },
      {
        id: 'reven_b2',
        name: '奥义 · 逆刃战线号令',
        module: 'B',
        tpCost: 3,
        attr: 'pierce',
        mult: 1.85,
        shieldBreak: 2,
        target: 'enemy',
        isUltimate: true,
        special: 'team_rally',
        desc: '精准贯穿敌方破绽，同时令全队攻击 +20%。',
      },
    ],
  },
  fidelia: {
    id: 'fidelia',
    name: '菲德莉娅·冯·凯特',
    moniker: '白银法典 · 圣剑',
    roleLabel: '前排主力 · 穿刺 / 铁壁护卫',
    baseHp: 175,
    hpPerLv: 28,
    baseAtk: 20,
    atkPerLv: 3.4,
    baseDef: 22,
    defPerLv: 3.4,
    baseSpd: 16,
    primaryAttr: 'pierce',
    passiveName: '白银法典的庇护',
    passiveDesc: '横持圣银长剑戒备时吸引敌方火力并大幅减伤，保护脆皮队友与后排。',
    moduleLabels: {
      A: 'A模组 · 白银誓剑',
      B: 'B模组 · 圣银破甲',
    },
    skills: [
      {
        id: 'fidelia_basic',
        name: '圣银直刺',
        module: 'BASE',
        tpCost: 0,
        attr: 'pierce',
        mult: 1.0,
        shieldBreak: 1,
        target: 'enemy',
        desc: '以圣银长剑精准直刺单体，回复 +1 TP（命中弱刺额外 +1 TP）。',
      },
      {
        id: 'fidelia_a1',
        name: '横剑铁壁嘲讽',
        module: 'A',
        tpCost: 1,
        attr: 'support',
        mult: 0,
        shieldBreak: 0,
        target: 'self',
        special: 'taunt_guard',
        desc: '横持圣银长剑进入铁壁守势（受到伤害减半，防御 +35%）并吸引单体攻击。',
      },
      {
        id: 'fidelia_a2',
        name: '奥义 · 圣银贯刺破阵',
        module: 'A',
        tpCost: 3,
        attr: 'pierce',
        mult: 1.9,
        shieldBreak: 3,
        target: 'enemy',
        isUltimate: true,
        desc: '以剑脊震开敌方架势再接全力圣银贯刺，强力削减 3 格护盾。',
      },
      {
        id: 'fidelia_b1',
        name: '铆钉撬甲连突',
        module: 'B',
        tpCost: 2,
        attr: 'pierce',
        mult: 1.45,
        shieldBreak: 2,
        target: 'enemy',
        special: 'armor_crack',
        desc: '以圣银长剑专攻重甲缝隙的双段穿刺，降低目标防御 20%。',
      },
      {
        id: 'fidelia_b2',
        name: '奥义 · 骑士团荣耀突击',
        module: 'B',
        tpCost: 3,
        attr: 'pierce',
        mult: 2.15,
        shieldBreak: 2,
        target: 'enemy',
        isUltimate: true,
        special: 'team_rally',
        desc: '全速圣银长剑贯穿并鼓舞士气，全队攻击 +15%。',
      },
    ],
  },
  karen: {
    id: 'karen',
    name: '卡莲·菲尔',
    moniker: '红莲焦土 · 孤剑',
    roleLabel: '前排主力 · 斩击 / 狂焰爆发',
    baseHp: 155,
    hpPerLv: 24,
    baseAtk: 28,
    atkPerLv: 4.8,
    baseDef: 14,
    defPerLv: 2.0,
    baseSpd: 19,
    primaryAttr: 'slash',
    passiveName: '余烬斗志',
    passiveDesc: '高攻高速的正面强攻手，擅长在敌方破盾后一锤定音。',
    moduleLabels: {
      A: 'A 模组 · 红莲孤锋',
      B: 'B 模组 · 焦土横扫',
    },
    skills: [
      {
        id: 'karen_basic',
        name: '重剑平劈',
        module: 'BASE',
        tpCost: 0,
        attr: 'slash',
        mult: 1.05,
        shieldBreak: 1,
        target: 'enemy',
        desc: '势大力沉的单体斩击，回复 +1 TP。',
      },
      {
        id: 'karen_a1',
        name: '烈焰裂伤斩',
        module: 'A',
        tpCost: 2,
        attr: 'slash',
        mult: 1.65,
        shieldBreak: 2,
        target: 'enemy',
        special: 'bleed_strike',
        desc: '炽热重斩并附加 2 回合撕裂灼伤。',
      },
      {
        id: 'karen_a2',
        name: '奥义 · 红莲焦土断岳',
        module: 'A',
        tpCost: 3,
        attr: 'slash',
        mult: 2.55,
        shieldBreak: 2,
        target: 'enemy',
        isUltimate: true,
        desc: '凌空跃起劈落赤红剑气，对破盾目标造成毁灭级伤害。',
      },
      {
        id: 'karen_b1',
        name: '焦土弧光横扫',
        module: 'B',
        tpCost: 2,
        attr: 'slash',
        mult: 1.2,
        shieldBreak: 1,
        target: 'all_enemies',
        desc: '横扫敌方全体，快速清理杂兵与炸药掷弹手。',
      },
      {
        id: 'karen_b2',
        name: '奥义 · 燃血狂剑架势',
        module: 'B',
        tpCost: 3,
        attr: 'slash',
        mult: 2.1,
        shieldBreak: 3,
        target: 'enemy',
        isUltimate: true,
        special: 'self_buff_atk',
        desc: '重剑连斩削盾 3 格，并令自身进入攻击 +25% 激昂状态。',
      },
    ],
  },
};

// ============================================================
// 7. 4-TIER INDEPENDENT CD SUPPORT CARDS (2 / 3 / 4 / 5 TURNS)
// ============================================================
export const SUPPORT_CARD_CATALOG: Record<string, SupportCardDef> = {
  milia: {
    id: 'milia',
    heroineId: 'milia',
    name: '幼年米蕾 · 暖心微光',
    cdTurns: 2,
    attr: 'support',
    desc: '单体回复 30% HP 并驱散 1 层异常状态，同时为目标补充 +1 TP。',
    cutinQuote: '「大哥哥加油……米蕾在这里看着你呢！」',
    effectKind: 'heal_single',
  },
  felis: {
    id: 'felis',
    heroineId: 'felis',
    name: '菲莉丝 · 黑市烟雾弹',
    cdTurns: 3,
    attr: 'mental',
    desc: '敌方全体心理削盾 1 格 + 攻击 -25%（常驻被动：战后银币翻倍，单战上限 +150 S）。',
    cutinQuote: '「嘿嘿，眼睛闭好咯——黑市特调烟雾管够！」',
    effectKind: 'smoke_screen',
  },
  ticta: {
    id: 'ticta',
    heroineId: 'ticta',
    name: '蒂克塔 · 高频魔导震荡弹',
    cdTurns: 3,
    attr: 'magitech',
    desc: '无视物防对目标造成魔导震荡伤害并直接削盾 2 格（专克重甲与魔导锁）。',
    cutinQuote: '「频段校准完毕！听听这块脆铁壳裂开的声音吧！」',
    effectKind: 'magitech_shock',
  },
  anima: {
    id: 'anima',
    heroineId: 'anima',
    name: '安妮玛 · 苦艾急救',
    cdTurns: 4,
    attr: 'support',
    desc: '全队回复 35% 最大 HP 并清除异常状态。',
    cutinQuote: '「请深呼吸……苦艾的味道会稳住心跳的。」',
    effectKind: 'herb_aoe_heal',
  },
  aurelia: {
    id: 'aurelia',
    heroineId: 'aurelia',
    name: '奥蕾莉亚 · 黄金天平重金悬赏',
    cdTurns: 4,
    attr: 'mental',
    desc: '锁定敌方主目标施加【悬赏易伤 +25%】，并令我方全员攻击 +15%。',
    cutinQuote: '「别弄脏本小姐的投资——悬赏金加倍，给我把他们全拿下！」',
    effectKind: 'bounty_mark',
  },
  elena: {
    id: 'elena',
    heroineId: 'elena',
    name: '埃琳娜 · 旧贵族霜兰庇护',
    cdTurns: 5,
    attr: 'support',
    desc: '全队防御 +30% 并回复 25% HP，抵御严冬与高额蓄力重击。',
    cutinQuote: '「瓦尔海特家的旧印虽已蒙尘，仍愿为诸位遮挡风雪。」',
    effectKind: 'frost_ward',
  },
};

// ============================================================
// 8. STRATEGIC ASSIGNMENTS (CH2 UNLOCKED)
// ============================================================
export interface AssignmentTaskDef {
  id: string;
  name: string;
  district: string;
  turns: number;
  rewardSilver: number;
  rewardIntelAmount: number;
  rewardMorale: number;
  rewardItem?: string;
  allowChildMilia?: boolean;
  desc: string;
}

export const ASSIGNMENT_TASKS: AssignmentTaskDef[] = [
  {
    id: 'task_safehouse_logistics',
    name: '安全屋隐蔽后勤与草药分拣',
    district: 'slums',
    turns: 1,
    rewardSilver: 20,
    rewardIntelAmount: 5,
    rewardMorale: 10,
    rewardItem: 'item_herb_pack',
    allowChildMilia: true,
    desc: '在安全屋阁楼与地下暗室内整理补给、晾晒草药并照看隐蔽联络点，不抛头露面（可由幼年米蕾或成年同伴负责）。',
  },
  {
    id: 'task_slum_soup',
    name: '贫民窟平价粮发放与民心维稳',
    district: 'slums',
    turns: 1,
    rewardSilver: 25,
    rewardIntelAmount: 10,
    rewardMorale: 10,
    rewardItem: 'item_hot_pie',
    allowChildMilia: false,
    desc: '派遣已结盟的成年同伴协助街头分发平价热汤与黑麦，提升民心并带回热肉饼。',
  },
  {
    id: 'task_market_ledger',
    name: '商会区暗账盯梢与资金回笼',
    district: 'merchant',
    turns: 1,
    rewardSilver: 55,
    rewardIntelAmount: 15,
    rewardMorale: 0,
    allowChildMilia: false,
    desc: '派遣已结盟的成年同伴盯紧马库斯商行的运粮货道，带回 55 银币活动经费与商会区情报。',
  },
  {
    id: 'task_nobles_archive',
    name: '旧贵族区冷宫案卷誊抄',
    district: 'old_nobles',
    turns: 1,
    rewardSilver: 35,
    rewardIntelAmount: 18,
    rewardMorale: 5,
    rewardItem: 'item_herb_pack',
    allowChildMilia: false,
    desc: '派遣已结盟的成年同伴整理旧贵族世家的陈年税单与军费暗线，大幅提高旧贵族区情报度。',
  },
  {
    id: 'task_workshop_parts',
    name: '地下工坊魔导耗材采购',
    district: 'black_market',
    turns: 1,
    rewardSilver: 20,
    rewardIntelAmount: 12,
    rewardMorale: 0,
    rewardItem: 'item_shock_grenade',
    allowChildMilia: false,
    desc: '派遣已结盟的成年同伴在黑市废品堆淘换高频晶石，带回 1 枚高频震爆弹与少量银币。',
  },
];

// ============================================================
// 9. ELDON WORLD MAP HUB LANDMARKS (EXACT 9 COORDINATES)
// ============================================================
export const WORLD_MAP_LANDMARKS: WorldMapLandmark[] = [
  {
    id: 'loc_safehouse',
    name: '贫民窟安全屋',
    district: 'slums',
    xPct: 22,
    yPct: 68,
    crestColor: '#D92B3A',
    iconHint: '红披风与暖灯木屋菱形徽章',
    unlockedInCh1: true,
    unlockedInCh2: true,
  },
  {
    id: 'loc_clinic',
    name: '半地下医馆',
    district: 'slums',
    xPct: 34,
    yPct: 76,
    crestColor: '#3BA676',
    iconHint: '苦艾药草与微烛菱形徽章',
    unlockedInCh1: true,
    unlockedInCh2: true,
  },
  {
    id: 'loc_orphanage',
    name: '破旧孤儿院',
    district: 'slums',
    xPct: 16,
    yPct: 52,
    crestColor: '#E59838',
    iconHint: '屋檐铃铛与暖阳菱形徽章',
    unlockedInCh1: true,
    unlockedInCh2: true,
  },
  {
    id: 'loc_tavern',
    name: '黑夜地下酒馆',
    district: 'black_market',
    xPct: 52,
    yPct: 64,
    crestColor: '#9B2C5C',
    iconHint: '高脚酒杯与暗影钥匙菱形徽章',
    unlockedInCh1: true,
    unlockedInCh2: true,
  },
  {
    id: 'loc_blacksmith',
    name: '巷尾铁匠铺',
    district: 'black_market',
    xPct: 44,
    yPct: 48,
    crestColor: '#C86D2D',
    iconHint: '铁砧与赤锤齿轮菱形徽章',
    unlockedInCh1: true,
    unlockedInCh2: true,
  },
  {
    id: 'loc_merchant',
    name: '多尔商会区',
    district: 'merchant',
    xPct: 68,
    yPct: 44,
    crestColor: '#D4AF37',
    iconHint: '黄金天平菱形徽章',
    unlockedInCh1: false,
    unlockedInCh2: true,
  },
  {
    id: 'loc_nobles',
    name: '瓦尔海特旧宅',
    district: 'old_nobles',
    xPct: 76,
    yPct: 28,
    crestColor: '#4A6FA5',
    iconHint: '幽兰家徽菱形徽章',
    unlockedInCh1: false,
    unlockedInCh2: true,
  },
  {
    id: 'loc_cathedral',
    name: '圣辉大教堂',
    district: 'cathedral',
    xPct: 56,
    yPct: 22,
    crestColor: '#F0D27A',
    iconHint: '日轮圣徽菱形徽章',
    unlockedInCh1: false,
    unlockedInCh2: false,
  },
  {
    id: 'loc_palace',
    name: '纯白王城高塔',
    district: 'royal_palace',
    xPct: 82,
    yPct: 14,
    crestColor: '#8B1E24',
    iconHint: '王冠与沙漏高塔菱形徽章',
    unlockedInCh1: false,
    unlockedInCh2: false,
  },
];

export const SANDBOX_TURNS: Record<string, SandboxTurnConfig> = {
  turn_1: {
    turnId: 'turn_1',
    chapterId: 'CHAPTER_01',
    title: '第 1 年 · 11 月 15 日 · 白昼探索',
    dateLabel: '第 1 年 · 11 月 15 日',
    timeOfDay: '白昼',
    maxAp: 2,
    nextNodeAfterApDepleted: 'c1_n0344',
    allowShop: true,
    allowBlacksmith: true,
    allowAssignments: false,
    allowPatrolBattleId: 'BATTLE_CH01_ALLEY_PATROL',
    spots: [
      {
        spotId: 'spot_clinic',
        landmarkId: 'loc_clinic',
        name: '半地下医馆',
        district: 'slums',
        apCost: 1,
        ambientDesc: '挂着褪色白十字木牌的半地下室，空气里飘着淡淡的苦艾草药香与微弱烛火。',
        targetNodeId: 'c1_n0177',
        returnTurnId: 'turn_1',
      },
      {
        spotId: 'spot_tavern',
        landmarkId: 'loc_tavern',
        name: '黑夜地下酒馆',
        district: 'black_market',
        apCost: 1,
        ambientDesc: '昏暗油灯下鱼龙混杂的地下酒馆，木楼梯吱呀作响，传出低声讨价还价的嘈杂。',
        targetNodeId: 'c1_n0230',
        returnTurnId: 'turn_1',
      },
      {
        spotId: 'spot_attic',
        landmarkId: 'loc_safehouse',
        name: '贫民窟安全屋',
        district: 'slums',
        apCost: 1,
        ambientDesc: '炉火尚温的小阁楼，正午时分提着热麦粥回去看看屋里的动静。',
        targetNodeId: 'c1_n0287',
        returnTurnId: 'turn_1',
      },
    ],
  },
  turn_2: {
    turnId: 'turn_2',
    chapterId: 'CHAPTER_01',
    title: '第 1 年 · 11 月 16 日 · 战前摸排',
    dateLabel: '第 1 年 · 11 月 16 日',
    timeOfDay: '白昼',
    maxAp: 2,
    nextNodeAfterApDepleted: 'c1_n0615',
    allowShop: true,
    allowBlacksmith: true,
    allowAssignments: false,
    allowPatrolBattleId: 'BATTLE_CH01_ALLEY_PATROL',
    spots: [
      {
        spotId: 'spot_orphanage',
        landmarkId: 'loc_orphanage',
        name: '破旧孤儿院',
        district: 'slums',
        apCost: 1,
        ambientDesc: '寒风吹动破旧屋檐下的铁铃，院门虚掩着，似乎刚经历过一阵混乱。',
        targetNodeId: 'c1_n0487',
        returnTurnId: 'turn_2',
      },
      {
        spotId: 'spot_blacksmith',
        landmarkId: 'loc_blacksmith',
        name: '巷尾铁匠铺',
        district: 'black_market',
        apCost: 1,
        ambientDesc: '破油布棚下炉炭正红，铁砧敲击声清脆有力，空气中弥漫着焦煤与铁锈气息。',
        targetNodeId: 'c1_n0556',
        returnTurnId: 'turn_2',
      },
    ],
  },
  ch2_turn_1: {
    turnId: 'ch2_turn_1',
    chapterId: 'CHAPTER_02',
    title: '第 2 年 · 1 月 12 日 · 寒冬三线摸排',
    dateLabel: '第 2 年 · 1 月 12 日',
    timeOfDay: '严冬白昼',
    maxAp: 2,
    nextNodeAfterApDepleted: 'c2_n0357',
    allowShop: true,
    allowBlacksmith: true,
    allowAssignments: true,
    allowPatrolBattleId: 'BATTLE_CH01_ALLEY_PATROL',
    spots: [
      {
        spotId: 'spot_ch2_manor',
        landmarkId: 'loc_nobles',
        name: '瓦尔海特破落宅邸',
        district: 'old_nobles',
        apCost: 1,
        ambientDesc: '大雪压低了旧贵族区褪色的幽兰门徽，铁栅栏内隐约传来争执与呵斥声。',
        targetNodeId: 'c2_n0165',
        returnTurnId: 'ch2_turn_1',
      },
      {
        spotId: 'spot_ch2_workshop',
        landmarkId: 'loc_blacksmith',
        name: '贫民窟边缘 · 地下魔导工坊',
        district: 'black_market',
        apCost: 1,
        ambientDesc: '半掩的铁皮屋檐冒着缕缕蓝烟，废铁堆里不时传出齿轮卡顿与火花爆鸣。',
        targetNodeId: 'c2_n0233',
        returnTurnId: 'ch2_turn_1',
      },
      {
        spotId: 'spot_ch2_press',
        landmarkId: 'loc_tavern',
        name: '黑市暗巷 · 地下印刷所',
        district: 'black_market',
        apCost: 1,
        ambientDesc: '潮湿石阶尽头弥漫着浓重的铅字油墨香，铁门后人声鼎沸、群情激昂。',
        targetNodeId: 'c2_n0291',
        returnTurnId: 'ch2_turn_1',
      },
    ],
  },
  ch2_turn_2: {
    turnId: 'ch2_turn_2',
    chapterId: 'CHAPTER_02',
    title: '第 2 年 · 1 月 13 日 · 城外北仓总攻前整备',
    dateLabel: '第 2 年 · 1 月 13 日',
    timeOfDay: '破晓整备',
    maxAp: 1,
    nextNodeAfterApDepleted: 'c2_n0572',
    allowShop: true,
    allowBlacksmith: true,
    allowAssignments: true,
    allowPatrolBattleId: 'BATTLE_CH01_ALLEY_PATROL',
    spots: [
      {
        spotId: 'spot_ch2_north_raid',
        landmarkId: 'loc_merchant',
        name: '启程突袭 · 城外北仓雪原',
        district: 'merchant',
        apCost: 1,
        ambientDesc: '风雪渐紧，多尔商会与下城线的暗桩均已就位，随时可挥师直扑北仓。',
        targetNodeId: 'c2_n0572',
        returnTurnId: 'ch2_turn_2',
      },
    ],
  },
};

export const DISTRICT_LABELS: Record<string, string> = {
  slums: '下城贫民窟',
  black_market: '黑夜集市',
  merchant: '多尔商会区',
  old_nobles: '旧贵族区',
  cathedral: '圣辉教区',
  royal_palace: '纯白王城',
};
