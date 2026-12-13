import prologueRaw from '../data/crimson_scar_prologue_v4_galgame.json';
import ch1Raw from '../data/crimson_scar_ch1_v5_galgame.json';
import ch2Raw from '../data/crimson_scar_ch2_v1.json';
import { EXPEDITION_RAW_BATTLES } from './expeditionCompiler';
import {
  ACCESSORY_CATALOG,
  CONSUMABLE_CATALOG,
  FRONTLINE_HEROES,
  SUPPORT_CARD_CATALOG,
  WEAPON_CATALOG,
  applyExpGain,
} from '../data/gameCatalog';
import type {
  ActionOrderEntry,
  BattleEncounterDef,
  BattleEnemySpec,
  BattleLogEntry,
  BattleState,
  BattleTutorialStep,
  BattleUnitState,
  BreakAttr,
  CutinEvent,
  RunState,
  UnitSkillDef,
} from '../types/game';

let logSeq = 1;
function makeLog(text: string, tone: BattleLogEntry['tone'] = 'info'): BattleLogEntry {
  return { id: `log_${logSeq++}`, text, tone };
}

export const DEFAULT_BATTLE_TUTORIAL_STEPS: BattleTutorialStep[] = [
  {
    step: 1,
    title: '行动序与弱点削盾（BREAK）',
    text: '顶部为按速度（SPD）排列的行动条。敌人血条下方标有【护盾格】与【弱点图标】；用对应属性攻击可削减护盾，护盾归零触发【BREAK 破盾】：敌人本回合眩晕且承受 1.65× 破防伤害！',
  },
  {
    step: 2,
    title: 'TP 循环与奥义处决',
    text: '普攻可回复 +1 TP（命中弱点额外 +1 TP）；攒够 2 TP 可施放破盾战技，攒够 3 TP 即可在破盾期释放奥义打出高额爆发处决。',
  },
  {
    step: 3,
    title: '实战试手（本场暂未解锁后排支援位）',
    text: '本场教学战暂未解锁后排支援位。先用普攻试探弱点积攒 TP，或直接切入破盾连斩将敌方击溃！',
  },
];

function normalizeWeaknessAttr(raw: string): BreakAttr {
  const k = (raw || '').toLowerCase();
  if (k === 'slash' || k === 'pierce' || k === 'magitech' || k === 'mental' || k === 'support') {
    return k;
  }
  if (k === 'fire' || k === 'magic' || k === 'ice' || k === 'thunder') {
    return 'magitech';
  }
  return 'slash';
}

function normalizeEnemySpec(e: any, recommendedLv = 1): BattleEnemySpec {
  const isFinalBoss = e.role === 'final_boss' || e.role === 'chapter_boss' || e.role === 'boss';
  const isMidBoss = e.role === 'mid_boss';
  const isElite = e.role === 'elite' || e.role === 'elite_boss';

  const archetype: BattleEnemySpec['archetype'] =
    e.archetype || (isFinalBoss || isMidBoss ? 'boss' : isElite ? 'elite' : 'normal');

  let chargeSkill: BattleEnemySpec['chargeSkill'];
  if (e.chargeSkill && typeof e.chargeSkill === 'object') {
    chargeSkill = {
      interval: e.chargeSkill.interval || 2,
      name: e.chargeSkill.name || '蓄力重击',
      target: e.chargeSkill.target || 'all',
    };
  } else if (typeof e.chargeSkill === 'string') {
    chargeSkill = {
      interval: 2,
      name: e.chargeSkill.split('（')[0].trim(),
      target: e.id === 'boss_jager' ? 'single' : 'all',
      desc: e.chargeSkill,
    };
  } else if (typeof e.mechanic === 'string' && (isFinalBoss || isMidBoss)) {
    const bracketTitle = e.mechanic.match(/【([^】]+)】/);
    chargeSkill = {
      interval: isFinalBoss ? 3 : 2,
      name: bracketTitle ? bracketTitle[1] : isFinalBoss ? '领主重击' : '狂怒猛攻',
      target: isFinalBoss ? 'all' : 'single',
      desc: e.mechanic,
    };
  }

  const lvScale = Math.max(0, recommendedLv - 1);
  const defaultAtk = Math.round(
    (isFinalBoss ? 38 : isMidBoss ? 33 : isElite ? 28 : 22) + lvScale * (isFinalBoss ? 2.8 : isMidBoss ? 2.4 : 1.9)
  );
  const defaultDef = Math.round(
    (isFinalBoss ? 22 : isMidBoss ? 18 : isElite ? 16 : 12) + lvScale * 1.4
  );
  const defaultSpd = Math.round(
    (isFinalBoss ? 17 : isMidBoss ? 16 : isElite ? 14 : 13) + Math.floor(lvScale * 0.25)
  );

  const normalizedWeaknesses = Array.isArray(e.weaknesses) && e.weaknesses.length > 0
    ? [...new Set(e.weaknesses.map((w: string) => normalizeWeaknessAttr(w)))] as BreakAttr[]
    : (['slash'] as BreakAttr[]);

  const normalizedResistances = Array.isArray(e.resistances)
    ? e.resistances.map((r: string) => {
        if (r.startsWith('slash')) return 'slash';
        if (r.startsWith('pierce')) return 'pierce';
        if (r.startsWith('magic') || r.startsWith('fire')) return 'magitech';
        if (r.startsWith('mental')) return 'mental';
        return r;
      })
    : [];

  return {
    id: e.id,
    name: e.name,
    archetype,
    hp: e.hp || 100,
    atk: e.atk || defaultAtk,
    def: e.def || defaultDef,
    spd: e.spd || defaultSpd,
    shield: e.shield ?? 2,
    shieldMaxEscalation: e.shieldMaxEscalation ?? (archetype === 'boss' || archetype === 'elite' ? 2 : 0),
    weaknesses: normalizedWeaknesses,
    resistances: normalizedResistances,
    chargeSkill,
    onDeathTrigger: e.onDeathTrigger,
    ngPlusFlashHuman: Boolean(e.ngPlusFlashHuman),
    ngPlusGlitchTitle: e.ngPlusGlitchTitle,
    branch4ADebuff: e.branch4ADebuff,
    tutorialTrigger: e.tutorialTrigger,
    phase2TriggerHpPct: typeof e.phase2TriggerHpPct === 'number' ? e.phase2TriggerHpPct : undefined,
    mechanic: e.mechanic,
    trait: e.trait,
  };
}

