import {
  isDirectorInstructionLine,
  normalizeDotPathEffects,
  normalizeStoryTerms,
  sanitizeChoiceLabel,
  sanitizeDialogueText,
} from '../engine/storyEngine';
import { compileMainlineProseGraph } from '../engine/mainlineProseCompiler';
import {
  normalizeScriptGraph,
  normalizeScriptNodes,
} from '../engine/scriptNormalizer';
import type { ChapterId, StoryChoiceOption, StoryEffects, StoryNode } from '../types/game';

export { normalizeScriptGraph, normalizeScriptNodes };

export type StoryCategory =
  | 'mainline'
  | 'expedition_chaos'
  | 'affection'
  | 'mid_branch'
  | 'true_ending_1v1'
  | 'light_harem'
  | 'be_afterstory';

export interface StorySectionOption {
  key: string;
  label: string;
  stageIndex?: number;
  heroineId?: string;
}

export interface StoryRegistryEntry {
  id: ChapterId;
  category: StoryCategory;
  filename: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  eraLabel: string;
  /** Optional next chapter ID in linear progression (used by graceful chapter-end overlay). */
  nextChapterId?: ChapterId;
  /** For affection theaters: canonical heroine ID (e.g. 'milia', 'fidelia'). */
  heroineId?: string;
  /** Predefined stage/route selector buttons shown in UI before JSON is even fetched. */
  defaultSections?: StorySectionOption[];
  /** Built-in bundled fallback chapter ID if public/data/<filename> has not been dropped in yet. */
  bundledFallbackId?: 'EXPEDITION_Y2_Y3';
}

export interface RawStoryScriptV2 {
  schemaVersion?: string;
  chapterId?: string;
  title?: string;
  entryNode?: string;
  nextChapterId?: string;
  sectionEntryNodes?: Record<string, string> | Array<{ id?: string; key?: string; label?: string; title?: string; nodeId?: string; entryNode?: string }>;
  nodes?: any[];
}

export interface LoadedStoryScript {
  entry: StoryRegistryEntry;
  chapterId: ChapterId;
  title: string;
  schemaVersion: string;
  entryNode: string;
  sectionEntryNodes: Record<string, string>;
  sectionOrder: StorySectionOption[];
  nodes: Record<string, StoryNode>;
  nodeOrder: string[];
  source: 'remote_json' | 'bundled_fallback';
}

export class StoryScriptNotFoundError extends Error {
  public readonly entry: StoryRegistryEntry;
  public readonly expectedPath: string;

  constructor(entry: StoryRegistryEntry, expectedPath: string) {
    super(`剧本文件尚未放入：${expectedPath}`);
    this.name = 'StoryScriptNotFoundError';
    this.entry = entry;
    this.expectedPath = expectedPath;
  }
}

const AFFECTION_STAGE_SECTIONS: StorySectionOption[] = [
  { key: 'stage_1', label: '阶段 1', stageIndex: 1 },
  { key: 'stage_2', label: '阶段 2', stageIndex: 2 },
  { key: 'stage_3', label: '阶段 3', stageIndex: 3 },
  { key: 'stage_4', label: '阶段 4', stageIndex: 4 },
];

const ESCAPE_BRANCH_SECTIONS: StorySectionOption[] = [
  { key: 'ESCAPE_MILIA', label: '米蕾线', stageIndex: 1 },
  { key: 'ESCAPE_FELIS', label: '菲莉丝线', stageIndex: 2 },
  { key: 'ESCAPE_ANIMA', label: '安妮玛线', stageIndex: 3 },
  { key: 'ESCAPE_AURELIA', label: '奥蕾莉亚线', stageIndex: 4 },
  { key: 'ESCAPE_TICKTA', label: '蒂克塔线', stageIndex: 5 },
  { key: 'ESCAPE_IVRESSE', label: '伊芙蕾丝线', stageIndex: 6 },
  { key: 'ESCAPE_ELENA_CLAIRE', label: '埃琳娜·克莱尔线', stageIndex: 7 },
];

const LOYAL_BRANCH_SECTIONS: StorySectionOption[] = [
  { key: 'LOYAL_MILIA', label: '米蕾线', stageIndex: 1 },
  { key: 'LOYAL_FIDELIA', label: '菲德莉娅线', stageIndex: 2 },
  { key: 'LOYAL_NULL', label: '努尔线', stageIndex: 3 },
  { key: 'LOYAL_BLANCHE', label: '布兰琪线', stageIndex: 4 },
  { key: 'LOYAL_TWINS', label: '索莱尔·露娜线', stageIndex: 5 },
];

const LONE_BRANCH_SECTIONS: StorySectionOption[] = [
  { key: 'LONE_MILIA', label: '米蕾线', stageIndex: 1 },
  { key: 'LONE_KAREN', label: '卡莲线', stageIndex: 2 },
  { key: 'LONE_MEMORIA', label: '梅莫莉亚线', stageIndex: 3 },
];

export const TRUE_ENDING_1V1_SECTIONS: StorySectionOption[] = [
  { key: 'TE1V1_01_MILIA', label: '01 · 米蕾', stageIndex: 1, heroineId: 'milia' },
  { key: 'TE1V1_02_FIDELIA', label: '02 · 菲德莉娅', stageIndex: 2, heroineId: 'fidelia' },
  { key: 'TE1V1_03_MEMORIA', label: '03 · 梅莫莉亚', stageIndex: 3, heroineId: 'memoria' },
  { key: 'TE1V1_04_FELIS', label: '04 · 菲莉丝', stageIndex: 4, heroineId: 'felis' },
  { key: 'TE1V1_05_BLANCHE', label: '05 · 布兰琪', stageIndex: 5, heroineId: 'blanche' },
  { key: 'TE1V1_06_ANIMA', label: '06 · 安妮玛', stageIndex: 6, heroineId: 'anima' },
  { key: 'TE1V1_07_KAREN', label: '07 · 卡莲', stageIndex: 7, heroineId: 'karen' },
  { key: 'TE1V1_08_AURELIA', label: '08 · 奥蕾莉亚', stageIndex: 8, heroineId: 'aurelia' },
  { key: 'TE1V1_09_NULL', label: '09 · 努尔', stageIndex: 9, heroineId: 'noor' },
  { key: 'TE1V1_10_TICKTA', label: '10 · 蒂克塔', stageIndex: 10, heroineId: 'ticta' },
  { key: 'TE1V1_11_IVRESSE', label: '11 · 伊芙蕾丝', stageIndex: 11, heroineId: 'ivresse' },
  { key: 'TE1V1_12_ELENA', label: '12 · 埃琳娜', stageIndex: 12, heroineId: 'elena' },
  { key: 'TE1V1_13_CLAIRE', label: '13 · 克莱尔', stageIndex: 13, heroineId: 'claire' },
  { key: 'TE1V1_14_SOLEIL', label: '14 · 索莱尔', stageIndex: 14, heroineId: 'soleil' },
  { key: 'TE1V1_15_LUNA', label: '15 · 露娜', stageIndex: 15, heroineId: 'luna' },
];

