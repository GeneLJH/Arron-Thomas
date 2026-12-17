import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ROGUELIKE_BALANCE_CONFIG,
  RoguelikeCharacterRegistry,
  RoguelikeRelicRegistry,
  computeEffectiveMainPathWeight,
  computeMaxBannedPaths,
  computeZeroBanMainPathWeight,
  roguelikeCharacterRegistry,
  roguelikeRelicRegistry,
} from '../config/roguelikeRegistry';
import {
  applyDamageWithBossLock,
  applyTimestopGuardrail,
  applyTrueDamageLens,
  calculateBasicMastery15TrueDamagePerHit,
  calculateBattleStartTp,
  calculateEffectiveUltTpCost,
  calculatePostBattleCarryTp,
  calculatePostBattleHeal,
  calculateRoguelikeActualDamage,
  calculateWeaponQuenchedAtk,
  computeShopPrice,
  computeShopRerollCost,
  createDefaultVaultMeta,
  createFloorBattle,
  createInitialRoguelikeRun,
  depositToAureliaVault,
  endPlayerRound,
  evaluateRelicProfile,
  executeUnitAction,
  getEligibleDistortionsForFloor,
  getFloorBaselineConfig,
  getSuppressionTierConfig,
  isPocketWatchAllowedOnFloor,
  performColumnSwap,
  resolveBattleVictory,
  rollRelicChoices,
  settleRoguelikeRunToPages,
  withdrawFromAureliaVault,
} from './roguelikeEngine';
import type { RoguelikeBalanceConfigV212 } from '../types/roguelike';

// ============================================================
// 1. CORE FORMULAS & GLOBAL GUARDRAILS
// ============================================================

test('V2.1.2 Defense formula aligns strictly with mainline 120 / (120 + EffectiveDEF)', () => {
  assert.equal(ROGUELIKE_BALANCE_CONFIG.schema_version, '2.1.2');
  assert.equal(ROGUELIKE_BALANCE_CONFIG.formulas.def_constant, 120);
  // Base 1000 vs DEF 120 => 1000 * 120 / 240 = 500
  assert.equal(calculateRoguelikeActualDamage(1000, 120), 500);
  // Base 1000 vs DEF 180 => 1000 * 120 / 300 = 400
  assert.equal(calculateRoguelikeActualDamage(1000, 180), 400);
  // Base 1000 vs DEF 0 => 1000
  assert.equal(calculateRoguelikeActualDamage(1000, 0), 1000);
});

test('Weapon quench 1.15x applies ONLY to base_weapon_atk_only and does NOT compound with relic multipliers', () => {
  const unquenched = calculateWeaponQuenchedAtk({
    baseCharAtk: 300,
    baseWeaponAtk: 100,
    weaponQuenched: false,
    relicAtkBonusPct: 2.0, // +200% relic ATK (3x total)
  });
  const quenched = calculateWeaponQuenchedAtk({
    baseCharAtk: 300,
    baseWeaponAtk: 100,
    weaponQuenched: true,
    relicAtkBonusPct: 2.0,
  });

  // Unquenched: (300 + 100) * 3 = 1200
  assert.equal(unquenched, 1200);
  // Quenched: 1200 + 100 * 0.15 = 1215 (NOT 1200 * 1.15 = 1380!)
  assert.equal(quenched, 1215);
  assert.equal(quenched - unquenched, 15);
});

test('Civilization Ember Lens 1.6x amplifies fixed & ratio true dmg, excludes all %MaxHP env/distortion/DoT true dmg', () => {
  assert.equal(applyTrueDamageLens(100, 'fixed', true), 160);
  assert.equal(applyTrueDamageLens(250, 'ratio', true), 400);
  assert.equal(applyTrueDamageLens(100, 'fixed', false), 100);

  // Excluded %MaxHP categories
  assert.equal(applyTrueDamageLens(200, 'max_hp_pct', true), 200);
  assert.equal(applyTrueDamageLens(200, 'dot_max_hp_pct', true), 200);
  assert.equal(applyTrueDamageLens(200, 'environment_max_hp_pct', true), 200);
});

test('Ult TP cost floor is strictly 2 under stacked discounts; BOSS timestop triggers 2-round immunity', () => {
  assert.equal(calculateEffectiveUltTpCost(4, 1), 3);
  assert.equal(calculateEffectiveUltTpCost(4, 2), 2);
  assert.equal(calculateEffectiveUltTpCost(4, 5), 2);
  assert.equal(calculateEffectiveUltTpCost(3, 4), 2);

  const run = createInitialRoguelikeRun({ suppressionTier: 5 });
  const battle = createFloorBattle(run, 'boss');
  const boss = battle.enemies[0];
  boss.actionGauge = 80;

  // First timestop succeeds & grants 2-round immunity
  const first = applyTimestopGuardrail(boss, 1, battle.logs);
  assert.equal(first, true);
  assert.equal(boss.timestopImmunityRounds, 2);
  assert.equal(boss.actionGauge, 30);

  // Second timestop while immune is rejected
  const second = applyTimestopGuardrail(boss, 1, battle.logs);
  assert.equal(second, false);
  assert.equal(boss.actionGauge, 30);
});

// ============================================================
// 2. FORMATION, TP ECONOMY, CUT-IN ULT DR & HP SUSTAIN
// ============================================================