function normalizeEncounter(id: string, raw: any): BattleEncounterDef {
  const recommendedLv = typeof raw.recommendedLv === 'number' ? raw.recommendedLv : 1;
  const rawWaves: any[][] = Array.isArray(raw.waves) && raw.waves.length > 0
    ? raw.waves
    : [raw.enemies || []];
  const waves: BattleEnemySpec[][] = rawWaves.map((w) =>
    (w || []).map((e: any) => normalizeEnemySpec(e, recommendedLv))
  );
  const enemies: BattleEnemySpec[] = waves[0] || [];

  const isTutorial = Boolean(raw.isTutorial) || id === 'BATTLE_PROLOGUE_01';
  const tutorialSteps: BattleTutorialStep[] | undefined = isTutorial
    ? Array.isArray(raw.tutorialSteps) && raw.tutorialSteps.length > 0
      ? raw.tutorialSteps.map((s: any, idx: number) => ({
          step: typeof s.step === 'number' ? s.step : idx + 1,
          title: s.title || DEFAULT_BATTLE_TUTORIAL_STEPS[idx]?.title || `战斗提示 ${idx + 1}`,
          text: s.text || DEFAULT_BATTLE_TUTORIAL_STEPS[idx]?.text || '',
        }))
      : DEFAULT_BATTLE_TUTORIAL_STEPS
    : undefined;

  const isExpedition = Boolean(raw.expeditionId);
  const defaultSilver = isExpedition
    ? raw.stageType === 'final_boss'
      ? 0
      : raw.stageType === 'mid_boss'
      ? 75
      : raw.stageType === 'elite_dual_wave' || raw.stageType === 'elite'
      ? 55
      : 35
    : 50;

  return {
    id,
    name: raw.name || id,
    bg: raw.bg || (id.includes('CH02_JAGER') ? 'BG-14_riverside_snow_night.webp' : id.includes('CH02_VICTOR') ? 'BG-15_north_warehouse_snow.webp' : 'BG-06_blackmarket_alley.webp'),
    particlePreset: raw.particlePreset || (id.includes('CH02') ? 'WINTER_SNOW' : isExpedition ? 'THRONE_BURNING' : 'BLACKMARKET_DUSK'),
    bgm: raw.bgm,
    forcedParty: raw.forcedParty || raw.partyFrontline,
    supportLocked: Boolean(raw.supportLocked),
    allowRetreat: Boolean(raw.allowRetreat),
    isTutorial,
    tutorialSteps,
    expReward: raw.expReward ?? raw.fixedExpPool ?? 180,
    silverReward: raw.silverReward ?? raw.baseSilver ?? defaultSilver,
    felisDoubleCapBonus: raw.felisDoubleCapBonus ?? raw.felisSilverBonusCap ?? 150,
    specialSetup:
      raw.specialSetup ||
      (waves.length > 1
        ? `连续双波遭遇战（共 ${waves.length} 波敌军）：击溃首波后立即迎战增援！`
        : enemies.find((e) => e.mechanic)?.mechanic),
    enemies,
    waves,
    stageType: raw.stageType,
    expeditionId: raw.expeditionId,
  };
}

export const BATTLE_ENCOUNTERS: Record<string, BattleEncounterDef> = {
  ...Object.fromEntries(
    Object.entries(prologueRaw.battles || {}).map(([k, v]) => [k, normalizeEncounter(k, v)])
  ),
  ...Object.fromEntries(
    Object.entries(ch1Raw.battles || {}).map(([k, v]) => [k, normalizeEncounter(k, v)])
  ),
  ...Object.fromEntries(
    Object.entries(ch2Raw.battles || {}).map(([k, v]) => [k, normalizeEncounter(k, v)])
  ),
  ...Object.fromEntries(
    Object.entries(EXPEDITION_RAW_BATTLES || {}).map(([k, v]) => [k, normalizeEncounter(k, v)])
  ),
};

export function getBattleEncounter(battleId: string): BattleEncounterDef {
  return BATTLE_ENCOUNTERS[battleId] || BATTLE_ENCOUNTERS.BATTLE_PROLOGUE_01;
}

/**
 * Compute frontline ally combat stats from Level + Signature Weapon (Lv1–5) + Accessory + Permanent Party Growth.
 */
export function computeHeroCombatStats(heroId: string, run: RunState) {
  const def = FRONTLINE_HEROES[heroId] || FRONTLINE_HEROES.reven;
  const lv = Math.max(1, run.progression.level);
  const loadout = run.equipment[heroId];
  const weapon = loadout ? WEAPON_CATALOG[loadout.weaponId] : undefined;
  const weaponLv = loadout?.weaponLevel || 1;
  const acc = loadout?.accessoryId ? ACCESSORY_CATALOG[loadout.accessoryId] : undefined;
  const growth = run.permanentPartyGrowth || {};

  const maxHp = Math.round(def.baseHp + (lv - 1) * def.hpPerLv + (acc?.hpBonus || 0) + (growth.hp || 0));
  const atk = Math.round(
    def.baseAtk +
      (lv - 1) * def.atkPerLv +
      (weapon ? weapon.baseAtk + (weaponLv - 1) * weapon.atkPerLevel : 0) +
      (acc?.atkBonus || 0) +
      (growth.atk || 0)
  );
  const defStat = Math.round(
    def.baseDef +
      (lv - 1) * def.defPerLv +
      (weapon?.bonusDefPerLevel ? (weaponLv - 1) * weapon.bonusDefPerLevel : 0) +
      (acc?.defBonus || 0) +
      (growth.def || 0)
  );
  const spd = Math.round(def.baseSpd + (weapon?.bonusSpd || 0) + (acc?.spdBonus || 0) + (growth.spd || 0));
  const critRate = 0.1 + (acc?.critBonus || 0);

  return { maxHp, atk, def: defStat, spd, critRate, defInfo: def };
}

/**
 * Exact JSON damage formula:
 * round(ATK*(1+AtkMod)*SkillMult*(120/(120+max(0,DEF*(1+DefMod))))*BreakMult*ResistMult*CritMult*Rand(0.95,1.05))
 */
