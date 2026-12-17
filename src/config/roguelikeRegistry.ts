import rawBalanceConfig from './roguelike_balance_v2_1.json';
import { ROGUELIKE_CARD_SPLASH_ASSETS } from './assetRegistry';
import type { BreakAttr } from '../types/game';
import type {
  CharacterGuardrailProfile,
  PendingArchetypeSlot,
  PendingHeroineSpSlot,
  RelicStatModifiers,
  RoguelikeArchetypeDef,
  RoguelikeBalanceConfigV212,
  RoguelikeCharacterDef,
  RoguelikeRarity,
  RoguelikeRelicDef,
  RoguelikeSkillKit,
} from '../types/roguelike';

export const ROGUELIKE_BALANCE_CONFIG: RoguelikeBalanceConfigV212 =
  rawBalanceConfig as unknown as RoguelikeBalanceConfigV212;

export function buildDefaultGuardrails(
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG,
  overrides: Partial<CharacterGuardrailProfile> = {}
): CharacterGuardrailProfile {
  const defaults = config.expansion_slots.heroine_sp_expansion.mandatory_guardrail_defaults;
  return {
    basicAttackNetTpCap: defaults.basic_attack_net_tp_cap,
    passiveOrCounterTpMaxPerRound: defaults.passive_or_counter_tp_triggers_per_round_cap,
    ultMinTpCostAfterReduction: Math.max(
      config.formulas.ult_tp_cost_min_floor,
      defaults.ult_min_tp_cost_after_reduction
    ),
    bossTimestopImmunityRounds: Math.max(
      config.formulas.timestop_immunity_rounds,
      defaults.boss_timestop_immunity_rounds
    ),
    bossHardLockPushPct: 0.25,
    debuffExtensionExcludesHardCc: [...defaults.debuff_extension_excludes_hard_cc],
    weaponQuenchScope: defaults.weapon_quench_scope,
    maxHpPctTrueDmgLensExempt: defaults.max_hp_pct_true_dmg_lens_exempt,
    ...overrides,
  };
}

// ============================================================
// 1. DYNAMIC CHARACTER REGISTRY (31 Initial + V2.2+ sp2/sp3 Expansion Slots)
// ============================================================

interface BaseCharacterSeed {
  id: string;
  baseHeroineId: string;
  name: string;
  title: string;
  formKind: 'original' | 'sp1' | 'sp2' | 'sp3';
  portraitCharKey: string;
  cardSplashUrl?: string;
  breakAttr: BreakAttr;
  recommendedArchetypes: string[];
  baseHp: number;
  baseAtk: number;
  weaponBaseAtk: number;
  baseDef: number;
  baseSpd: number;
  baseCritRate: number;
  kit: RoguelikeSkillKit;
  passiveSummary: string;
}