test('TP economy: backline +1/round only (no frontline link), post-battle 50% carry floor 2, void_drain preserves carry', () => {
  assert.equal(calculatePostBattleCarryTp(6), 3);
  assert.equal(calculatePostBattleCarryTp(5), 2);
  assert.equal(calculatePostBattleCarryTp(1), 2); // floor 2
  assert.equal(calculatePostBattleCarryTp(0), 2); // floor 2

  // Void drain subtracts 2 at battle start (min 0) while preserving carry formula
  assert.equal(calculateBattleStartTp(3, ['void_drain']), 1);
  assert.equal(calculateBattleStartTp(2, ['void_drain']), 0);
  assert.equal(calculateBattleStartTp(1, ['void_drain']), 0);

  // Backline +1 TP/round, frontline gets NO linked auto TP at round end (enemy stunned so no on-hit TP)
  const run = createInitialRoguelikeRun({
    suppressionTier: 0,
    formationCharIds: ['reven', 'fidelia', 'karen', 'milia', 'claire', 'luna'],
  });
  run.battle = createFloorBattle(run, 'mob');
  for (const e of run.battle.enemies) {
    e.debuffs.push({ kind: 'stun', turns: 2 });
  }
  for (const u of run.battle.units) {
    u.tp = 2;
  }
  const afterRound = endPlayerRound(run);
  for (const u of afterRound.battle!.units) {
    if (u.row === 'front') {
      assert.equal(u.tp, 2, `Frontliner ${u.name} must NOT gain automatic round-end TP`);
    } else {
      assert.equal(u.tp, 3, `Backliner ${u.name} must gain strictly +1 TP/round`);
    }
  }
});

test('Post-battle HP sustain: 12%/8% missing HP on mob/elite, 35%/25% max HP on BOSS', () => {
  // Normal win T0-T6: 12% of missing (1000 max, 500 cur => 500 missing => +60 => 560)
  assert.equal(
    calculatePostBattleHeal({ currentHp: 500, maxHp: 1000, suppressionTier: 6, isBossClear: false }),
    560
  );
  // Normal win T7-T10: 8% of missing (500 missing => +40 => 540)
  assert.equal(
    calculatePostBattleHeal({ currentHp: 500, maxHp: 1000, suppressionTier: 7, isBossClear: false }),
    540
  );
  // BOSS clear T0-T6: 35% max HP (+350 => 850)
  assert.equal(
    calculatePostBattleHeal({ currentHp: 500, maxHp: 1000, suppressionTier: 6, isBossClear: true }),
    850
  );
  // BOSS clear T7-T10: 25% max HP (+250 => 750)
  assert.equal(
    calculatePostBattleHeal({ currentHp: 500, maxHp: 1000, suppressionTier: 10, isBossClear: true }),
    750
  );
});

test('Column swap limited to 1/column/round; Cut-in Ult grants 25% DR for 1 round (base)', () => {
  const run = createInitialRoguelikeRun({ suppressionTier: 0 });
  run.battle = createFloorBattle(run, 'mob');

  // Column 0 first swap succeeds
  const s1 = performColumnSwap(run, 0);
  assert.equal(s1.swapped, true);

  // Column 0 second swap in same round fails
  const s2 = performColumnSwap(s1.run, 0);
  assert.equal(s2.swapped, false);

  // Backline Cut-in Ult gives 25% DR for 1 round
  const backUnit = s1.run.battle!.units.find((u) => u.row === 'back')!;
  backUnit.tp = 5;
  const cutin = executeUnitAction({
    run: s1.run,
    unitCharId: backUnit.charId,
    action: 'cutin_ult',
    rng: () => 0.5,
  });
  assert.equal(cutin.acted, true);
  const updatedBack = cutin.run.battle!.units.find((u) => u.charId === backUnit.charId)!;
  assert.equal(updatedBack.ambushDrPct, 0.25);
  assert.equal(updatedBack.ambushDrRounds, 1);
});

// ============================================================
// 3. REGISTRIES, 4/9/15 SYNERGIES & SPECIAL ARCHETYPES (06, 11, 18)
// ============================================================

test('Initial registries contain 31 characters, 18 archetypes, 420 relics, and 4-choose-1 drops with 5 guaranteed main-path slots', () => {
  assert.equal(roguelikeCharacterRegistry.count(), 31);
  assert.equal(roguelikeRelicRegistry.archetypeCount(), 18);
  assert.equal(roguelikeRelicRegistry.relicCount(), 420);

  // 06_sin_abyss is NOT locked at low tier
  const sinArch = roguelikeRelicRegistry.getArchetype('06');
  assert.ok(sinArch);
  assert.equal(sinArch.lockedAtLowTier, false);

  // 4-choose-1 drop on elite guarantees at least 1 main-path relic when slots > 0
  const drop = rollRelicChoices({
    ownedRelicIds: [],
    mainArchetypeId: '06',
    bannedArchetypeIds: ['01', '02', '03', '04', '05', '07'],
    source: 'elite',
    guaranteedMainSlotsRemaining: 5,
    rng: () => 0.33,
  });
  assert.equal(drop.choices.length, 4);
  assert.equal(drop.consumedGuaranteedSlot, true);
  assert.ok(drop.choices.some((r) => r.archetypeId === '06'));
  // Ensure no banned archetype appeared
  const banned = new Set(['01', '02', '03', '04', '05', '07']);
  for (const c of drop.choices) {
    assert.ok(!c.archetypeId || !banned.has(c.archetypeId));
  }
});

