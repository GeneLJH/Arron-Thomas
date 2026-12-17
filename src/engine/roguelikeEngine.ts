import {
  ROGUELIKE_BALANCE_CONFIG,
  RoguelikeCharacterRegistry,
  RoguelikeRelicRegistry,
  computeEffectiveMainPathWeight,
  computeMaxBannedPaths,
  roguelikeCharacterRegistry,
  roguelikeRelicRegistry,
} from '../config/roguelikeRegistry';
import type { BreakAttr } from '../types/game';
import type {
  AureliaVaultMeta,
  DebuffKind,
  FloorBaselineConfig,
  FloorMapNode,
  GlobalDistortionId,
  InitialCurseId,
  RelicStatModifiers,
  RoguelikeBalanceConfigV212,
  RoguelikeBattleLog,
  RoguelikeBattleState,
  RoguelikeEnemyRuntime,
  RoguelikeRarity,
  RoguelikeRelicDef,
  RoguelikeRunState,
  RoguelikeUnitRuntime,
  ShopItemOffer,
  SuppressionTierConfig,
  TrueDamageSourceKind,
} from '../types/roguelike';

const VAULT_STORAGE_KEY = 'crimson_scar_roguelike_vault_v2_1';

let battleLogSeq = 1;
function makeBattleLog(
  round: number,
  text: string,
  tone: RoguelikeBattleLog['tone'] = 'info'
): RoguelikeBattleLog {
  return { id: `rlog_${battleLogSeq++}`, round, text, tone };
}

// ============================================================
// 1. PURE FORMULA & GUARDRAIL FUNCTIONS (100% CONFIG-DRIVEN)
// ============================================================

export function getSuppressionTierConfig(
  tier: number,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): SuppressionTierConfig {
  const clamped = Math.max(0, Math.min(config.suppression_tiers.length - 1, Math.floor(tier)));
  return config.suppression_tiers.find((t) => t.tier === clamped) || config.suppression_tiers[0];
}

export function getFloorBaselineConfig(
  floor: number,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): FloorBaselineConfig {
  const clamped = Math.max(1, Math.min(config.floors_t0_baseline.length, Math.floor(floor)));
  return config.floors_t0_baseline.find((f) => f.floor === clamped) || config.floors_t0_baseline[0];
}

/**
 * Mainline-aligned DEF formula: `Actual = Base * def_constant / (def_constant + EffectiveDEF)`.
 */
export function calculateRoguelikeActualDamage(
  baseDamage: number,
  effectiveDef: number,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): number {
  const c = config.formulas.def_constant;
  const safeBase = Math.max(0, baseDamage);
  const safeDef = Math.max(0, effectiveDef);
  return Math.max(1, Math.round((safeBase * c) / (c + safeDef)));
}

/**
 * Weapon quench (`1.15x`) strictly applies to `base_weapon_atk_only` and NEVER compounds
 * multiplicatively with in-run high-tier relic ATK multipliers.
 */
export function calculateWeaponQuenchedAtk(params: {
  baseCharAtk: number;
  baseWeaponAtk: number;
  weaponQuenched: boolean;
  relicAtkBonusPct: number;
  anvilBonusAtk?: number;
  config?: RoguelikeBalanceConfigV212;
}): number {
  const config = params.config || ROGUELIKE_BALANCE_CONFIG;
  const quenchMult = config.formulas.original_weapon_quench_mult;
  const relicScale = Math.max(0.1, 1 + params.relicAtkBonusPct);
  const baseTotal = params.baseCharAtk + params.baseWeaponAtk + (params.anvilBonusAtk || 0);
  const quenchBonus =
    params.weaponQuenched && config.formulas.original_weapon_quench_scope === 'base_weapon_atk_only'
      ? params.baseWeaponAtk * (quenchMult - 1)
      : 0;
  return Math.round(baseTotal * relicScale + quenchBonus);
}

/**
 * Civilization Ember Lens (`1.6x` true damage amplification):
 * Applies ONLY to fixed & ratio true damage. Strictly excludes ALL `%MaxHP` environment,
 * distortion, and DoT true damage when `true_dmg_lens_excludes_max_hp_pct` is true.
 */
export function applyTrueDamageLens(
  rawTrueDamage: number,
  sourceKind: TrueDamageSourceKind,
  hasLens: boolean,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): number {
  const safe = Math.max(0, rawTrueDamage);
  if (!hasLens) return Math.round(safe);
  const isMaxHpPctSource =
    sourceKind === 'max_hp_pct' ||
    sourceKind === 'dot_max_hp_pct' ||
    sourceKind === 'environment_max_hp_pct';
  if (config.formulas.true_dmg_lens_excludes_max_hp_pct && isMaxHpPctSource) {
    return Math.round(safe);
  }
  return Math.round(safe * config.formulas.true_dmg_lens_mult);
}

/**
 * Any TP cost reduction on Ultimates is hard-floored at `formulas.ult_tp_cost_min_floor` (2).
 */
export function calculateEffectiveUltTpCost(
  baseUltCost: number,
  totalDiscount: number,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): number {
  return Math.max(config.formulas.ult_tp_cost_min_floor, baseUltCost - Math.max(0, totalDiscount));
}

/**
 * Computes post-battle carried TP (`50%` floor `2`), then applies `void_drain` (-2, min 0) at next battle start.
 */
export function calculatePostBattleCarryTp(
  endOfBattleTp: number,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): number {
  const tpCfg = config.combat_rules.tp;
  const carried = Math.floor(Math.max(0, endOfBattleTp) * tpCfg.post_battle_carry_ratio);
  return Math.min(tpCfg.max_default, Math.max(tpCfg.post_battle_carry_floor, carried));
}

export function calculateBattleStartTp(
  carriedTp: number,
  activeCurses: InitialCurseId[],
  bonusStartTp = 0,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): number {
  const tpCfg = config.combat_rules.tp;
  let tp = carriedTp + bonusStartTp;
  if (activeCurses.includes('void_drain')) {
    tp = Math.max(config.initial_curses.void_drain.min_tp, tp + config.initial_curses.void_drain.battle_start_tp_delta);
  }
  return Math.min(tpCfg.max_default, Math.max(0, tp));
}

/**
 * Post-battle HP sustain read strictly from `combat_rules.hp_sustain`:
 * - Normal/Elite win: 12% missing HP (T0-T6) / 8% missing HP (T7-T10)
 * - Boss clear: 35% max HP (T0-T6) / 25% max HP (T7-T10)
 */
export function calculatePostBattleHeal(params: {
  currentHp: number;
  maxHp: number;
  suppressionTier: number;
  isBossClear: boolean;
  config?: RoguelikeBalanceConfigV212;
}): number {
  const config = params.config || ROGUELIKE_BALANCE_CONFIG;
  const sustain = config.combat_rules.hp_sustain;
  const highTier = params.suppressionTier >= 7;
  const cur = Math.max(1, params.currentHp);
  const max = Math.max(1, params.maxHp);

  if (params.isBossClear) {
    const ratio = highTier ? sustain.boss_clear_heal_max_hp_t7_t10 : sustain.boss_clear_heal_max_hp_t0_t6;
    return Math.min(max, cur + Math.round(max * ratio));
  }
  const missing = Math.max(0, max - cur);
  const ratio = highTier ? sustain.post_win_heal_missing_hp_t7_t10 : sustain.post_win_heal_missing_hp_t0_t6;
  return Math.min(max, cur + Math.round(missing * ratio));
}

/**
 * Apply Boss HP Lock Thresholds from `suppression_tiers[tier].boss_lock_thresholds` (e.g. [0.50] or T10 [0.66, 0.33]).
 */
export function applyDamageWithBossLock(
  enemy: RoguelikeEnemyRuntime,
  incomingDamage: number
): { actualDamage: number; triggeredLockThreshold: number | null } {
  const dmg = Math.max(0, Math.round(incomingDamage));
  if (dmg <= 0 || enemy.hp <= 0) {
    return { actualDamage: 0, triggeredLockThreshold: null };
  }
  if (enemy.role !== 'boss' || enemy.bossLockThresholds.length === 0) {
    const nextHp = Math.max(0, enemy.hp - dmg);
    const actual = enemy.hp - nextHp;
    enemy.hp = nextHp;
    return { actualDamage: actual, triggeredLockThreshold: null };
  }

  // Find highest untriggered threshold that current HP is above and next HP would cross
  const sortedThresholds = [...enemy.bossLockThresholds].sort((a, b) => b - a);
  const projectedHp = enemy.hp - dmg;
  for (const th of sortedThresholds) {
    if (enemy.triggeredLockThresholds.includes(th)) continue;
    const lockHp = Math.max(1, Math.ceil(enemy.maxHp * th));
    if (enemy.hp > lockHp && projectedHp <= lockHp) {
      const actual = enemy.hp - lockHp;
      enemy.hp = lockHp;
      enemy.triggeredLockThresholds.push(th);
      return { actualDamage: actual, triggeredLockThreshold: th };
    }
  }

  const nextHp = Math.max(0, projectedHp);
  const actual = enemy.hp - nextHp;
  enemy.hp = nextHp;
  return { actualDamage: actual, triggeredLockThreshold: null };
}

/**
 * Calculate 18_basic_attack_mastery 15-piece true damage:
 * Total true damage = `currentTp * 0.25 * selfAtk`, split evenly across hits on double strike.
 */
export function calculateBasicMastery15TrueDamagePerHit(params: {
  currentTp: number;
  selfAtk: number;
  hitCount: number;
  hasLens: boolean;
  config?: RoguelikeBalanceConfigV212;
}): number {
  const config = params.config || ROGUELIKE_BALANCE_CONFIG;
  const totalRaw = Math.max(0, params.currentTp) * 0.25 * Math.max(0, params.selfAtk);
  const perHitRaw = totalRaw / Math.max(1, params.hitCount);
  return applyTrueDamageLens(perHitRaw, 'ratio', params.hasLens, config);
}

// ============================================================
// 2. RELIC AGGREGATION, SYNERGIES (4 / 9 / 15) & WEIGHTED DROPS
// ============================================================

export interface AggregatedRelicProfile {
  archetypeCounts: Record<string, number>;
  activeSynergyTier: Record<string, 0 | 4 | 9 | 15>;
  hasTrueDmgLens: boolean;
  stats: Required<Omit<RelicStatModifiers, 'isTrueDmgLens'>>;
}