const INITIAL_CHARACTER_SEEDS: BaseCharacterSeed[] = [
  // --- 16 Original Forms (1 Protagonist + 15 Heroines) ---
  {
    id: 'reven',
    baseHeroineId: 'reven',
    name: '觉醒雷文',
    title: '逆时督察官 · 齿轮圣剑与怀表',
    formKind: 'original',
    portraitCharKey: 'reven',
    cardSplashUrl: ROGUELIKE_CARD_SPLASH_ASSETS.reven,
    breakAttr: 'slash',
    recommendedArchetypes: ['01', '11', '18'],
    baseHp: 1480,
    baseAtk: 310,
    weaponBaseAtk: 140,
    baseDef: 115,
    baseSpd: 108,
    baseCritRate: 0.16,
    passiveSummary: '逆时剑术：破盾或换位后下一次斩击暴击率提升，稳定前排斩击核心。',
    kit: {
      basicName: '逆刃连斩',
      basicMult: 1.05,
      basicShieldDmg: 1,
      basicHits: 2,
      skillName: '绯红裂隙斩',
      skillTpCost: 2,
      skillMult: 1.75,
      skillShieldDmg: 2,
      skillTarget: 'single',
      skillEffectTag: 'def_down',
      ultName: '弑王刻痕 · 断罪',
      ultTpCost: 4,
      ultMult: 3.1,
      ultShieldDmg: 3,
      ultTarget: 'single',
      ultEffectTag: 'execute',
    },
  },
  {
    id: 'milia',
    baseHeroineId: 'milia',
    name: '米蕾',
    title: '幼年红披风 · 星银余烬',
    formKind: 'original',
    portraitCharKey: 'milia',
    breakAttr: 'magitech',
    recommendedArchetypes: ['02', '06', '15'],
    baseHp: 1220,
    baseAtk: 325,
    weaponBaseAtk: 135,
    baseDef: 92,
    baseSpd: 104,
    baseCritRate: 0.15,
    passiveSummary: '星银契约：战技附带灼烧并提升全队续航。',
    kit: {
      basicName: '微光星弹',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '余烬光幕',
      skillTpCost: 2,
      skillMult: 1.45,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'burn',
      ultName: '星银破晓',
      ultTpCost: 4,
      ultMult: 2.55,
      ultShieldDmg: 3,
      ultTarget: 'all',
      ultEffectTag: 'true_dmg_burst',
    },
  },
  {
    id: 'fidelia',
    baseHeroineId: 'fidelia',
    name: '菲德莉娅',
    title: '白银骑士团长 · 铁壁法典',
    formKind: 'original',
    portraitCharKey: 'fidelia',
    breakAttr: 'slash',
    recommendedArchetypes: ['03', '11', '14'],
    baseHp: 1760,
    baseAtk: 265,
    weaponBaseAtk: 120,
    baseDef: 165,
    baseSpd: 102,
    baseCritRate: 0.12,
    passiveSummary: '白银誓约：高防守护前排，战技为全队附加护盾。',
    kit: {
      basicName: '圣银突刺',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '白银法典壁垒',
      skillTpCost: 2,
      skillMult: 1.35,
      skillShieldDmg: 2,
      skillTarget: 'single',
      skillEffectTag: 'shield_team',
      ultName: '断罪银辉阵',
      ultTpCost: 4,
      ultMult: 2.4,
      ultShieldDmg: 3,
      ultTarget: 'all',
    },
  },
  {
    id: 'memoria',
    baseHeroineId: 'memoria',
    name: '梅莫莉亚',
    title: '禁书库司书 · 时砂编织者',
    formKind: 'original',
    portraitCharKey: 'memoria',
    breakAttr: 'mental',
    recommendedArchetypes: ['04', '09', '13'],
    baseHp: 1260,
    baseAtk: 330,
    weaponBaseAtk: 145,
    baseDef: 96,
    baseSpd: 112,
    baseCritRate: 0.14,
    passiveSummary: '时砂回环：擅长时停干扰（BOSS 触发 2 回合时停免疫）。',
    kit: {
      basicName: '书页飞刃',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '时砂凝滞',
      skillTpCost: 3,
      skillMult: 1.5,
      skillShieldDmg: 2,
      skillTarget: 'single',
      skillEffectTag: 'timestop',
      ultName: '禁书库终章回溯',
      ultTpCost: 5,
      ultMult: 2.7,
      ultShieldDmg: 3,
      ultTarget: 'all',
      ultEffectTag: 'timestop',
    },
  },
  {
    id: 'felis',
    baseHeroineId: 'felis',
    name: '菲莉丝',
    title: '黑市游侠 · 疾风猎手',
    formKind: 'original',
    portraitCharKey: 'felis',
    breakAttr: 'pierce',
    recommendedArchetypes: ['01', '05', '18'],
    baseHp: 1320,
    baseAtk: 335,
    weaponBaseAtk: 148,
    baseDef: 98,
    baseSpd: 122,
    baseCritRate: 0.22,
    passiveSummary: '暗巷追猎：高速双连穿刺，爆发收割脆皮。',
    kit: {
      basicName: '双匕速刺',
      basicMult: 1.05,
      basicShieldDmg: 1,
      basicHits: 2,
      skillName: '影步穿心',
      skillTpCost: 2,
      skillMult: 1.85,
      skillShieldDmg: 2,
      skillTarget: 'single',
      ultName: '零点黑市处决',
      ultTpCost: 4,
      ultMult: 3.15,
      ultShieldDmg: 3,
      ultTarget: 'single',
      ultEffectTag: 'execute',
    },
  },
  {
    id: 'blanche',
    baseHeroineId: 'blanche',
    name: '布兰琪',
    title: '王女殿下 · 权谋白蔷薇',
    formKind: 'original',
    portraitCharKey: 'blanche',
    breakAttr: 'mental',
    recommendedArchetypes: ['06', '08', '16'],
    baseHp: 1340,
    baseAtk: 315,
    weaponBaseAtk: 138,
    baseDef: 108,
    baseSpd: 110,
    baseCritRate: 0.16,
    passiveSummary: '王庭敕令：削弱敌方防线并增幅真伤爆发。',
    kit: {
      basicName: '蔷薇刺针',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '宫廷密诏',
      skillTpCost: 2,
      skillMult: 1.55,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'def_down',
      ultName: '白蔷薇加冕礼',
      ultTpCost: 4,
      ultMult: 2.75,
      ultShieldDmg: 3,
      ultTarget: 'all',
      ultEffectTag: 'true_dmg_burst',
    },
  },
  {
    id: 'anima',
    baseHeroineId: 'anima',
    name: '安妮玛',
    title: '苦艾修女 · 瘟疫炼药师',
    formKind: 'original',
    portraitCharKey: 'anima',
    breakAttr: 'magitech',
    recommendedArchetypes: ['07', '12', '15'],
    baseHp: 1380,
    baseAtk: 280,
    weaponBaseAtk: 118,
    baseDef: 112,
    baseSpd: 106,
    baseCritRate: 0.12,
    passiveSummary: '苦艾圣药：兼顾剧毒叠层与群体疗愈。',
    kit: {
      basicName: '药瓶投掷',
      basicMult: 0.95,
      basicShieldDmg: 1,
      skillName: '苦艾治愈雾',
      skillTpCost: 2,
      skillMult: 1.2,
      skillShieldDmg: 0,
      skillTarget: 'ally_heal',
      skillEffectTag: 'heal_team',
      ultName: '圣杯毒雾净化',
      ultTpCost: 4,
      ultMult: 2.3,
      ultShieldDmg: 2,
      ultTarget: 'all',
      ultEffectTag: 'cleanse_heal',
    },
  },
  {
    id: 'karen',
    baseHeroineId: 'karen',
    name: '卡莲',
    title: '赤狐重剑士 · 焦土烈焰',
    formKind: 'original',
    portraitCharKey: 'karen',
    breakAttr: 'slash',
    recommendedArchetypes: ['01', '02', '10'],
    baseHp: 1560,
    baseAtk: 350,
    weaponBaseAtk: 160,
    baseDef: 118,
    baseSpd: 99,
    baseCritRate: 0.18,
    passiveSummary: '焦土剑意：高攻击与破盾增伤的重锋爆发手。',
    kit: {
      basicName: '烈焰劈斩',
      basicMult: 1.1,
      basicShieldDmg: 1,
      skillName: '红莲焦土斩',
      skillTpCost: 2,
      skillMult: 1.85,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'burn',
      ultName: '赤狐焚天断',
      ultTpCost: 4,
      ultMult: 3.3,
      ultShieldDmg: 3,
      ultTarget: 'single',
      ultEffectTag: 'execute',
    },
  },
  {
    id: 'aurelia',
    baseHeroineId: 'aurelia',
    name: '奥蕾莉亚',
    title: '多尔商会会长 · 黑金算筹',
    formKind: 'original',
    portraitCharKey: 'aurelia',
    breakAttr: 'mental',
    recommendedArchetypes: ['08', '11', '17'],
    baseHp: 1360,
    baseAtk: 300,
    weaponBaseAtk: 132,
    baseDef: 110,
    baseSpd: 114,
    baseCritRate: 0.15,
    passiveSummary: '黄金天平：调控商会资源并强化全队换阵协同。',
    kit: {
      basicName: '铁扇连击',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '黑金契约',
      skillTpCost: 2,
      skillMult: 1.5,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'def_down',
      ultName: '黄金清算潮',
      ultTpCost: 4,
      ultMult: 2.65,
      ultShieldDmg: 3,
      ultTarget: 'all',
    },
  },
  {
    id: 'noor',
    baseHeroineId: 'noor',
    name: '努尔',
    title: '影鸦刺客 · 独眼暗刃',
    formKind: 'original',
    portraitCharKey: 'noor',
    breakAttr: 'pierce',
    recommendedArchetypes: ['05', '07', '18'],
    baseHp: 1240,
    baseAtk: 360,
    weaponBaseAtk: 158,
    baseDef: 88,
    baseSpd: 126,
    baseCritRate: 0.25,
    passiveSummary: '影刃必杀：全池最高初速与暴击，普攻二段穿刺。',
    kit: {
      basicName: '无声双刺',
      basicMult: 1.05,
      basicShieldDmg: 1,
      basicHits: 2,
      skillName: '毒牙割喉',
      skillTpCost: 2,
      skillMult: 1.9,
      skillShieldDmg: 2,
      skillTarget: 'single',
      skillEffectTag: 'poison',
      ultName: '永夜一闪',
      ultTpCost: 4,
      ultMult: 3.4,
      ultShieldDmg: 3,
      ultTarget: 'single',
      ultEffectTag: 'execute',
    },
  },
  {
    id: 'ticta',
    baseHeroineId: 'ticta',
    name: '蒂克塔',
    title: '魔导工匠 · 齿轮炮台师',
    formKind: 'original',
    portraitCharKey: 'ticta',
    breakAttr: 'magitech',
    recommendedArchetypes: ['03', '10', '14'],
    baseHp: 1420,
    baseAtk: 305,
    weaponBaseAtk: 142,
    baseDef: 125,
    baseSpd: 105,
    baseCritRate: 0.14,
    passiveSummary: '自动炮台：提供稳定护盾与魔导破盾火力。',
    kit: {
      basicName: '发条射钉',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '魔导护盾阵列',
      skillTpCost: 2,
      skillMult: 1.4,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'shield_team',
      ultName: '超载炮台齐射',
      ultTpCost: 4,
      ultMult: 2.8,
      ultShieldDmg: 3,
      ultTarget: 'all',
    },
  },
  {
    id: 'ivresse',
    baseHeroineId: 'ivresse',
    name: '伊芙蕾丝',
    title: '红酒馆老板娘 · 绯红迷醉',
    formKind: 'original',
    portraitCharKey: 'ivresse',
    breakAttr: 'mental',
    recommendedArchetypes: ['07', '09', '16'],
    baseHp: 1350,
    baseAtk: 315,
    weaponBaseAtk: 136,
    baseDef: 102,
    baseSpd: 111,
    baseCritRate: 0.16,
    passiveSummary: '微醺蛊惑：施加持续毒素与破甲异常。',
    kit: {
      basicName: '绯红酒刃',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '醇酒蚀骨',
      skillTpCost: 2,
      skillMult: 1.55,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'poison',
      ultName: '醉梦深渊盛宴',
      ultTpCost: 4,
      ultMult: 2.65,
      ultShieldDmg: 3,
      ultTarget: 'all',
      ultEffectTag: 'extend_debuffs',
    },
  },
  {
    id: 'elena',
    baseHeroineId: 'elena',
    name: '埃琳娜',
    title: '诊所医师 · 仁心抚慰',
    formKind: 'original',
    portraitCharKey: 'elena',
    breakAttr: 'support',
    recommendedArchetypes: ['12', '14', '15'],
    baseHp: 1460,
    baseAtk: 255,
    weaponBaseAtk: 110,
    baseDef: 122,
    baseSpd: 109,
    baseCritRate: 0.1,
    passiveSummary: '仁心药囊：全队续航核心，稳定净化与回血。',
    kit: {
      basicName: '镇定银针',
      basicMult: 0.95,
      basicShieldDmg: 1,
      skillName: '急救缝合',
      skillTpCost: 2,
      skillMult: 1.35,
      skillShieldDmg: 0,
      skillTarget: 'ally_heal',
      skillEffectTag: 'heal_team',
      ultName: '生命礼赞',
      ultTpCost: 4,
      ultMult: 2.0,
      ultShieldDmg: 0,
      ultTarget: 'ally_heal',
      ultEffectTag: 'cleanse_heal',
    },
  },
  {
    id: 'claire',
    baseHeroineId: 'claire',
    name: '克莱尔',
    title: '旧贵族骑枪手 · 银蓝冲锋',
    formKind: 'original',
    portraitCharKey: 'claire',
    breakAttr: 'pierce',
    recommendedArchetypes: ['01', '03', '11'],
    baseHp: 1580,
    baseAtk: 315,
    weaponBaseAtk: 144,
    baseDef: 138,
    baseSpd: 113,
    baseCritRate: 0.16,
    passiveSummary: '骑枪突击：兼顾前排身板与换阵突刺。',
    kit: {
      basicName: '骑枪点刺',
      basicMult: 1.05,
      basicShieldDmg: 1,
      skillName: '贯阵枪锋',
      skillTpCost: 2,
      skillMult: 1.8,
      skillShieldDmg: 2,
      skillTarget: 'single',
      skillEffectTag: 'def_down',
      ultName: '蓝银破阵冲锋',
      ultTpCost: 4,
      ultMult: 3.05,
      ultShieldDmg: 3,
      ultTarget: 'single',
    },
  },
  {
    id: 'soleil',
    baseHeroineId: 'soleil',
    name: '索莱尔',
    title: '太阳圣女 · 炽耀审判',
    formKind: 'original',
    portraitCharKey: 'soleil',
    breakAttr: 'magitech',
    recommendedArchetypes: ['02', '08', '13'],
    baseHp: 1340,
    baseAtk: 340,
    weaponBaseAtk: 150,
    baseDef: 104,
    baseSpd: 110,
    baseCritRate: 0.17,
    passiveSummary: '圣耀灼烧：大范围烈焰真伤输出手。',
    kit: {
      basicName: '耀斑射线',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '烈阳圣印',
      skillTpCost: 2,
      skillMult: 1.6,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'burn',
      ultName: '白昼圣裁',
      ultTpCost: 4,
      ultMult: 2.85,
      ultShieldDmg: 3,
      ultTarget: 'all',
      ultEffectTag: 'true_dmg_burst',
    },
  },
  {
    id: 'luna',
    baseHeroineId: 'luna',
    name: '露娜',
    title: '月影圣女 · 静谧星帷',
    formKind: 'original',
    portraitCharKey: 'luna',
    breakAttr: 'mental',
    recommendedArchetypes: ['04', '06', '09'],
    baseHp: 1290,
    baseAtk: 330,
    weaponBaseAtk: 146,
    baseDef: 100,
    baseSpd: 115,
    baseCritRate: 0.18,
    passiveSummary: '月蚀静谧：高精神穿透与诅咒共鸣。',
    kit: {
      basicName: '月华碎羽',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '静夜结界',
      skillTpCost: 2,
      skillMult: 1.5,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'shield_team',
      ultName: '新月蚀刻',
      ultTpCost: 4,
      ultMult: 2.8,
      ultShieldDmg: 3,
      ultTarget: 'all',
      ultEffectTag: 'true_dmg_burst',
    },
  },

  // --- 15 SP1 Alternate Heroine Forms (Total Initial Pool = 31) ---
  {
    id: 'sp_milia_redcloak',
    baseHeroineId: 'milia',
    name: '空洞女皇米蕾',
    title: 'SP · 绯红空洞女皇',
    formKind: 'sp1',
    portraitCharKey: 'milia_adult',
    cardSplashUrl: ROGUELIKE_CARD_SPLASH_ASSETS.sp_milia_redcloak,
    breakAttr: 'slash',
    recommendedArchetypes: ['06', '13', '18'],
    baseHp: 1520,
    baseAtk: 365,
    weaponBaseAtk: 162,
    baseDef: 115,
    baseSpd: 116,
    baseCritRate: 0.21,
    passiveSummary: '绯红空洞：兼顾普攻连斩与固定倍率真伤终结。',
    kit: {
      basicName: '绯红星斩',
      basicMult: 1.1,
      basicShieldDmg: 1,
      basicHits: 2,
      skillName: '残月星渊',
      skillTpCost: 2,
      skillMult: 1.85,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'burn',
      ultName: '绯红刻痕 · 空洞裁决',
      ultTpCost: 4,
      ultMult: 3.15,
      ultShieldDmg: 3,
      ultTarget: 'all',
      ultEffectTag: 'true_dmg_burst',
    },
  },
  {
    id: 'sp_fidelia_casual',
    baseHeroineId: 'fidelia',
    name: '处刑人菲德莉娅',
    title: 'SP · 黑铁雨夜处刑官',
    formKind: 'sp1',
    portraitCharKey: 'fidelia',
    cardSplashUrl: ROGUELIKE_CARD_SPLASH_ASSETS.sp_fidelia_casual,
    breakAttr: 'slash',
    recommendedArchetypes: ['11', '03', '18'],
    baseHp: 1640,
    baseAtk: 315,
    weaponBaseAtk: 140,
    baseDef: 145,
    baseSpd: 115,
    baseCritRate: 0.18,
    passiveSummary: '黑铁断罪：适配换阵轮转与前排援护反击。',
    kit: {
      basicName: '处刑连斩',
      basicMult: 1.05,
      basicShieldDmg: 1,
      basicHits: 2,
      skillName: '铁链封锁斩',
      skillTpCost: 2,
      skillMult: 1.65,
      skillShieldDmg: 2,
      skillTarget: 'single',
      skillEffectTag: 'shield_team',
      ultName: '断罪黑铁协奏',
      ultTpCost: 4,
      ultMult: 2.9,
      ultShieldDmg: 3,
      ultTarget: 'all',
    },
  },
  {
    id: 'sp_memoria_starweaver',
    baseHeroineId: 'memoria',
    name: '茶会梅莫莉亚',
    title: 'SP · 禁书库时砂茶会',
    formKind: 'sp1',
    portraitCharKey: 'memoria',
    cardSplashUrl: ROGUELIKE_CARD_SPLASH_ASSETS.sp_memoria_starweaver,
    breakAttr: 'mental',
    recommendedArchetypes: ['04', '13', '16'],
    baseHp: 1310,
    baseAtk: 345,
    weaponBaseAtk: 152,
    baseDef: 100,
    baseSpd: 118,
    baseCritRate: 0.17,
    passiveSummary: '时砂茶会：时停与倍率真伤专精（遵守 BOSS 2 回合时停免疫）。',
    kit: {
      basicName: '紫砂飞刃',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '逆时折跃',
      skillTpCost: 3,
      skillMult: 1.6,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'timestop',
      ultName: '永恒沙漏午茶裁定',
      ultTpCost: 5,
      ultMult: 2.95,
      ultShieldDmg: 3,
      ultTarget: 'all',
      ultEffectTag: 'timestop',
    },
  },
  {
    id: 'sp_felis_police',
    baseHeroineId: 'felis',
    name: '女警菲莉丝',
    title: 'SP · 铁腕治安官',
    formKind: 'sp1',
    portraitCharKey: 'felis',
    breakAttr: 'pierce',
    recommendedArchetypes: ['05', '10', '11'],
    baseHp: 1410,
    baseAtk: 335,
    weaponBaseAtk: 148,
    baseDef: 112,
    baseSpd: 124,
    baseCritRate: 0.21,
    passiveSummary: '手铐锁条：普通/精英施加束缚，对 BOSS 自动改判为 25% 行动条推条。',
    kit: {
      basicName: '警棍连击',
      basicMult: 1.05,
      basicShieldDmg: 1,
      basicHits: 2,
      skillName: '手铐锁条',
      skillTpCost: 2,
      skillMult: 1.7,
      skillShieldDmg: 2,
      skillTarget: 'single',
      skillEffectTag: 'handcuff_lock',
      ultName: '正义突袭拘捕',
      ultTpCost: 4,
      ultMult: 3.1,
      ultShieldDmg: 3,
      ultTarget: 'single',
      ultEffectTag: 'execute',
    },
  },
  {
    id: 'sp_blanche_crimson_queen',
    baseHeroineId: 'blanche',
    name: '荆棘魔化布兰琪',
    title: 'SP · 血蔷薇堕翼王女',
    formKind: 'sp1',
    portraitCharKey: 'blanche',
    cardSplashUrl: ROGUELIKE_CARD_SPLASH_ASSETS.sp_blanche_crimson_queen,
    breakAttr: 'mental',
    recommendedArchetypes: ['06', '08', '16'],
    baseHp: 1420,
    baseAtk: 350,
    weaponBaseAtk: 155,
    baseDef: 118,
    baseSpd: 114,
    baseCritRate: 0.19,
    passiveSummary: '绯红敕令：适配负罪深渊流与高阶诅咒爆发。',
    kit: {
      basicName: '权杖鞭笞',
      basicMult: 1.05,
      basicShieldDmg: 1,
      skillName: '罪业宣判',
      skillTpCost: 2,
      skillMult: 1.7,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'def_down',
      ultName: '绯红王庭终审',
      ultTpCost: 4,
      ultMult: 3.0,
      ultShieldDmg: 3,
      ultTarget: 'all',
      ultEffectTag: 'true_dmg_burst',
    },
  },
  {
    id: 'sp_anima_rock',
    baseHeroineId: 'anima',
    name: '暗夜安妮玛',
    title: 'SP · 摇滚灵魂乐手',
    formKind: 'sp1',
    portraitCharKey: 'anima',
    breakAttr: 'magitech',
    recommendedArchetypes: ['09', '11', '18'],
    baseHp: 1380,
    baseAtk: 315,
    weaponBaseAtk: 138,
    baseDef: 106,
    baseSpd: 119,
    baseCritRate: 0.17,
    passiveSummary: '暗夜和弦（护栏）：普攻自身 +1 TP + 随机 1 名相邻队友 +1 TP（净产 +2 TP）。',
    kit: {
      basicName: '暗夜拨弦',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '失真音浪',
      skillTpCost: 2,
      skillMult: 1.55,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'def_down',
      ultName: '午夜安魂独奏',
      ultTpCost: 4,
      ultMult: 2.75,
      ultShieldDmg: 3,
      ultTarget: 'all',
    },
  },
  {
    id: 'sp_karen_summer',
    baseHeroineId: 'karen',
    name: '雪夜温泉卡莲',
    title: 'SP · 汤泉赤狐大剑豪',
    formKind: 'sp1',
    portraitCharKey: 'karen',
    cardSplashUrl: ROGUELIKE_CARD_SPLASH_ASSETS.sp_karen_summer,
    breakAttr: 'slash',
    recommendedArchetypes: ['02', '10', '18'],
    baseHp: 1510,
    baseAtk: 360,
    weaponBaseAtk: 164,
    baseDef: 112,
    baseSpd: 110,
    baseCritRate: 0.22,
    passiveSummary: '盛夏猛攻：双连普攻触发炽热斩击。',
    kit: {
      basicName: '浪涌双斩',
      basicMult: 1.1,
      basicShieldDmg: 1,
      basicHits: 2,
      skillName: '阳炎破浪',
      skillTpCost: 2,
      skillMult: 1.85,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'burn',
      ultName: '赤炎海啸断',
      ultTpCost: 4,
      ultMult: 3.2,
      ultShieldDmg: 3,
      ultTarget: 'single',
      ultEffectTag: 'execute',
    },
  },
  {
    id: 'sp_aurelia_idol',
    baseHeroineId: 'aurelia',
    name: '偶像奥蕾莉亚',
    title: 'SP · 黄金舞台闪耀歌姬',
    formKind: 'sp1',
    portraitCharKey: 'aurelia',
    breakAttr: 'mental',
    recommendedArchetypes: ['08', '09', '11'],
    baseHp: 1390,
    baseAtk: 305,
    weaponBaseAtk: 135,
    baseDef: 108,
    baseSpd: 120,
    baseCritRate: 0.16,
    passiveSummary: '舞台应援（护栏）：队友行动或换阵触发被动回能，每回合上限 4 次。',
    kit: {
      basicName: '闪耀飞吻',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '黄金聚光灯',
      skillTpCost: 2,
      skillMult: 1.5,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'shield_team',
      ultName: '万众安可盛典',
      ultTpCost: 4,
      ultMult: 2.6,
      ultShieldDmg: 3,
      ultTarget: 'all',
    },
  },
  {
    id: 'sp_noor_shadow_blade',
    baseHeroineId: 'noor',
    name: '草莓女仆努尔',
    title: 'SP · 甜点屋暗影女仆',
    formKind: 'sp1',
    portraitCharKey: 'noor',
    cardSplashUrl: ROGUELIKE_CARD_SPLASH_ASSETS.sp_noor_shadow_blade,
    breakAttr: 'pierce',
    recommendedArchetypes: ['05', '06', '18'],
    baseHp: 1260,
    baseAtk: 370,
    weaponBaseAtk: 165,
    baseDef: 90,
    baseSpd: 128,
    baseCritRate: 0.26,
    passiveSummary: '虚空连刺：极致普攻双段穿刺爆发。',
    kit: {
      basicName: '虚空连刃',
      basicMult: 1.08,
      basicShieldDmg: 1,
      basicHits: 2,
      skillName: '影蚀穿刺',
      skillTpCost: 2,
      skillMult: 1.95,
      skillShieldDmg: 2,
      skillTarget: 'single',
      skillEffectTag: 'poison',
      ultName: '终末影杀',
      ultTpCost: 4,
      ultMult: 3.45,
      ultShieldDmg: 3,
      ultTarget: 'single',
      ultEffectTag: 'execute',
    },
  },
  {
    id: 'sp_tikta_redcarpet',
    baseHeroineId: 'ticta',
    name: '红毯蒂克塔',
    title: 'SP · 星光礼服炮台大师',
    formKind: 'sp1',
    portraitCharKey: 'ticta',
    breakAttr: 'magitech',
    recommendedArchetypes: ['03', '10', '14'],
    baseHp: 1450,
    baseAtk: 320,
    weaponBaseAtk: 146,
    baseDef: 128,
    baseSpd: 111,
    baseCritRate: 0.16,
    passiveSummary: '红毯炮台反击（护栏）：受击触发炮台反击回能，每回合上限 4 次。',
    kit: {
      basicName: '星光连射',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '礼宾拦截阵',
      skillTpCost: 2,
      skillMult: 1.55,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'shield_team',
      ultName: '璀璨礼炮齐鸣',
      ultTpCost: 4,
      ultMult: 2.9,
      ultShieldDmg: 3,
      ultTarget: 'all',
    },
  },
  {
    id: 'sp_evelys_jk',
    baseHeroineId: 'ivresse',
    name: 'JK 伊芙蕾丝',
    title: 'SP · 绯红学园风纪委员',
    formKind: 'sp1',
    portraitCharKey: 'ivresse',
    breakAttr: 'mental',
    recommendedArchetypes: ['07', '09', '16'],
    baseHp: 1360,
    baseAtk: 330,
    weaponBaseAtk: 144,
    baseDef: 104,
    baseSpd: 117,
    baseCritRate: 0.18,
    passiveSummary: '违纪记过（护栏）：大招延长敌方负面状态时自动过滤硬控（stun / freeze / bind）。',
    kit: {
      basicName: '竹尺抽击',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '风纪点名',
      skillTpCost: 2,
      skillMult: 1.6,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'poison',
      ultName: '全员留堂处分',
      ultTpCost: 4,
      ultMult: 2.75,
      ultShieldDmg: 3,
      ultTarget: 'all',
      ultEffectTag: 'extend_debuffs',
    },
  },
  {
    id: 'sp_elena_yacht',
    baseHeroineId: 'elena',
    name: '游艇埃琳娜',
    title: 'SP · 碧海私航主治医',
    formKind: 'sp1',
    portraitCharKey: 'elena',
    breakAttr: 'support',
    recommendedArchetypes: ['12', '11', '15'],
    baseHp: 1490,
    baseAtk: 270,
    weaponBaseAtk: 116,
    baseDef: 124,
    baseSpd: 113,
    baseCritRate: 0.12,
    passiveSummary: '碧海巡护（护栏）：后排回合末仅为血量最低的 1 名队友净化、回血并 +1 TP。',
    kit: {
      basicName: '海风急救弹',
      basicMult: 0.95,
      basicShieldDmg: 1,
      skillName: '甲板冷敷包',
      skillTpCost: 2,
      skillMult: 1.4,
      skillShieldDmg: 0,
      skillTarget: 'ally_heal',
      skillEffectTag: 'heal_team',
      ultName: '蔚蓝潮汐疗愈',
      ultTpCost: 4,
      ultMult: 2.15,
      ultShieldDmg: 0,
      ultTarget: 'ally_heal',
      ultEffectTag: 'cleanse_heal',
    },
  },
  {
    id: 'sp_claire_knight_dress',
    baseHeroineId: 'claire',
    name: '哥特洋装克莱尔',
    title: 'SP · 暗紫蕾丝洋伞大小姐',
    formKind: 'sp1',
    portraitCharKey: 'claire',
    cardSplashUrl: ROGUELIKE_CARD_SPLASH_ASSETS.sp_claire_knight_dress,
    breakAttr: 'pierce',
    recommendedArchetypes: ['03', '11', '14'],
    baseHp: 1620,
    baseAtk: 325,
    weaponBaseAtk: 146,
    baseDef: 142,
    baseSpd: 116,
    baseCritRate: 0.18,
    passiveSummary: '舞步换位：每次换阵后破盾与穿刺伤害提升。',
    kit: {
      basicName: '细剑点刺',
      basicMult: 1.05,
      basicShieldDmg: 1,
      skillName: '银辉华尔兹',
      skillTpCost: 2,
      skillMult: 1.75,
      skillShieldDmg: 2,
      skillTarget: 'single',
      skillEffectTag: 'shield_team',
      ultName: '蓝银终幕圆舞',
      ultTpCost: 4,
      ultMult: 3.1,
      ultShieldDmg: 3,
      ultTarget: 'single',
    },
  },
  {
    id: 'sp_soliel_bunny',
    baseHeroineId: 'soleil',
    name: '兔女郎索莱尔',
    title: 'SP · 黄金赌场发牌荷官',
    formKind: 'sp1',
    portraitCharKey: 'soleil',
    breakAttr: 'magitech',
    recommendedArchetypes: ['08', '13', '17'],
    baseHp: 1360,
    baseAtk: 345,
    weaponBaseAtk: 152,
    baseDef: 102,
    baseSpd: 116,
    baseCritRate: 0.2,
    passiveSummary: '豪赌发牌（护栏）：大招额外耗币上限 180 金币（每 15 币 1 张，最多额外生成 12 张真伤牌）。',
    kit: {
      basicName: '飞牌斩',
      basicMult: 1.05,
      basicShieldDmg: 1,
      skillName: '筹码加注',
      skillTpCost: 2,
      skillMult: 1.65,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'burn',
      ultName: '皇家同花顺 · 真伤洗牌',
      ultTpCost: 4,
      ultMult: 2.35,
      ultShieldDmg: 3,
      ultTarget: 'all',
      ultEffectTag: 'coin_true_dmg_cards',
    },
  },
  {
    id: 'sp_luna_midnight',
    baseHeroineId: 'luna',
    name: '过载解放露娜',
    title: 'SP · 裂隙断链圣女',
    formKind: 'sp1',
    portraitCharKey: 'luna',
    cardSplashUrl: ROGUELIKE_CARD_SPLASH_ASSETS.sp_luna_midnight,
    breakAttr: 'mental',
    recommendedArchetypes: ['04', '06', '07'],
    baseHp: 1320,
    baseAtk: 340,
    weaponBaseAtk: 148,
    baseDef: 102,
    baseSpd: 119,
    baseCritRate: 0.2,
    passiveSummary: '暗月诅咒：诅咒与异常增伤专精。',
    kit: {
      basicName: '暗月羽刃',
      basicMult: 1.0,
      basicShieldDmg: 1,
      skillName: '梦魇低语',
      skillTpCost: 2,
      skillMult: 1.6,
      skillShieldDmg: 2,
      skillTarget: 'all',
      skillEffectTag: 'poison',
      ultName: '午夜月食终曲',
      ultTpCost: 4,
      ultMult: 2.95,
      ultShieldDmg: 3,
      ultTarget: 'all',
      ultEffectTag: 'true_dmg_burst',
    },
  },
];