test('06_sin_abyss: white universal, blue/purple dual-track 2x on curse, gold curse-only, 15-piece once-per-char death immunity', () => {
  const sinRelics = roguelikeRelicRegistry.listRelicsByArchetype('06');
  const white = sinRelics.find((r) => r.rarity === '1_star_white')!;
  const blue = sinRelics.find((r) => r.rarity === '2_star_blue')!;
  const gold = sinRelics.find((r) => r.rarity === '4_star_gold')!;

  // White gives stats even with 0 curses
  const profWhiteNoCurse = evaluateRelicProfile([white.id], []);
  const whiteStatSum =
    profWhiteNoCurse.stats.atkPct +
    profWhiteNoCurse.stats.hpPct +
    profWhiteNoCurse.stats.defFlat +
    profWhiteNoCurse.stats.critRate +
    profWhiteNoCurse.stats.dmgBonusPct;
  assert.ok(whiteStatSum > 0);

  // Blue doubles with curse
  const profBlueNoCurse = evaluateRelicProfile([blue.id], []);
  const profBlueCursed = evaluateRelicProfile([blue.id], ['blood_core_leak']);
  assert.ok(profBlueNoCurse.stats.atkPct > 0 || profBlueNoCurse.stats.dmgBonusPct > 0);
  assert.equal(
    Number((profBlueCursed.stats.atkPct + profBlueCursed.stats.dmgBonusPct).toFixed(4)),
    Number(((profBlueNoCurse.stats.atkPct + profBlueNoCurse.stats.dmgBonusPct) * 2).toFixed(4))
  );

  // Gold only activates with curse
  const profGoldNoCurse = evaluateRelicProfile([gold.id], []);
  const profGoldCursed = evaluateRelicProfile([gold.id], ['blood_core_leak']);
  assert.equal(profGoldNoCurse.stats.atkPct + profGoldNoCurse.stats.dmgBonusPct, 0);
  assert.ok(profGoldCursed.stats.atkPct + profGoldCursed.stats.dmgBonusPct > 0);

  // 15-piece death immunity triggers at most once per character per battle
  const first15SinIds = sinRelics.slice(0, 15).map((r) => r.id);
  const run = createInitialRoguelikeRun({ suppressionTier: 8 });
  run.curses = ['blood_core_leak'];
  run.relicIds = first15SinIds;
  run.floorDistortions = [];
  run.battle = createFloorBattle(run, 'boss');
  const front0 = run.battle.units[0];
  front0.hp = 10;
  front0.shield = 0;
  // Make enemy deal lethal damage to front0
  run.battle.enemies[0].atkNorm = 99999;
  run.battle.enemies[0].atkSkill = 99999;

  // Pick RNG so enemy targets front0 (index 0)
  const afterHit1 = endPlayerRound(run, roguelikeCharacterRegistry, roguelikeRelicRegistry, ROGUELIKE_BALANCE_CONFIG, () => 0);
  const uAfter1 = afterHit1.battle!.units[0];
  assert.equal(uAfter1.alive, true, 'First lethal hit must trigger 06_sin_abyss 15-piece death immunity');
  assert.equal(uAfter1.deathImmunityUsedThisBattle, true);

  // Second lethal hit must kill front0 (once per char per battle!)
  uAfter1.hp = 10;
  uAfter1.shield = 0;
  const afterHit2 = endPlayerRound(afterHit1, roguelikeCharacterRegistry, roguelikeRelicRegistry, ROGUELIKE_BALANCE_CONFIG, () => 0);
  const uAfter2 = afterHit2.battle!.units[0];
  assert.equal(uAfter2.alive, false, 'Second lethal hit must NOT re-trigger death immunity');
});