export function evaluateRelicProfile(
  relicIds: string[],
  curses: InitialCurseId[],
  relicRegistry: RoguelikeRelicRegistry = roguelikeRelicRegistry,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): AggregatedRelicProfile {
  const counts: Record<string, number> = {};
  const hasCurse = curses.length > 0;
  let hasTrueDmgLens = false;

  const stats: Required<Omit<RelicStatModifiers, 'isTrueDmgLens'>> = {
    atkPct: 0,
    hpPct: 0,
    defFlat: 0,
    spdPct: 0,
    critRate: 0,
    critDmg: 0,
    dmgBonusPct: 0,
    basicDmgPct: 0,
    skillDmgPct: 0,
    ultDmgPct: 0,
    shieldPowerPct: 0,
    healPowerPct: 0,
    trueDmgFixed: 0,
    trueDmgAtkRatio: 0,
    ultTpDiscount: 0,
  };

  for (const id of relicIds) {
    const rel = relicRegistry.getRelic(id);
    if (!rel) continue;
    if (rel.archetypeId) {
      counts[rel.archetypeId] = (counts[rel.archetypeId] || 0) + 1;
    }
    if (rel.stats.isTrueDmgLens) {
      hasTrueDmgLens = true;
    }
    // 06_sin_abyss gold relics are curse-bound specialists
    if (rel.curseBoundOnly && !hasCurse) {
      continue;
    }
    // 06_sin_abyss blue/purple dual-track: universal floor (1x) + doubled (2x) when cursed
    const mult =
      rel.dualTrackCondition === 'has_curse' && hasCurse
        ? 2
        : rel.dualTrackCondition === 'conditional_archetype' && hasCurse
        ? 2
        : 1;

    stats.atkPct += (rel.stats.atkPct || 0) * mult;
    stats.hpPct += (rel.stats.hpPct || 0) * mult;
    stats.defFlat += (rel.stats.defFlat || 0) * mult;
    stats.spdPct += (rel.stats.spdPct || 0) * mult;
    stats.critRate += (rel.stats.critRate || 0) * mult;
    stats.critDmg += (rel.stats.critDmg || 0) * mult;
    stats.dmgBonusPct += (rel.stats.dmgBonusPct || 0) * mult;
    stats.basicDmgPct += (rel.stats.basicDmgPct || 0) * mult;
    stats.skillDmgPct += (rel.stats.skillDmgPct || 0) * mult;
    stats.ultDmgPct += (rel.stats.ultDmgPct || 0) * mult;
    stats.shieldPowerPct += (rel.stats.shieldPowerPct || 0) * mult;
    stats.healPowerPct += (rel.stats.healPowerPct || 0) * mult;
    stats.trueDmgFixed += (rel.stats.trueDmgFixed || 0) * mult;
    stats.trueDmgAtkRatio += (rel.stats.trueDmgAtkRatio || 0) * mult;
    stats.ultTpDiscount += rel.stats.ultTpDiscount || 0;
  }

  const [t1, t2, t3] = config.relic_system.synergy_tiers;
  const activeSynergyTier: Record<string, 0 | 4 | 9 | 15> = {};
  for (const [archId, cnt] of Object.entries(counts)) {
    if (cnt >= t3) activeSynergyTier[archId] = 15;
    else if (cnt >= t2) activeSynergyTier[archId] = 9;
    else if (cnt >= t1) activeSynergyTier[archId] = 4;
    else activeSynergyTier[archId] = 0;
  }

  // Apply passive synergy stat bonuses
  if ((activeSynergyTier['04'] || 0) >= 4) stats.spdPct += 0.1;
  if ((activeSynergyTier['05'] || 0) >= 4) {
    stats.critRate += 0.14;
    stats.critDmg += 0.2;
  }
  if ((activeSynergyTier['06'] || 0) >= 4 && hasCurse) {
    stats.atkPct += 0.15 * curses.length;
    stats.dmgBonusPct += 0.12 * curses.length;
  }
  if ((activeSynergyTier['06'] || 0) >= 9 && hasCurse) {
    stats.dmgBonusPct += 0.25;
  }
  if ((activeSynergyTier['09'] || 0) >= 4) stats.ultDmgPct += 0.25;
  if ((activeSynergyTier['09'] || 0) >= 9) stats.ultTpDiscount += 1;
  if ((activeSynergyTier['12'] || 0) >= 4) stats.healPowerPct += 0.25;
  if ((activeSynergyTier['13'] || 0) >= 4) stats.trueDmgAtkRatio += 0.2;
  if ((activeSynergyTier['14'] || 0) >= 4) stats.defFlat += 35;
  if ((activeSynergyTier['17'] || 0) >= 4) {
    const steps = Math.floor(relicIds.length / 3);
    stats.hpPct += steps * 0.03;
    stats.atkPct += steps * 0.02;
  }
  if ((activeSynergyTier['18'] || 0) >= 4) {
    stats.basicDmgPct += 0.3;
    stats.critRate += 0.15;
  }

  return {
    archetypeCounts: counts,
    activeSynergyTier,
    hasTrueDmgLens,
    stats,
  };
}

/**
 * Roll post-battle relic choices (`4` choose `1` by default) respecting:
 * - dynamic `bannedArchetypeIds`
 * - `06_sin_abyss.locked_at_low_tier === false` (never locked out at T0-T7!)
 * - dynamic anti-dilution `main_path_weight_mult`
 * - `guaranteed_main_path_slots_per_run` (5 slots consumed on elite/boss drops)
 */
export function rollRelicChoices(params: {
  ownedRelicIds: string[];
  mainArchetypeId: string;
  bannedArchetypeIds: string[];
  source: 'mob' | 'elite' | 'boss';
  guaranteedMainSlotsRemaining: number;
  relicRegistry?: RoguelikeRelicRegistry;
  config?: RoguelikeBalanceConfigV212;
  rng?: () => number;
}): { choices: RoguelikeRelicDef[]; consumedGuaranteedSlot: boolean } {
  const config = params.config || ROGUELIKE_BALANCE_CONFIG;
  const registry = params.relicRegistry || roguelikeRelicRegistry;
  const rng = params.rng || Math.random;
  const choiceCount = config.relic_system.post_battle_choices;
  const ownedSet = new Set(params.ownedRelicIds);
  const bannedSet = new Set(params.bannedArchetypeIds);

  const allArchetypeCount = registry.archetypeCount();
  const mainWeight = computeEffectiveMainPathWeight({
    archetypeCount: allArchetypeCount,
    bannedCount: bannedSet.size,
    config,
  });

  const rarityWeights: Record<RoguelikeRarity, number> =
    params.source === 'boss'
      ? { '1_star_white': 1, '2_star_blue': 3, '3_star_purple': 5, '4_star_gold': 4 }
      : params.source === 'elite'
      ? { '1_star_white': 2, '2_star_blue': 4, '3_star_purple': 4, '4_star_gold': 2 }
      : { '1_star_white': 5, '2_star_blue': 4, '3_star_purple': 2, '4_star_gold': 0.5 };

  const candidates = registry.listAllRelics().filter((rel) => {
    if (ownedSet.has(rel.id)) return false;
    if (rel.category === 'abyss_key') return params.source === 'boss';
    if (rel.archetypeId && bannedSet.has(rel.archetypeId)) return false;
    return true;
  });

  const picked: RoguelikeRelicDef[] = [];
  const pickedIds = new Set<string>();
  let consumedGuaranteedSlot = false;

  // Guaranteed main path slot on elite/boss drops while remaining > 0
  if (
    (params.source === 'elite' || params.source === 'boss') &&
    params.guaranteedMainSlotsRemaining > 0 &&
    !bannedSet.has(params.mainArchetypeId)
  ) {
    const mainPool = candidates.filter((r) => r.archetypeId === params.mainArchetypeId);
    if (mainPool.length > 0) {
      const idx = Math.floor(rng() * mainPool.length);
      picked.push(mainPool[idx]);
      pickedIds.add(mainPool[idx].id);
      consumedGuaranteedSlot = true;
    }
  }

  const pickWeighted = () => {
    const remaining = candidates.filter((c) => !pickedIds.has(c.id));
    if (remaining.length === 0) return null;
    const weights = remaining.map((rel) => {
      const baseR = rarityWeights[rel.rarity] || 1;
      const pathMult = rel.archetypeId === params.mainArchetypeId ? mainWeight : 1;
      return baseR * pathMult;
    });
    const totalW = weights.reduce((a, b) => a + b, 0);
    let roll = rng() * totalW;
    for (let i = 0; i < remaining.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return remaining[i];
    }
    return remaining[remaining.length - 1];
  };

  while (picked.length < choiceCount) {
    const item = pickWeighted();
    if (!item) break;
    picked.push(item);
    pickedIds.add(item.id);
  }

  return { choices: picked, consumedGuaranteedSlot };
}

// ============================================================
// 3. CURSES, DISTORTIONS, FLOORS, SHOP & AURELIA VAULT
// ============================================================

export const CURSE_METADATA: Record<InitialCurseId, { name: string; desc: string }> = {
  blood_core_leak: {
    name: '血核渗漏',
    desc: '回合末全员扣除 4% 当前生命（非致死，最低保留 1 HP）。',
  },
  heavy_hourglass: {
    name: '沙漏滞重',
    desc: '全队速度 -12%，商店所有商品价格 +20%。',
  },
  void_drain: {
    name: '虚空抽干',
    desc: '每场战斗开局 TP -2（最低 0，完整保留战间 50% 继承）。',
  },
  rift_lockdown: {
    name: '裂隙封锁',
    desc: '第 1–2 层禁用逆时怀表紧急回溯功能。',
  },
};

export const DISTORTION_METADATA: Record<GlobalDistortionId, { name: string; desc: string; minFloor: number }> = {
  hypothermia_ash_snow: {
    name: '失温灰雪',
    desc: '回合末全员受 4% MaxHP 真伤（免疫透镜放大），我方治疗 -25%；本回合使用主动技或破盾获「体温维持」令冰冻伤害减半至 2%。',
    minFloor: 1,
  },
  scorched_echo: {
    name: '焦土回响',
    desc: '施放战技/奥义时自身与随机敌人各叠 2 层灼烧，灼烧伤害 +100%。',
    minFloor: 1,
  },
  time_turbulence: {
    name: '时间紊乱',
    desc: '敌方速度 +35%，我方受击额外获得 +1 TP。',
    minFloor: 1,
  },
  blood_tax: {
    name: '血税征召',
    desc: '仅从第 2 层起出现：施放技能消耗 8 金币（不足扣 3% 当前生命），敌人受普攻伤害 -20%。',
    minFloor: ROGUELIKE_BALANCE_CONFIG.global_distortions.blood_tax.min_floor,
  },
  toxic_miasma: {
    name: '剧毒瘴气',
    desc: '开局全员叠 3 层剧毒，攻击有 40% 概率传染剧毒。',
    minFloor: 1,
  },
  fragile_space: {
    name: '脆弱空间',
    desc: '每次换位令全员受 8% MaxHP 真伤（免疫透镜放大）并削减敌方 15% 韧性/护盾（每回合受 3 列换位自然封顶 3 次）。',
    minFloor: 1,
  },
};