export function calculateDamage(params: {
  atk: number;
  atkMod: number;
  skillMult: number;
  def: number;
  defMod: number;
  ignoreDefRatio?: number;
  isShielded: boolean;
  isBroken: boolean;
  resistState: 'weak' | 'neutral' | 'resist';
  isCrit?: boolean;
  critBonusMult?: number;
  bountyMarked?: boolean;
  guarding?: boolean;
  randFactor?: number; // injectable for deterministic unit tests (default random 0.95..1.05)
}): number {
  const effectiveDef = Math.max(0, params.def * (1 + params.defMod) * (1 - (params.ignoreDefRatio || 0)));
  const defMitigation = 120 / (120 + effectiveDef);
  const breakMult = params.isBroken ? 1.65 : params.isShielded ? 0.5 : 1.0;
  const resistMult = params.resistState === 'weak' ? 1.25 : params.resistState === 'resist' ? 0.65 : 1.0;
  const critMult = params.isCrit ? 1.35 + (params.critBonusMult || 0) : 1.0;
  const bountyMult = params.bountyMarked ? 1.25 : 1.0;
  const guardMult = params.guarding ? 0.5 : 1.0;
  const rand = params.randFactor ?? 0.95 + Math.random() * 0.1;

  const raw =
    params.atk *
    (1 + params.atkMod) *
    params.skillMult *
    defMitigation *
    breakMult *
    resistMult *
    critMult *
    bountyMult *
    guardMult *
    rand;

  return Math.max(1, Math.round(raw));
}

/**
 * Predict the next 8 turns using CT/SPD simulation.
 */
export function calculateActionOrder(
  allies: BattleUnitState[],
  enemies: BattleUnitState[],
  activeUnitId: string,
  slots = 8
): ActionOrderEntry[] {
  const living = [...allies, ...enemies].filter((u) => u.hp > 0);
  if (living.length === 0) return [];

  const sim = living.map((u) => ({
    id: u.id,
    name: u.name,
    side: u.side,
    spd: Math.max(5, u.spd),
    ct: u.ct,
  }));

  const result: ActionOrderEntry[] = [];
  const active = living.find((u) => u.id === activeUnitId);
  if (active) {
    result.push({
      unitId: active.id,
      name: active.name,
      side: active.side,
      isCurrent: true,
      ticksAway: 0,
    });
    const simActive = sim.find((s) => s.id === active.id);
    if (simActive) simActive.ct = 0;
  }

  let totalTicks = 0;
  let guard = 0;
  while (result.length < slots && guard < 40) {
    guard++;
    // Find minimum ticks needed for any unit to reach CT >= 100
    let minTicks = Infinity;
    for (const s of sim) {
      const rem = Math.max(0, 100 - s.ct);
      const t = rem / s.spd;
      if (t < minTicks) minTicks = t;
    }
    totalTicks += minTicks;
    for (const s of sim) {
      s.ct += s.spd * minTicks;
    }
    // Sort highest CT first (tie-break ally over enemy, higher spd first)
    sim.sort((a, b) => {
      if (Math.abs(b.ct - a.ct) > 0.001) return b.ct - a.ct;
      if (a.side !== b.side) return a.side === 'ally' ? -1 : 1;
      return b.spd - a.spd;
    });
    const next = sim[0];
    next.ct -= 100;
    result.push({
      unitId: next.id,
      name: next.name,
      side: next.side,
      isCurrent: false,
      ticksAway: Math.round(totalTicks * 10) / 10,
    });
  }

  return result;
}

/**
 * Advance CT gauge until the next living unit reaches >= 100 CT.
 */
function advanceToNextTurn(
  allies: BattleUnitState[],
  enemies: BattleUnitState[]
): { nextUnit: BattleUnitState | null; roundIncrement: boolean } {
  const living = [...allies, ...enemies].filter((u) => u.hp > 0);
  if (living.length === 0) return { nextUnit: null, roundIncrement: false };

  let minTicks = Infinity;
  for (const u of living) {
    const rem = Math.max(0, 100 - u.ct);
    const t = rem / Math.max(5, u.spd);
    if (t < minTicks) minTicks = t;
  }
  for (const u of living) {
    u.ct += Math.max(5, u.spd) * minTicks;
  }
  living.sort((a, b) => {
    if (Math.abs(b.ct - a.ct) > 0.001) return b.ct - a.ct;
    if (a.side !== b.side) return a.side === 'ally' ? -1 : 1;
    return b.spd - a.spd;
  });
  const winner = living[0];
  winner.ct = Math.max(0, winner.ct - 100);
  return { nextUnit: winner, roundIncrement: winner.side === 'ally' && winner.id === allies.find((a) => a.hp > 0)?.id };
}

function instantiateEnemyUnits(specs: BattleEnemySpec[], branch4ADebuff: boolean): BattleUnitState[] {
  return specs.map((e) => {
    const isGuardDebuffed = branch4ADebuff && Boolean(e.branch4ADebuff);
    const startShield = isGuardDebuffed ? Math.max(1, Math.floor(e.shield / 2)) : e.shield;
    return {
      id: e.id,
      name: e.name,
      moniker: e.archetype === 'boss' ? '强敌首领' : e.archetype === 'elite' ? '精英强敌' : '敌方单位',
      side: 'enemy',
      archetype: e.archetype,
      hp: e.hp,
      maxHp: e.hp,
      atk: e.atk,
      def: e.def,
      spd: e.spd,
      ct: Math.min(88, e.spd * 2.2),
      tp: 0,
      maxTp: 0,
      shield: startShield,
      maxShield: startShield,
      baseMaxShield: startShield,
      shieldEscalationCount: 0,
      shieldMaxEscalation: e.shieldMaxEscalation ?? 0,
      broken: startShield <= 0,
      weaknesses: [...e.weaknesses],
      resistances: [...(e.resistances || [])],
      atkMod: isGuardDebuffed ? -0.2 : 0,
      defMod: 0,
      guarding: false,
      taunting: false,
      bountyMarked: false,
      bleedTurns: 0,
      chargeCounter: 0,
      isCharging: false,
      chargeSkill: e.chargeSkill,
      onDeathTrigger: e.onDeathTrigger,
      ngPlusFlashHuman: e.ngPlusFlashHuman,
      ngPlusGlitchTitle: e.ngPlusGlitchTitle,
      phase2TriggerHpPct: e.phase2TriggerHpPct,
      phase2Activated: false,
      mechanic: e.mechanic,
      trait: e.trait,
      turnCount: 0,
    };
  });
}