test('11_swap_rotation 4/9/15 synergies: shield+momentum+Echo, 1-swap preserved + 40% DR cutin + 100% cover AoE, >=2 col resonance', () => {
  const swapRelics = roguelikeRelicRegistry.listRelicsByArchetype('11').slice(0, 15).map((r) => r.id);
  const run = createInitialRoguelikeRun({ suppressionTier: 0 });
  run.relicIds = swapRelics;
  run.floorDistortions = [];
  run.battle = createFloorBattle(run, 'boss');
  const bossInitialHp = run.battle.enemies[0].hp;

  // Swap col 0 -> Tier 4 shield + momentum 1 + Tier 9 100% cover AoE
  const r1 = performColumnSwap(run, 0);
  assert.equal(r1.swapped, true);
  assert.equal(r1.run.battle!.rotationMomentumStacks, 1);
  assert.ok(r1.run.battle!.enemies[0].hp < bossInitialHp, 'Tier 9 cover AoE must damage enemies');

  // Column 0 STILL limited to 1 swap/round even with 9-piece!
  const r1Again = performColumnSwap(r1.run, 0);
  assert.equal(r1Again.swapped, false);

  // Swap col 1 -> distinct columns == 2 -> Tier 15 Resonance (-2 TP min 2 + 15% shield + 20% advance)
  const r2 = performColumnSwap(r1.run, 1);
  assert.equal(r2.swapped, true);
  assert.equal(r2.run.battle!.resonanceTriggeredThisRound, true);
  assert.equal(r2.run.battle!.rotationMomentumStacks, 2);
  for (const u of r2.run.battle!.units) {
    assert.equal(u.nextCoreOrUltTpDiscount, 2);
    assert.ok(u.actionGauge >= 20);
  }

  // Swap col 2 -> momentum hits 3 -> Echo Dual Assault fires
  const hpBeforeEcho = r2.run.battle!.enemies[0].hp;
  const r3 = performColumnSwap(r2.run, 2);
  assert.equal(r3.run.battle!.rotationMomentumStacks, 3);
  assert.ok(r3.run.battle!.enemies[0].hp < hpBeforeEcho);
  assert.ok(r3.run.battle!.logs.some((l) => l.text.includes('回响双袭')));

  // Cut-in Ult with 9-piece gets 40% DR + guaranteed crit, and TP cost floors at 2
  const backUnit = r3.run.battle!.units.find((u) => u.row === 'back')!;
  backUnit.tp = 4;
  const cutin = executeUnitAction({
    run: r3.run,
    unitCharId: backUnit.charId,
    action: 'cutin_ult',
    rng: () => 0.99, // would not crit normally
  });
  const afterCutinUnit = cutin.run.battle!.units.find((u) => u.charId === backUnit.charId)!;
  assert.equal(afterCutinUnit.ambushDrPct, 0.4);
  // Base ult cost 4 - 2 resonance = 2 TP spent => 4 - 2 = 2 remaining
  assert.equal(afterCutinUnit.tp, 2);
});

test('18_basic_attack_mastery 15-piece true damage: currentTp * 25% ATK split evenly on double strike', () => {
  // Single hit: 4 TP * 25% * 400 ATK = 400
  assert.equal(
    calculateBasicMastery15TrueDamagePerHit({ currentTp: 4, selfAtk: 400, hitCount: 1, hasLens: false }),
    400
  );
  // Double strike: each hit deals half (200 per hit, total 400)
  assert.equal(
    calculateBasicMastery15TrueDamagePerHit({ currentTp: 4, selfAtk: 400, hitCount: 2, hasLens: false }),
    200
  );
  // With Civilization Ember Lens (1.6x on ratio true dmg): 200 * 1.6 = 320 per hit
  assert.equal(
    calculateBasicMastery15TrueDamagePerHit({ currentTp: 4, selfAtk: 400, hitCount: 2, hasLens: true }),
    320
  );
});

// ============================================================
// 4. ALL 7 NAMED CHARACTER GUARDRAILS
// ============================================================

test('Named guardrails: sp_anima_rock (+2 net TP), sp_elena_yacht (1 lowest frontliner), sp_soliel_bunny (180g / 12 cards)', () => {
  // 1) sp_anima_rock basic attack => self +1 TP + 1 random adjacent ally +1 TP = net +2 TP
  const runAnima = createInitialRoguelikeRun({
    suppressionTier: 0,
    formationCharIds: ['sp_anima_rock', 'fidelia', 'karen', 'milia', 'claire', 'luna'],
  });
  runAnima.battle = createFloorBattle(runAnima, 'mob');
  for (const u of runAnima.battle.units) u.tp = 1;
  const totalTpBefore = runAnima.battle.units.reduce((s, u) => s + u.tp, 0);
  const resAnima = executeUnitAction({
    run: runAnima,
    unitCharId: 'sp_anima_rock',
    action: 'basic',
    rng: () => 0.1,
  });
  const totalTpAfter = resAnima.run.battle!.units.reduce((s, u) => s + u.tp, 0);
  assert.equal(totalTpAfter - totalTpBefore, 2, 'sp_anima_rock basic attack must net +2 TP');

  // 2) sp_elena_yacht backline round-end => ONLY 1 lowest-HP frontliner gets cleanse+heal+1 TP
  const runElena = createInitialRoguelikeRun({
    suppressionTier: 0,
    formationCharIds: ['reven', 'fidelia', 'karen', 'sp_elena_yacht', 'claire', 'luna'],
  });
  runElena.battle = createFloorBattle(runElena, 'mob');
  for (const e of runElena.battle.enemies) e.debuffs.push({ kind: 'stun', turns: 2 });
  // Make fidelia (idx 1) lowest HP% frontliner with burn stacks; reven & karen higher HP% with burn
  const [u0, u1, u2] = runElena.battle.units;
  u0.hp = Math.round(u0.maxHp * 0.8);
  u0.burnStacks = 2;
  u0.tp = 2;
  u1.hp = Math.round(u1.maxHp * 0.3);
  u1.burnStacks = 3;
  u1.tp = 2;
  u2.hp = Math.round(u2.maxHp * 0.7);
  u2.burnStacks = 2;
  u2.tp = 2;
  const afterElena = endPlayerRound(runElena);
  const [a0, a1, a2] = afterElena.battle!.units;
  assert.equal(a1.burnStacks, 0, 'Lowest-HP frontliner must be cleansed');
  assert.equal(a1.tp, 3, 'Lowest-HP frontliner must receive +1 TP');
  assert.ok(a1.hp > u1.hp, 'Lowest-HP frontliner must be healed');
  assert.equal(a0.tp, 2, 'Other frontliners must NOT receive Yacht Elena TP');
  assert.equal(a2.tp, 2, 'Other frontliners must NOT receive Yacht Elena TP');

  // 3) sp_soliel_bunny Ult => capped at 180 coins & 12 extra cards even when player has 999 coins
  const runBunny = createInitialRoguelikeRun({
    suppressionTier: 0,
    formationCharIds: ['sp_soliel_bunny', 'fidelia', 'karen', 'milia', 'claire', 'luna'],
  });
  runBunny.coins = 500;
  runBunny.battle = createFloorBattle(runBunny, 'boss');
  runBunny.battle.units[0].tp = 5;
  const resBunny = executeUnitAction({
    run: runBunny,
    unitCharId: 'sp_soliel_bunny',
    action: 'ult',
    extraCoinsForBunnyUlt: 500,
    rng: () => 0.5,
  });
  assert.equal(resBunny.run.coins, 500 - 180, 'Bunny Soleil Ult must cap extra coin spend at 180');
  assert.ok(resBunny.run.battle!.logs.some((l) => l.text.includes('生成 12 张真伤牌')));
});