function applyCharacterConfigGuardrails(
  seed: BaseCharacterSeed,
  config: RoguelikeBalanceConfigV212
): RoguelikeCharacterDef {
  const cg = config.relic_system.character_guardrails;
  const overrides: Partial<CharacterGuardrailProfile> = {};

  if (seed.id === 'sp_soliel_bunny') {
    overrides.maxExtraCoinSpend = cg.sp_soliel_bunny.ult_max_extra_coin_spend;
    overrides.maxExtraTrueDmgCards = cg.sp_soliel_bunny.max_extra_true_dmg_cards_from_coins;
  }
  if (seed.id === 'sp_evelys_jk') {
    overrides.debuffExtensionExcludesHardCc = [...cg.sp_evelys_jk.ult_extend_debuffs_excludes_hard_cc];
  }
  if (seed.id === 'sp_aurelia_idol') {
    overrides.passiveOrCounterTpMaxPerRound = cg.sp_aurelia_idol.passive_tp_gain_max_per_round;
  }
  if (seed.id === 'sp_tikta_redcarpet') {
    overrides.passiveOrCounterTpMaxPerRound = cg.sp_tikta_redcarpet.turret_counter_tp_gain_max_per_round;
  }
  if (seed.id === 'sp_felis_police') {
    overrides.bossHardLockPushPct = 0.25;
  }

  return {
    ...seed,
    cardSplashUrl: seed.cardSplashUrl || ROGUELIKE_CARD_SPLASH_ASSETS[seed.id],
    guardrails: buildDefaultGuardrails(config, overrides),
  };
}

