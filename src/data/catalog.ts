export interface CatalogItemInfo {
  name: string;
  desc: string;
}

export const CLUE_CATALOG: Record<string, CatalogItemInfo> = {
  clue_victor_neglect: {
    name: '近卫二队敷衍巡防底档',
    desc: '近卫副团长维克多直辖防区连续三个月只写“魔气微涨、已驱离”，从未真正进入贫民窟深处。',
  },
  clue_whip_scars: {
    name: '苦力背上的对称铁鞭痕',
    desc: '地下医馆伤员后背留有浸水铁鞭抽打的规则淤痕，绝非魔物抓伤，而是黑牙帮催讨保护费所致。',
  },
  clue_blackfang_warehouse: {
    name: '黑牙帮西头废料粮库暗道',
    desc: '黑牙帮将抢掠的粮食藏于西头废料仓库，后门暗道连通水沟，夜间守卫松懈。',
  },
  clue_greta_orphanage: {
    name: '孤儿院遭劫的过冬麦粉',
    desc: '格蕾塔婆婆经营的东头孤儿院连日遭黑牙帮恶霸砸门抢粮，过冬麦粉被搜刮一空。',
  },
  clue_royal_wax_rumor: {
    name: '黑牙帮疑似持有王室红蜡印',
    desc: '卡莲亲眼目睹斯卡尔出示盖有鲜红王室蜡印的羊皮纸，声称清理下城区杂粮系“上头默许”。',
  },
  clue_marcus_supply_chain: {
    name: '马库斯商会深夜卸粮暗线',
    desc: '退役老兵加雷斯透露，商贸区马库斯商会每逢月末向黑牙帮暗仓卸私粮，押车伙计带有内务府印信。',
  },
  clue_marcus_wax_seal: {
    name: '内务府真品紫红火漆运粮单',
    desc: '从黑牙帮仓库缴获的马库斯商会运粮单，经菲德莉娅亲眼核验，其上的内务府暗纹火漆确为真品。',
  },
};

export const INVENTORY_CATALOG: Record<string, CatalogItemInfo> = {
  item_herb_pack: {
    name: '安神草药包',
    desc: '安妮玛亲手配制的温和草药，可缓解头痛耳鸣与长途跋涉的倦意。',
  },
  item_hot_pie: {
    name: '午夜酒馆的热肉饼',
    desc: '伊芙蕾丝请客并由油纸细心包好的滚烫肉饼，香气扑鼻，对饥肠辘辘的剑士有奇效。',
  },
  item_backdoor_key: {
    name: '仓库后门钥匙',
    desc: '菲莉丝从黑牙帮副手腰间顺来的铁钥匙，可借暗道奇袭黑牙帮西头粮库并避开增援。',
  },
  item_orphanage_flour: {
    name: '孤儿院过冬麦粉',
    desc: '从黑牙帮手中夺回的完好麦粉袋，已扛回格蕾塔婆婆的灶房。',
  },
};

export function getClueInfo(clueId: string): CatalogItemInfo {
  return (
    CLUE_CATALOG[clueId] ?? {
      name: clueId,
      desc: '已记录的调查线索。',
    }
  );
}

export function getItemInfo(itemId: string): CatalogItemInfo {
  return (
    INVENTORY_CATALOG[itemId] ?? {
      name: itemId,
      desc: '随身携带的物品。',
    }
  );
}

export type CombatCharacterId =
  | 'reven'
  | 'fidelia'
  | 'karen'
  | 'milia'
  | 'felis'
  | 'anima'
  | 'ivresse';

export interface CombatSkillSummary {
  name: string;
  costTag: string;
  desc: string;
}

export interface CombatDossier {
  id: CombatCharacterId;
  name: string;
  codename: string;
  defaultRole: '前排主力' | '后排支援';
  slotLabel: string;
  hp: number;
  atk: number;
  def: number;
  breakType: string;
  applyWeaponBonus: boolean;
  skillsHeading: '主动战技' | '后排支援卡';
  skills: CombatSkillSummary[];
  passiveName: string;
  passiveDesc: string;
}