export function rollInitialCurses(
  tier: number,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG,
  rng: () => number = Math.random
): InitialCurseId[] {
  const tierCfg = getSuppressionTierConfig(tier, config);
  const count = tierCfg.init_curses;
  if (count <= 0) return [];
  const pool = Object.keys(config.initial_curses) as InitialCurseId[];
  const shuffled = [...pool].sort(() => rng() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

export function getEligibleDistortionsForFloor(
  floor: number,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): GlobalDistortionId[] {
  const all = Object.keys(config.global_distortions) as GlobalDistortionId[];
  return all.filter((id) => {
    if (id === 'blood_tax') {
      return floor >= config.global_distortions.blood_tax.min_floor;
    }
    return true;
  });
}

export function rollFloorDistortions(
  floor: number,
  tier: number,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG,
  rng: () => number = Math.random
): GlobalDistortionId[] {
  const tierCfg = getSuppressionTierConfig(tier, config);
  const count = tierCfg.distortions_per_floor;
  if (count <= 0) return [];
  const eligible = getEligibleDistortionsForFloor(floor, config);
  const shuffled = [...eligible].sort(() => rng() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

export function buildFloorNodes(
  floor: number,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): FloorMapNode[] {
  const base = getFloorBaselineConfig(floor, config);
  return [
    { index: 0, kind: 'mob', title: `${base.name} · 外围巡逻`, subtitle: `普通战斗 · 掉币 ${base.coin_mob}`, cleared: false },
    { index: 1, kind: 'elite', title: `${base.name} · 裂隙精英`, subtitle: `精英战 · 保底主流派槽位 · 掉币 ${base.coin_elite}`, cleared: false },
    { index: 2, kind: 'shop', title: '多尔黑金行商 & 漂流金库', subtitle: '购买遗物 / 补给 / 存取金库', cleared: false },
    { index: 3, kind: 'anvil', title: '禁书铁砧与圣泉净化', subtitle: '武器淬炼 (1.15x 基础武器ATK) / 净化诅咒', cleared: false },
    { index: 4, kind: 'boss', title: `${base.name} · 守层首领`, subtitle: `BOSS 战 · 掉币 ${base.coin_boss}`, cleared: false },
  ];
}

export function computeShopPrice(
  basePrice: number,
  suppressionTier: number,
  activeCurses: InitialCurseId[],
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): number {
  const tierCfg = getSuppressionTierConfig(suppressionTier, config);
  const curseMult = activeCurses.includes('heavy_hourglass')
    ? 1 + config.initial_curses.heavy_hourglass.shop_price_mod
    : 1;
  return Math.round(basePrice * tierCfg.shop_mult * curseMult);
}

export function computeShopRerollCost(
  rerollCount: number,
  suppressionTier: number,
  activeCurses: InitialCurseId[],
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): number {
  const raw =
    config.economy_and_shop.shop_reroll_base +
    Math.max(0, rerollCount) * config.economy_and_shop.shop_reroll_step;
  return computeShopPrice(raw, suppressionTier, activeCurses, config);
}

export function generateShopOffers(params: {
  ownedRelicIds: string[];
  mainArchetypeId: string;
  bannedArchetypeIds: string[];
  suppressionTier: number;
  activeCurses: InitialCurseId[];
  relicRegistry?: RoguelikeRelicRegistry;
  config?: RoguelikeBalanceConfigV212;
  rng?: () => number;
}): ShopItemOffer[] {
  const config = params.config || ROGUELIKE_BALANCE_CONFIG;
  const { choices } = rollRelicChoices({
    ownedRelicIds: params.ownedRelicIds,
    mainArchetypeId: params.mainArchetypeId,
    bannedArchetypeIds: params.bannedArchetypeIds,
    source: 'elite',
    guaranteedMainSlotsRemaining: 0,
    relicRegistry: params.relicRegistry,
    config,
    rng: params.rng,
  });

  const offers: ShopItemOffer[] = choices.map((rel, idx) => {
    const basePrice = config.economy_and_shop.relic_prices[rel.rarity];
    return {
      id: `shop_rel_${idx}_${rel.id}`,
      kind: 'relic',
      relicId: rel.id,
      name: rel.name,
      description: rel.description,
      rarity: rel.rarity,
      basePrice,
      finalPrice: computeShopPrice(basePrice, params.suppressionTier, params.activeCurses, config),
      sold: false,
    };
  });

  const consBase = config.economy_and_shop.consumable_price;
  offers.push({
    id: `shop_cons_ration_${Date.now()}`,
    kind: 'consumable',
    name: '禁书库圣泉药剂（全队回复 30% HP）',
    description: '立即为全队存活角色回复 30% 最大生命值。',
    basePrice: consBase,
    finalPrice: computeShopPrice(consBase, params.suppressionTier, params.activeCurses, config),
    sold: false,
  });

  return offers;
}

// --- Aurelia Drifting Vault Persistence & Operations ---

export function createDefaultVaultMeta(): AureliaVaultMeta {
  return {
    storedCoins: 0,
    libraryPages: 0,
    highestTierCleared: -1,
    totalRunsCompleted: 0,
  };
}

export function loadAureliaVaultMeta(): AureliaVaultMeta {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return createDefaultVaultMeta();
    const raw = window.localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return createDefaultVaultMeta();
    return { ...createDefaultVaultMeta(), ...JSON.parse(raw) };
  } catch {
    return createDefaultVaultMeta();
  }
}

export function saveAureliaVaultMeta(meta: AureliaVaultMeta): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage errors
  }
}

export function depositToAureliaVault(
  run: RoguelikeRunState,
  vault: AureliaVaultMeta,
  requestedAmount: number,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): { run: RoguelikeRunState; vault: AureliaVaultMeta; actualDeposited: number } {
  const vCfg = config.economy_and_shop.aurelia_vault;
  const runCapLeft = Math.max(0, vCfg.deposit_cap_per_run - run.vaultDepositedThisRun);
  const totalCapLeft = Math.max(0, vCfg.total_cap - vault.storedCoins);
  const actual = Math.max(0, Math.min(Math.floor(requestedAmount), run.coins, runCapLeft, totalCapLeft));
  if (actual <= 0) return { run, vault, actualDeposited: 0 };

  return {
    run: {
      ...run,
      coins: run.coins - actual,
      vaultDepositedThisRun: run.vaultDepositedThisRun + actual,
    },
    vault: {
      ...vault,
      storedCoins: vault.storedCoins + actual,
    },
    actualDeposited: actual,
  };
}

export function withdrawFromAureliaVault(
  run: RoguelikeRunState,
  vault: AureliaVaultMeta,
  requestedAmount: number,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): { run: RoguelikeRunState; vault: AureliaVaultMeta; actualWithdrawn: number } {
  const vCfg = config.economy_and_shop.aurelia_vault;
  const runCapLeft = Math.max(0, vCfg.withdraw_cap_per_run - run.vaultWithdrawnThisRun);
  const actual = Math.max(0, Math.min(Math.floor(requestedAmount), vault.storedCoins, runCapLeft));
  if (actual <= 0) return { run, vault, actualWithdrawn: 0 };

  return {
    run: {
      ...run,
      coins: run.coins + actual,
      vaultWithdrawnThisRun: run.vaultWithdrawnThisRun + actual,
    },
    vault: {
      ...vault,
      storedCoins: vault.storedCoins - actual,
    },
    actualWithdrawn: actual,
  };
}

export function settleRoguelikeRunToPages(
  run: RoguelikeRunState,
  vault: AureliaVaultMeta,
  outcome: 'victory' | 'defeat',
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): { run: RoguelikeRunState; vault: AureliaVaultMeta; pagesEarned: number } {
  const ratio = config.economy_and_shop.aurelia_vault.leftover_to_pages_ratio;
  const pagesEarned = Math.floor(Math.max(0, run.coins) * ratio);
  const nextVault: AureliaVaultMeta = {
    ...vault,
    libraryPages: vault.libraryPages + pagesEarned,
    highestTierCleared:
      outcome === 'victory'
        ? Math.max(vault.highestTierCleared, run.suppressionTier)
        : vault.highestTierCleared,
    totalRunsCompleted: vault.totalRunsCompleted + 1,
  };
  const nextRun: RoguelikeRunState = {
    ...run,
    phase: 'settlement',
    outcome,
    pagesEarnedOnSettlement: pagesEarned,
    lastRunSummary:
      outcome === 'victory'
        ? `通关压制等级 T${run.suppressionTier} · 第 ${run.floor} 层！余币 ${run.coins} 按 ${Math.round(ratio * 100)}% 折算为 ${pagesEarned} 书页。`
        : `止步于 T${run.suppressionTier} · 第 ${run.floor} 层。余币 ${run.coins} 按 ${Math.round(ratio * 100)}% 折算为 ${pagesEarned} 书页。`,
  };
  return { run: nextRun, vault: nextVault, pagesEarned };
}

// ============================================================
// 4. RUN LIFECYCLE & BATTLE CREATION
// ============================================================

export const DEFAULT_ROGUELIKE_FORMATION: [string, string, string, string, string, string] = [
  'reven',
  'fidelia',
  'sp_milia_redcloak',
  'sp_anima_rock',
  'sp_elena_yacht',
  'sp_felis_police',
];

export function createInitialRoguelikeRun(params?: {
  suppressionTier?: number;
  mainArchetypeId?: string;
  bannedArchetypeIds?: string[];
  formationCharIds?: [string, string, string, string, string, string];
  allowSameHeroineDualDeploy?: boolean;
  charRegistry?: RoguelikeCharacterRegistry;
  relicRegistry?: RoguelikeRelicRegistry;
  config?: RoguelikeBalanceConfigV212;
  rng?: () => number;
}): RoguelikeRunState {
  const config = params?.config || ROGUELIKE_BALANCE_CONFIG;
  const charRegistry = params?.charRegistry || roguelikeCharacterRegistry;
  const relicRegistry = params?.relicRegistry || roguelikeRelicRegistry;
  const rng = params?.rng || Math.random;

  const tier = Math.max(0, Math.min(config.suppression_tiers.length - 1, params?.suppressionTier ?? 0));
  const formation = params?.formationCharIds || DEFAULT_ROGUELIKE_FORMATION;
  const allowDual =
    params?.allowSameHeroineDualDeploy ??
    config.expansion_slots.heroine_sp_expansion.allow_same_heroine_dual_deploy;

  const maxBans = computeMaxBannedPaths(relicRegistry.archetypeCount(), config);
  const banned = (params?.bannedArchetypeIds || []).slice(0, maxBans);
  const mainArchetypeId = params?.mainArchetypeId || '11';

  const curses = rollInitialCurses(tier, config, rng);
  const floorDistortions = rollFloorDistortions(1, tier, config, rng);

  const partyState = formation.map((charId) => {
    const def = charRegistry.get(charId) || charRegistry.listAll()[0];
    return {
      charId: def.id,
      hp: def.baseHp,
      maxHp: def.baseHp,
      tp: config.combat_rules.tp.initial_default,
      weaponQuenched: false,
      anvilLevel: 0,
    };
  });

  return {
    phase: 'lobby',
    suppressionTier: tier,
    floor: 1,
    nodeIndex: 0,
    floorNodes: buildFloorNodes(1, config),
    mainArchetypeId,
    bannedArchetypeIds: banned,
    allowSameHeroineDualDeploy: allowDual,
    formationCharIds: [...formation] as [string, string, string, string, string, string],
    partyState,
    relicIds: [],
    curses,
    floorDistortions,
    coins: 60,
    guaranteedMainPathSlotsRemaining: config.relic_system.guaranteed_main_path_slots_per_run,
    vaultDepositedThisRun: 0,
    vaultWithdrawnThisRun: 0,
    shopRerollCount: 0,
    shopOffers: [],
    pendingRewardChoices: [],
    pendingRewardSource: null,
    battle: null,
    outcome: 'ongoing',
    pagesEarnedOnSettlement: 0,
    lastRunSummary: '',
  };
}

const FLOOR_BOSS_MANIFEST: Record<number, { name: string; assetKey: string; weaknesses: BreakAttr[] }> = {
  1: { name: '黑牙帮主 · 斯卡', assetKey: 'boss_01_scar', weaknesses: ['slash', 'pierce'] },
  2: { name: '沼泽铁腕 · 维克多', assetKey: 'boss_03_victor', weaknesses: ['magitech', 'pierce'] },
  3: { name: '白衣审讯官 · 犹大', assetKey: 'boss_07_judas', weaknesses: ['mental', 'slash'] },
  4: { name: '影鸦首领 · 科尔沃', assetKey: 'boss_08_corvo', weaknesses: ['pierce', 'mental'] },
  5: { name: '篡火之王 · 雷克斯', assetKey: 'boss_12_king_rex', weaknesses: ['slash', 'magitech'] },
  6: { name: '沙漏裂隙主宰 · 莫尔斯', assetKey: 'boss_10_mors', weaknesses: ['slash', 'magitech', 'mental'] },
};

const FLOOR_MOB_ASSETS = [
  'mob_thug',
  'mob_snow_wolf',
  'mob_temple_monk',
  'mob_rogue_crow',
  'mob_royal_halberdier',
  'mob_rift_wraith',
];

export function createFloorBattle(
  run: RoguelikeRunState,
  nodeType: 'mob' | 'elite' | 'boss',
  charRegistry: RoguelikeCharacterRegistry = roguelikeCharacterRegistry,
  relicRegistry: RoguelikeRelicRegistry = roguelikeRelicRegistry,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): RoguelikeBattleState {
  const tierCfg = getSuppressionTierConfig(run.suppressionTier, config);
  const floorCfg = getFloorBaselineConfig(run.floor, config);
  const relicProfile = evaluateRelicProfile(run.relicIds, run.curses, relicRegistry, config);
  const spdModCurse = run.curses.includes('heavy_hourglass')
    ? config.initial_curses.heavy_hourglass.team_spd_mod
    : 0;
  const bonusStartTp = (relicProfile.activeSynergyTier['09'] || 0) >= 4 ? 1 : 0;
  const hasShield4 = (relicProfile.activeSynergyTier['03'] || 0) >= 4;
  const hasMiasma = run.floorDistortions.includes('toxic_miasma');
  const miasmaStacks = hasMiasma ? config.global_distortions.toxic_miasma.battle_start_all_units_poison_stacks : 0;

  const units: RoguelikeUnitRuntime[] = run.partyState.map((ps, idx) => {
    const def = charRegistry.get(ps.charId) || charRegistry.listAll()[0];
    const maxHp = Math.round(def.baseHp * (1 + relicProfile.stats.hpPct));
    const currentHp = Math.max(1, Math.min(maxHp, Math.round((ps.hp / Math.max(1, ps.maxHp)) * maxHp)));
    const atk = calculateWeaponQuenchedAtk({
      baseCharAtk: def.baseAtk,
      baseWeaponAtk: def.weaponBaseAtk,
      weaponQuenched: ps.weaponQuenched,
      relicAtkBonusPct: relicProfile.stats.atkPct,
      anvilBonusAtk: ps.anvilLevel * 22,
      config,
    });
    const spd = Math.max(40, Math.round(def.baseSpd * (1 + relicProfile.stats.spdPct + spdModCurse)));
    const startTp = calculateBattleStartTp(ps.tp, run.curses, bonusStartTp, config);
    const startShield = hasShield4 ? Math.round(maxHp * 0.18 * (1 + relicProfile.stats.shieldPowerPct)) : 0;

    return {
      charId: def.id,
      baseHeroineId: def.baseHeroineId,
      name: def.name,
      portraitCharKey: def.portraitCharKey,
      cardSplashUrl: def.cardSplashUrl,
      breakAttr: def.breakAttr,
      column: (idx % 3) as 0 | 1 | 2,
      row: idx < 3 ? 'front' : 'back',
      maxHp,
      hp: currentHp,
      shield: startShield,
      atk,
      weaponBaseAtk: def.weaponBaseAtk,
      weaponQuenched: ps.weaponQuenched,
      def: Math.round(def.baseDef + relicProfile.stats.defFlat),
      spd,
      critRate: Math.min(1, def.baseCritRate + relicProfile.stats.critRate),
      tp: startTp,
      maxTp: config.combat_rules.tp.max_default,
      alive: currentHp > 0,
      ambushDrPct: 0,
      ambushDrRounds: 0,
      usedActiveOrBreakThisRound: false,
      passiveTpTriggersThisRound: 0,
      deathImmunityUsedThisBattle: false,
      nextCoreOrUltTpDiscount: 0,
      burnStacks: 0,
      poisonStacks: miasmaStacks,
      debuffs: [],
      actionGauge: (relicProfile.activeSynergyTier['04'] || 0) >= 4 ? 15 : 0,
    };
  });

  const enemySpdDistortionMult = run.floorDistortions.includes('time_turbulence')
    ? 1 + config.global_distortions.time_turbulence.enemy_spd_mod
    : 1;
  const enemySpdScale = tierCfg.spd_mult * enemySpdDistortionMult;

  const enemies: RoguelikeEnemyRuntime[] = [];
  const bossMeta = FLOOR_BOSS_MANIFEST[run.floor] || FLOOR_BOSS_MANIFEST[1];
  const mobAsset = FLOOR_MOB_ASSETS[(run.floor - 1) % FLOOR_MOB_ASSETS.length];

  if (nodeType === 'boss') {
    const bossHp = Math.round(floorCfg.boss_hp * tierCfg.hp_mult);
    enemies.push({
      id: `boss_f${run.floor}`,
      name: bossMeta.name,
      role: 'boss',
      assetKey: bossMeta.assetKey,
      maxHp: bossHp,
      hp: bossHp,
      def: floorCfg.boss_def,
      spd: Math.round(108 * enemySpdScale),
      atkNorm: Math.round(floorCfg.boss_atk_norm * tierCfg.atk_mult),
      atkSkill: Math.round(floorCfg.boss_atk_skill * tierCfg.atk_mult),
      maxShield: floorCfg.boss_shield,
      shield: floorCfg.boss_shield,
      broken: false,
      weaknesses: bossMeta.weaknesses,
      actionGauge: 0,
      burnStacks: 0,
      poisonStacks: miasmaStacks,
      debuffs: [],
      bossLockThresholds: [...tierCfg.boss_lock_thresholds],
      triggeredLockThresholds: [],
      timestopImmunityRounds: 0,
      chargeCounter: 0,
    });
  } else if (nodeType === 'elite') {
    const eliteHp = Math.round(floorCfg.elite_hp * tierCfg.hp_mult);
    enemies.push({
      id: `elite_f${run.floor}_1`,
      name: `${floorCfg.name} · 精英守卫`,
      role: 'elite',
      assetKey: mobAsset,
      maxHp: eliteHp,
      hp: eliteHp,
      def: Math.round(floorCfg.boss_def * 0.85),
      spd: Math.round(102 * enemySpdScale),
      atkNorm: Math.round(floorCfg.boss_atk_norm * 0.82 * tierCfg.atk_mult),
      atkSkill: Math.round(floorCfg.boss_atk_skill * 0.78 * tierCfg.atk_mult),
      maxShield: Math.max(3, floorCfg.boss_shield - 2),
      shield: Math.max(3, floorCfg.boss_shield - 2),
      broken: false,
      weaknesses: bossMeta.weaknesses,
      actionGauge: 0,
      burnStacks: 0,
      poisonStacks: miasmaStacks,
      debuffs: [],
      bossLockThresholds: [],
      triggeredLockThresholds: [],
      timestopImmunityRounds: 0,
      chargeCounter: 0,
    });
  } else {
    const mobHp = Math.round(floorCfg.mob_hp * tierCfg.hp_mult);
    for (let m = 0; m < 2; m++) {
      enemies.push({
        id: `mob_f${run.floor}_${m + 1}`,
        name: `${floorCfg.name} · 哨兵 ${m + 1}`,
        role: 'mob',
        assetKey: mobAsset,
        maxHp: mobHp,
        hp: mobHp,
        def: Math.round(floorCfg.boss_def * 0.65),
        spd: Math.round((96 + m * 4) * enemySpdScale),
        atkNorm: Math.round(floorCfg.boss_atk_norm * 0.62 * tierCfg.atk_mult),
        atkSkill: Math.round(floorCfg.boss_atk_skill * 0.58 * tierCfg.atk_mult),
        maxShield: Math.max(2, floorCfg.boss_shield - 3),
        shield: Math.max(2, floorCfg.boss_shield - 3),
        broken: false,
        weaknesses: m === 0 ? ['slash', 'magitech'] : ['pierce', 'mental'],
        actionGauge: 0,
        burnStacks: 0,
        poisonStacks: miasmaStacks,
        debuffs: [],
        bossLockThresholds: [],
        triggeredLockThresholds: [],
        timestopImmunityRounds: 0,
        chargeCounter: 0,
      });
    }
  }

  const logs: RoguelikeBattleLog[] = [
    makeBattleLog(
      1,
      `进入第 ${run.floor} 层「${floorCfg.name}」（压制 T${run.suppressionTier} · 血×${tierCfg.hp_mult.toFixed(2)} / 攻×${tierCfg.atk_mult.toFixed(2)}）`,
      'info'
    ),
  ];
  if (hasMiasma) {
    logs.push(makeBattleLog(1, `全局畸变【剧毒瘴气】生效：全员开局叠加 ${miasmaStacks} 层剧毒。`, 'danger'));
  }

  return {
    floor: run.floor,
    nodeType,
    round: 1,
    phase: 'player_turn',
    activeUnitIndex: 0,
    units,
    enemies,
    columnSwapsUsedThisRound: [0, 0, 0],
    distinctColumnsSwappedThisRound: [],
    rotationMomentumStacks: 0,
    resonanceTriggeredThisRound: false,
    pocketWatchUsedThisBattle: false,
    activeDistortions: [...run.floorDistortions],
    activeCurses: [...run.curses],
    logs,
  };
}

// ============================================================
// 5. COMBAT ACTIONS: SWAP, BASIC, SKILL, ULT, CUT-IN ULT, ROUND END
// ============================================================

function cloneBattle(battle: RoguelikeBattleState): RoguelikeBattleState {
  return {
    ...battle,
    units: battle.units.map((u) => ({ ...u, debuffs: u.debuffs.map((d) => ({ ...d })) })),
    enemies: battle.enemies.map((e) => ({
      ...e,
      weaknesses: [...e.weaknesses],
      debuffs: e.debuffs.map((d) => ({ ...d })),
      bossLockThresholds: [...e.bossLockThresholds],
      triggeredLockThresholds: [...e.triggeredLockThresholds],
    })),
    columnSwapsUsedThisRound: [...battle.columnSwapsUsedThisRound] as [number, number, number],
    distinctColumnsSwappedThisRound: [...battle.distinctColumnsSwappedThisRound],
    activeDistortions: [...battle.activeDistortions],
    activeCurses: [...battle.activeCurses],
    logs: [...battle.logs],
  };
}

function applyDamageToAlly(
  unit: RoguelikeUnitRuntime,
  rawDamage: number,
  options: {
    isTrueDamage?: boolean;
    hasSinAbyss15: boolean;
    hasCurses: boolean;
    round: number;
    logs: RoguelikeBattleLog[];
  }
): number {
  if (!unit.alive || rawDamage <= 0) return 0;
  let dmg = rawDamage;
  if (!options.isTrueDamage && unit.ambushDrPct > 0) {
    dmg = Math.round(dmg * (1 - unit.ambushDrPct));
  }
  const absorbed = Math.min(unit.shield, dmg);
  unit.shield -= absorbed;
  let remaining = dmg - absorbed;

  if (remaining >= unit.hp) {
    if (options.hasSinAbyss15 && options.hasCurses && !unit.deathImmunityUsedThisBattle) {
      unit.deathImmunityUsedThisBattle = true;
      unit.hp = Math.max(1, Math.round(unit.maxHp * 0.2));
      options.logs.push(
        makeBattleLog(
          options.round,
          `【06 负罪深渊 15件】${unit.name} 触发负罪免死并回复至 20% 生命（本场战斗每名角色限 1 次）！`,
          'synergy'
        )
      );
      return remaining;
    }
    unit.hp = 0;
    unit.alive = false;
  } else {
    unit.hp -= remaining;
  }
  return dmg;
}

function grantPassiveTpWithCap(
  unit: RoguelikeUnitRuntime,
  delta: number,
  charRegistry: RoguelikeCharacterRegistry,
  round: number,
  logs: RoguelikeBattleLog[]
): boolean {
  const def = charRegistry.get(unit.charId);
  const cap = def?.guardrails.passiveOrCounterTpMaxPerRound ?? 4;
  if (unit.passiveTpTriggersThisRound >= cap) {
    logs.push(
      makeBattleLog(round, `【护栏生效】${unit.name} 本回合被动/反击回能已达上限 ${cap} 次。`, 'guardrail')
    );
    return false;
  }
  unit.passiveTpTriggersThisRound += 1;
  unit.tp = Math.min(unit.maxTp, unit.tp + delta);
  return true;
}

/**
 * Swap Front & Back units in a single column (`0 | 1 | 2`).
 * Strictly enforces `column_swap_limit_per_round` (1), 11_swap_rotation 4/9/15 synergies,
 * and `fragile_space` global distortion (8% MaxHP true dmg exempt from lens + 15% enemy toughness).
 */
export function performColumnSwap(
  run: RoguelikeRunState,
  column: 0 | 1 | 2,
  charRegistry: RoguelikeCharacterRegistry = roguelikeCharacterRegistry,
  relicRegistry: RoguelikeRelicRegistry = roguelikeRelicRegistry,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): { run: RoguelikeRunState; swapped: boolean; reason?: string } {
  if (!run.battle || run.battle.phase !== 'player_turn') {
    return { run, swapped: false, reason: '当前非我方行动阶段。' };
  }
  const limit = config.combat_rules.column_swap_limit_per_round;
  if (run.battle.columnSwapsUsedThisRound[column] >= limit) {
    return { run, swapped: false, reason: `第 ${column + 1} 列本回合已达到换位上限（${limit} 次/回合）。` };
  }

  const battle = cloneBattle(run.battle);
  const frontUnit = battle.units.find((u) => u.column === column && u.row === 'front');
  const backUnit = battle.units.find((u) => u.column === column && u.row === 'back');
  if (!frontUnit || !backUnit || !backUnit.alive) {
    return { run, swapped: false, reason: '该列后排单位无法换入前排。' };
  }

  const profile = evaluateRelicProfile(run.relicIds, run.curses, relicRegistry, config);
  const swapTier = profile.activeSynergyTier['11'] || 0;
  const sinTier = profile.activeSynergyTier['06'] || 0;

  // Swap row assignments
  frontUnit.row = 'back';
  backUnit.row = 'front';
  battle.columnSwapsUsedThisRound[column] += 1;
  if (!battle.distinctColumnsSwappedThisRound.includes(column)) {
    battle.distinctColumnsSwappedThisRound.push(column);
  }

  battle.logs.push(
    makeBattleLog(battle.round, `第 ${column + 1} 列换阵：${backUnit.name} 切入前排，${frontUnit.name} 退守后排。`, 'swap')
  );

  // 11_swap_rotation Tier 4: 20% MaxHP shield to incoming + 1 stack rotation momentum (+8% team dmg, max 3) + Echo Dual Assault at full 3 stacks
  if (swapTier >= 4) {
    const shieldGain = Math.round(backUnit.maxHp * 0.2 * (1 + profile.stats.shieldPowerPct));
    backUnit.shield += shieldGain;
    battle.rotationMomentumStacks = Math.min(3, battle.rotationMomentumStacks + 1);
    battle.logs.push(
      makeBattleLog(
        battle.round,
        `【11 换阵轮转 4件】${backUnit.name} 获得 ${shieldGain} 护盾，轮转势能 ${battle.rotationMomentumStacks}/3 层（全队 +${battle.rotationMomentumStacks * 8}% 伤害）。`,
        'synergy'
      )
    );
    if (battle.rotationMomentumStacks >= 3) {
      const targetEnemy = battle.enemies.find((e) => e.hp > 0);
      if (targetEnemy) {
        const backliners = battle.units.filter((u) => u.alive && u.row === 'back');
        let totalAssist = 0;
        for (const bl of backliners) {
          const dmg = calculateRoguelikeActualDamage(bl.atk * 0.55, targetEnemy.def, config);
          const { actualDamage } = applyDamageWithBossLock(targetEnemy, dmg);
          totalAssist += actualDamage;
        }
        battle.logs.push(
          makeBattleLog(
            battle.round,
            `【回响双袭】满 3 层势能触发后排 ${backliners.length} 人协同追击，对 ${targetEnemy.name} 造成 ${totalAssist} 点伤害！`,
            'synergy'
          )
        );
      }
    }
  }

  // 11_swap_rotation Tier 9: Outgoing frontliner triggers 100% cover AoE slash
  if (swapTier >= 9 && frontUnit.alive) {
    let totalCover = 0;
    for (const enemy of battle.enemies) {
      if (enemy.hp <= 0) continue;
      const dmg = calculateRoguelikeActualDamage(frontUnit.atk * 1.0, enemy.def, config);
      const { actualDamage } = applyDamageWithBossLock(enemy, dmg);
      totalCover += actualDamage;
    }
    battle.logs.push(
      makeBattleLog(
        battle.round,
        `【11 换阵轮转 9件】退场前排 ${frontUnit.name} 触发 100% 掩护群体斩击，共造成 ${totalCover} 伤害！`,
        'synergy'
      )
    );
  }

  // 11_swap_rotation Tier 15: >=2 distinct column swaps in 1 round -> Resonance
  if (swapTier >= 15 && !battle.resonanceTriggeredThisRound && battle.distinctColumnsSwappedThisRound.length >= 2) {
    battle.resonanceTriggeredThisRound = true;
    for (const u of battle.units) {
      if (!u.alive) continue;
      u.nextCoreOrUltTpDiscount = Math.max(u.nextCoreOrUltTpDiscount, 2);
      u.shield += Math.round(u.maxHp * 0.15 * (1 + profile.stats.shieldPowerPct));
      u.actionGauge = Math.min(100, u.actionGauge + 20);
    }
    battle.logs.push(
      makeBattleLog(
        battle.round,
        `【11 换阵轮转 15件 · 轮转共鸣】单回合 ≥2 列换位激活：全队下次核心/大招 -2 TP（最低 2 TP）+ 15% 护盾 + 20% 拉条！`,
        'synergy'
      )
    );
  }

  // Idol Aurelia passive TP gain on swap (capped at 4/round)
  const idolAurelia = battle.units.find((u) => u.alive && u.charId === 'sp_aurelia_idol');
  if (idolAurelia) {
    grantPassiveTpWithCap(idolAurelia, 1, charRegistry, battle.round, battle.logs);
  }

  // Global distortion: fragile_space (8% MaxHP true dmg exempt from lens + 15% enemy toughness)
  if (battle.activeDistortions.includes('fragile_space')) {
    const fCfg = config.global_distortions.fragile_space;
    for (const u of battle.units) {
      if (!u.alive) continue;
      const dmg = applyTrueDamageLens(u.maxHp * fCfg.on_swap_all_units_true_dmg_max_hp_pct, 'environment_max_hp_pct', profile.hasTrueDmgLens, config);
      applyDamageToAlly(u, dmg, {
        isTrueDamage: true,
        hasSinAbyss15: sinTier >= 15,
        hasCurses: battle.activeCurses.length > 0,
        round: battle.round,
        logs: battle.logs,
      });
    }
    for (const e of battle.enemies) {
      if (e.hp <= 0) continue;
      const dmg = applyTrueDamageLens(e.maxHp * fCfg.on_swap_all_units_true_dmg_max_hp_pct, 'environment_max_hp_pct', profile.hasTrueDmgLens, config);
      applyDamageWithBossLock(e, dmg);
      if (e.shield > 0) {
        const shDmg = Math.max(1, Math.round(e.maxShield * fCfg.enemy_toughness_dmg_pct));
        e.shield = Math.max(0, e.shield - shDmg);
        if (e.shield === 0) e.broken = true;
      }
    }
    battle.logs.push(
      makeBattleLog(
        battle.round,
        `【畸变 · 脆弱空间】换位震荡对全员造成 8% MaxHP 真伤（免疫透镜放大），并削减敌方 15% 韧性！`,
        'danger'
      )
    );
  }

  if (battle.enemies.every((e) => e.hp <= 0)) {
    battle.phase = 'victory';
  } else if (battle.units.every((u) => !u.alive)) {
    battle.phase = 'defeat';
  }

  return { run: { ...run, battle }, swapped: true };
}

/**
 * Execute a unit's Basic / Skill / Ult / Cut-in Ult action.
 */
export function executeUnitAction(params: {
  run: RoguelikeRunState;
  unitCharId: string;
  action: 'basic' | 'skill' | 'ult' | 'cutin_ult';
  targetEnemyId?: string;
  extraCoinsForBunnyUlt?: number;
  charRegistry?: RoguelikeCharacterRegistry;
  relicRegistry?: RoguelikeRelicRegistry;
  config?: RoguelikeBalanceConfigV212;
  rng?: () => number;
}): { run: RoguelikeRunState; acted: boolean; reason?: string } {
  const config = params.config || ROGUELIKE_BALANCE_CONFIG;
  const charRegistry = params.charRegistry || roguelikeCharacterRegistry;
  const relicRegistry = params.relicRegistry || roguelikeRelicRegistry;
  const rng = params.rng || Math.random;

  if (!params.run.battle || params.run.battle.phase !== 'player_turn') {
    return { run: params.run, acted: false, reason: '当前无法行动。' };
  }

  const battle = cloneBattle(params.run.battle);
  let coins = params.run.coins;
  const unit = battle.units.find((u) => u.charId === params.unitCharId && u.alive);
  if (!unit) return { run: params.run, acted: false, reason: '行动角色已倒下或不存在。' };

  const charDef = charRegistry.get(unit.charId);
  if (!charDef) return { run: params.run, acted: false, reason: '未在注册表中找到角色数据。' };

  const isCutin = params.action === 'cutin_ult';
  if (!isCutin && unit.row !== 'front') {
    return { run: params.run, acted: false, reason: '后排角色仅可换阵入场或施放【插队大招】！' };
  }

  const profile = evaluateRelicProfile(params.run.relicIds, params.run.curses, relicRegistry, config);
  const swapTier = profile.activeSynergyTier['11'] || 0;
  const basicMasteryTier = profile.activeSynergyTier['18'] || 0;
  const sinTier = profile.activeSynergyTier['06'] || 0;

  // TP Cost & Guardrail check
  let tpCost = 0;
  if (params.action === 'skill') {
    tpCost = Math.max(0, charDef.kit.skillTpCost - unit.nextCoreOrUltTpDiscount);
  } else if (params.action === 'ult' || isCutin) {
    const totalDiscount = profile.stats.ultTpDiscount + unit.nextCoreOrUltTpDiscount;
    tpCost = calculateEffectiveUltTpCost(charDef.kit.ultTpCost, totalDiscount, config);
  }

  if (unit.tp < tpCost) {
    return { run: params.run, acted: false, reason: `TP 不足（需要 ${tpCost} TP，当前 ${unit.tp} TP）。` };
  }

  // Cut-in Ult ambush damage reduction (base 25% for 1 round; upgraded to 40% + guaranteed crit with 11_swap_rotation 9-piece)
  let guaranteedCrit = false;
  if (isCutin) {
    const drPct = swapTier >= 9 ? 0.4 : config.combat_rules.cutin_ult_ambush_dmg_reduction;
    unit.ambushDrPct = Math.max(unit.ambushDrPct, drPct);
    unit.ambushDrRounds = Math.max(unit.ambushDrRounds, config.combat_rules.cutin_ult_ambush_duration_rounds);
    if (swapTier >= 9) {
      guaranteedCrit = true;
    }
    battle.logs.push(
      makeBattleLog(
        battle.round,
        `【插队大招】${unit.name} 抢先介入释放「${charDef.kit.ultName}」，获得 1 回合 ${Math.round(drPct * 100)}% 减伤${guaranteedCrit ? '与必暴' : ''}！`,
        'synergy'
      )
    );
  }

  unit.tp -= tpCost;
  if (params.action !== 'basic' && unit.nextCoreOrUltTpDiscount > 0) {
    unit.nextCoreOrUltTpDiscount = 0;
  }

  // Global distortion: blood_tax on skill/ult
  if (params.action !== 'basic' && battle.activeDistortions.includes('blood_tax')) {
    const btCfg = config.global_distortions.blood_tax;
    if (coins >= btCfg.skill_coin_cost) {
      coins -= btCfg.skill_coin_cost;
      battle.logs.push(makeBattleLog(battle.round, `【血税征召】消耗 ${btCfg.skill_coin_cost} 金币支付技能税。`, 'danger'));
    } else {
      const hpCost = Math.max(1, Math.round(unit.hp * btCfg.insufficient_coin_hp_cost_current_pct));
      unit.hp = Math.max(1, unit.hp - hpCost);
      battle.logs.push(makeBattleLog(battle.round, `【血税征召】金币不足，${unit.name} 支付 ${hpCost} 当前生命（非致死）。`, 'danger'));
    }
  }

  // Global distortion: scorched_echo on skill/ult
  if (params.action !== 'basic' && battle.activeDistortions.includes('scorched_echo')) {
    const seCfg = config.global_distortions.scorched_echo;
    unit.burnStacks += seCfg.on_skill_self_and_random_enemy_burn_stacks;
    const aliveEnemies = battle.enemies.filter((e) => e.hp > 0);
    if (aliveEnemies.length > 0) {
      const picked = aliveEnemies[Math.floor(rng() * aliveEnemies.length)];
      picked.burnStacks += seCfg.on_skill_self_and_random_enemy_burn_stacks;
    }
  }

  // Body warmth tracking for hypothermia_ash_snow
  if (params.action === 'skill' || params.action === 'ult' || isCutin) {
    unit.usedActiveOrBreakThisRound = true;
  }

  // Healing skills/ults
  const isHealAction =
    (params.action === 'skill' && charDef.kit.skillTarget === 'ally_heal') ||
    ((params.action === 'ult' || isCutin) && charDef.kit.ultTarget === 'ally_heal');

  if (isHealAction) {
    const mult = params.action === 'skill' ? charDef.kit.skillMult : charDef.kit.ultMult;
    const frostHealMod = battle.activeDistortions.includes('hypothermia_ash_snow')
      ? config.global_distortions.hypothermia_ash_snow.player_heal_mod
      : 0;
    const healScale = Math.max(0.1, 1 + profile.stats.healPowerPct + frostHealMod);
    const healVal = Math.round(unit.atk * mult * healScale);
    for (const ally of battle.units) {
      if (!ally.alive) continue;
      const before = ally.hp;
      ally.hp = Math.min(ally.maxHp, ally.hp + healVal);
      const overflow = Math.max(0, before + healVal - ally.maxHp);
      if ((profile.activeSynergyTier['12'] || 0) >= 4 && overflow > 0) {
        ally.shield += Math.round(overflow * 0.5);
      }
      if (charDef.kit.ultEffectTag === 'cleanse_heal' && params.action !== 'skill') {
        ally.burnStacks = 0;
        ally.poisonStacks = 0;
      }
    }
    battle.logs.push(
      makeBattleLog(battle.round, `${unit.name} 施放治疗技能，为全队回复 ${healVal} 生命！`, 'heal')
    );
    return { run: { ...params.run, coins, battle }, acted: true };
  }

  // Offensive targeting
  const aliveEnemies = battle.enemies.filter((e) => e.hp > 0);
  if (aliveEnemies.length === 0) {
    battle.phase = 'victory';
    return { run: { ...params.run, coins, battle }, acted: true };
  }

  const primaryTarget =
    aliveEnemies.find((e) => e.id === params.targetEnemyId) || aliveEnemies[0];
  const isAoE =
    (params.action === 'skill' && charDef.kit.skillTarget === 'all') ||
    ((params.action === 'ult' || isCutin) && charDef.kit.ultTarget === 'all');
  const targets = isAoE ? aliveEnemies : [primaryTarget];

  // Basic attack TP generation (with sp_anima_rock guardrail: self +1 + 1 random adjacent ally +1 = net +2 TP)
  if (params.action === 'basic') {
    unit.tp = Math.min(unit.maxTp, unit.tp + 1);
    if (unit.charId === 'sp_anima_rock') {
      const adjacentAllies = battle.units.filter(
        (other) =>
          other.alive &&
          other.charId !== unit.charId &&
          ((other.row === unit.row && Math.abs(other.column - unit.column) === 1) ||
            (other.column === unit.column && other.row !== unit.row))
      );
      if (adjacentAllies.length > 0) {
        const picked = adjacentAllies[Math.floor(rng() * adjacentAllies.length)];
        picked.tp = Math.min(picked.maxTp, picked.tp + 1);
        battle.logs.push(
          makeBattleLog(
            battle.round,
            `【暗夜安妮玛护栏】普攻自身 +1 TP，随机相邻队友 ${picked.name} +1 TP（净产 +2 TP）。`,
            'guardrail'
          )
        );
      }
    }
  }

  const teamMomentumBonus = battle.rotationMomentumStacks * 0.08;
  const actionSkillMult =
    params.action === 'basic'
      ? charDef.kit.basicMult
      : params.action === 'skill'
      ? charDef.kit.skillMult
      : charDef.kit.ultMult;
  const actionBonusPct =
    params.action === 'basic'
      ? profile.stats.basicDmgPct
      : params.action === 'skill'
      ? profile.stats.skillDmgPct
      : profile.stats.ultDmgPct;
  const shieldDmg =
    params.action === 'basic'
      ? charDef.kit.basicShieldDmg
      : params.action === 'skill'
      ? charDef.kit.skillShieldDmg
      : charDef.kit.ultShieldDmg;

  const isDoubleStrikeBasic =
    params.action === 'basic' && ((charDef.kit.basicHits || 1) >= 2 || basicMasteryTier >= 9);
  const hitCount = isDoubleStrikeBasic ? 2 : 1;

  let totalDealt = 0;
  let totalTrueDealt = 0;

  for (const enemy of targets) {
    // Shield reduction & Break detection
    const hitsWeakness = enemy.weaknesses.includes(unit.breakAttr) || params.action === 'ult' || isCutin;
    if (enemy.shield > 0 && hitsWeakness) {
      enemy.shield = Math.max(0, enemy.shield - shieldDmg);
      if (enemy.shield === 0) {
        enemy.broken = true;
        unit.usedActiveOrBreakThisRound = true;
        battle.logs.push(makeBattleLog(battle.round, `【BREAK 破盾】${enemy.name} 护盾击碎！进入 1.65x 易伤态！`, 'synergy'));
        if ((profile.activeSynergyTier['01'] || 0) >= 4) {
          unit.tp = Math.min(unit.maxTp, unit.tp + 1);
        }
      }
    }

    const breakMult = enemy.broken
      ? config.formulas.break_mult_broken
      : enemy.shield > 0
      ? config.formulas.break_mult_shielded
      : 1.0;

    const bloodTaxBasicMod =
      params.action === 'basic' && battle.activeDistortions.includes('blood_tax')
        ? 1 + config.global_distortions.blood_tax.enemy_normal_dmg_taken_mod
        : 1;

    const isCrit = guaranteedCrit || rng() < unit.critRate;
    const critMult = isCrit ? config.formulas.crit_mult + profile.stats.critDmg : 1.0;

    const defDownFactor = enemy.debuffs.some((d) => d.kind === 'def_down') ? 0.8 : 1.0;
    const effectiveDef = enemy.def * defDownFactor;

    const baseHitRaw =
      unit.atk *
      actionSkillMult *
      (1 + profile.stats.dmgBonusPct + actionBonusPct + teamMomentumBonus) *
      breakMult *
      critMult *
      bloodTaxBasicMod;

    for (let h = 0; h < hitCount; h++) {
      const perHitBase = hitCount === 2 ? baseHitRaw * 0.5 : baseHitRaw;
      const actual = calculateRoguelikeActualDamage(perHitBase, effectiveDef, config);
      const { actualDamage, triggeredLockThreshold } = applyDamageWithBossLock(enemy, actual);
      totalDealt += actualDamage;
      if (triggeredLockThreshold !== null) {
        battle.logs.push(
          makeBattleLog(
            battle.round,
            `【BOSS 锁血】${enemy.name} 触发 ${Math.round(triggeredLockThreshold * 100)}% 血线锁血保护！`,
            'danger'
          )
        );
      }

      // 18_basic_attack_mastery 15-piece true dmg (currentTp * 25% selfAtk, split half per hit on double strike)
      if (params.action === 'basic' && basicMasteryTier >= 15 && enemy.hp > 0) {
        const masteryTrue = calculateBasicMastery15TrueDamagePerHit({
          currentTp: unit.tp,
          selfAtk: unit.atk,
          hitCount,
          hasLens: profile.hasTrueDmgLens,
          config,
        });
        const { actualDamage: td } = applyDamageWithBossLock(enemy, masteryTrue);
        totalTrueDealt += td;
      }
    }

    // Relic fixed/ratio true damage (amplified by Civilization Ember Lens 1.6x!)
    if ((profile.stats.trueDmgFixed > 0 || profile.stats.trueDmgAtkRatio > 0) && enemy.hp > 0) {
      const fixedPart = applyTrueDamageLens(profile.stats.trueDmgFixed, 'fixed', profile.hasTrueDmgLens, config);
      const ratioPart = applyTrueDamageLens(unit.atk * profile.stats.trueDmgAtkRatio, 'ratio', profile.hasTrueDmgLens, config);
      const { actualDamage: td } = applyDamageWithBossLock(enemy, fixedPart + ratioPart);
      totalTrueDealt += td;
    }

    // Special skill/ult guardrails
    if (params.action === 'skill') {
      if (charDef.kit.skillEffectTag === 'handcuff_lock') {
        if (enemy.role === 'boss') {
          const pushPct = charDef.guardrails.bossHardLockPushPct * 100;
          enemy.actionGauge = Math.max(0, enemy.actionGauge - pushPct);
          battle.logs.push(
            makeBattleLog(
              battle.round,
              `【女警菲莉丝护栏】手铐锁条对 BOSS ${enemy.name} 自动改判为推条 ${Math.round(pushPct)}%！`,
              'guardrail'
            )
          );
        } else {
          enemy.debuffs.push({ kind: 'bind', turns: 1 });
          battle.logs.push(makeBattleLog(battle.round, `${enemy.name} 陷入【手铐束缚】1 回合。`, 'info'));
        }
      } else if (charDef.kit.skillEffectTag === 'def_down') {
        enemy.debuffs.push({ kind: 'def_down', turns: 2 });
      } else if (charDef.kit.skillEffectTag === 'burn') {
        enemy.burnStacks += 2;
      } else if (charDef.kit.skillEffectTag === 'poison') {
        enemy.poisonStacks += 2;
      } else if (charDef.kit.skillEffectTag === 'timestop') {
        applyTimestopGuardrail(enemy, battle.round, battle.logs, config);
      }
    }

    if (params.action === 'ult' || isCutin) {
      if (charDef.kit.ultEffectTag === 'timestop') {
        applyTimestopGuardrail(enemy, battle.round, battle.logs, config);
      } else if (charDef.kit.ultEffectTag === 'extend_debuffs') {
        const excluded = new Set<DebuffKind>(charDef.guardrails.debuffExtensionExcludesHardCc);
        let extendedCount = 0;
        let filteredHardCc = 0;
        for (const d of enemy.debuffs) {
          if (excluded.has(d.kind)) {
            filteredHardCc += 1;
          } else {
            d.turns += 1;
            extendedCount += 1;
          }
        }
        battle.logs.push(
          makeBattleLog(
            battle.round,
            `【JK 伊芙蕾丝护栏】延长 ${enemy.name} ${extendedCount} 个常规负面（自动过滤 ${filteredHardCc} 个硬控 stun/freeze/bind）。`,
            'guardrail'
          )
        );
      }
    }
  }

  // Team shield skill tag
  if (params.action === 'skill' && charDef.kit.skillEffectTag === 'shield_team') {
    const sh = Math.round(unit.maxHp * 0.16 * (1 + profile.stats.shieldPowerPct));
    for (const ally of battle.units) {
      if (ally.alive) ally.shield += sh;
    }
    battle.logs.push(makeBattleLog(battle.round, `${unit.name} 为全队展开 ${sh} 点护盾！`, 'heal'));
  }

  // Bunny Soleil Ult guardrail: max extra coin spend 180 -> max 12 extra true damage cards (15 coins/card)
  if ((params.action === 'ult' || isCutin) && charDef.kit.ultEffectTag === 'coin_true_dmg_cards') {
    const maxCoinCap =
      charDef.guardrails.maxExtraCoinSpend ??
      config.relic_system.character_guardrails.sp_soliel_bunny.ult_max_extra_coin_spend;
    const maxCardsCap =
      charDef.guardrails.maxExtraTrueDmgCards ??
      config.relic_system.character_guardrails.sp_soliel_bunny.max_extra_true_dmg_cards_from_coins;
    const desiredCoins = params.extraCoinsForBunnyUlt ?? coins;
    const actualSpent = Math.max(0, Math.min(desiredCoins, coins, maxCoinCap));
    const coinsPerCard = Math.max(1, Math.floor(maxCoinCap / Math.max(1, maxCardsCap))); // 180 / 12 = 15
    const extraCards = Math.min(maxCardsCap, Math.floor(actualSpent / coinsPerCard));
    if (extraCards > 0) {
      coins -= extraCards * coinsPerCard;
      const perCardTrue = applyTrueDamageLens(unit.atk * 0.22, 'ratio', profile.hasTrueDmgLens, config);
      let cardsDamage = 0;
      for (let c = 0; c < extraCards; c++) {
        const target = battle.enemies.find((e) => e.hp > 0);
        if (!target) break;
        const { actualDamage: td } = applyDamageWithBossLock(target, perCardTrue);
        cardsDamage += td;
      }
      totalTrueDealt += cardsDamage;
      battle.logs.push(
        makeBattleLog(
          battle.round,
          `【兔女郎索莱尔护栏】额外消耗 ${extraCards * coinsPerCard} 金币（上限 ${maxCoinCap}），生成 ${extraCards} 张真伤牌（上限 ${maxCardsCap}）造成 ${cardsDamage} 真伤！`,
          'guardrail'
        )
      );
    }
  }

  battle.logs.push(
    makeBattleLog(
      battle.round,
      `${unit.name} 使用「${
        params.action === 'basic' ? charDef.kit.basicName : params.action === 'skill' ? charDef.kit.skillName : charDef.kit.ultName
      }」，造成 ${totalDealt} 伤害${totalTrueDealt > 0 ? ` + ${totalTrueDealt} 真伤` : ''}。`,
      totalTrueDealt > 0 ? 'true_dmg' : 'damage'
    )
  );

  // Idol Aurelia passive TP gain on ally action (strictly capped at 4/round by guardrail)
  if (unit.charId !== 'sp_aurelia_idol') {
    const idolAurelia = battle.units.find((u) => u.alive && u.charId === 'sp_aurelia_idol');
    if (idolAurelia) {
      grantPassiveTpWithCap(idolAurelia, 1, charRegistry, battle.round, battle.logs);
    }
  }

  // Check victory
  if (battle.enemies.every((e) => e.hp <= 0)) {
    battle.phase = 'victory';
  }

  return {
    run: { ...params.run, coins, battle },
    acted: true,
  };
}

export function applyTimestopGuardrail(
  enemy: RoguelikeEnemyRuntime,
  round: number,
  logs: RoguelikeBattleLog[],
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): boolean {
  if (enemy.role === 'boss') {
    if (enemy.timestopImmunityRounds > 0) {
      logs.push(
        makeBattleLog(
          round,
          `【时停免疫护栏】BOSS ${enemy.name} 处于时停免疫期（剩余 ${enemy.timestopImmunityRounds} 回合），免疫本次时停！`,
          'guardrail'
        )
      );
      return false;
    }
    enemy.actionGauge = Math.max(0, enemy.actionGauge - 50);
    enemy.timestopImmunityRounds = config.formulas.timestop_immunity_rounds;
    logs.push(
      makeBattleLog(
        round,
        `【时停护栏】BOSS ${enemy.name} 承受时停干扰，立即获得 ${enemy.timestopImmunityRounds} 回合时停免疫！`,
        'guardrail'
      )
    );
    return true;
  }
  enemy.debuffs.push({ kind: 'stun', turns: 1 });
  return true;
}

/**
 * End player round:
 * 1. Enemies act (triggering on-hit TP gain, time_turbulence extra TP, Red-Carpet Tikta counter TP cap 4)
 * 2. Backline auto TP gain strictly `+1 TP/round` (NO frontline linked gain)
 * 3. Yacht Elena backline round-end: ONLY lowest-HP 1 frontliner cleanse + heal + 1 TP
 * 4. Initial Curse `blood_core_leak`: 4% current HP non-lethal (min 1 HP)
 * 5. Global Distortion `hypothermia_ash_snow`: 4% MaxHP true dmg (halved to 2% if body warmth active; exempt from lens)
 * 6. DoTs (burn/poison), tick down ambush DR, boss timestop immunity, reset per-round swap/passive counters.
 */
export function endPlayerRound(
  run: RoguelikeRunState,
  charRegistry: RoguelikeCharacterRegistry = roguelikeCharacterRegistry,
  relicRegistry: RoguelikeRelicRegistry = roguelikeRelicRegistry,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG,
  rng: () => number = Math.random
): RoguelikeRunState {
  if (!run.battle || run.battle.phase !== 'player_turn') return run;
  const battle = cloneBattle(run.battle);
  const profile = evaluateRelicProfile(run.relicIds, run.curses, relicRegistry, config);
  const sinTier = profile.activeSynergyTier['06'] || 0;
  const hasTurbulence = battle.activeDistortions.includes('time_turbulence');

  // 1. Enemies attack alive frontliners
  for (const enemy of battle.enemies) {
    if (enemy.hp <= 0) continue;
    if (enemy.broken) {
      enemy.broken = false;
      enemy.shield = enemy.maxShield;
      battle.logs.push(makeBattleLog(battle.round, `${enemy.name} 从破盾恢复并重铸护盾（${enemy.maxShield}）。`, 'info'));
      continue;
    }
    const isHardLocked = enemy.debuffs.some((d) => d.kind === 'stun' || d.kind === 'freeze' || d.kind === 'bind');
    if (isHardLocked) {
      battle.logs.push(makeBattleLog(battle.round, `${enemy.name} 受控制效果限制，跳过本回合行动。`, 'info'));
      continue;
    }

    const frontliners = battle.units.filter((u) => u.alive && u.row === 'front');
    const targetsPool = frontliners.length > 0 ? frontliners : battle.units.filter((u) => u.alive);
    if (targetsPool.length === 0) break;

    enemy.chargeCounter += 1;
    const useSkill = enemy.chargeCounter % 2 === 0;
    const rawAtk = useSkill ? enemy.atkSkill : enemy.atkNorm;
    const chosenTargets = useSkill && enemy.role === 'boss' ? targetsPool : [targetsPool[Math.floor(rng() * targetsPool.length)]];

    for (const target of chosenTargets) {
      const actual = calculateRoguelikeActualDamage(rawAtk, target.def, config);
      applyDamageToAlly(target, actual, {
        isTrueDamage: false,
        hasSinAbyss15: sinTier >= 15,
        hasCurses: battle.activeCurses.length > 0,
        round: battle.round,
        logs: battle.logs,
      });

      if (target.alive) {
        const onHitTp =
          config.combat_rules.tp.on_hit_gain +
          (hasTurbulence ? config.global_distortions.time_turbulence.player_on_hit_extra_tp : 0);
        target.tp = Math.min(target.maxTp, target.tp + onHitTp);
      }

      // Red-Carpet Tikta turret counter TP gain (capped at 4 per round)
      const tikta = battle.units.find((u) => u.alive && u.charId === 'sp_tikta_redcarpet');
      if (tikta) {
        grantPassiveTpWithCap(tikta, 1, charRegistry, battle.round, battle.logs);
      }
    }

    battle.logs.push(
      makeBattleLog(
        battle.round,
        `${enemy.name} 发动${useSkill ? '重击技' : '普攻'}，打击我方前排。`,
        'danger'
      )
    );
  }

  // 2. Backline automatic TP gain: STRICTLY +1 TP/round (NO frontline linked gain)
  const backlineGain = config.combat_rules.tp.backline_auto_gain_per_round;
  for (const u of battle.units) {
    if (u.alive && u.row === 'back') {
      u.tp = Math.min(u.maxTp, u.tp + backlineGain);
    }
  }

  // 3. Yacht Elena guardrail: backline round-end cleanses, heals & +1 TP ONLY the single lowest-HP frontliner
  const yachtElena = battle.units.find((u) => u.alive && u.row === 'back' && u.charId === 'sp_elena_yacht');
  if (yachtElena) {
    const aliveFront = battle.units.filter((u) => u.alive && u.row === 'front');
    const pool = aliveFront.length > 0 ? aliveFront : battle.units.filter((u) => u.alive && u.charId !== yachtElena.charId);
    if (pool.length > 0) {
      const lowest = [...pool].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      lowest.burnStacks = 0;
      lowest.poisonStacks = 0;
      lowest.debuffs = [];
      const frostHealMod = battle.activeDistortions.includes('hypothermia_ash_snow')
        ? config.global_distortions.hypothermia_ash_snow.player_heal_mod
        : 0;
      const heal = Math.round(lowest.maxHp * 0.14 * Math.max(0.1, 1 + profile.stats.healPowerPct + frostHealMod));
      lowest.hp = Math.min(lowest.maxHp, lowest.hp + heal);
      lowest.tp = Math.min(lowest.maxTp, lowest.tp + 1);
      battle.logs.push(
        makeBattleLog(
          battle.round,
          `【游艇埃琳娜护栏】后排回合末仅为血量最低的 ${lowest.name}（1名）净化、回复 ${heal} HP 并 +1 TP。`,
          'guardrail'
        )
      );
    }
  }

  // 4. Initial Curse: blood_core_leak (4% current HP loss, non-lethal min 1 HP)
  if (battle.activeCurses.includes('blood_core_leak')) {
    const minHp = config.initial_curses.blood_core_leak.non_lethal_min_hp;
    for (const u of battle.units) {
      if (!u.alive) continue;
      const loss = Math.max(1, Math.round(u.hp * 0.04));
      u.hp = Math.max(minHp, u.hp - loss);
    }
    battle.logs.push(
      makeBattleLog(battle.round, `【初始诅咒 · 血核渗漏】全员流失 4% 当前生命（非致死，最低保留 ${minHp} HP）。`, 'danger')
    );
  }

  // 5. Global Distortion: hypothermia_ash_snow (4% MaxHP true dmg, halved to 2% with body warmth, exempt from lens)
  if (battle.activeDistortions.includes('hypothermia_ash_snow')) {
    const frostCfg = config.global_distortions.hypothermia_ash_snow;
    for (const u of battle.units) {
      if (!u.alive) continue;
      const warmthMult = u.usedActiveOrBreakThisRound ? frostCfg.body_warmth_frost_dmg_mult : 1.0;
      const rawFrost = u.maxHp * frostCfg.round_end_all_units_true_dmg_max_hp_pct * warmthMult;
      const dmg = applyTrueDamageLens(rawFrost, 'environment_max_hp_pct', profile.hasTrueDmgLens, config);
      applyDamageToAlly(u, dmg, {
        isTrueDamage: true,
        hasSinAbyss15: sinTier >= 15,
        hasCurses: battle.activeCurses.length > 0,
        round: battle.round,
        logs: battle.logs,
      });
    }
    for (const e of battle.enemies) {
      if (e.hp <= 0) continue;
      const rawFrost = e.maxHp * frostCfg.round_end_all_units_true_dmg_max_hp_pct;
      const dmg = applyTrueDamageLens(rawFrost, 'environment_max_hp_pct', profile.hasTrueDmgLens, config);
      applyDamageWithBossLock(e, dmg);
    }
    battle.logs.push(
      makeBattleLog(battle.round, `【畸变 · 失温灰雪】回合末寒霜侵蚀（体温维持单位减半至 2%，免疫透镜放大）。`, 'danger')
    );
  }

  // 6. DoTs (Burn & Poison) — MaxHP% DoTs exempt from lens!
  const burnMod = battle.activeDistortions.includes('scorched_echo')
    ? 1 + config.global_distortions.scorched_echo.burn_dmg_mod
    : 1;
  for (const e of battle.enemies) {
    if (e.hp <= 0) continue;
    if (e.burnStacks > 0) {
      const burnDmg = applyTrueDamageLens(e.maxHp * 0.015 * e.burnStacks * burnMod, 'dot_max_hp_pct', profile.hasTrueDmgLens, config);
      applyDamageWithBossLock(e, burnDmg);
      e.burnStacks = Math.max(0, e.burnStacks - 1);
    }
    if (e.poisonStacks > 0) {
      const poisonDmg = applyTrueDamageLens(e.maxHp * 0.012 * e.poisonStacks, 'dot_max_hp_pct', profile.hasTrueDmgLens, config);
      applyDamageWithBossLock(e, poisonDmg);
      e.poisonStacks = Math.max(0, e.poisonStacks - 1);
    }
    if (e.timestopImmunityRounds > 0) {
      e.timestopImmunityRounds -= 1;
    }
    e.debuffs = e.debuffs
      .map((d) => ({ ...d, turns: d.turns - 1 }))
      .filter((d) => d.turns > 0);
  }

  // 7. Reset per-round trackers & tick ambush DR
  battle.round += 1;
  battle.columnSwapsUsedThisRound = [0, 0, 0];
  battle.distinctColumnsSwappedThisRound = [];
  battle.resonanceTriggeredThisRound = false;
  for (const u of battle.units) {
    u.usedActiveOrBreakThisRound = false;
    u.passiveTpTriggersThisRound = 0;
    if (u.ambushDrRounds > 0) {
      u.ambushDrRounds -= 1;
      if (u.ambushDrRounds === 0) u.ambushDrPct = 0;
    }
  }

  if (battle.enemies.every((e) => e.hp <= 0)) {
    battle.phase = 'victory';
  } else if (battle.units.every((u) => !u.alive)) {
    battle.phase = 'defeat';
  }

  return { ...run, battle };
}

/**
 * Resolve post-battle rewards:
 * - Carry HP (100%) + apply post-battle heal (12%/8% missing HP on mob/elite; 35%/25% max HP on boss)
 * - Carry TP (50%, floor 2)
 * - Award floor coins from `floors_t0_baseline`
 * - Roll 4-choose-1 relic choices (consuming guaranteed main-path slot on elite/boss)
 */
export function resolveBattleVictory(
  run: RoguelikeRunState,
  relicRegistry: RoguelikeRelicRegistry = roguelikeRelicRegistry,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG,
  rng: () => number = Math.random
): RoguelikeRunState {
  if (!run.battle) return run;
  const floorCfg = getFloorBaselineConfig(run.floor, config);
  const nodeType = run.battle.nodeType;
  const isBoss = nodeType === 'boss';

  const coinReward =
    nodeType === 'boss'
      ? floorCfg.coin_boss
      : nodeType === 'elite'
      ? floorCfg.coin_elite
      : floorCfg.coin_mob;

  const nextParty = run.partyState.map((ps) => {
    const unit = run.battle!.units.find((u) => u.charId === ps.charId);
    if (!unit) return ps;
    const healedHp = calculatePostBattleHeal({
      currentHp: unit.alive ? unit.hp : 1,
      maxHp: unit.maxHp,
      suppressionTier: run.suppressionTier,
      isBossClear: isBoss,
      config,
    });
    const carriedTp = calculatePostBattleCarryTp(unit.tp, config);
    return {
      ...ps,
      hp: healedHp,
      maxHp: unit.maxHp,
      tp: carriedTp,
    };
  });

  const { choices, consumedGuaranteedSlot } = rollRelicChoices({
    ownedRelicIds: run.relicIds,
    mainArchetypeId: run.mainArchetypeId,
    bannedArchetypeIds: run.bannedArchetypeIds,
    source: nodeType,
    guaranteedMainSlotsRemaining: run.guaranteedMainPathSlotsRemaining,
    relicRegistry,
    config,
    rng,
  });

  const updatedNodes = run.floorNodes.map((n, idx) =>
    idx === run.nodeIndex ? { ...n, cleared: true } : n
  );

  return {
    ...run,
    phase: 'reward',
    coins: run.coins + coinReward,
    partyState: nextParty,
    floorNodes: updatedNodes,
    guaranteedMainPathSlotsRemaining: Math.max(
      0,
      run.guaranteedMainPathSlotsRemaining - (consumedGuaranteedSlot ? 1 : 0)
    ),
    pendingRewardChoices: choices,
    pendingRewardSource: nodeType,
    battle: null,
  };
}

/**
 * Pick 1 relic from the 4-choose-1 reward screen (or skip) and advance floor/run progression.
 */
export function claimRewardRelicAndAdvance(
  run: RoguelikeRunState,
  chosenRelicId: string | null,
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG,
  rng: () => number = Math.random
): { run: RoguelikeRunState; runCompleted: boolean } {
  const nextRelics =
    chosenRelicId && !run.relicIds.includes(chosenRelicId)
      ? [...run.relicIds, chosenRelicId]
      : run.relicIds;

  const wasBoss = run.pendingRewardSource === 'boss';
  const totalFloors = config.floors_t0_baseline.length;

  if (wasBoss && run.floor >= totalFloors) {
    return {
      run: {
        ...run,
        relicIds: nextRelics,
        pendingRewardChoices: [],
        pendingRewardSource: null,
        outcome: 'victory',
      },
      runCompleted: true,
    };
  }

  if (wasBoss) {
    const nextFloor = run.floor + 1;
    return {
      run: {
        ...run,
        phase: 'floor_map',
        floor: nextFloor,
        nodeIndex: 0,
        floorNodes: buildFloorNodes(nextFloor, config),
        floorDistortions: rollFloorDistortions(nextFloor, run.suppressionTier, config, rng),
        relicIds: nextRelics,
        pendingRewardChoices: [],
        pendingRewardSource: null,
      },
      runCompleted: false,
    };
  }

  return {
    run: {
      ...run,
      phase: 'floor_map',
      nodeIndex: Math.min(run.floorNodes.length - 1, run.nodeIndex + 1),
      relicIds: nextRelics,
      pendingRewardChoices: [],
      pendingRewardSource: null,
    },
    runCompleted: false,
  };
}

export function isPocketWatchAllowedOnFloor(
  floor: number,
  curses: InitialCurseId[],
  config: RoguelikeBalanceConfigV212 = ROGUELIKE_BALANCE_CONFIG
): boolean {
  if (!curses.includes('rift_lockdown')) return true;
  return !config.initial_curses.rift_lockdown.disable_pocket_watch_floors.includes(floor);
}