export function buildCharacterFromPendingSlot(
  slot: PendingHeroineSpSlot,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): RoguelikeCharacterDef | null {
  if (slot.status !== 'ACTIVE' || !slot.heroine_base_id || !slot.codename) {
    return null;
  }
  const waveMatch = slot.slot_id.match(/^sp([23])_/i);
  const formKind: RoguelikeCharacterDef['formKind'] = waveMatch?.[1] === '3' ? 'sp3' : 'sp2';
  const baseStats = slot.baseStats || {
    hp: 1400,
    atk: 335,
    weaponBaseAtk: 148,
    def: 112,
    spd: 114,
    breakAttr: 'slash' as BreakAttr,
  };

  return {
    id: slot.slot_id,
    baseHeroineId: slot.heroine_base_id,
    name: slot.codename,
    title: `${formKind.toUpperCase()} · 扩展异格角色`,
    formKind,
    portraitCharKey: slot.heroine_base_id,
    breakAttr: baseStats.breakAttr,
    recommendedArchetypes: [...slot.recommended_archetypes],
    baseHp: baseStats.hp,
    baseAtk: baseStats.atk,
    weaponBaseAtk: baseStats.weaponBaseAtk,
    baseDef: baseStats.def,
    baseSpd: baseStats.spd,
    baseCritRate: 0.18,
    passiveSummary: slot.skill_kit_summary || 'V2.2+ 动态扩展异格，自动继承全局护栏默认规则。',
    kit: {
      basicName: `${slot.codename} · 普攻`,
      basicMult: 1.05,
      basicShieldDmg: 1,
      skillName: `${slot.codename} · 战技`,
      skillTpCost: 2,
      skillMult: 1.7,
      skillShieldDmg: 2,
      skillTarget: 'single',
      ultName: `${slot.codename} · 奥义`,
      ultTpCost: 4,
      ultMult: 3.0,
      ultShieldDmg: 3,
      ultTarget: 'all',
    },
    guardrails: buildDefaultGuardrails(config, slot.guardrail_overrides || {}),
  };
}