test('Named guardrails: sp_felis_police BOSS 25% push, sp_evelys_jk hard CC filter, sp_aurelia_idol & sp_tikta_redcarpet 4/round cap', () => {
  // 4) sp_felis_police skill on BOSS => 25% push instead of hard bind
  const runFelis = createInitialRoguelikeRun({
    suppressionTier: 0,
    formationCharIds: ['sp_felis_police', 'fidelia', 'karen', 'milia', 'claire', 'luna'],
  });
  runFelis.battle = createFloorBattle(runFelis, 'boss');
  runFelis.battle.units[0].tp = 4;
  runFelis.battle.enemies[0].actionGauge = 60;
  const resFelis = executeUnitAction({
    run: runFelis,
    unitCharId: 'sp_felis_police',
    action: 'skill',
  });
  assert.equal(resFelis.run.battle!.enemies[0].actionGauge, 35);
  assert.equal(resFelis.run.battle!.enemies[0].debuffs.some((d) => d.kind === 'bind'), false);

  // 5) sp_evelys_jk ult debuff extension excludes stun, freeze, bind
  const runJk = createInitialRoguelikeRun({
    suppressionTier: 0,
    formationCharIds: ['sp_evelys_jk', 'fidelia', 'karen', 'milia', 'claire', 'luna'],
  });
  runJk.battle = createFloorBattle(runJk, 'boss');
  runJk.battle.units[0].tp = 5;
  runJk.battle.enemies[0].debuffs = [
    { kind: 'def_down', turns: 1 },
    { kind: 'stun', turns: 1 },
    { kind: 'freeze', turns: 1 },
    { kind: 'bind', turns: 1 },
  ];
  const resJk = executeUnitAction({
    run: runJk,
    unitCharId: 'sp_evelys_jk',
    action: 'ult',
  });
  const debuffsAfter = resJk.run.battle!.enemies[0].debuffs;
  assert.equal(debuffsAfter.find((d) => d.kind === 'def_down')?.turns, 2);
  assert.equal(debuffsAfter.find((d) => d.kind === 'stun')?.turns, 1);
  assert.equal(debuffsAfter.find((d) => d.kind === 'freeze')?.turns, 1);
  assert.equal(debuffsAfter.find((d) => d.kind === 'bind')?.turns, 1);

  // 6) sp_aurelia_idol passive TP capped at 4 triggers/round
  let runIdol = createInitialRoguelikeRun({
    suppressionTier: 0,
    formationCharIds: ['reven', 'fidelia', 'karen', 'sp_aurelia_idol', 'claire', 'luna'],
  });
  runIdol.battle = createFloorBattle(runIdol, 'boss');
  const idolUnit = runIdol.battle.units.find((u) => u.charId === 'sp_aurelia_idol')!;
  idolUnit.tp = 0;
  // 3 swaps (3 triggers) + 2 ally basics (2 more triggers -> 5th must be capped!)
  runIdol = performColumnSwap(runIdol, 0).run;
  runIdol = performColumnSwap(runIdol, 1).run;
  runIdol = performColumnSwap(runIdol, 2).run;
  const front0 = runIdol.battle!.units.find((u) => u.row === 'front' && u.charId !== 'sp_aurelia_idol')!;
  const front1 = runIdol.battle!.units.find((u) => u.row === 'front' && u.charId !== 'sp_aurelia_idol' && u.charId !== front0.charId)!;
  runIdol = executeUnitAction({ run: runIdol, unitCharId: front0.charId, action: 'basic' }).run;
  runIdol = executeUnitAction({ run: runIdol, unitCharId: front1.charId, action: 'basic' }).run;
  const idolAfter = runIdol.battle!.units.find((u) => u.charId === 'sp_aurelia_idol')!;
  assert.equal(idolAfter.passiveTpTriggersThisRound, 4);
  assert.equal(idolAfter.tp, 4);

  // 7) sp_tikta_redcarpet turret counter TP capped at 4 triggers/round
  const runTikta = createInitialRoguelikeRun({
    suppressionTier: 0,
    formationCharIds: ['reven', 'fidelia', 'karen', 'sp_tikta_redcarpet', 'claire', 'luna'],
  });
  runTikta.battle = createFloorBattle(runTikta, 'boss');
  // Duplicate boss so 2 bosses both use AoE skill -> 6 hits in 1 round!
  runTikta.battle.enemies[0].chargeCounter = 1; // next is skill (AoE 3 hits)
  runTikta.battle.enemies[0].atkSkill = 10;
  runTikta.battle.enemies.push({ ...runTikta.battle.enemies[0], id: 'boss_dup' });
  const tiktaUnit = runTikta.battle.units.find((u) => u.charId === 'sp_tikta_redcarpet')!;
  tiktaUnit.tp = 0;
  const afterTikta = endPlayerRound(runTikta);
  const tiktaAfter = afterTikta.battle!.units.find((u) => u.charId === 'sp_tikta_redcarpet')!;
  // 4 from turret counter cap + 1 from backline round-end auto = 5 TP (NOT 6 + 1 = 7!)
  assert.equal(tiktaAfter.tp, 5);
  assert.ok(afterTikta.battle!.logs.some((l) => l.text.includes('上限 4 次')));
});