export const LIGHT_HAREM_SECTIONS: StorySectionOption[] = [
  { key: 'LH_ACT_01', label: '第一幕 · 绯红破晓序章', stageIndex: 1 },
  { key: 'LH_ACT_02', label: '第二幕 · 奥蕾莉亚与蒂克塔', stageIndex: 2 },
  { key: 'LH_ACT_03', label: '第三幕 · 安妮玛、索莱尔与露娜', stageIndex: 3 },
  { key: 'LH_ACT_04', label: '第四幕 · 菲莉丝、埃琳娜与克莱尔', stageIndex: 4 },
  { key: 'LH_ACT_05', label: '第五幕 · 伊芙蕾丝、卡莲与菲德莉娅', stageIndex: 5 },
  { key: 'LH_ACT_06', label: '第六幕 · 努尔与梅莫莉亚', stageIndex: 6 },
  { key: 'LH_VOL_02', label: '第二弹 · 全员日常续章', stageIndex: 7 },
  { key: 'LH_VOL_03', label: '第三弹 · 全员日常续章', stageIndex: 8 },
  { key: 'LH_VOL_04', label: '第四弹 · 全员日常续章', stageIndex: 9 },
  { key: 'LH_VOL_05', label: '第五弹 · 全员日常续章', stageIndex: 10 },
  { key: 'LH_VOL_06', label: '第六弹 · 全员日常续章', stageIndex: 11 },
  { key: 'LH_PATCH_EASTGATE', label: '番外 · 东门小队长', stageIndex: 12 },
];

const BE_AFTERSTORY_ESCAPE_SECTIONS: StorySectionOption[] = [
  { key: 'BE_AFTER_ESCAPE_MILIA', label: '米蕾 · 避世后日谈', stageIndex: 1, heroineId: 'milia' },
  { key: 'BE_AFTER_ESCAPE_FELIS', label: '菲莉丝 · 避世后日谈', stageIndex: 2, heroineId: 'felis' },
  { key: 'BE_AFTER_ESCAPE_ANIMA', label: '安妮玛 · 避世后日谈', stageIndex: 3, heroineId: 'anima' },
  { key: 'BE_AFTER_ESCAPE_AURELIA', label: '奥蕾莉亚 · 避世后日谈', stageIndex: 4, heroineId: 'aurelia' },
  { key: 'BE_AFTER_ESCAPE_TICKTA', label: '蒂克塔 · 避世后日谈', stageIndex: 5, heroineId: 'ticta' },
  { key: 'BE_AFTER_ESCAPE_IVRESSE', label: '伊芙蕾丝 · 避世后日谈', stageIndex: 6, heroineId: 'ivresse' },
  { key: 'BE_AFTER_ESCAPE_ELENA_CLAIRE', label: '埃琳娜·克莱尔 · 避世后日谈', stageIndex: 7, heroineId: 'elena' },
];

const BE_AFTERSTORY_LOYAL_SECTIONS: StorySectionOption[] = [
  { key: 'BE_AFTER_LOYAL_MILIA', label: '米蕾 · 愚忠后日谈', stageIndex: 1, heroineId: 'milia' },
  { key: 'BE_AFTER_LOYAL_FIDELIA', label: '菲德莉娅 · 愚忠后日谈', stageIndex: 2, heroineId: 'fidelia' },
  { key: 'BE_AFTER_LOYAL_NULL', label: '努尔 · 愚忠后日谈', stageIndex: 3, heroineId: 'noor' },
  { key: 'BE_AFTER_LOYAL_BLANCHE', label: '布兰琪 · 愚忠后日谈', stageIndex: 4, heroineId: 'blanche' },
  { key: 'BE_AFTER_LOYAL_TWINS', label: '索莱尔·露娜 · 愚忠后日谈', stageIndex: 5, heroineId: 'soleil' },
];

const BE_AFTERSTORY_LONE_SECTIONS: StorySectionOption[] = [
  { key: 'BE_AFTER_LONE_MILIA', label: '米蕾 · 孤勇后日谈', stageIndex: 1, heroineId: 'milia' },
  { key: 'BE_AFTER_LONE_KAREN', label: '卡莲 · 孤勇后日谈', stageIndex: 2, heroineId: 'karen' },
  { key: 'BE_AFTER_LONE_MEMORIA', label: '梅莫莉亚 · 孤勇后日谈', stageIndex: 3, heroineId: 'memoria' },
];