export class RoguelikeCharacterRegistry {
  private readonly entries = new Map<string, RoguelikeCharacterDef>();
  private readonly config: RoguelikeBalanceConfigV212;

  constructor(config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG) {
    this.config = config;
    for (const seed of INITIAL_CHARACTER_SEEDS) {
      this.register(applyCharacterConfigGuardrails(seed, config));
    }
    this.loadPendingSlotsFromConfig(config);
  }

  public register(character: RoguelikeCharacterDef): void {
    const merged: RoguelikeCharacterDef = {
      ...character,
      guardrails: buildDefaultGuardrails(this.config, character.guardrails),
    };
    this.entries.set(merged.id, merged);
  }

  public loadPendingSlotsFromConfig(config: RoguelikeBalanceConfigV212): number {
    let added = 0;
    const pending = config.expansion_slots?.heroine_sp_expansion?.pending_entries || [];
    for (const slot of pending) {
      const built = buildCharacterFromPendingSlot(slot, config);
      if (built) {
        this.register(built);
        added += 1;
      }
    }
    return added;
  }

  public get(id: string): RoguelikeCharacterDef | undefined {
    return this.entries.get(id);
  }

  public listAll(): RoguelikeCharacterDef[] {
    return Array.from(this.entries.values());
  }

  public count(): number {
    return this.entries.size;
  }

  public validateFormation(
    charIds: string[],
    allowSameHeroineDualDeploy = this.config.expansion_slots.heroine_sp_expansion.allow_same_heroine_dual_deploy
  ): { valid: boolean; reason?: string } {
    if (charIds.length !== 6) {
      return { valid: false, reason: '编队必须包含 6 名角色（3 前排 + 3 后排）。' };
    }
    const seenExact = new Set<string>();
    const seenBaseHeroines = new Set<string>();

    for (const id of charIds) {
      const def = this.entries.get(id);
      if (!def) {
        return { valid: false, reason: `未在角色注册表中找到角色：${id}` };
      }
      if (seenExact.has(id)) {
        return { valid: false, reason: `角色「${def.name}」不可重复上阵。` };
      }
      seenExact.add(id);

      if (!allowSameHeroineDualDeploy && seenBaseHeroines.has(def.baseHeroineId)) {
        return {
          valid: false,
          reason: `同一女主的原版与异格不可同时上阵（冲突基体：${def.baseHeroineId}）。可在扩展开关中启用同女主双形态上阵。`,
        };
      }
      seenBaseHeroines.add(def.baseHeroineId);
    }
    return { valid: true };
  }
}

// ============================================================
// 2. DYNAMIC ARCHETYPE & 420-RELIC REGISTRY (+ V2.2+ 19..24 EXPANSION)
// ============================================================