// ============================================================
// 5. SUPPRESSION TIERS (T0-T10), CURSES, DISTORTIONS, FLOORS, SHOP & VAULT
// ============================================================

test('T10 BOSS lock thresholds [0.66, 0.33], curses (blood_core_leak, heavy_hourglass, rift_lockdown), distortions (hypothermia_ash_snow, blood_tax min_floor=2)', () => {
  const t10 = getSuppressionTierConfig(10);
  assert.deepEqual(t10.boss_lock_thresholds, [0.66, 0.33]);
  assert.equal(t10.init_curses, 2);
  assert.equal(t10.distortions_per_floor, 2);

  // Verify T10 BOSS double HP lock
  const runT10 = createInitialRoguelikeRun({ suppressionTier: 10 });
  runT10.battle = createFloorBattle(runT10, 'boss');
  const boss = runT10.battle.enemies[0];
  const lock1 = Math.ceil(boss.maxHp * 0.66);
  const lock2 = Math.ceil(boss.maxHp * 0.33);

  const hit1 = applyDamageWithBossLock(boss, boss.maxHp);
  assert.equal(hit1.triggeredLockThreshold, 0.66);
  assert.equal(boss.hp, lock1);

  const hit2 = applyDamageWithBossLock(boss, boss.maxHp);
  assert.equal(hit2.triggeredLockThreshold, 0.33);
  assert.equal(boss.hp, lock2);

  const hit3 = applyDamageWithBossLock(boss, boss.maxHp);
  assert.equal(hit3.triggeredLockThreshold, null);
  assert.equal(boss.hp, 0);

  // blood_tax excluded on Floor 1, eligible on Floor 2+
  assert.equal(getEligibleDistortionsForFloor(1).includes('blood_tax'), false);
  assert.equal(getEligibleDistortionsForFloor(2).includes('blood_tax'), true);

  // rift_lockdown disables pocket watch on floors 1 & 2, allows floor 3
  assert.equal(isPocketWatchAllowedOnFloor(1, ['rift_lockdown']), false);
  assert.equal(isPocketWatchAllowedOnFloor(2, ['rift_lockdown']), false);
  assert.equal(isPocketWatchAllowedOnFloor(3, ['rift_lockdown']), true);

  // heavy_hourglass +20% shop price on top of tier shop_mult
  assert.equal(computeShopPrice(100, 0, []), 100);
  assert.equal(computeShopPrice(100, 0, ['heavy_hourglass']), 120);
  assert.equal(computeShopRerollCost(0, 0, []), 30);
  assert.equal(computeShopRerollCost(2, 0, []), 60); // 30 + 2*15

  // blood_core_leak non-lethal (min 1 HP) + hypothermia_ash_snow Body Warmth halves 4% -> 2% (and immune to Ember Lens!)
  const runFrost = createInitialRoguelikeRun({
    suppressionTier: 0,
    formationCharIds: ['reven', 'fidelia', 'karen', 'milia', 'claire', 'luna'],
  });
  runFrost.relicIds = ['gen_civilization_ember_lens'];
  runFrost.curses = ['blood_core_leak'];
  runFrost.floorDistortions = ['hypothermia_ash_snow'];
  runFrost.battle = createFloorBattle(runFrost, 'mob');
  for (const e of runFrost.battle.enemies) e.debuffs.push({ kind: 'stun', turns: 2 });

  const uWarm = runFrost.battle.units[0];
  const uCold = runFrost.battle.units[1];
  uWarm.maxHp = 1000;
  uWarm.hp = 1000;
  uWarm.shield = 0;
  uWarm.usedActiveOrBreakThisRound = true; // Body Warmth -> 2% frost dmg (20), NOT 4% (40) and NOT 1.6x lens!

  uCold.maxHp = 1000;
  uCold.hp = 1000;
  uCold.shield = 0;
  uCold.usedActiveOrBreakThisRound = false; // No Body Warmth -> 4% frost dmg (40), NOT 1.6x lens!

  // Also test blood_core_leak non-lethal on a 2 HP unit without frost or Yacht Elena
  const runLeak = createInitialRoguelikeRun({
    suppressionTier: 0,
    formationCharIds: ['reven', 'fidelia', 'karen', 'milia', 'claire', 'luna'],
  });
  runLeak.curses = ['blood_core_leak'];
  runLeak.floorDistortions = [];
  runLeak.battle = createFloorBattle(runLeak, 'mob');
  for (const e of runLeak.battle.enemies) e.debuffs.push({ kind: 'stun', turns: 2 });
  runLeak.battle.units[0].hp = 2;
  const afterLeak = endPlayerRound(runLeak);
  assert.equal(afterLeak.battle!.units[0].hp, 1);
  assert.equal(afterLeak.battle!.units[0].alive, true);

  const afterFrost = endPlayerRound(runFrost);
  const warmAfter = afterFrost.battle!.units[0];
  const coldAfter = afterFrost.battle!.units[1];
  // blood_core_leak: 1000 - 40 = 960; then hypothermia_ash_snow: warm -20 => 940, cold -40 => 920
  assert.equal(warmAfter.hp, 940);
  assert.equal(coldAfter.hp, 920);
});