// ============================================================
// COMPLETE 38-SCRIPT REGISTRY (33 Core + 5 Afterstory Bundles under public/data/<filename>)
// Strictly lazy-loaded via fetch('./data/<filename>') — NEVER bundled!
// ============================================================
export const STORY_REGISTRY: StoryRegistryEntry[] = [
  // 1. Mainline Chapters (10)
  {
    id: 'PROLOGUE',
    category: 'mainline',
    filename: 'crimson_scar_prologue_v5_latest_aistudio.json',
    shortLabel: '序章',
    title: '序章：绯红之刻与燃烧王座',
    subtitle: '逆时怀表启动 · 暗巷庇护幼年米蕾',
    eraLabel: '王历 742 年 / 第 1 年 · 11 月 14 日',
    nextChapterId: 'CHAPTER_01',
  },
  {
    id: 'CHAPTER_01',
    category: 'mainline',
    filename: 'crimson_scar_ch1_v7_latest_aistudio.json',
    shortLabel: '第一章',
    title: '第一章：红披风与黑夜集市',
    subtitle: '下城暗流 · 结盟卡莲与菲莉丝',
    eraLabel: '第 1 年 · 11 月 15 日 · 深秋',
    nextChapterId: 'CHAPTER_02',
  },
  {
    id: 'CHAPTER_02',
    category: 'mainline',
    filename: 'crimson_scar_ch2_v2_latest_aistudio.json',
    shortLabel: '第二章',
    title: '第二章：镀金铠甲与饥饿之冬',
    subtitle: '多尔商会 · 北仓粮案与维克多决战',
    eraLabel: '第 2 年 · 1 月 12 日 · 严冬',
    nextChapterId: 'EXPEDITION_Y2_Y3',
  },
  {
    id: 'CHAPTER_03',
    category: 'mainline',
    filename: 'crimson_scar_ch3_v2_latest_aistudio.json',
    shortLabel: '第三章',
    title: '第三章：沙漏的裂纹与白衣之毒',
    subtitle: '旧贵族暗涌 · 教廷与黑市交锋',
    eraLabel: '第 4 年 · 初春',
    nextChapterId: 'EXPEDITION_Y4',
  },
  {
    id: 'CHAPTER_04',
    category: 'mainline',
    filename: 'crimson_scar_ch4_v3_latest_aistudio.json',
    shortLabel: '第四章',
    title: '第四章：圣辉裂隙与深冬审讯',
    subtitle: '圣辉大教堂 · 禁塔真相与怀表碎裂',
    eraLabel: '第 4 年 · 深冬',
    nextChapterId: 'EXPEDITION_Y5',
  },
  {
    id: 'CHAPTER_05A',
    category: 'mainline',
    filename: 'crimson_scar_ch5a_v3_latest_aistudio.json',
    shortLabel: '第五章 A',
    title: '第五章 A · 真反叛线',
    subtitle: '红披风起义 · 破晓围城与誓约觉醒',
    eraLabel: '第 5 年 · 决战前夜',
    nextChapterId: 'CHAPTER_06A',
  },
  {
    id: 'CHAPTER_05B',
    category: 'mainline',
    filename: 'crimson_scar_ch5b_v2_latest_aistudio.json',
    shortLabel: '第五章 B',
    title: '第五章 B · 混沌线',
    subtitle: '暗红深渊 · 失控魔女与铁血清算',
    eraLabel: '第 5 年 · 混沌分歧',
    nextChapterId: 'CHAPTER_06B',
  },
  {
    id: 'CHAPTER_05C',
    category: 'mainline',
    filename: 'crimson_scar_ch5c_v2_latest_aistudio.json',
    shortLabel: '第五章 C',
    title: '第五章 C · 孤狼线',
    subtitle: '独行弑王 · 孤剑独闯纯白王城',
    eraLabel: '第 5 年 · 孤狼分歧',
    nextChapterId: 'CHAPTER_06A',
  },
  {
    id: 'CHAPTER_06A',
    category: 'mainline',
    filename: 'crimson_scar_ch6a_v3_latest_aistudio.json',
    shortLabel: '终章 6-A',
    title: '终章 6-A · 真结局',
    subtitle: '弑王谭终局 · 落日麦田与新生黎明',
    eraLabel: '终章 · 真结局线',
  },
  {
    id: 'CHAPTER_06B',
    category: 'mainline',
    filename: 'crimson_scar_ch6b_v2_latest_aistudio.json',
    shortLabel: '终章 6-B',
    title: '终章 6-B · 混沌终章',
    subtitle: '绯红王座 · 灰烬与铁冠的轮回',
    eraLabel: '终章 · 混沌终局',
    nextChapterId: 'CHAOS_END_D',
  },

  // 2. Expeditions & Chaos Endings (5)
  {
    id: 'EXPEDITION_Y2_Y3',
    category: 'expedition_chaos',
    filename: 'crimson_scar_y2_y3_expedition_v1_aistudio.json',
    shortLabel: '第 2～3 年远征',
    title: '第 2～3 年远征与间章',
    subtitle: '四副本战功远征 · 四季换季间章',
    eraLabel: '第 2 年初春 ～ 第 3 年岁末',
    nextChapterId: 'CHAPTER_03',
    bundledFallbackId: 'EXPEDITION_Y2_Y3',
  },
  {
    id: 'EXPEDITION_Y4',
    category: 'expedition_chaos',
    filename: 'crimson_scar_y4_expedition_v1_aistudio.json',
    shortLabel: '第 4 年远征',
    title: '第 4 年远征与间章',
    subtitle: '边境剿魔与深冬前线换季间章',
    eraLabel: '第 4 年 · 全年远征',
    nextChapterId: 'CHAPTER_04',
  },
  {
    id: 'EXPEDITION_Y5',
    category: 'expedition_chaos',
    filename: 'crimson_scar_y5_expedition_v1_aistudio.json',
    shortLabel: '第 5 年远征',
    title: '第 5 年远征与间章',
    subtitle: '决战前哨清剿 · 最终战备间章',
    eraLabel: '第 5 年 · 决战前哨',
    nextChapterId: 'CHAPTER_05A',
  },
  {
    id: 'CHAOS_END_D',
    category: 'expedition_chaos',
    filename: 'crimson_scar_chaos_end_d_v1_aistudio.json',
    shortLabel: '混沌结局 D',
    title: '混沌结局 D 本体',
    subtitle: '腐朽与堕落交织的暗黑分支终章',
    eraLabel: '混沌结局 D',
    nextChapterId: 'CHAOS_AFTERSTORY',
  },
  {
    id: 'CHAOS_AFTERSTORY',
    category: 'expedition_chaos',
    filename: 'crimson_scar_chaos_afterstory_v1_aistudio.json',
    shortLabel: '混沌后日谈',
    title: '混沌结局 D 后日谈',
    subtitle: '灰烬王都之下的余烬残章',
    eraLabel: '混沌后日谈',
  },

  // 3. 15 Heroine Personal Affection Theaters (15, Stages 1-4 via sectionEntryNodes)
  {
    id: 'AFF_01_MILIA',
    category: 'affection',
    filename: 'crimson_scar_aff_01_milia_v1_aistudio.json',
    shortLabel: '01 · 米蕾',
    title: '米蕾个人好感剧场',
    subtitle: '灰烬王座 · 红披风下的幼年魔王',
    eraLabel: '好感阶段 1～4',
    heroineId: 'milia',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },
  {
    id: 'AFF_02_FIDELIA',
    category: 'affection',
    filename: 'crimson_scar_aff_02_fidelia_v1_aistudio.json',
    shortLabel: '02 · 菲德莉娅',
    title: '菲德莉娅个人好感剧场',
    subtitle: '白银法典 · 圣银长剑与誓约',
    eraLabel: '好感阶段 1～4',
    heroineId: 'fidelia',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },
  {
    id: 'AFF_03_MEMORIA',
    category: 'affection',
    filename: 'crimson_scar_aff_03_memoria_v1_aistudio.json',
    shortLabel: '03 · 梅莫莉亚',
    title: '梅莫莉亚个人好感剧场',
    subtitle: '终焉织忆 · 时流尽头的秘术师',
    eraLabel: '好感阶段 1～4',
    heroineId: 'memoria',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },
  {
    id: 'AFF_04_FELIS',
    category: 'affection',
    filename: 'crimson_scar_aff_04_felis_v1_aistudio.json',
    shortLabel: '04 · 菲莉丝',
    title: '菲莉丝个人好感剧场',
    subtitle: '黑夜银铃 · 贫民窟的轻灵窃猫',
    eraLabel: '好感阶段 1～4',
    heroineId: 'felis',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },
  {
    id: 'AFF_05_BLANCHE',
    category: 'affection',
    filename: 'crimson_scar_aff_05_blanche_v1_aistudio.json',
    shortLabel: '05 · 布兰琪',
    title: '布兰琪个人好感剧场',
    subtitle: '纯白玫瑰 · 高塔里的宫廷公主',
    eraLabel: '好感阶段 1～4',
    heroineId: 'blanche',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },
  {
    id: 'AFF_06_ANIMA',
    category: 'affection',
    filename: 'crimson_scar_aff_06_anima_v1_aistudio.json',
    shortLabel: '06 · 安妮玛',
    title: '安妮玛个人好感剧场',
    subtitle: '苦艾微烛 · 半地下医馆的守望者',
    eraLabel: '好感阶段 1～4',
    heroineId: 'anima',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },
  {
    id: 'AFF_07_KAREN',
    category: 'affection',
    filename: 'crimson_scar_aff_07_karen_v1_aistudio.json',
    shortLabel: '07 · 卡莲',
    title: '卡莲个人好感剧场',
    subtitle: '红莲焦土 · 炽烈大剑的独行佣兵',
    eraLabel: '好感阶段 1～4',
    heroineId: 'karen',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },
  {
    id: 'AFF_08_AURELIA',
    category: 'affection',
    filename: 'crimson_scar_aff_08_aurelia_v1_aistudio.json',
    shortLabel: '08 · 奥蕾莉亚',
    title: '奥蕾莉亚个人好感剧场',
    subtitle: '黄金天平 · 多尔商会大小姐',
    eraLabel: '好感阶段 1～4',
    heroineId: 'aurelia',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },
  {
    id: 'AFF_09_NULL',
    category: 'affection',
    filename: 'crimson_scar_aff_09_null_v1_aistudio.json',
    shortLabel: '09 · 努尔',
    title: '努尔个人好感剧场',
    subtitle: '暗幕独眼 · 隐于影中的夜行刃',
    eraLabel: '好感阶段 1～4',
    heroineId: 'noor',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },
  {
    id: 'AFF_10_TICKTA',
    category: 'affection',
    filename: 'crimson_scar_aff_10_tickta_v1_aistudio.json',
    shortLabel: '10 · 蒂克塔',
    title: '蒂克塔个人好感剧场',
    subtitle: '高频齿轮 · 地下魔导工坊天才',
    eraLabel: '好感阶段 1～4',
    heroineId: 'ticta',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },
  {
    id: 'AFF_11_IVRESSE',
    category: 'affection',
    filename: 'crimson_scar_aff_11_ivresse_v1_aistudio.json',
    shortLabel: '11 · 伊芙蕾丝',
    title: '伊芙蕾丝个人好感剧场',
    subtitle: '午夜绯酿 · 地下酒馆的情报蛛后',
    eraLabel: '好感阶段 1～4',
    heroineId: 'ivresse',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },
  {
    id: 'AFF_12_ELENA',
    category: 'affection',
    filename: 'crimson_scar_aff_12_elena_v1_aistudio.json',
    shortLabel: '12 · 埃琳娜',
    title: '埃琳娜个人好感剧场',
    subtitle: '雪窗霜兰 · 瓦尔海特家的坚韧遗孀',
    eraLabel: '好感阶段 1～4',
    heroineId: 'elena',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },
  {
    id: 'AFF_13_CLAIRE',
    category: 'affection',
    filename: 'crimson_scar_aff_13_claire_v1_aistudio.json',
    shortLabel: '13 · 克莱尔',
    title: '克莱尔个人好感剧场',
    subtitle: '寒冬雏兰 · 攥紧家徽的倔强少女',
    eraLabel: '好感阶段 1～4',
    heroineId: 'claire',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },
  {
    id: 'AFF_14_SOLEIL',
    category: 'affection',
    filename: 'crimson_scar_aff_14_soleil_v1_aistudio.json',
    shortLabel: '14 · 索莱尔',
    title: '索莱尔个人好感剧场',
    subtitle: '白金辉光 · 圣辉大教堂太阳圣女',
    eraLabel: '好感阶段 1～4',
    heroineId: 'soleil',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },
  {
    id: 'AFF_15_LUNA',
    category: 'affection',
    filename: 'crimson_scar_aff_15_luna_v1_aistudio.json',
    shortLabel: '15 · 露娜',
    title: '露娜个人好感剧场',
    subtitle: '孤月囚纱 · 禁塔深处的月影少女',
    eraLabel: '好感阶段 1～4',
    heroineId: 'luna',
    defaultSections: AFFECTION_STAGE_SECTIONS,
  },

  // 4. Mid-Branch Core Endings (3, Routes via sectionEntryNodes)
  {
    id: 'BRANCH_ESCAPE_7ROUTES',
    category: 'mid_branch',
    filename: 'crimson_scar_branch_escape_7routes_v1_aistudio.json',
    shortLabel: '避世 7 路线',
    title: '中期分歧核心结局 · 避世 7 路线',
    subtitle: '放弃王都漩涡 · 携伴远遁天涯的七重结局',
    eraLabel: '7 条路线可选',
    defaultSections: ESCAPE_BRANCH_SECTIONS,
  },
  {
    id: 'BRANCH_LOYAL_5ROUTES',
    category: 'mid_branch',
    filename: 'crimson_scar_branch_loyal_5routes_v1_aistudio.json',
    shortLabel: '愚忠 5 路线',
    title: '中期分歧核心结局 · 愚忠 5 路线',
    subtitle: '恪守王室敕令 · 走向铁血悲歌的五重结局',
    eraLabel: '5 条路线可选',
    defaultSections: LOYAL_BRANCH_SECTIONS,
  },
  {
    id: 'BRANCH_LONE_3ROUTES',
    category: 'mid_branch',
    filename: 'crimson_scar_branch_lone_3routes_v1_aistudio.json',
    shortLabel: '孤勇 3 路线',
    title: '中期分歧核心结局 · 孤勇 3 路线',
    subtitle: '斩断羁绊独行 · 以身焚城的三重结局',
    eraLabel: '3 条路线可选',
    defaultSections: LONE_BRANCH_SECTIONS,
  },

  // 5. True Ending 1v1 Personal Afterstories (15 independent routes, strictly isolated from Light Harem)
  {
    id: 'TRUE_ENDING_1V1_AFTERSTORIES',
    category: 'true_ending_1v1',
    filename: 'crimson_scar_true_ending_1v1_15routes_v1_aistudio.json',
    shortLabel: '真结局 1v1 后日谈',
    title: '真结局【绯红破晓】· 1v1 单人个人后日谈（15 线）',
    subtitle: '严格独立单人世界线 · 终局澄澈无时空故障',
    eraLabel: '15 条 1v1 路线可选',
    defaultSections: TRUE_ENDING_1V1_SECTIONS,
  },

  // 6. True Ending Light Harem Afterstory (12 parts, strictly isolated from 1v1)
  {
    id: 'LIGHT_HAREM_AFTERSTORY',
    category: 'light_harem',
    filename: 'crimson_scar_light_harem_afterstory_12parts_v1_aistudio.json',
    shortLabel: '光明后宫后日谈',
    title: '真结局【光明后宫】· 全员后日谈全套（12 篇）',
    subtitle: '第一～六幕 ＋ 第二～六弹 ＋ 东门小队长番外 · 永久豁免雪花屏',
    eraLabel: '12 篇全员后日谈',
    defaultSections: LIGHT_HAREM_SECTIONS,
  },

  // 7. Mid-Branch BE Tragic Afterstories (3 bundles: 7 + 5 + 3 = 15 routes)
  {
    id: 'BE_AFTERSTORY_ESCAPE',
    category: 'be_afterstory',
    filename: 'crimson_scar_be_afterstory_escape_7routes_v1_aistudio.json',
    shortLabel: '避世线悲剧后日谈',
    title: '中期 BE 悲剧后日谈 · 避世逃亡线（7 路线）',
    subtitle: '远遁天涯之后的余烬回响',
    eraLabel: '7 条避世后日谈',
    defaultSections: BE_AFTERSTORY_ESCAPE_SECTIONS,
  },
  {
    id: 'BE_AFTERSTORY_LOYAL',
    category: 'be_afterstory',
    filename: 'crimson_scar_be_afterstory_loyal_5routes_v1_aistudio.json',
    shortLabel: '愚忠线悲剧后日谈',
    title: '中期 BE 悲剧后日谈 · 愚忠线（5 路线）',
    subtitle: '铁血敕令落幕后的苍白回音',
    eraLabel: '5 条愚忠后日谈',
    defaultSections: BE_AFTERSTORY_LOYAL_SECTIONS,
  },
  {
    id: 'BE_AFTERSTORY_LONE',
    category: 'be_afterstory',
    filename: 'crimson_scar_be_afterstory_lone_3routes_v1_aistudio.json',
    shortLabel: '孤勇线悲剧后日谈',
    title: '中期 BE 悲剧后日谈 · 孤勇线（3 路线）',
    subtitle: '孤剑焚城之后留给生者的漫长冬季',
    eraLabel: '3 条孤勇后日谈',
    defaultSections: BE_AFTERSTORY_LONE_SECTIONS,
  },
];