const INITIAL_ARCHETYPES: RoguelikeArchetypeDef[] = [
  {
    id: '01',
    name: '01 · 绯红破盾流',
    shortName: '破盾',
    coreMechanic: '削盾提速与破盾爆发增伤',
    synergy4Desc: '4 件：全队破盾伤害 +20%，击破护盾回复 1 TP。',
    synergy9Desc: '9 件：破盾易伤额外 +25%，破盾目标受暴击率 +20%。',
    synergy15Desc: '15 件：破盾瞬间触发全队追击斩击（140% ATK 倍率真伤）。',
    heroineTags: ['reven', 'karen', 'claire'],
  },
  {
    id: '02',
    name: '02 · 焦土灼烧流',
    shortName: '灼烧',
    coreMechanic: '高频叠加灼烧并在引爆时转化为高额火焰伤害',
    synergy4Desc: '4 件：全队攻击附带 1 层灼烧，灼烧伤害 +25%。',
    synergy9Desc: '9 件：战技引爆目标 50% 灼烧层数造成即时伤害。',
    synergy15Desc: '15 件：灼烧层数 ≥6 时全队伤害 +35% 且回合末额外引爆一次。',
    heroineTags: ['karen', 'milia', 'soleil'],
  },
  {
    id: '03',
    name: '03 · 圣银护盾流',
    shortName: '护盾',
    coreMechanic: '叠加高额护盾并将护盾值转化为攻防收益',
    synergy4Desc: '4 件：开局全队获得 18% MaxHP 护盾，护盾效能 +20%。',
    synergy9Desc: '9 件：持有护盾时攻击力 +24%，受到伤害 -15%。',
    synergy15Desc: '15 件：攻击附带当前护盾值 30% 的固定真伤。',
    heroineTags: ['fidelia', 'ticta', 'claire'],
  },
  {
    id: '04',
    name: '04 · 沙漏时停流',
    shortName: '时停',
    coreMechanic: '操控行动条与时停延迟（遵守 BOSS 2 回合时停免疫）',
    synergy4Desc: '4 件：全队速度 +10%，首回合行动条前置 15%。',
    synergy9Desc: '9 件：施放战技使目标推条 15%（BOSS 受推条护栏限制）。',
    synergy15Desc: '15 件：每 3 回合为全队拉条 25% 并使奥义伤害 +35%。',
    heroineTags: ['memoria', 'luna'],
  },
  {
    id: '05',
    name: '05 · 暗巷暴击流',
    shortName: '暴击',
    coreMechanic: '极致暴击率与暴击伤害叠乘',
    synergy4Desc: '4 件：全队暴击率 +14%，暴击伤害 +20%。',
    synergy9Desc: '9 件：暴击时无视目标 20% 有效防御。',
    synergy15Desc: '15 件：溢出暴击率按 1:1.5 转化为额外暴击伤害。',
    heroineTags: ['felis', 'noor'],
  },
  {
    id: '06',
    name: '06 · 负罪深渊流',
    shortName: '负罪',
    coreMechanic: '无低阶锁定；白卡通用面板，蓝/紫双轨（有诅咒翻倍），金卡与羁绊为诅咒特化',
    synergy4Desc: '4 件：每持有 1 条初始诅咒，全队攻击 +15%、伤害 +12%。',
    synergy9Desc: '9 件：存在诅咒时，每回合末将已损生命 15% 转为护盾并提升 25% 最终伤害。',
    synergy15Desc: '15 件：致命伤触发负罪免死并回血至 20%（每名角色每场战斗最多触发 1 次）。',
    isConditional: true,
    lockedAtLowTier: ROGUELIKE_BALANCE_CONFIG.relic_system.special_archetype_updates['06_sin_abyss'].locked_at_low_tier,
    heroineTags: ['milia', 'blanche', 'luna'],
  },
  {
    id: '07',
    name: '07 · 苦艾剧毒流',
    shortName: '剧毒',
    coreMechanic: '持续剧毒叠加与扩散传染',
    synergy4Desc: '4 件：攻击有 50% 概率附加 2 层剧毒，中毒目标攻击 -10%。',
    synergy9Desc: '9 件：目标每层剧毒使其受到伤害 +3%（上限 +36%）。',
    synergy15Desc: '15 件：回合末剧毒额外结算 1 次并向相邻敌方传染 2 层。',
    heroineTags: ['anima', 'ivresse', 'noor'],
  },
  {
    id: '08',
    name: '08 · 黑金豪商流',
    shortName: '金币',
    coreMechanic: '高额金币储备转化为攻击、暴击与商店折扣',
    synergy4Desc: '4 件：每拥有 50 金币，全队攻击 +4%（上限 +32%）。',
    synergy9Desc: '9 件：战后金币掉落 +25%，商店首次刷新免费。',
    synergy15Desc: '15 件：每拥有 100 金币，大招额外附加 60 点固定真伤（上限 600）。',
    heroineTags: ['aurelia', 'soleil', 'blanche'],
  },
  {
    id: '09',
    name: '09 · 终焉奥义流',
    shortName: '奥义',
    coreMechanic: '奥义增伤与减费循环（严格遵守奥义 TP 消耗最低保底 2）',
    synergy4Desc: '4 件：奥义伤害 +25%，开局全队额外 +1 TP。',
    synergy9Desc: '9 件：奥义消耗 -1 TP（保底 2 TP），施放奥义后全队拉条 10%。',
    synergy15Desc: '15 件：奥义暴击时额外造成 45% 自身 ATK 的倍率真伤。',
    heroineTags: ['memoria', 'aurelia', 'ivresse', 'anima'],
  },
  {
    id: '10',
    name: '10 · 魔导炮台流',
    shortName: '炮台',
    coreMechanic: '回合末与受击触发追加魔导轰击',
    synergy4Desc: '4 件：回合末发射魔导弹幕，对全体造成 45% 队均 ATK 伤害。',
    synergy9Desc: '9 件：追加伤害 +40% 且可削减 1 点弱点护盾。',
    synergy15Desc: '15 件：前排受击时炮台自动反击（受角色每回合 4 次回能护栏限制）。',
    heroineTags: ['ticta', 'karen', 'felis'],
  },
  {
    id: '11',
    name: '11 · 换阵轮转流',
    shortName: '换阵',
    coreMechanic: '保留每列每回合 1 次换位，通过换阵护盾、插队必暴与双列共鸣滚雪球',
    synergy4Desc: '4 件：换位赋予入场角色 20% MaxHP 护盾 + 1 层轮转势能（全队 +8% 伤害，上限 3 层）；满 3 层触发后排 3 人回响双袭。',
    synergy9Desc: '9 件：保留单列每回合 1 换；插队大招必暴且获得 1 回合 40% 减伤；退场前排触发 100% 掩护群体斩击。',
    synergy15Desc: '15 件：单回合内触发 ≥2 列不同换位激活共鸣：下次核心/大招 -2 TP（最低 2 TP）+ 全队 15% 护盾 + 20% 拉条。',
    heroineTags: ['reven', 'fidelia', 'claire', 'aurelia', 'elena'],
  },
  {
    id: '12',
    name: '12 · 仁心复苏流',
    shortName: '治疗',
    coreMechanic: '治疗溢出转护盾与净化增伤',
    synergy4Desc: '4 件：治疗效果 +25%，溢出治疗的 50% 转化为护盾。',
    synergy9Desc: '9 件：每次治疗净化 1 个非硬控负面并为目标 +10% 攻击（2 回合）。',
    synergy15Desc: '15 件：全队受到治疗时，对随机敌人造成等同于治疗量 40% 的固定真伤。',
    heroineTags: ['elena', 'anima'],
  },
  {
    id: '13',
    name: '13 · 星渊真伤流',
    shortName: '真伤',
    coreMechanic: '固定值与倍率真伤穿透高防（可受文明余烬透镜 1.6x 放大）',
    synergy4Desc: '4 件：所有主动攻击附带 20% 自身 ATK 的倍率真伤。',
    synergy9Desc: '9 件：固定值与倍率真伤额外 +30%。',
    synergy15Desc: '15 件：破盾目标承受的所有固定/倍率真伤额外 +40%。',
    heroineTags: ['milia', 'memoria', 'soleil'],
  },
  {
    id: '14',
    name: '14 · 铁壁反伤流',
    shortName: '反伤',
    coreMechanic: '高额防御叠加与受击反震',
    synergy4Desc: '4 件：全队防御 +35，前排减伤 +10%。',
    synergy9Desc: '9 件：前排受击反弹 60% 自身防御的固定真伤。',
    synergy15Desc: '15 件：回合末全队防御的 120% 转化为前排护盾。',
    heroineTags: ['fidelia', 'ticta', 'claire', 'elena'],
  },
  {
    id: '15',
    name: '15 · 残血狂澜流',
    shortName: '背水',
    coreMechanic: '低血量获得巨额减伤与反攻倍率',
    synergy4Desc: '4 件：每损失 10% 生命，造成伤害 +6%。',
    synergy9Desc: '9 件：生命低于 50% 时获得 20% 吸血与 18% 减伤。',
    synergy15Desc: '15 件：生命低于 35% 时攻击必暴且附加 35% ATK 倍率真伤。',
    heroineTags: ['milia', 'anima', 'elena'],
  },
  {
    id: '16',
    name: '16 · 权谋破甲流',
    shortName: '破甲',
    coreMechanic: '多层减防与易伤放大直接伤害',
    synergy4Desc: '4 件：战技附加 20% 破甲（2 回合）。',
    synergy9Desc: '9 件：目标每有 1 个负面状态，承受伤害 +8%（上限 +40%）。',
    synergy15Desc: '15 件：大招无视目标 35% 有效防御并附加易伤。',
    heroineTags: ['blanche', 'ivresse', 'memoria'],
  },
  {
    id: '17',
    name: '17 · 秘宝余烬流',
    shortName: '遗物',
    coreMechanic: '随遗物总数成长的后期滚雪球体系',
    synergy4Desc: '4 件：每持有 3 件遗物，全队最大生命 +3%、攻击 +2%。',
    synergy9Desc: '9 件：每持有 1 件金/紫遗物，全队最终伤害 +4%。',
    synergy15Desc: '15 件：所有白/蓝遗物基础面板收益额外 +35%。',
    heroineTags: ['aurelia', 'soleil'],
  },
  {
    id: '18',
    name: '18 · 极意平 A 流',
    shortName: '平A',
    coreMechanic: '强化普通攻击倍率、连击与高 TP 蓄力真伤',
    synergy4Desc: '4 件：普通攻击伤害 +30%，普攻暴击率 +15%。',
    synergy9Desc: '9 件：普攻额外触发 1 段 50% 连击（双连击）。',
    synergy15Desc: '15 件：普攻附加「当前 TP × 25% 自身 ATK」倍率真伤（双连击时每段各分摊一半）。',
    heroineTags: ['reven', 'felis', 'noor', 'karen', 'milia', 'anima'],
  },
];