export interface CreateBattleOptions {
  activeCampBuffs?: string[];
  carryOverHp?: Record<string, number>;
  carryOverTp?: Record<string, number>;
}

export function createBattleState(
  battleId: string,
  run: RunState,
  options?: CreateBattleOptions
): BattleState {
  const encounter = getBattleEncounter(battleId);
  const partyIds = (encounter.forcedParty?.length ? encounter.forcedParty : run.party.frontline).slice(0, 3);
  const activeCampBuffs = [...new Set(options?.activeCampBuffs || [])];

  const allies: BattleUnitState[] = partyIds.map((id) => {
    const stats = computeHeroCombatStats(id, run);
    const isKarenJagerBuff = battleId === 'BATTLE_CH02_JAGER' && id === 'karen';
    const carryHp = options?.carryOverHp?.[id];
    const carryTp = options?.carryOverTp?.[id];
    const startHp =
      typeof carryHp === 'number' && carryHp > 0 ? Math.min(stats.maxHp, Math.max(1, carryHp)) : stats.maxHp;
    const startTp = typeof carryTp === 'number' ? Math.min(5, Math.max(1, carryTp)) : 1;

    return {
      id,
      name: stats.defInfo.name,
      moniker: stats.defInfo.moniker,
      side: 'ally',
      hp: startHp,
      maxHp: stats.maxHp,
      atk: stats.atk,
      def: stats.def,
      spd: stats.spd,
      ct: Math.min(95, stats.spd * 2.5),
      tp: startTp, // combatRules.tpSystem.startTp = 1
      maxTp: 5,
      shield: 0,
      maxShield: 0,
      baseMaxShield: 0,
      shieldEscalationCount: 0,
      shieldMaxEscalation: 0,
      broken: false,
      weaknesses: [],
      resistances: [],
      atkMod: isKarenJagerBuff ? 0.15 : 0,
      defMod: isKarenJagerBuff ? -0.1 : 0,
      guarding: false,
      taunting: false,
      bountyMarked: false,
      bleedTurns: 0,
      chargeCounter: 0,
      isCharging: false,
      turnCount: 0,
    };
  });

  const branch4ADebuff = Boolean(run.flags.ch2_branch4a_guard_debuff);
  const waves = encounter.waves && encounter.waves.length > 0 ? encounter.waves : [encounter.enemies];
  const enemies: BattleUnitState[] = instantiateEnemyUnits(waves[0] || [], branch4ADebuff);

  let activeSupportIds = [...new Set(run.party.support.filter((sid) => Boolean(SUPPORT_CARD_CATALOG[sid])))];
  if (activeSupportIds.length > 3) {
    if (battleId === 'BATTLE_CH02_VICTOR' && activeSupportIds.includes('aurelia')) {
      const preferred = ['milia', 'felis', 'aurelia'].filter((id) => activeSupportIds.includes(id));
      const fill = activeSupportIds.filter((id) => !preferred.includes(id));
      activeSupportIds = [...preferred, ...fill].slice(0, 3);
    } else {
      activeSupportIds = activeSupportIds.slice(0, 3);
    }
  }

  const supportCards = encounter.supportLocked
    ? []
    : activeSupportIds.map((sid) => ({ cardId: sid, remainingCd: 0 }));

  const firstAlly = allies[0];
  if (firstAlly) firstAlly.ct = 0;

  const logs: BattleLogEntry[] = [
    makeLog(`遭遇战开始：【${encounter.name}】！`, 'system'),
  ];
  if (encounter.specialSetup) {
    logs.push(makeLog(`特殊战况：${encounter.specialSetup}`, 'warning'));
  }
  if (activeCampBuffs.length > 0) {
    const buffNames = activeCampBuffs.map((b) =>
      b === 'buff_break_plus1' ? '破盾压制' : b === 'buff_crit_15' ? '锋刃蓄势' : b === 'buff_regen_12' ? '战地炊烟' : b
    );
    logs.push(makeLog(`战地营地增益生效：【${buffNames.join(' / ')}】`, 'ally'));
  }
  if (branch4ADebuff && battleId === 'BATTLE_CH02_VICTOR') {
    logs.push(makeLog('战前瓦解生效：副团长亲信护卫士气受挫，初始护盾减半且攻击 -20%！', 'ally'));
  }

  return {
    encounter,
    phase: 'player_turn',
    round: 1,
    activeUnitId: firstAlly?.id || 'reven',
    allies,
    enemies,
    supportCards,
    supportUsedThisTurn: false,
    itemsUsedCount: 0,
    maxItemsPerBattle: 3,
    itemsConsumedThisBattle: {},
    battleInventorySnapshot: { ...run.inventory },
    turnOrderPreview: calculateActionOrder(allies, enemies, firstAlly?.id || 'reven', 8),
    logs,
    lastCutin: null,
    result: null,
    currentWaveIndex: 0,
    totalWaves: waves.length,
    waves,
    activeCampBuffs,
  };
}

export function getUnitAvailableSkills(unitId: string, run: RunState): UnitSkillDef[] {
  const def = FRONTLINE_HEROES[unitId];
  if (!def) return [];
  const mod = run.skillModules[unitId] || 'A';
  return def.skills.filter((s) => s.module === 'BASE' || s.module === mod);
}

function checkResistState(enemy: BattleUnitState, attr: BreakAttr, round: number): 'weak' | 'neutral' | 'resist' {
  if (enemy.weaknesses.includes(attr)) return 'weak';
  if (enemy.resistances.includes(attr)) return 'resist';
  if (attr === 'slash' && round === 1 && enemy.resistances.includes('slash_turn1')) return 'resist';
  return 'neutral';
}

function applyShieldBreak(
  enemy: BattleUnitState,
  amount: number,
  logs: BattleLogEntry[],
  isWeakOrForced: boolean
): boolean {
  if (enemy.broken || enemy.shield <= 0 || amount <= 0 || !isWeakOrForced) return false;
  enemy.shield = Math.max(0, enemy.shield - amount);
  if (enemy.shield === 0) {
    enemy.broken = true;
    const cancelledCharge = enemy.isCharging;
    enemy.isCharging = false;
    enemy.chargeCounter = 0;
    logs.push(
      makeLog(
        cancelledCharge
          ? `BREAK!! 【${enemy.name}】护盾崩碎，红灯蓄力被强行打断！本回合承受 1.65× 破防伤害！`
          : `BREAK!! 【${enemy.name}】护盾崩碎，陷入瘫痪并承受 1.65× 伤害！`,
        'break'
      )
    );
    return true;
  }
  return false;
}