test('L1-L6 floors baseline, Aurelia Drifting Vault (300/250/1000 caps) & 10% leftover coins -> library pages settlement', () => {
  assert.equal(getFloorBaselineConfig(1).boss_hp, 9500);
  assert.equal(getFloorBaselineConfig(6).boss_hp, 58000);
  assert.equal(getFloorBaselineConfig(6).coin_boss, 250);

  let run = createInitialRoguelikeRun({ suppressionTier: 0 });
  run.coins = 800;
  let vault = createDefaultVaultMeta();
  vault.storedCoins = 850; // total cap is 1000 -> only 150 space left!

  const dep1 = depositToAureliaVault(run, vault, 300);
  assert.equal(dep1.actualDeposited, 150, 'Total vault cap 1000 must clamp deposit');
  assert.equal(dep1.vault.storedCoins, 1000);
  assert.equal(dep1.run.coins, 650);

  // Withdraw cap per run is 250
  const wd1 = withdrawFromAureliaVault(dep1.run, dep1.vault, 400);
  assert.equal(wd1.actualWithdrawn, 250);
  assert.equal(wd1.vault.storedCoins, 750);
  assert.equal(wd1.run.coins, 900);

  // Second withdraw in same run is 0 (cap reached)
  const wd2 = withdrawFromAureliaVault(wd1.run, wd1.vault, 50);
  assert.equal(wd2.actualWithdrawn, 0);

  // Deposit cap per run is 300 (already deposited 150 -> only 150 more allowed)
  const dep2 = depositToAureliaVault(wd1.run, wd1.vault, 250);
  assert.equal(dep2.actualDeposited, 150);
  assert.equal(dep2.run.vaultDepositedThisRun, 300);

  // Settle run: 750 coins leftover -> 10% = 75 library pages
  const settled = settleRoguelikeRunToPages(dep2.run, dep2.vault, 'victory');
  assert.equal(settled.pagesEarned, 75);
  assert.equal(settled.vault.libraryPages, 75);
  assert.equal(settled.vault.highestTierCleared, 0);

  // Battle victory resolves coins & carry TP
  const runWin = createInitialRoguelikeRun({ suppressionTier: 0 });
  runWin.battle = createFloorBattle(runWin, 'boss');
  runWin.battle.units[0].tp = 6;
  const resolved = resolveBattleVictory(runWin, roguelikeRelicRegistry, ROGUELIKE_BALANCE_CONFIG, () => 0.25);
  assert.equal(resolved.coins, 60 + 120); // initial 60 + Floor 1 boss 120
  assert.equal(resolved.partyState[0].tp, 3); // 50% of 6 = 3
  assert.equal(resolved.guaranteedMainPathSlotsRemaining, 4); // consumed 1 of 5
});

// ============================================================
// 6. V2.2+ DYNAMIC EXPANSION SLOTS & ANTI-DILUTION SCALING
// ============================================================

test('V2.2+ Anti-dilution scaling formulas match V2.1.2 table (18/20/22/24 archetypes)', () => {
  // Max banned paths = max(6, archetype_count - 12)
  assert.equal(computeMaxBannedPaths(18), 6);
  assert.equal(computeMaxBannedPaths(20), 8);
  assert.equal(computeMaxBannedPaths(22), 10);
  assert.equal(computeMaxBannedPaths(24), 12);

  // Zero-ban main path weight = 2.5 * (archetype_count - 1) / 17
  assert.equal(Number(computeZeroBanMainPathWeight(18).toFixed(2)), 2.5);
  assert.equal(Number(computeZeroBanMainPathWeight(20).toFixed(2)), 2.79);
  assert.equal(Number(computeZeroBanMainPathWeight(22).toFixed(2)), 3.09);
  assert.equal(Number(computeZeroBanMainPathWeight(24).toFixed(2)), 3.38);

  // Partial ban with active > 12 uses 2.5 * (active - 1) / 11; full ban (active <= 12) uses 2.5
  assert.equal(
    Number(computeEffectiveMainPathWeight({ archetypeCount: 20, bannedCount: 4 }).toFixed(2)),
    Number((2.5 * (16 - 1) / 11).toFixed(2))
  );
  assert.equal(computeEffectiveMainPathWeight({ archetypeCount: 20, bannedCount: 8 }), 2.5);
  assert.equal(computeEffectiveMainPathWeight({ archetypeCount: 24, bannedCount: 12 }), 2.5);
});