export const STORY_REGISTRY_BY_ID: Record<string, StoryRegistryEntry> = Object.fromEntries(
  STORY_REGISTRY.map((entry) => [entry.id, entry])
);

export function getStoryRegistryByCategory(category: StoryCategory): StoryRegistryEntry[] {
  return STORY_REGISTRY.filter((e) => e.category === category);
}

export function getStoryRegistryEntry(chapterId: ChapterId): StoryRegistryEntry | undefined {
  return STORY_REGISTRY_BY_ID[chapterId];
}

/**
 * Resolve offline-safe data URL (`./data/<filename>`) compatible with both
 * Vite dev server (`/data/<filename>`) and Capacitor offline WebView (`base: './'`).
 */
export function resolveStoryDataUrl(filename: string): string {
  const rawBase =
    typeof import.meta !== 'undefined' &&
    (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL
      ? (import.meta as { env?: { BASE_URL?: string } }).env!.BASE_URL!
      : './';
  const base = rawBase === '/' ? './' : rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const clean = filename.replace(/^(\.\/|\/)+/, '').replace(/^data\//, '');
  return `${base}data/${clean}`;
}

/**
 * Parse `sectionEntryNodes` from either Record<string, string> or Array format into normalized map + ordered options.
 */
export function normalizeSectionEntryNodes(
  rawSections: RawStoryScriptV2['sectionEntryNodes']
): { map: Record<string, string>; order: StorySectionOption[] } {
  const map: Record<string, string> = {};
  const order: StorySectionOption[] = [];

  if (!rawSections) return { map, order };

  if (Array.isArray(rawSections)) {
    rawSections.forEach((item, idx) => {
      const key = String(item.key || item.id || `section_${idx + 1}`);
      const nodeId = String(item.nodeId || item.entryNode || '');
      if (!nodeId) return;
      map[key] = nodeId;
      order.push({
        key,
        label: item.label || item.title || key,
        stageIndex: idx + 1,
      });
    });
    return { map, order };
  }

  if (typeof rawSections === 'object') {
    Object.entries(rawSections).forEach(([key, val], idx) => {
      if (typeof val !== 'string' || !val) return;
      map[key] = val;
      order.push({
        key,
        label: key,
        stageIndex: idx + 1,
      });
    });
  }

  return { map, order };
}

/**
 * Safely normalize any v2.0-aistudio-baroque-crimson JSON script into playable StoryNode records.
 * Applies defensive defaults:
 * - Missing `bg` inherits previous node's `bg` (falling back to `'BG-05'`).
 * - Missing `id` auto-generates deterministic node ID.
 * - Preserves `speakerId` (crucial for `boss_*` auto-resolution) and `vfx`.
 * - Missing `type` infers `'choice'` / `'dialogue'` / `'narration'` safely.
 * - Preserves explicit `next: null` so the UI shows the graceful chapter completion overlay.
 */
export function normalizeDynamicScriptV2(
  raw: RawStoryScriptV2,
  entry: StoryRegistryEntry
): LoadedStoryScript {
  const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : [];
  const { map: rawSectionEntryNodes, order: sectionOrder } = normalizeSectionEntryNodes(raw.sectionEntryNodes);

  if (entry.category === 'mainline') {
    const compiled = compileMainlineProseGraph(rawNodes, entry, rawSectionEntryNodes);
    const normalizedGraph = normalizeScriptGraph(compiled.nodes, {
      entryNode: compiled.entryNode,
      sectionEntryNodes: compiled.sectionEntryNodes,
    });
    const nodes: Record<string, StoryNode> = {};
    const nodeOrder: string[] = [];
    for (const node of normalizedGraph.nodes) {
      let finalNode = node;
      if (
        finalNode.type === 'dialogue' &&
        typeof finalNode.text === 'string' &&
        !isDirectorInstructionLine(finalNode.text)
      ) {
        finalNode = {
          ...finalNode,
          text: sanitizeDialogueText(finalNode.text),
        };
      }
      nodes[finalNode.id] = finalNode;
      nodeOrder.push(finalNode.id);
    }
    const sectionEntryNodes = normalizedGraph.sectionEntryNodes || rawSectionEntryNodes;
    const entryNode =
      (normalizedGraph.entryNode && nodes[normalizedGraph.entryNode]
        ? normalizedGraph.entryNode
        : nodeOrder[0]) || '';

    return {
      entry,
      chapterId: entry.id,
      title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : entry.title,
      schemaVersion: raw.schemaVersion || '2.0-aistudio-baroque-crimson',
      entryNode,
      sectionEntryNodes,
      sectionOrder,
      nodes,
      nodeOrder,
      source: 'remote_json',
    };
  }

  const rawStoryNodes: StoryNode[] = [];
  let lastBg: string = 'BG-05';
  let lastBgm: string | undefined;

  const INLINE_SPEAKER_QUOTE_RE = /^([^\s：:「『（）()【】《》*]{1,12})(?:[（(][^）)]{1,48}[）)])?[：:]\s*([「『“"][\s\S]+)$/;

  for (let i = 0; i < rawNodes.length; i++) {
    const r = rawNodes[i] || {};
    const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `${entry.id}_n_${i + 1}`;

    let resolvedBg = typeof r.bg === 'string' && r.bg.trim() ? r.bg.trim() : undefined;
    const rawTextTrimmed = typeof r.text === 'string' ? r.text.trim() : '';
    if (
      rawTextTrimmed &&
      /^(?:【(?:场景\s*\/?\s*BG|场景切换|场景环境|场景|BG)|\*?\s*(?:场景\s*\/?\s*BG|调用美术))/i.test(rawTextTrimmed)
    ) {
      const bgMatch = rawTextTrimmed.match(/\b(BG-\d+b?(?:_[A-Za-z0-9_.-]+)?)\b/i);
      if (bgMatch && bgMatch[1]) {
        resolvedBg = bgMatch[1];
      }
    }
    if (resolvedBg && resolvedBg !== 'BLACK') {
      lastBg = resolvedBg;
    }
    const finalBg = resolvedBg || lastBg;

    let rawBgm = typeof r.bgm === 'string' && r.bgm.trim() ? r.bgm.trim() : undefined;
    if (rawTextTrimmed && /^(?:【BGM|\*\s*(?:BGM|调用音频))/i.test(rawTextTrimmed)) {
      if (/骤停|彻底静默|\bSTOP\b|\bNONE\b|\bSILENCE\b/i.test(rawTextTrimmed)) {
        rawBgm = 'STOP';
      } else {
        const bgmMatch = rawTextTrimmed.match(/\b(BGM[-_][A-Za-z0-9_-]+)\b/i);
        if (bgmMatch && bgmMatch[1]) rawBgm = bgmMatch[1].toUpperCase();
      }
    }
    if (rawBgm) lastBgm = rawBgm;

    const rawChoices = Array.isArray(r.choices) ? r.choices : undefined;
    const choices: StoryChoiceOption[] | undefined = rawChoices
      ? rawChoices.map((c: any, idx: number) => ({
          id: c.id || `${id}_opt_${idx}`,
          key: c.key,
          label: sanitizeChoiceLabel(c.sub ? `${c.label} — ${c.sub}` : c.label || `选项 ${idx + 1}`),
          next: typeof c.next === 'string' ? c.next : '',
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

    let resolvedSpeaker: string | undefined =
      typeof r.speaker === 'string' && r.speaker.trim() ? r.speaker.trim() : undefined;
    let text: string | undefined = typeof r.text === 'string' ? r.text : undefined;
    let bannerOverline: string | undefined;
    let forcedSubtitleBanner = false;

    // Manuscript banner headers mistakenly placed in `speaker`
    // (e.g. "《绯红刻痕》好感剧场·阶段I" + "米蕾《...》", or "《桃源的灰烬之后" + "雪谷里的空壳...》")
    const isFakeBannerSpeaker = Boolean(
      resolvedSpeaker &&
        (resolvedSpeaker.startsWith('《') ||
          /^第[一二三四五六七八九十\d]+[章幕节篇弹卷]/.test(resolvedSpeaker) ||
          /^(?:共同序幕|米蕾核心三结局合卷)/.test(resolvedSpeaker) ||
          /(?:好感剧场|后日谈|合卷|真结局|悲剧后日谈)/.test(resolvedSpeaker))
    );
    if (isFakeBannerSpeaker && resolvedSpeaker) {
      const t = (text || '').trim();
      if (resolvedSpeaker.includes('《') && !resolvedSpeaker.includes('》') && t.includes('》')) {
        text = `${resolvedSpeaker}：${t}`;
      } else {
        bannerOverline = resolvedSpeaker;
      }
      resolvedSpeaker = undefined;
      forcedSubtitleBanner = true;
    }

    let inferredType: StoryNode['type'] = forcedSubtitleBanner
      ? 'subtitle'
      : r.type ||
        (choices && choices.length > 0
          ? 'choice'
          : resolvedSpeaker && resolvedSpeaker !== '旁白'
          ? 'dialogue'
          : 'narration');

    // If a dialogue node lost its fake banner speaker, downgrade it to narration/subtitle
    if (inferredType === 'dialogue' && !resolvedSpeaker && !r.speakerId && !r.speaker_id) {
      inferredType = 'narration';
    }

    // Handle single-node inline speaker dialogue: "米蕾（……）：「雷文哥哥——……」"
    if (
      inferredType === 'narration' &&
      !resolvedSpeaker &&
      typeof text === 'string'
    ) {
      const trimmedText = text.trim();
      const inlineMatch = trimmedText.match(INLINE_SPEAKER_QUOTE_RE);
      if (
        inlineMatch &&
        inlineMatch[1] !== '旁白' &&
        !/^(时间|场景|光影|氛围|地点|结局|分流)/.test(inlineMatch[1])
      ) {
        resolvedSpeaker = inlineMatch[1];
        inferredType = 'dialogue';
        text = inlineMatch[2];
      }
    }

    if (typeof text === 'string') {
      text = normalizeStoryTerms(text);
    }

    const title = typeof r.title === 'string' ? normalizeStoryTerms(r.title) : undefined;
    const rawSpeakerId =
      typeof r.speakerId === 'string' && r.speakerId.trim()
        ? r.speakerId.trim()
        : typeof r.speaker_id === 'string' && r.speaker_id.trim()
        ? r.speaker_id.trim()
        : undefined;

    // Preserve explicit `next: null` for graceful chapter completion; if `next` is omitted on a non-choice/non-ending node, link to next sequential node when present
    let next: string | null | undefined;
    if (r.next === null || inferredType === 'chapter_end') {
      next = null;
    } else if (typeof r.next === 'string' && r.next.trim()) {
      next = r.next.trim();
    } else if (inferredType !== 'choice' && inferredType !== 'four_choice' && inferredType !== 'ending') {
      const nextRaw = rawNodes[i + 1];
      next = nextRaw && typeof nextRaw.id === 'string' ? nextRaw.id : null;
    } else {
      next = null;
    }

    const silentEffects: StoryEffects | undefined =
      r.effects && typeof r.effects === 'object' ? normalizeDotPathEffects(r.effects) : undefined;

    const nodeNextChapterId = (
      typeof r.nextChapterId === 'string' && r.nextChapterId.trim()
        ? r.nextChapterId.trim()
        : typeof raw.nextChapterId === 'string' && raw.nextChapterId.trim()
        ? raw.nextChapterId.trim()
        : undefined
    ) as ChapterId | undefined;

    rawStoryNodes.push({
      id,
      chapterId: entry.id,
      section: typeof r.section === 'string' ? r.section : undefined,
      sceneId: typeof r.sceneId === 'string' ? r.sceneId : undefined,
      resetStageRoster: Boolean(r.resetStageRoster),
      exitCharKeys: Array.isArray(r.exitCharKeys) ? r.exitCharKeys : undefined,
      type: inferredType,
      bg: finalBg,
      bgm: rawBgm || lastBgm,
      se: typeof r.se === 'string' ? r.se : undefined,
      effect: r.effect || r.fx,
      vfx: typeof r.vfx === 'string' ? r.vfx : undefined,
      vfxGlitch:
        r.vfxGlitch === 'light' || r.vfxGlitch === 'medium' || r.vfxGlitch === 'heavy'
          ? r.vfxGlitch
          : undefined,
      theme: r.theme || r.uiTheme,
      speaker: resolvedSpeaker,
      speakerId: rawSpeakerId,
      portraitId: typeof r.portraitId === 'string' ? r.portraitId : rawSpeakerId,
      expression: typeof r.expression === 'string' && r.expression.trim() ? r.expression.trim() : undefined,
      emotion: typeof r.emotion === 'string' && r.emotion.trim() ? r.emotion.trim() : undefined,
      mood: typeof r.mood === 'string' && r.mood.trim() ? r.mood.trim() : undefined,
      costume: typeof r.costume === 'string' && r.costume.trim() ? r.costume.trim() : undefined,
      sprites: Array.isArray(r.sprites) ? r.sprites : undefined,
      portraitMotion: r.portraitMotion,
      text,
      title,
      subtitle: typeof r.subtitle === 'string' ? r.subtitle : undefined,
      bannerOverline,
      paragraphs: Array.isArray(r.paragraphs) ? r.paragraphs : undefined,
      next,
      nextChapterId: nodeNextChapterId,
      choices,
      prompt: typeof r.prompt === 'string' ? r.prompt : undefined,
      battleId: typeof r.battleId === 'string' ? r.battleId : undefined,
      expeditionId: typeof r.expeditionId === 'string' ? r.expeditionId : undefined,
      sandboxTurnId: typeof r.sandboxTurnId === 'string' ? r.sandboxTurnId : undefined,
      condition: r.condition,
      trueNext: typeof r.trueNext === 'string' ? r.trueNext : undefined,
      falseNext: typeof r.falseNext === 'string' ? r.falseNext : undefined,
      cgId: r.cg || r.cgId || undefined,
      cgCaption: typeof r.cgCaption === 'string' ? r.cgCaption : undefined,
      hideSprites: Boolean(r.hideSprites),
      isNgPlusOnly: Boolean(r.isNgPlusOnly),
      silentEffects,
      recruitHeroine: r.recruitHeroine,
      addFrontline: r.addFrontline,
      addSupport: r.addSupport,
      addClues: Array.isArray(r.addClues) ? r.addClues : undefined,
      advanceTurn: Boolean(r.advanceTurn),
      endingId: typeof r.endingId === 'string' ? r.endingId : undefined,
      endingCategory: r.endingCategory,
      rewindTargetNodeId: typeof r.rewindTargetNodeId === 'string' ? r.rewindTargetNodeId : undefined,
      unlocks: Array.isArray(r.unlocks) ? r.unlocks : undefined,
      unlockNgPlus: r.endingCategory === 'final_chapter',
    });
  }

  const initialEntryNode =
    typeof raw.entryNode === 'string' && raw.entryNode.trim()
      ? raw.entryNode.trim()
      : rawStoryNodes[0]?.id || '';

  // Run unified prose-to-dialogue & planner-note cleaner while preserving next / sectionEntryNodes chains
  const normalizedGraph = normalizeScriptGraph(rawStoryNodes, {
    entryNode: initialEntryNode,
    sectionEntryNodes: rawSectionEntryNodes,
  });

  const nodes: Record<string, StoryNode> = {};
  const nodeOrder: string[] = [];

  for (const node of normalizedGraph.nodes) {
    let finalNode = node;
    if (
      finalNode.type === 'dialogue' &&
      typeof finalNode.text === 'string' &&
      !isDirectorInstructionLine(finalNode.text)
    ) {
      finalNode = {
        ...finalNode,
        text: sanitizeDialogueText(finalNode.text),
      };
    }
    nodes[finalNode.id] = finalNode;
    nodeOrder.push(finalNode.id);
  }

  const sectionEntryNodes = normalizedGraph.sectionEntryNodes || rawSectionEntryNodes;
  const entryNode =
    (normalizedGraph.entryNode && nodes[normalizedGraph.entryNode]
      ? normalizedGraph.entryNode
      : nodeOrder[0]) || '';

  return {
    entry,
    chapterId: entry.id,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : entry.title,
    schemaVersion: raw.schemaVersion || '2.0-aistudio-baroque-crimson',
    entryNode,
    sectionEntryNodes,
    sectionOrder,
    nodes,
    nodeOrder,
    source: 'remote_json',
  };
}

/**
 * Resolve a target start node from a loaded script given an optional section key or 1-based stage/route index.
 */
export function resolveStartNodeForSection(
  script: LoadedStoryScript,
  sectionKeyOrIndex?: string | number
): string {
  if (sectionKeyOrIndex === undefined || sectionKeyOrIndex === null || sectionKeyOrIndex === '') {
    return script.entryNode;
  }

  // Direct key hit
  if (typeof sectionKeyOrIndex === 'string' && script.sectionEntryNodes[sectionKeyOrIndex]) {
    const target = script.sectionEntryNodes[sectionKeyOrIndex];
    if (script.nodes[target]) return target;
  }

  // Extract 1-based index from number or key like "stage_2" / "route_3"
  const numMatch =
    typeof sectionKeyOrIndex === 'number'
      ? sectionKeyOrIndex
      : Number(String(sectionKeyOrIndex).match(/(\d+)/)?.[1] || NaN);

  if (!Number.isNaN(numMatch) && numMatch >= 1) {
    // 1) Try matching a section key containing the stage/route number
    const entries = Object.entries(script.sectionEntryNodes);
    const byPattern = entries.find(([k]) => {
      const m = k.match(/(\d+)/);
      return m && Number(m[1]) === numMatch;
    });
    if (byPattern && script.nodes[byPattern[1]]) {
      return byPattern[1];
    }
    // 2) Fallback to positional (numMatch - 1)th sectionEntryNode
    const byPos = script.sectionOrder[numMatch - 1];
    if (byPos && script.sectionEntryNodes[byPos.key] && script.nodes[script.sectionEntryNodes[byPos.key]]) {
      return script.sectionEntryNodes[byPos.key];
    }
  }

  return script.entryNode;
}

// ============================================================
// AFTERSTORY ROUTING & ISOLATION HELPERS
// ============================================================
export interface AfterstoryTarget {
  chapterId: ChapterId;
  sectionKey: string;
  label: string;
}

const MID_BRANCH_TO_BE_AFTERSTORY: Record<string, AfterstoryTarget> = {
  ESCAPE_MILIA: { chapterId: 'BE_AFTERSTORY_ESCAPE', sectionKey: 'BE_AFTER_ESCAPE_MILIA', label: '米蕾 · 避世悲剧后日谈' },
  ESCAPE_FELIS: { chapterId: 'BE_AFTERSTORY_ESCAPE', sectionKey: 'BE_AFTER_ESCAPE_FELIS', label: '菲莉丝 · 避世悲剧后日谈' },
  ESCAPE_ANIMA: { chapterId: 'BE_AFTERSTORY_ESCAPE', sectionKey: 'BE_AFTER_ESCAPE_ANIMA', label: '安妮玛 · 避世悲剧后日谈' },
  ESCAPE_AURELIA: { chapterId: 'BE_AFTERSTORY_ESCAPE', sectionKey: 'BE_AFTER_ESCAPE_AURELIA', label: '奥蕾莉亚 · 避世悲剧后日谈' },
  ESCAPE_TICKTA: { chapterId: 'BE_AFTERSTORY_ESCAPE', sectionKey: 'BE_AFTER_ESCAPE_TICKTA', label: '蒂克塔 · 避世悲剧后日谈' },
  ESCAPE_IVRESSE: { chapterId: 'BE_AFTERSTORY_ESCAPE', sectionKey: 'BE_AFTER_ESCAPE_IVRESSE', label: '伊芙蕾丝 · 避世悲剧后日谈' },
  ESCAPE_ELENA_CLAIRE: { chapterId: 'BE_AFTERSTORY_ESCAPE', sectionKey: 'BE_AFTER_ESCAPE_ELENA_CLAIRE', label: '埃琳娜·克莱尔 · 避世悲剧后日谈' },

  LOYAL_MILIA: { chapterId: 'BE_AFTERSTORY_LOYAL', sectionKey: 'BE_AFTER_LOYAL_MILIA', label: '米蕾 · 愚忠悲剧后日谈' },
  LOYAL_FIDELIA: { chapterId: 'BE_AFTERSTORY_LOYAL', sectionKey: 'BE_AFTER_LOYAL_FIDELIA', label: '菲德莉娅 · 愚忠悲剧后日谈' },
  LOYAL_NULL: { chapterId: 'BE_AFTERSTORY_LOYAL', sectionKey: 'BE_AFTER_LOYAL_NULL', label: '努尔 · 愚忠悲剧后日谈' },
  LOYAL_BLANCHE: { chapterId: 'BE_AFTERSTORY_LOYAL', sectionKey: 'BE_AFTER_LOYAL_BLANCHE', label: '布兰琪 · 愚忠悲剧后日谈' },
  LOYAL_TWINS: { chapterId: 'BE_AFTERSTORY_LOYAL', sectionKey: 'BE_AFTER_LOYAL_TWINS', label: '索莱尔·露娜 · 愚忠悲剧后日谈' },

  LONE_MILIA: { chapterId: 'BE_AFTERSTORY_LONE', sectionKey: 'BE_AFTER_LONE_MILIA', label: '米蕾 · 孤勇悲剧后日谈' },
  LONE_KAREN: { chapterId: 'BE_AFTERSTORY_LONE', sectionKey: 'BE_AFTER_LONE_KAREN', label: '卡莲 · 孤勇悲剧后日谈' },
  LONE_MEMORIA: { chapterId: 'BE_AFTERSTORY_LONE', sectionKey: 'BE_AFTER_LONE_MEMORIA', label: '梅莫莉亚 · 孤勇悲剧后日谈' },
};

/**
 * Resolve the exact tragic afterstory bundle + sectionKey for any completed mid-branch BE route
 * (Escape 7 routes / Loyal 5 routes / Lone 3 routes).
 */
export function resolveMidBranchBeAfterstoryTarget(
  chapterId?: ChapterId | null,
  sectionOrNodeId?: string | null
): AfterstoryTarget | null {
  const secUpper = (sectionOrNodeId || '').trim().toUpperCase();
  if (secUpper && MID_BRANCH_TO_BE_AFTERSTORY[secUpper]) {
    return MID_BRANCH_TO_BE_AFTERSTORY[secUpper];
  }
  // Match node ID prefixes like "escape_felis_n0909_end" -> "ESCAPE_FELIS"
  for (const [routeKey, target] of Object.entries(MID_BRANCH_TO_BE_AFTERSTORY)) {
    if (secUpper.includes(routeKey)) {
      return target;
    }
  }
  const chUpper = (chapterId || '').trim().toUpperCase();
  if (chUpper.startsWith('BRANCH_ESCAPE')) {
    return MID_BRANCH_TO_BE_AFTERSTORY.ESCAPE_MILIA;
  }
  if (chUpper.startsWith('BRANCH_LOYAL')) {
    return MID_BRANCH_TO_BE_AFTERSTORY.LOYAL_MILIA;
  }
  if (chUpper.startsWith('BRANCH_LONE')) {
    return MID_BRANCH_TO_BE_AFTERSTORY.LONE_MILIA;
  }
  return null;
}

/**
 * Resolve the next sequential part strictly within LIGHT_HAREM_AFTERSTORY (never crosses into 1v1).
 */
export function resolveNextLightHaremSection(
  currentSectionOrNodeId?: string | null
): StorySectionOption | null {
  const upper = (currentSectionOrNodeId || '').trim().toUpperCase();
  const idx = LIGHT_HAREM_SECTIONS.findIndex(
    (s) => upper === s.key || upper.startsWith(`${s.key}_`)
  );
  if (idx >= 0 && idx < LIGHT_HAREM_SECTIONS.length - 1) {
    return LIGHT_HAREM_SECTIONS[idx + 1];
  }
  return null;
}

// ============================================================
// IN-MEMORY LAZY CACHE & ASYNC FETCH LOADER
// ============================================================
const loadedScriptCache = new Map<string, LoadedStoryScript>();
const inflightScriptLoads = new Map<string, Promise<LoadedStoryScript>>();

export function getCachedStoryScript(chapterId: ChapterId): LoadedStoryScript | null {
  return loadedScriptCache.get(chapterId) || null;
}

export function clearStoryScriptCache(): void {
  loadedScriptCache.clear();
  inflightScriptLoads.clear();
}

export function registerLoadedStoryScript(script: LoadedStoryScript): void {
  loadedScriptCache.set(script.chapterId, script);
}

/**
 * Lazy-load a registered story JSON from `public/data/<filename>` via `fetch()` with memory caching.
 * - Strictly checks JSON validity (guards against Vite SPA HTML fallback on missing files).
 * - If `public/data/<filename>` is not yet placed on disk and a `fallbackProvider` is supplied
 *   for one of the 4 built-in chapters, seamlessly returns the bundled graph.
 * - Otherwise throws `StoryScriptNotFoundError` so the UI shows a graceful hot-plug notice without crashing.
 */
export async function loadStoryScript(
  chapterId: ChapterId,
  options?: {
    fallbackProvider?: (fallbackId: 'EXPEDITION_Y2_Y3') => {
      nodes: Record<string, StoryNode>;
      entryNode: string;
    };
    fetchImpl?: typeof fetch;
  }
): Promise<LoadedStoryScript> {
  const cached = loadedScriptCache.get(chapterId);
  if (cached) return cached;

  const inflight = inflightScriptLoads.get(chapterId);
  if (inflight) return inflight;

  const entry = getStoryRegistryEntry(chapterId);
  if (!entry) {
    throw new Error(`未在 storyRegistry 中注册的剧本 ID：${chapterId}`);
  }

  const expectedPath = `public/data/${entry.filename}`;
  const url = resolveStoryDataUrl(entry.filename);
  const fetcher = options?.fetchImpl || (typeof fetch !== 'undefined' ? fetch : undefined);

  const task = (async (): Promise<LoadedStoryScript> => {
    if (fetcher) {
      try {
        const res = await fetcher(url, { cache: 'no-cache' });
        if (res.ok) {
          const text = await res.text();
          const trimmed = text.trim();
          // Guard against Vite SPA fallback returning index.html with 200 OK
          if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
            const parsed = JSON.parse(trimmed) as RawStoryScriptV2;
            if (parsed && Array.isArray(parsed.nodes) && parsed.nodes.length > 0) {
              const normalized = normalizeDynamicScriptV2(parsed, entry);
              loadedScriptCache.set(chapterId, normalized);
              return normalized;
            }
          }
        }
      } catch {
        // Fall through to bundled fallback or clean StoryScriptNotFoundError
      }
    }

    if (entry.bundledFallbackId && options?.fallbackProvider) {
      const fb = options.fallbackProvider(entry.bundledFallbackId);
      const fallbackLoaded: LoadedStoryScript = {
        entry,
        chapterId: entry.id,
        title: entry.title,
        schemaVersion: 'bundled-fallback',
        entryNode: fb.entryNode,
        sectionEntryNodes: {},
        sectionOrder: [],
        nodes: fb.nodes,
        nodeOrder: Object.keys(fb.nodes),
        source: 'bundled_fallback',
      };
      loadedScriptCache.set(chapterId, fallbackLoaded);
      return fallbackLoaded;
    }

    throw new StoryScriptNotFoundError(entry, expectedPath);
  })();

  inflightScriptLoads.set(chapterId, task);
  try {
    return await task;
  } finally {
    inflightScriptLoads.delete(chapterId);
  }
}