function triggerBarrelChainIfNeeded(deadEnemy: BattleUnitState, allEnemies: BattleUnitState[], logs: BattleLogEntry[]) {
  if (deadEnemy.onDeathTrigger !== 'barrel_chain_break_1') return;
  logs.push(makeLog(`殉爆连锁！【${deadEnemy.name}】背负的火药桶轰然炸裂，波及敌方全体！`, 'break'));
  for (const other of allEnemies) {
    if (other.id === deadEnemy.id || other.hp <= 0) continue;
    other.hp = Math.max(1, other.hp - 45);
    applyShieldBreak(other, 1, logs, true);
  }
}

function finalizeIfEnded(state: BattleState, run: RunState): BattleState {
  const allEnemiesDead = state.enemies.every((e) => e.hp <= 0);
  const allAlliesDead = state.allies.every((a) => a.hp <= 0);

  if (allEnemiesDead) {
    // Multi-wave progression: spawn next wave instead of ending battle!
    if (state.currentWaveIndex + 1 < state.totalWaves && state.waves[state.currentWaveIndex + 1]) {
      const nextWaveIdx = state.currentWaveIndex + 1;
      const nextEnemies = instantiateEnemyUnits(state.waves[nextWaveIdx], Boolean(run.flags.ch2_branch4a_guard_debuff));
      state.currentWaveIndex = nextWaveIdx;
      state.enemies = nextEnemies;
      state.supportUsedThisTurn = false;
      state.logs.push(
        makeLog(
          `【第 ${nextWaveIdx + 1}/${state.totalWaves} 波敌军增援抵达战场！】全员重整阵线迎敌！`,
          'warning'
        )
      );
      const firstAliveAlly = state.allies.find((a) => a.hp > 0);
      if (firstAliveAlly) {
        state.activeUnitId = firstAliveAlly.id;
        state.phase = 'player_turn';
      }
      state.turnOrderPreview = calculateActionOrder(state.allies, state.enemies, state.activeUnitId, 8);
      return state;
    }

    const hasFelis = run.party.support.includes('felis') && !state.encounter.supportLocked;
    const silverBase = state.encounter.silverReward;
    const felisBonusSilver = hasFelis ? Math.min(silverBase, state.encounter.felisDoubleCapBonus) : 0;
    const expRes = applyExpGain(run.progression.level, run.progression.exp, state.encounter.expReward);

    state.phase = 'victory';
    state.result = {
      victory: true,
      expGained: state.encounter.expReward,
      silverBase,
      felisBonusSilver,
      totalSilver: silverBase + felisBonusSilver,
      leveledUpFrom: run.progression.level,
      leveledUpTo: expRes.level,
    };
    state.logs.push(
      makeLog(
        `战斗胜利！获得经验 ${state.encounter.expReward}（全队及后排 100% 共享）${
          silverBase + felisBonusSilver > 0
            ? `与银币 ${silverBase + felisBonusSilver} 银币${
                felisBonusSilver > 0 ? `（含菲莉丝翻倍加成 +${felisBonusSilver} 银币）` : ''
              }`
            : ''
        }！`,
        'system'
      )
    );
    return state;
  }

  if (allAlliesDead) {
    state.phase = 'defeat';
    state.result = {
      victory: false,
      expGained: 0,
      silverBase: 0,
      felisBonusSilver: 0,
      totalSilver: 0,
      leveledUpFrom: run.progression.level,
      leveledUpTo: run.progression.level,
      itemsRefundedOnDefeat: { ...state.itemsConsumedThisBattle },
    };
    state.logs.push(makeLog('我方全员陷入昏迷……（零损重开保障：本战消耗道具将全额返还）', 'warning'));
    return state;
  }

  return state;
}

function finishActorTurn(state: BattleState, run: RunState): BattleState {
  const prevWave = state.currentWaveIndex;
  finalizeIfEnded(state, run);
  if (state.phase === 'victory' || state.phase === 'defeat') return state;
  // If a new wave just spawned, immediately hand turn to first alive ally
  if (state.currentWaveIndex !== prevWave) return state;

  const { nextUnit, roundIncrement } = advanceToNextTurn(state.allies, state.enemies);
  if (!nextUnit) return state;

  if (roundIncrement) {
    state.round += 1;
    state.supportUsedThisTurn = false;
    // Tick down support card CDs each full round
    for (const sc of state.supportCards) {
      if (sc.remainingCd > 0) sc.remainingCd -= 1;
    }
    // Camp buff: 战地炊烟 (12% max HP regen at round start)
    if (state.activeCampBuffs.includes('buff_regen_12')) {
      for (const a of state.allies) {
        if (a.hp > 0 && a.hp < a.maxHp) {
          const heal = Math.max(1, Math.round(a.maxHp * 0.12));
          a.hp = Math.min(a.maxHp, a.hp + heal);
        }
      }
      state.logs.push(makeLog('【战地炊烟】回暖生效，全队回复 12% 最大生命值！', 'ally'));
    }
  }

  state.activeUnitId = nextUnit.id;
  state.phase = nextUnit.side === 'ally' ? 'player_turn' : 'enemy_turn';
  // Reset ally guard when their next turn comes around
  if (nextUnit.side === 'ally') {
    nextUnit.guarding = false;
    nextUnit.taunting = false;
  }
  state.turnOrderPreview = calculateActionOrder(state.allies, state.enemies, nextUnit.id, 8);
  return state;
}

function cloneBattleState(state: BattleState): BattleState {
  return {
    ...state,
    allies: state.allies.map((a) => ({ ...a })),
    enemies: state.enemies.map((e) => ({ ...e })),
    supportCards: state.supportCards.map((s) => ({ ...s })),
    itemsConsumedThisBattle: { ...state.itemsConsumedThisBattle },
    battleInventorySnapshot: { ...state.battleInventorySnapshot },
    logs: [...state.logs.slice(-24)],
    lastCutin: null,
    activeCampBuffs: [...state.activeCampBuffs],
  };
}

/**
 * Execute an ally skill action (Basic Attack, Module Skill, Ultimate, or Self Guard).
 */