test('V2.2+ Hot-plugging ACTIVE sp2 heroine & archetype 19-20 works dynamically without hardcoding 31 or 18', () => {
  const expandedConfig: RoguelikeBalanceConfigV212 = structuredClone(ROGUELIKE_BALANCE_CONFIG);
  expandedConfig.expansion_slots.heroine_sp_expansion.pending_entries[0] = {
    slot_id: 'sp2_milia_eclipse',
    heroine_base_id: 'milia',
    codename: '蚀月米蕾',
    status: 'ACTIVE',
    recommended_archetypes: ['19', '06'],
    skill_kit_summary: 'V2.2 蚀月测试异格',
    guardrail_overrides: {},
  };
  expandedConfig.expansion_slots.relic_archetype_expansion.pending_archetypes[0] = {
    archetype_id: '19',
    name: '星轨逆流流',
    status: 'ACTIVE',
    core_mechanic: '行动条逆转与星轨爆发',
    synergy_4: '4 件测试',
    synergy_9: '9 件测试',
    synergy_15: '15 件测试',
    is_conditional: false,
    synergy_heroine_tags: ['milia', 'memoria'],
  };
  expandedConfig.expansion_slots.relic_archetype_expansion.pending_archetypes[1] = {
    archetype_id: '20',
    name: '猩红誓约流',
    status: 'ACTIVE',
    core_mechanic: '血誓护盾反击',
    synergy_4: '4 件测试',
    synergy_9: '9 件测试',
    synergy_15: '15 件测试',
    is_conditional: false,
    synergy_heroine_tags: ['reven', 'fidelia'],
  };

  const charReg = new RoguelikeCharacterRegistry(expandedConfig);
  assert.equal(charReg.count(), 32); // 31 + 1 hot-plugged sp2
  const sp2 = charReg.get('sp2_milia_eclipse');
  assert.ok(sp2);
  // Mandatory guardrail defaults automatically inherited
  assert.equal(sp2.guardrails.basicAttackNetTpCap, 2);
  assert.equal(sp2.guardrails.passiveOrCounterTpMaxPerRound, 4);
  assert.equal(sp2.guardrails.ultMinTpCostAfterReduction, 2);
  assert.equal(sp2.guardrails.bossTimestopImmunityRounds, 2);
  assert.deepEqual(sp2.guardrails.debuffExtensionExcludesHardCc, ['stun', 'freeze', 'bind']);

  // allow_same_heroine_dual_deploy = false blocks deploying milia + sp2_milia_eclipse simultaneously
  const invalidForm = charReg.validateFormation(
    ['reven', 'milia', 'sp2_milia_eclipse', 'fidelia', 'karen', 'luna'],
    false
  );
  assert.equal(invalidForm.valid, false);
  const validDualForm = charReg.validateFormation(
    ['reven', 'milia', 'sp2_milia_eclipse', 'fidelia', 'karen', 'luna'],
    true
  );
  assert.equal(validDualForm.valid, true);

  // Archetype expansion: 18 -> 20 archetypes, 420 -> 464 relics (20*22 + 19 + 5), max bans 6 -> 8
  const relicReg = new RoguelikeRelicRegistry(expandedConfig);
  assert.equal(relicReg.archetypeCount(), 20);
  assert.equal(relicReg.relicCount(), 464);
  assert.equal(computeMaxBannedPaths(relicReg.archetypeCount(), expandedConfig), 8);
  assert.equal(Number(computeZeroBanMainPathWeight(relicReg.archetypeCount(), expandedConfig).toFixed(2)), 2.79);
});

test('All 16 mounted SP1 heroine & Awakened Reven splash cards exist on disk and bind cleanly to RoguelikeCharacterRegistry', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { AVAILABLE_REAL_ASSETS, ROGUELIKE_CARD_SPLASH_ASSETS, resolveRoguelikeCharacterCardArt } = await import(
    '../config/assetRegistry'
  );

  const entries = Object.entries(ROGUELIKE_CARD_SPLASH_ASSETS);
  assert.equal(entries.length, 16, 'Must have 16 mounted splash cards (1 Awakened Reven + 15 SP1 Heroines)');

  for (const [charId, relUrl] of entries) {
    assert.ok(AVAILABLE_REAL_ASSETS.has(relUrl), `Splash asset missing from AVAILABLE_REAL_ASSETS: ${relUrl}`);
    const diskPath = path.resolve(process.cwd(), 'public', relUrl.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(diskPath), `Mounted splash file missing on disk: ${diskPath}`);

    const charDef = roguelikeCharacterRegistry.get(charId);
    assert.ok(charDef, `Character ${charId} missing from roguelikeCharacterRegistry`);
    assert.equal(charDef.cardSplashUrl, relUrl);

    const resolved = resolveRoguelikeCharacterCardArt(charDef.id, charDef.portraitCharKey, charDef.cardSplashUrl);
    assert.equal(resolved.src, relUrl);
    assert.equal(resolved.isWidescreenSplash, true);
  }
});