export const COMBAT_DOSSIERS: Record<CombatCharacterId, CombatDossier> = {
  reven: {
    id: 'reven',
    name: '雷文·卢普',
    codename: '绯红刻痕 · 逆刃',
    defaultRole: '前排主力',
    slotLabel: '前排主力 · 1 号位',
    hp: 140,
    atk: 28,
    def: 18,
    breakType: '斩击',
    applyWeaponBonus: true,
    skillsHeading: '主动战技',
    skills: [
      {
        name: '普通攻击',
        costTag: '+1 TP',
        desc: '单体斩击，削减 1 格护盾并积攒战术点数。',
      },
      {
        name: '绯红断斩',
        costTag: '2 TP',
        desc: '全体绯红剑弧，横扫敌阵并削减全体护盾。',
      },
    ],
    passiveName: '逆时直觉',
    passiveDesc: '主导前排战术节奏；击破强敌护盾后可与同伴发动免费合体追击。',
  },
  fidelia: {
    id: 'fidelia',
    name: '菲德莉娅·冯·凯特',
    codename: '白银法典 · 圣剑',
    defaultRole: '前排主力',
    slotLabel: '前排主力 · 2 号位',
    hp: 170,
    atk: 24,
    def: 26,
    breakType: '突刺',
    applyWeaponBonus: true,
    skillsHeading: '主动战技',
    skills: [
      {
        name: '骑士突刺',
        costTag: '+1 TP',
        desc: '单体突刺破甲，削减 1 格护盾并 +1 TP。',
      },
      {
        name: '圣银贯刺',
        costTag: '2 TP',
        desc: '高额单体突刺，专克抗斩击目标并强削 2~3 格护盾。',
      },
    ],
    passiveName: '近卫誓剑',
    passiveDesc: '稳固前排防线并撕裂重甲架势，可与雷文触发合体追击《绯红贯阵》。',
  },
  karen: {
    id: 'karen',
    name: '卡莲·菲尔',
    codename: '红莲焦土 · 孤剑',
    defaultRole: '前排主力',
    slotLabel: '前排主力 · 3 号位',
    hp: 150,
    atk: 34,
    def: 16,
    breakType: '斩击',
    applyWeaponBonus: true,
    skillsHeading: '主动战技',
    skills: [
      {
        name: '大剑猛劈',
        costTag: '+1 TP',
        desc: '高伤重斩，削减 1 格护盾并 +1 TP。',
      },
      {
        name: '红莲断岳',
        costTag: '3 TP',
        desc: '高爆发单体终结技，对 BREAK 目标触发 150% 暴击重创。',
      },
    ],
    passiveName: '焦土孤锋',
    passiveDesc: '敌方护盾溃散期间斩击爆发力倍增，专司收割残局与打断重敌。',
  },
  milia: {
    id: 'milia',
    name: '米蕾·桑德尔',
    codename: '灰烬王座 · 幼主',
    defaultRole: '后排支援',
    slotLabel: '后排支援',
    hp: 80,
    atk: 12,
    def: 10,
    breakType: '治愈 / 支援',
    applyWeaponBonus: false,
    skillsHeading: '后排支援卡',
    skills: [
      {
        name: '微弱蓝光治愈',
        costTag: '免费 · CD 2',
        desc: '不消耗前排回合，回复全体 35 HP（强化后提升至 55 HP）。',
      },
    ],
    passiveName: '余烬微光',
    passiveDesc: '于后排持续稳固全队生命线，让前排在高压首领战中保持续航。',
  },
  felis: {
    id: 'felis',
    name: '菲莉丝·克莱',
    codename: '黑夜银铃 · 窃猫',
    defaultRole: '后排支援',
    slotLabel: '后排支援',
    hp: 95,
    atk: 20,
    def: 12,
    breakType: '心理 / 威压',
    applyWeaponBonus: false,
    skillsHeading: '后排支援卡',
    skills: [
      {
        name: '黑市烟雾弹',
        costTag: '免费 · CD 2',
        desc: '不消耗前排回合，全体心理破盾 1 格并降低敌方 25% 攻击力。',
      },
    ],
    passiveName: '暗巷耳目',
    passiveDesc: '专精视野干扰与蓄力打断，并协助队伍摸排暗道与黑市布防。',
  },
  anima: {
    id: 'anima',
    name: '安妮玛·萨尔维',
    codename: '苦艾微烛 · 圣女',
    defaultRole: '后排支援',
    slotLabel: '后排支援',
    hp: 90,
    atk: 10,
    def: 14,
    breakType: '净愈 / 支援',
    applyWeaponBonus: false,
    skillsHeading: '后排支援卡',
    skills: [
      {
        name: '苦艾安神药剂',
        costTag: '战备支援',
        desc: '依托地下医馆草药配给，稳定伤员状态并缓解连战损耗。',
      },
    ],
    passiveName: '微烛庇护',
    passiveDesc: '提供下城区伤情鉴识与后勤疗愈保障，守护贫民窟据点。',
  },
  ivresse: {
    id: 'ivresse',
    name: '伊芙蕾丝·米努伊',
    codename: '午夜绯酿 · 蛛后',
    defaultRole: '后排支援',
    slotLabel: '后排支援',
    hp: 105,
    atk: 18,
    def: 15,
    breakType: '心理 / 情报',
    applyWeaponBonus: false,
    skillsHeading: '后排支援卡',
    skills: [
      {
        name: '午夜暗线调度',
        costTag: '情报支援',
        desc: '调动地下酒馆情报网，提前锁定黑市势力弱点与物资去向。',
      },
    ],
    passiveName: '绯酿蛛网',
    passiveDesc: '串联下城区各方耳目，在战前为小队提供破局线索与补给渠道。',
  },
};

export function formatExactTimelineDate(
  year: number,
  seasonMonth: string,
  turn: number,
): string {
  if (year >= 2 || seasonMonth.includes('冬月') || seasonMonth.includes('1 月 12 日')) {
    return '1 月 12 日';
  }
  if (seasonMonth.includes('11月16日') || seasonMonth.includes('11 月 16 日')) {
    return '11 月 16 日';
  }
  if (seasonMonth.includes('11月15日') || seasonMonth.includes('11 月 15 日')) {
    return '11 月 15 日';
  }
  if (seasonMonth.includes('霜月')) {
    return turn >= 2 ? '11 月 16 日' : '11 月 15 日';
  }
  return seasonMonth.replace(/（.*?）/g, '').trim();
}