export function executeAllySkill(
  prev: BattleState,
  run: RunState,
  skill: UnitSkillDef,
  targetId?: string,
  randFactor?: number
): { state: BattleState; triggeredBreak: boolean; totalDamage: number } {
  const state = cloneBattleState(prev);
  const actor = state.allies.find((a) => a.id === state.activeUnitId && a.hp > 0);
  if (!actor || state.phase !== 'player_turn') {
    return { state, triggeredBreak: false, totalDamage: 0 };
  }
  if (actor.tp < skill.tpCost) {
    state.logs.push(makeLog(`${actor.name} 的 TP 不足，无法施放【${skill.name}】！`, 'warning'));
    return { state, triggeredBreak: false, totalDamage: 0 };
  }

  actor.tp = Math.max(0, actor.tp - skill.tpCost);
  actor.turnCount += 1;
  let triggeredBreak = false;
  let totalDamage = 0;

  if (skill.isUltimate) {
    state.lastCutin = {
      id: `cutin_${Date.now()}`,
      actorId: actor.id,
      actorName: actor.name,
      title: skill.name,
      quote:
        actor.id === 'reven'
          ? '「破绽已现——这一剑，斩断伪饰的因果！」'
          : actor.id === 'fidelia'
          ? '「以白银法典之名，寸步不退！」'
          : '「挡路的家伙，全都给我烧成灰吧！」',
      accentColor: actor.id === 'fidelia' ? '#60A5FA' : actor.id === 'karen' ? '#F97316' : '#E11D48',
    };
  }

  // Self defensive / taunt stance
  if (skill.special === 'taunt_guard') {
    actor.guarding = true;
    actor.taunting = true;
    actor.defMod = Math.min(0.6, actor.defMod + 0.35);
    actor.tp = Math.min(actor.maxTp, actor.tp + 1);
    state.logs.push(makeLog(`【${actor.name}】展开【${skill.name}】！伤害减半并吸引敌方火力！`, 'ally'));
    return { state: finishActorTurn(state, run), triggeredBreak: false, totalDamage: 0 };
  }

  const targets =
    skill.target === 'all_enemies'
      ? state.enemies.filter((e) => e.hp > 0)
      : [state.enemies.find((e) => e.id === targetId && e.hp > 0) || state.enemies.find((e) => e.hp > 0)].filter(
          Boolean
        ) as BattleUnitState[];

  let hitAnyWeakness = false;
  const hasBreakBuff = state.activeCampBuffs.includes('buff_break_plus1');
  const hasCritBuff = state.activeCampBuffs.includes('buff_crit_15');
  const actorStats = computeHeroCombatStats(actor.id, run);
  const effectiveCritRate = actorStats.critRate + (hasCritBuff ? 0.15 : 0);

  for (const target of targets) {
    const resistState = checkResistState(target, skill.attr, state.round);
    if (resistState === 'weak') hitAnyWeakness = true;
    const isCrit = randFactor === undefined ? Math.random() < effectiveCritRate : hasCritBuff && randFactor >= 1.04;

    const dmg = calculateDamage({
      atk: actor.atk,
      atkMod: actor.atkMod,
      skillMult: skill.mult,
      def: target.def,
      defMod: target.defMod,
      ignoreDefRatio: skill.special === 'ignore_def_half' ? 0.5 : 0,
      isShielded: target.shield > 0 && !target.broken,
      isBroken: target.broken,
      resistState,
      isCrit,
      critBonusMult: hasCritBuff ? 0.15 : 0,
      bountyMarked: target.bountyMarked,
      randFactor,
    });

    target.hp = Math.max(0, target.hp - dmg);
    totalDamage += dmg;

    const shieldAmount = skill.shieldBreak + (hasBreakBuff && resistState === 'weak' ? 1 : 0);
    const brokeNow = applyShieldBreak(
      target,
      shieldAmount,
      state.logs,
      resistState === 'weak' || skill.attr === 'magitech' || skill.isUltimate === true
    );
    if (brokeNow) triggeredBreak = true;

    if (skill.special === 'armor_crack') {
      target.defMod = Math.max(-0.5, target.defMod - 0.18);
    }
    if (skill.special === 'bleed_strike') {
      target.bleedTurns = Math.max(target.bleedTurns, 2);
    }

    state.logs.push(
      makeLog(
        `【${actor.name}】施放【${skill.name}】命中【${target.name}】，造成 ${dmg} 点伤害${
          isCrit ? '（暴击！）' : ''
        }${
          resistState === 'weak' ? '（WEAK!）' : resistState === 'resist' ? '（抗性减免）' : ''
        }`,
        'ally'
      )
    );

    // Boss Phase 2 Trigger (e.g., Final Boss #4 at 50% HP)
    if (
      target.hp > 0 &&
      target.phase2TriggerHpPct &&
      !target.phase2Activated &&
      (target.hp / target.maxHp) * 100 <= target.phase2TriggerHpPct
    ) {
      target.phase2Activated = true;
      target.atkMod = Math.min(0.6, target.atkMod + 0.2);
      target.defMod = Math.min(0.6, target.defMod + 0.2);
      target.ct = Math.min(95, target.ct + 45);
      state.logs.push(
        makeLog(`【二阶段触发】${target.name} 举起残破战旗开启【背水阵】，攻防 +20% 并加速连动！`, 'warning')
      );
    }

    if (target.hp === 0) {
      state.logs.push(makeLog(`【${target.name}】被击倒！`, 'system'));
      triggerBarrelChainIfNeeded(target, state.enemies, state.logs);
    }
  }

  // Team/Self skill buffs
  if (skill.special === 'team_rally') {
    for (const a of state.allies) {
      if (a.hp > 0) a.atkMod = Math.min(0.6, a.atkMod + 0.18);
    }
    state.logs.push(makeLog('战线鼓舞生效！我方全体攻击力提升！', 'ally'));
  } else if (skill.special === 'self_buff_atk') {
    actor.atkMod = Math.min(0.65, actor.atkMod + 0.25);
  }

  // TP Gain Rules: Basic +1, Weakness Bonus +1 (individual max 5)
  if (skill.tpCost === 0) {
    actor.tp = Math.min(actor.maxTp, actor.tp + 1);
  }
  if (hitAnyWeakness) {
    actor.tp = Math.min(actor.maxTp, actor.tp + 1);
  }

  return { state: finishActorTurn(state, run), triggeredBreak, totalDamage };
}