const RARITY_LABEL_PREFIX: Record<RoguelikeRarity, string[]> = {
  '1_star_white': ['残片', '旧签', '微尘', '书钉', '炭印', '铜扣', '丝带', '砂粒', '折页', '薄纸'],
  '2_star_blue': ['银章', '镜片', '怀链', '刻纹', '棱柱', '封蜡'],
  '3_star_purple': ['秘典', '星盘', '圣印', '残卷'],
  '4_star_gold': ['王冠', '终章'],
};

function generateArchetypeRelicPack(
  archetype: RoguelikeArchetypeDef,
  config: RoguelikeBalanceConfigV212
): RoguelikeRelicDef[] {
  const split = config.expansion_slots.relic_archetype_expansion.standard_pack_structure.rarity_split;
  const relics: RoguelikeRelicDef[] = [];
  const isSinAbyss = archetype.id === '06';
  const isConditional = Boolean(archetype.isConditional);

  const buildTier = (rarity: RoguelikeRarity, count: number) => {
    const names = RARITY_LABEL_PREFIX[rarity];
    for (let i = 0; i < count; i++) {
      const idx = i + 1;
      const suffix = names[i % names.length];
      const id = `rel_${archetype.id}_${rarity}_${String(idx).padStart(2, '0')}`;
      let stats: RelicStatModifiers = {};
      let dualTrackCondition: RoguelikeRelicDef['dualTrackCondition'];
      let curseBoundOnly = false;
      let description = '';

      if (rarity === '1_star_white') {
        // White 10: always universal base stats (including 06_sin_abyss!)
        const modKind = i % 5;
        if (modKind === 0) stats = { atkPct: 0.05 };
        else if (modKind === 1) stats = { hpPct: 0.06 };
        else if (modKind === 2) stats = { defFlat: 12 };
        else if (modKind === 3) stats = { critRate: 0.04 };
        else stats = { dmgBonusPct: 0.04 };
        description = isSinAbyss
          ? '通用基础面板遗物（不锁低阶，无诅咒亦全额生效）。'
          : `${archetype.shortName}流派基础构件，提供稳健通用面板。`;
      } else if (rarity === '2_star_blue') {
        const modKind = i % 3;
        if (modKind === 0) stats = { atkPct: 0.07, dmgBonusPct: 0.05 };
        else if (modKind === 1) stats = { hpPct: 0.08, shieldPowerPct: 0.08 };
        else stats = { critRate: 0.05, critDmg: 0.1 };
        if (isSinAbyss) {
          dualTrackCondition = 'has_curse';
          description = '双轨蓝卡：通用保底生效；若持有任意初始诅咒，数值翻倍。';
        } else if (isConditional) {
          dualTrackCondition = 'conditional_archetype';
          description = '双轨蓝卡：通用保底生效；满足流派核心条件时数值翻倍。';
        } else {
          description = `${archetype.shortName}流派精良遗物，强化核心循环收益。`;
        }
      } else if (rarity === '3_star_purple') {
        const modKind = i % 2;
        if (modKind === 0) stats = { atkPct: 0.1, dmgBonusPct: 0.08, trueDmgAtkRatio: archetype.id === '13' ? 0.1 : 0 };
        else stats = { critRate: 0.07, critDmg: 0.16, ultDmgPct: archetype.id === '09' ? 0.15 : 0 };
        if (archetype.id === '18') stats.basicDmgPct = 0.16;
        if (isSinAbyss) {
          dualTrackCondition = 'has_curse';
          description = '双轨紫卡：通用保底生效；若持有任意初始诅咒，数值翻倍。';
        } else if (isConditional) {
          dualTrackCondition = 'conditional_archetype';
          description = '双轨紫卡：通用保底生效；满足流派核心条件时数值翻倍。';
        } else {
          description = `${archetype.shortName}流派史诗遗物，显著放大中期成型战力。`;
        }
      } else {
        // 4_star_gold (2 per archetype)
        stats =
          i === 0
            ? { atkPct: 0.18, dmgBonusPct: 0.14, critDmg: 0.2 }
            : {
                hpPct: 0.16,
                dmgBonusPct: 0.15,
                ultTpDiscount: archetype.id === '09' ? 1 : 0,
                trueDmgAtkRatio: archetype.id === '13' ? 0.18 : 0,
                basicDmgPct: archetype.id === '18' ? 0.25 : 0,
              };
        if (isSinAbyss) {
          curseBoundOnly = true;
          description = '高阶负罪金卡（诅咒特化）：持有诅咒时触发高额深渊增幅。';
        } else {
          description = `${archetype.shortName}流派核心金卡，构筑质变引擎。`;
        }
      }

      relics.push({
        id,
        name: `${archetype.shortName}${suffix}·${idx}`,
        category: 'archetype',
        archetypeId: archetype.id,
        rarity,
        description,
        dualTrackCondition,
        stats,
        curseBoundOnly,
      });
    }
  };

  buildTier('1_star_white', split['1_star_white']);
  buildTier('2_star_blue', split['2_star_blue']);
  buildTier('3_star_purple', split['3_star_purple']);
  buildTier('4_star_gold', split['4_star_gold']);
  return relics;
}