/**
 * Use a consumable item during player's turn (max 3 per battle, tracked for zero-loss refund).
 */
export function executeBattleItem(
  prev: BattleState,
  run: RunState,
  itemId: string,
  targetId?: string
): { state: BattleState; consumed: boolean; triggeredBreak: boolean } {
  const state = cloneBattleState(prev);
  const item = CONSUMABLE_CATALOG[itemId];
  if (!item || state.phase !== 'player_turn') {
    return { state, consumed: false, triggeredBreak: false };
  }
  if (state.itemsUsedCount >= state.maxItemsPerBattle) {
    state.logs.push(makeLog(`本战道具使用已达上限（${state.maxItemsPerBattle}/${state.maxItemsPerBattle}）！`, 'warning'));
    return { state, consumed: false, triggeredBreak: false };
  }
  const available = (state.battleInventorySnapshot[itemId] || 0) - (state.itemsConsumedThisBattle[itemId] || 0);
  if (available <= 0) {
    state.logs.push(makeLog(`背包中已无【${item.name}】！`, 'warning'));
    return { state, consumed: false, triggeredBreak: false };
  }

  state.itemsUsedCount += 1;
  state.itemsConsumedThisBattle[itemId] = (state.itemsConsumedThisBattle[itemId] || 0) + 1;
  let triggeredBreak = false;

  if (item.target === 'ally' || item.target === 'all_allies') {
    const targets =
      item.target === 'all_allies'
        ? state.allies.filter((a) => a.hp > 0)
        : [state.allies.find((a) => a.id === targetId && a.hp > 0) || state.allies.find((a) => a.hp > 0)].filter(
            Boolean
          ) as BattleUnitState[];

    for (const ally of targets) {
      const heal = Math.round((item.healHp || 0) + (item.healPct ? ally.maxHp * item.healPct : 0));
      if (heal > 0) ally.hp = Math.min(ally.maxHp, ally.hp + heal);
      if (item.tpGain) ally.tp = Math.min(ally.maxTp, ally.tp + item.tpGain);
      if (item.cleanse) ally.bleedTurns = 0;
    }
    state.logs.push(
      makeLog(`使用【${item.name}】（本战 ${state.itemsUsedCount}/${state.maxItemsPerBattle}），稳住了我方阵线！`, 'ally')
    );
  } else {
    const targets =
      item.target === 'all_enemies'
        ? state.enemies.filter((e) => e.hp > 0)
        : [state.enemies.find((e) => e.id === targetId && e.hp > 0) || state.enemies.find((e) => e.hp > 0)].filter(
            Boolean
          ) as BattleUnitState[];

    for (const enemy of targets) {
      if (item.damage) {
        enemy.hp = Math.max(0, enemy.hp - item.damage);
      }
      if (item.shieldDamage) {
        const broke = applyShieldBreak(enemy, item.shieldDamage, state.logs, true);
        if (broke) triggeredBreak = true;
      }
      if (item.atkDebuffPct) {
        enemy.atkMod = Math.max(-0.45, enemy.atkMod - item.atkDebuffPct);
        if (enemy.isCharging && item.id === 'item_smoke_bomb') {
          enemy.isCharging = false;
          state.logs.push(makeLog(`烟雾遮蔽视线，打断了【${enemy.name}】的瞄准蓄力！`, 'break'));
        }
      }
      if (item.defDebuffPct) {
        enemy.defMod = Math.max(-0.6, enemy.defMod - item.defDebuffPct);
      }
      if (enemy.hp === 0) {
        triggerBarrelChainIfNeeded(enemy, state.enemies, state.logs);
      }
    }
    state.logs.push(
      makeLog(`投掷【${item.name}】（本战 ${state.itemsUsedCount}/${state.maxItemsPerBattle}）命中敌阵！`, 'ally')
    );
  }

  return { state: finishActorTurn(state, run), consumed: true, triggeredBreak };
}

/**
 * Trigger a 4-tier independent CD Support Card (instant tactical assist with Cut-in; does not end current ally turn!).
 */
export function executeSupportCard(
  prev: BattleState,
  run: RunState,
  cardId: string,
  targetEnemyId?: string
): { state: BattleState; triggeredBreak: boolean } {
  const state = cloneBattleState(prev);
  if (state.phase !== 'player_turn') return { state, triggeredBreak: false };

  if (state.supportUsedThisTurn) {
    state.logs.push(makeLog('本回合已发动过 1 张后排支援卡，其余支援位已锁定，下一回合自动解锁！', 'warning'));
    return { state, triggeredBreak: false };
  }
  const slot = state.supportCards.find((s) => s.cardId === cardId);
  const def = SUPPORT_CARD_CATALOG[cardId];
  if (!slot || !def || slot.remainingCd > 0) return { state, triggeredBreak: false };

  slot.remainingCd = def.cdTurns;
  state.supportUsedThisTurn = true;
  let triggeredBreak = false;

  state.lastCutin = {
    id: `cutin_sup_${Date.now()}`,
    actorId: def.heroineId,
    actorName: def.name.split('·')[0].trim(),
    title: def.name,
    quote: def.cutinQuote,
    accentColor: '#D4AF37',
  };

  if (def.effectKind === 'heal_single') {
    const lowest = [...state.allies].filter((a) => a.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (lowest) {
      const heal = Math.round(lowest.maxHp * 0.3);
      lowest.hp = Math.min(lowest.maxHp, lowest.hp + heal);
      lowest.tp = Math.min(lowest.maxTp, lowest.tp + 1);
      lowest.bleedTurns = 0;
      state.logs.push(makeLog(`支援发动【${def.name}】：【${lowest.name}】回复 ${heal} HP 并获得 +1 TP！`, 'ally'));
    }
  } else if (def.effectKind === 'herb_aoe_heal') {
    for (const a of state.allies) {
      if (a.hp > 0) {
        a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.35));
        a.bleedTurns = 0;
      }
    }
    state.logs.push(makeLog(`支援发动【${def.name}】：全队回复 35% HP 并清除异常！`, 'ally'));
  } else if (def.effectKind === 'smoke_screen') {
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      e.atkMod = Math.max(-0.45, e.atkMod - 0.25);
      const broke = applyShieldBreak(e, 1, state.logs, true);
      if (broke) triggeredBreak = true;
      if (e.isCharging) {
        e.isCharging = false;
        state.logs.push(makeLog(`【黑市烟雾弹】干扰了【${e.name}】的红灯蓄力！`, 'break'));
      }
    }
    state.logs.push(makeLog(`支援发动【${def.name}】：敌方全体心理削盾 1 格且攻击 -25%！`, 'ally'));
  } else if (def.effectKind === 'bounty_mark') {
    const target = state.enemies.find((e) => e.id === targetEnemyId && e.hp > 0) || state.enemies.find((e) => e.hp > 0);
    if (target) {
      target.bountyMarked = true;
      const broke = applyShieldBreak(target, 1, state.logs, target.weaknesses.includes('mental'));
      if (broke) triggeredBreak = true;
    }
    for (const a of state.allies) {
      if (a.hp > 0) a.atkMod = Math.min(0.6, a.atkMod + 0.15);
    }
    state.logs.push(makeLog(`支援发动【${def.name}】：目标附加【悬赏易伤 +25%】，我方全员攻击 +15%！`, 'ally'));
  } else if (def.effectKind === 'magitech_shock') {
    const target = state.enemies.find((e) => e.id === targetEnemyId && e.hp > 0) || state.enemies.find((e) => e.hp > 0);
    if (target) {
      const shockDmg = 85;
      target.hp = Math.max(0, target.hp - shockDmg);
      const broke = applyShieldBreak(target, 2, state.logs, true);
      if (broke) triggeredBreak = true;
      state.logs.push(makeLog(`支援发动【${def.name}】：无视物防造成 ${shockDmg} 伤害并强力削盾 2 格！`, 'ally'));
      if (target.hp === 0) triggerBarrelChainIfNeeded(target, state.enemies, state.logs);
    }
  } else if (def.effectKind === 'frost_ward') {
    for (const a of state.allies) {
      if (a.hp > 0) {
        a.defMod = Math.min(0.65, a.defMod + 0.3);
        a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.25));
      }
    }
    state.logs.push(makeLog(`支援发动【${def.name}】：全队防御 +30% 并回复 25% HP！`, 'ally'));
  }

  finalizeIfEnded(state, run);
  return { state, triggeredBreak };
}