function buildGeneralRelicsAndAbyssKeys(config: RoguelikeBalanceConfigV212): RoguelikeRelicDef[] {
  const generalDefs: RoguelikeRelicDef[] = [
    {
      id: 'gen_civilization_ember_lens',
      name: '文明余烬透镜',
      category: 'general',
      archetypeId: null,
      rarity: '4_star_gold',
      description: `所有固定值与倍率真伤放大 ${config.formulas.true_dmg_lens_mult}x（严格排除所有按 %MaxHP 计算的环境、畸变与 DoT 真伤）。`,
      stats: { isTrueDmgLens: true, atkPct: 0.08 },
    },
    {
      id: 'gen_pocket_watch_gear',
      name: '逆时怀表备齿轮',
      category: 'general',
      archetypeId: null,
      rarity: '3_star_purple',
      description: '全队速度 +8%，奥义伤害 +12%。',
      stats: { spdPct: 0.08, ultDmgPct: 0.12 },
    },
    {
      id: 'gen_crimson_signet',
      name: '绯红督察火漆印',
      category: 'general',
      archetypeId: null,
      rarity: '3_star_purple',
      description: '全队攻击 +10%，暴击率 +6%。',
      stats: { atkPct: 0.1, critRate: 0.06 },
    },
    {
      id: 'gen_eldon_bread_ration',
      name: '黑市热肉饼补给箱',
      category: 'general',
      archetypeId: null,
      rarity: '2_star_blue',
      description: '全队最大生命 +10%，治疗效能 +10%。',
      stats: { hpPct: 0.1, healPowerPct: 0.1 },
    },
    {
      id: 'gen_silver_whetstone',
      name: '白银砥石',
      category: 'general',
      archetypeId: null,
      rarity: '2_star_blue',
      description: '全队攻击 +8%，固定真伤 +40。',
      stats: { atkPct: 0.08, trueDmgFixed: 40 },
    },
    {
      id: 'gen_library_bookmark',
      name: '禁书库烫金书签',
      category: 'general',
      archetypeId: null,
      rarity: '2_star_blue',
      description: '全队伤害 +7%，防御 +16。',
      stats: { dmgBonusPct: 0.07, defFlat: 16 },
    },
  ];

  // Fill remaining general relics up to config.relic_system.general_relics (19 total)
  const targetGeneral = config.relic_system.general_relics;
  const extraGeneralNames = [
    '旧王都铜币袋',
    '霜月毛绒围巾',
    '苦艾安神香囊',
    '魔导怀表发条',
    '暗巷应急绷带',
    '白蔷薇干花标本',
    '赤狐磨剑布',
    '多尔商会账本',
    '影鸦夜视镜片',
    '铁匠铺余温钳',
    '红酒馆橡木塞',
    '星银刻痕挂坠',
    '破晓晨露琉璃瓶',
  ];
  for (let i = generalDefs.length; i < targetGeneral; i++) {
    const label = extraGeneralNames[(i - 6) % extraGeneralNames.length] || `禁书库通用秘宝·${i + 1}`;
    const rarity: RoguelikeRarity = i % 3 === 0 ? '2_star_blue' : '1_star_white';
    generalDefs.push({
      id: `gen_relic_${String(i + 1).padStart(2, '0')}`,
      name: label,
      category: 'general',
      archetypeId: null,
      rarity,
      description: '禁书库通用秘宝，提供全流派适配的稳定属性加成。',
      stats:
        i % 4 === 0
          ? { atkPct: 0.06 }
          : i % 4 === 1
          ? { hpPct: 0.07 }
          : i % 4 === 2
          ? { defFlat: 15, shieldPowerPct: 0.06 }
          : { critRate: 0.04, dmgBonusPct: 0.04 },
    });
  }

  // 5 Abyss Keys (config.relic_system.abyss_keys)
  const abyssKeyNames = [
    '深渊之钥 · 第一刻痕（灰雪）',
    '深渊之钥 · 第二刻痕（黑沼）',
    '深渊之钥 · 第三刻痕（审判）',
    '深渊之钥 · 第四刻痕（影鸦）',
    '深渊之钥 · 第五刻痕（王座）',
  ];
  const abyssKeys: RoguelikeRelicDef[] = [];
  for (let k = 0; k < config.relic_system.abyss_keys; k++) {
    abyssKeys.push({
      id: `abyss_key_${String(k + 1).padStart(2, '0')}`,
      name: abyssKeyNames[k] || `深渊之钥 · ${k + 1}`,
      category: 'abyss_key',
      archetypeId: null,
      rarity: '4_star_gold',
      description: '禁书库深渊钥匙：解锁高阶隐藏收益，并提供全队 +10% 伤害与 +10% 最大生命。',
      stats: { dmgBonusPct: 0.1, hpPct: 0.1 },
    });
  }

  return [...generalDefs, ...abyssKeys];
}

export class RoguelikeRelicRegistry {
  private readonly archetypes = new Map<string, RoguelikeArchetypeDef>();
  private readonly relics = new Map<string, RoguelikeRelicDef>();
  private readonly config: RoguelikeBalanceConfigV212;

  constructor(config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG) {
    this.config = config;
    for (const arch of INITIAL_ARCHETYPES) {
      this.registerArchetypePack(arch);
    }
    for (const rel of buildGeneralRelicsAndAbyssKeys(config)) {
      this.relics.set(rel.id, rel);
    }
    this.loadPendingArchetypesFromConfig(config);
  }

  public registerArchetypePack(
    archetype: RoguelikeArchetypeDef,
    customRelics?: RoguelikeRelicDef[]
  ): void {
    this.archetypes.set(archetype.id, archetype);
    const pack = customRelics || generateArchetypeRelicPack(archetype, this.config);
    for (const rel of pack) {
      this.relics.set(rel.id, rel);
    }
  }

  public loadPendingArchetypesFromConfig(config: RoguelikeBalanceConfigV212): number {
    let added = 0;
    const pending: PendingArchetypeSlot[] =
      config.expansion_slots?.relic_archetype_expansion?.pending_archetypes || [];
    for (const slot of pending) {
      if (slot.status !== 'ACTIVE' || !slot.name) continue;
      const archDef: RoguelikeArchetypeDef = {
        id: slot.archetype_id,
        name: `${slot.archetype_id} · ${slot.name}`,
        shortName: slot.name.slice(0, 4),
        coreMechanic: slot.core_mechanic || 'V2.2+ 动态扩展遗物流派',
        synergy4Desc: slot.synergy_4 || '4 件：触发流派初级协同。',
        synergy9Desc: slot.synergy_9 || '9 件：触发流派进阶协同。',
        synergy15Desc: slot.synergy_15 || '15 件：触发流派终极协同。',
        isConditional: Boolean(slot.is_conditional),
        heroineTags: [...slot.synergy_heroine_tags],
      };
      this.registerArchetypePack(archDef);
      added += 1;
    }
    return added;
  }

  public getArchetype(id: string): RoguelikeArchetypeDef | undefined {
    return this.archetypes.get(id);
  }

  public listArchetypes(): RoguelikeArchetypeDef[] {
    return Array.from(this.archetypes.values());
  }

  public archetypeCount(): number {
    return this.archetypes.size;
  }

  public getRelic(id: string): RoguelikeRelicDef | undefined {
    return this.relics.get(id);
  }

  public listAllRelics(): RoguelikeRelicDef[] {
    return Array.from(this.relics.values());
  }

  public relicCount(): number {
    return this.relics.size;
  }

  public listRelicsByArchetype(archetypeId: string): RoguelikeRelicDef[] {
    return this.listAllRelics().filter((r) => r.archetypeId === archetypeId);
  }
}

// ============================================================
// 3. ANTI-DILUTION SCALING FORMULAS (V2.2+ DYNAMIC EXPANSION)
// ============================================================

/**
 * Dynamic ban cap: `max_banned_paths = Math.max(6, archetype_count - 12)`
 * Ensures full ban always targets 12 active archetypes (18 -> 6, 20 -> 8, 22 -> 10, 24 -> 12).
 */
export function computeMaxBannedPaths(
  archetypeCount: number,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): number {
  const targetActive =
    config.expansion_slots.relic_archetype_expansion.anti_dilution_scaling.target_active_archetypes_after_ban;
  const baselineMax = config.relic_system.max_banned_paths;
  return Math.max(baselineMax, archetypeCount - targetActive);
}

/**
 * Zero-ban main path weight scaling: `2.5 * (archetype_count - 1) / 17`
 * Matches V2.1.2 reference table: 18 -> 2.50, 20 -> 2.79, 22 -> 3.09, 24 -> 3.38.
 */
export function computeZeroBanMainPathWeight(
  archetypeCount: number,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): number {
  const baseWeight = config.relic_system.main_path_weight_mult;
  const baselineArchetypes = config.relic_system.archetype_count; // 18 -> denom 17
  const denom = Math.max(1, baselineArchetypes - 1);
  return baseWeight * (Math.max(1, archetypeCount - 1) / denom);
}

/**
 * Effective main path weight for a run given total registered archetypes and banned count:
 * - Zero-ban mode (`bannedCount === 0`): `2.5 * (archetype_count - 1) / 17`
 * - Active pool > 12 (with partial bans): `2.5 * (active_archetypes - 1) / 11`
 * - Active pool <= 12 (full ban): `2.5`
 */
export function computeEffectiveMainPathWeight(params: {
  archetypeCount: number;
  bannedCount: number;
  config?: RoguelikeBalanceConfigV212;
}): number {
  const config = params.config || ROGUELIKE_BALANCE_CONFIG;
  const baseWeight = config.relic_system.main_path_weight_mult;
  const targetActive =
    config.expansion_slots.relic_archetype_expansion.anti_dilution_scaling.target_active_archetypes_after_ban;
  const activeArchetypes = Math.max(1, params.archetypeCount - Math.max(0, params.bannedCount));

  if (params.bannedCount === 0) {
    return computeZeroBanMainPathWeight(params.archetypeCount, config);
  }
  if (activeArchetypes > targetActive) {
    return baseWeight * ((activeArchetypes - 1) / Math.max(1, targetActive - 1));
  }
  return baseWeight;
}

// Default singleton registries initialized from V2.1.2 JSON
export const roguelikeCharacterRegistry = new RoguelikeCharacterRegistry(ROGUELIKE_BALANCE_CONFIG);
export const roguelikeRelicRegistry = new RoguelikeRelicRegistry(ROGUELIKE_BALANCE_CONFIG);