/**
 * Execute the active enemy's turn (handles Broken recovery with shield escalation,
 * red-light charge telegraphing, and attacks).
 */
export function executeEnemyTurn(prev: BattleState, run: RunState, randFactor?: number): BattleState {
  const state = cloneBattleState(prev);
  const enemy = state.enemies.find((e) => e.id === state.activeUnitId && e.hp > 0);
  if (!enemy || state.phase !== 'enemy_turn') return state;

  // Bleed tick at start of enemy turn
  if (enemy.bleedTurns > 0) {
    const bleedDmg = Math.max(12, Math.round(enemy.maxHp * 0.04));
    enemy.hp = Math.max(0, enemy.hp - bleedDmg);
    enemy.bleedTurns -= 1;
    state.logs.push(makeLog(`【${enemy.name}】受灼伤流血影响，损失 ${bleedDmg} HP！`, 'ally'));
    if (enemy.hp === 0) {
      triggerBarrelChainIfNeeded(enemy, state.enemies, state.logs);
      return finishActorTurn(state, run);
    }
  }

  // If broken: skip turn and wake up with escalated maxShield (+1 up to +shieldMaxEscalation)
  if (enemy.broken) {
    enemy.broken = false;
    if (enemy.shieldEscalationCount < enemy.shieldMaxEscalation) {
      enemy.shieldEscalationCount += 1;
      enemy.maxShield = enemy.baseMaxShield + enemy.shieldEscalationCount;
    }
    enemy.shield = enemy.maxShield;
    state.logs.push(
      makeLog(
        `【${enemy.name}】从破防状态重整架势，护盾恢复至 ${enemy.shield} 格！`,
        'warning'
      )
    );
    return finishActorTurn(state, run);
  }

  enemy.turnCount += 1;
  const livingAllies = state.allies.filter((a) => a.hp > 0);
  if (livingAllies.length === 0) return finalizeIfEnded(state, run);

  const pickTarget = (): BattleUnitState => {
    const taunter = livingAllies.find((a) => a.taunting);
    if (taunter) return taunter;
    return livingAllies[enemy.turnCount % livingAllies.length];
  };

  // Discharging red-light charge skill!
  if (enemy.isCharging && enemy.chargeSkill) {
    enemy.isCharging = false;
    enemy.chargeCounter = 0;
    const targets = enemy.chargeSkill.target === 'all' ? livingAllies : [pickTarget()];
    for (const ally of targets) {
      const dmg = calculateDamage({
        atk: enemy.atk,
        atkMod: enemy.atkMod,
        skillMult: enemy.chargeSkill.target === 'all' ? 1.35 : 1.75,
        def: ally.def,
        defMod: ally.defMod,
        isShielded: false,
        isBroken: false,
        resistState: 'neutral',
        guarding: ally.guarding,
        randFactor,
      });
      ally.hp = Math.max(0, ally.hp - dmg);
    }
    state.logs.push(
      makeLog(
        `警告！【${enemy.name}】释放蓄力大招【${enemy.chargeSkill.name}】重创我方！`,
        'enemy'
      )
    );
    return finishActorTurn(state, run);
  }

  // Enter red-light charging telegraph on interval
  if (enemy.chargeSkill) {
    enemy.chargeCounter += 1;
    if (enemy.chargeCounter >= enemy.chargeSkill.interval) {
      enemy.isCharging = true;
      state.logs.push(
        makeLog(
          `红灯警报！【${enemy.name}】正在蓄力【${enemy.chargeSkill.name}】！请在下回合前击破其护盾打断！`,
          'warning'
        )
      );
      return finishActorTurn(state, run);
    }
  }

  // Standard single-target attack
  const target = pickTarget();
  const dmg = calculateDamage({
    atk: enemy.atk,
    atkMod: enemy.atkMod,
    skillMult: 1.0,
    def: target.def,
    defMod: target.defMod,
    isShielded: false,
    isBroken: false,
    resistState: 'neutral',
    guarding: target.guarding,
    randFactor,
  });
  target.hp = Math.max(0, target.hp - dmg);
  state.logs.push(
    makeLog(`【${enemy.name}】攻击【${target.name}】，造成 ${dmg} 点伤害！`, 'enemy')
  );

  return finishActorTurn(state, run);
}
