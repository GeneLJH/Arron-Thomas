import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BATTLE_ENCOUNTERS,
  calculateActionOrder,
  calculateDamage,
  createBattleState,
  executeAllySkill,
  executeBattleItem,
  executeEnemyTurn,
  executeSupportCard,
  getUnitAvailableSkills,
} from './battleEngine';
import { applyStoryEffects, createDefaultMetaState, createInitialRunState, setSupportSlot } from './storyEngine';
import { FRONTLINE_HEROES, WEAPON_CATALOG } from '../data/gameCatalog';
import { COMBAT_DOSSIERS } from '../data/catalog';
import { CHARACTER_REGISTRY } from '../config/assetRegistry';
import { THEATER_QUEUE_VIGNETTES } from './expeditionCompiler';

test('All 6 Prologue–Ch2 battles load cleanly from JSON', () => {
  for (const id of [
    'BATTLE_PROLOGUE_01',
    'BATTLE_CH01_KAREN',
    'BATTLE_CH01_ALLEY_PATROL',
    'BATTLE_CH01_SKAR',
    'BATTLE_CH02_JAGER',
    'BATTLE_CH02_VICTOR',
  ]) {
    assert.ok(BATTLE_ENCOUNTERS[id], `Battle ${id} should exist`);
  }
  const prologueBattle = BATTLE_ENCOUNTERS.BATTLE_PROLOGUE_01;
  assert.equal(prologueBattle.isTutorial, true, 'Prologue battle must have isTutorial=true');
  assert.equal(prologueBattle.tutorialSteps?.length, 3, 'Prologue battle must provide 3 tutorial steps');
});

test('Exact JSON damage formula applies shielded=0.5, broken=1.65, weak=1.25, resist=0.65', () => {
  const baseParams = {
    atk: 100,
    atkMod: 0,
    skillMult: 1.0,
    def: 120, // 120 / (120+120) = 0.5
    defMod: 0,
    randFactor: 1.0,
  };
  const shieldedNeutral = calculateDamage({
    ...baseParams,
    isShielded: true,
    isBroken: false,
    resistState: 'neutral',
  });
  const brokenWeak = calculateDamage({
    ...baseParams,
    isShielded: false,
    isBroken: true,
    resistState: 'weak',
  });
  const shieldedResist = calculateDamage({
    ...baseParams,
    isShielded: true,
    isBroken: false,
    resistState: 'resist',
  });

  assert.equal(shieldedNeutral, 25); // 100 * 0.5 * 0.5
  assert.equal(brokenWeak, Math.round(100 * 0.5 * 1.65 * 1.25)); // 103
  assert.equal(shieldedResist, Math.round(100 * 0.5 * 0.5 * 0.65)); // 16
});

test('CT/SPD action order predicts 8 slots and individual TP gains +1 basic +1 weakness', () => {
  const meta = createDefaultMetaState();
  const run = createInitialRunState('PROLOGUE', meta);
  const state = createBattleState('BATTLE_PROLOGUE_01', run);

  const preview = calculateActionOrder(state.allies, state.enemies, state.activeUnitId, 8);
  assert.equal(preview.length, 8);
  assert.equal(preview[0].isCurrent, true);
  assert.equal(state.allies[0].tp, 1); // startTp = 1

  const skills = getUnitAvailableSkills('reven', run);
  const basic = skills.find((s) => s.tpCost === 0)!;
  const target = state.enemies[0]; // weak to slash
  const { state: afterBasic } = executeAllySkill(state, run, basic, target.id, 1.0);
  // Basic (+1) + Weakness (+1) => 1 + 2 = 3 TP
  assert.equal(afterBasic.allies[0].tp, 3);
});

test('Consumables cap at 3 per battle and support cards apply independent CD without ending ally turn', () => {
  const meta = createDefaultMetaState();
  const run = createInitialRunState('CHAPTER_02', meta);
  run.inventory.item_herb_pack = 5;
  let state = createBattleState('BATTLE_CH02_JAGER', run);

  // Trigger Milia support card (CD = 2)
  const { state: afterSup } = executeSupportCard(state, run, 'milia');
  assert.equal(afterSup.phase, 'player_turn', 'Support card does not end player turn');
  assert.equal(afterSup.supportCards.find((s) => s.cardId === 'milia')?.remainingCd, 2);
  assert.ok(afterSup.lastCutin, 'Support card triggers horizontal Cut-in');

  // Force 3 item uses and ensure 4th is rejected
  state = { ...afterSup, itemsUsedCount: 3 };
  const { consumed } = executeBattleItem(state, run, 'item_herb_pack', 'reven');
  assert.equal(consumed, false, '4th item in a single battle must be blocked');
});

test('Boss BREAK cancels charge and wakes up with escalated maxShield (+1 up to +2), and Felis silver bonus caps at +150', () => {
  const meta = createDefaultMetaState();
  const run = createInitialRunState('CHAPTER_02', meta);
  run.party.support = ['milia', 'felis', 'ticta'];
  let state = createBattleState('BATTLE_CH02_VICTOR', run);
  const victor = state.enemies[0];
  victor.shield = 1;
  victor.isCharging = true;

  // Use Ticta's support card (magitech shock, breaks 2 shields) to trigger BREAK
  const { state: afterBreak, triggeredBreak } = executeSupportCard(state, run, 'ticta', victor.id);
  assert.equal(triggeredBreak, true);
  assert.equal(afterBreak.enemies[0].broken, true);
  assert.equal(afterBreak.enemies[0].isCharging, false, 'BREAK interrupts boss red-light charge');

  // When broken enemy takes its turn, it skips attack and recovers with maxShield + 1
  const enemyTurnState: typeof afterBreak = {
    ...afterBreak,
    phase: 'enemy_turn',
    activeUnitId: victor.id,
  };
  const afterWake = executeEnemyTurn(enemyTurnState, run, 1.0);
  assert.equal(afterWake.enemies[0].broken, false);
  assert.equal(afterWake.enemies[0].maxShield, victor.baseMaxShield + 1);

  // Verify Felis double silver bonus cap (+150 S max even if baseSilver were higher)
  const nearWinState = {
    ...afterWake,
    phase: 'player_turn' as const,
    activeUnitId: 'reven',
    encounter: { ...afterWake.encounter, silverReward: 220, felisDoubleCapBonus: 150 },
    enemies: afterWake.enemies.map((e, i) => ({ ...e, hp: i === 0 ? 1 : 0, broken: true, shield: 0 })),
  };
  const basic = getUnitAvailableSkills('reven', run)[0];
  const { state: won } = executeAllySkill(nearWinState, run, basic, nearWinState.enemies[0].id, 1.0);
  assert.equal(won.phase, 'victory');
  assert.equal(won.result?.felisBonusSilver, 150, 'Felis silver bonus strictly capped at +150 S');
  assert.equal(won.result?.totalSilver, 370);
});

test('3+3 battle formation caps support cards at 3 (Victor default: milia/felis/aurelia, anima swappable) and enforces 1 support card per round', () => {
  const meta = createDefaultMetaState();
  let run = createInitialRunState('CHAPTER_02', meta);
  // Recruit Aurelia (c2_n0406 effect)
  run = applyStoryEffects(run, { recruitHeroine: 'aurelia', addSupport: 'aurelia' });
  assert.deepEqual(run.party.support, ['milia', 'felis', 'aurelia'], 'Victor BOSS defaults to 3 support cards: Milia, Felis, Aurelia');
  assert.ok(run.party.bench.includes('anima'), 'Displaced Anima remains unlocked in bench');

  // Battle strictly mounts 3 support cards (never 4)
  let state = createBattleState('BATTLE_CH02_VICTOR', run);
  assert.equal(state.allies.length, 3);
  assert.equal(state.supportCards.length, 3);
  assert.equal(state.supportUsedThisTurn, false);

  // Activating 1 support card locks remaining support cards for the rest of the round while keeping frontline turn active
  const { state: afterFirst } = executeSupportCard(state, run, 'milia');
  assert.equal(afterFirst.phase, 'player_turn');
  assert.equal(afterFirst.supportUsedThisTurn, true);
  assert.equal(afterFirst.supportCards.find((s) => s.cardId === 'milia')?.remainingCd, 2);

  // Attempting to fire a 2nd support card in the same round MUST be rejected
  const { state: afterSecond } = executeSupportCard(afterFirst, run, 'felis');
  assert.equal(afterSecond.supportCards.find((s) => s.cardId === 'felis')?.remainingCd, 0, '2nd support card in same round must stay unused');
  assert.equal(afterSecond.lastCutin, null, 'Rejected support card must not trigger Cut-in');

  // Pre-battle swap: player can freely swap Anima into slot 2 (replacing Aurelia) while staying capped at 3
  const swappedRun = setSupportSlot(run, 2, 'anima');
  assert.deepEqual(swappedRun.party.support, ['milia', 'felis', 'anima']);
  assert.ok(swappedRun.party.bench.includes('aurelia'));
  const swappedBattle = createBattleState('BATTLE_CH02_VICTOR', swappedRun);
  assert.equal(swappedBattle.supportCards.length, 3);
  assert.ok(swappedBattle.supportCards.some((s) => s.cardId === 'anima'));
});

test('Fidelia weapon, modules, skills, dossier, and combat logs strictly use Holy Silver Longsword with unchanged stats', () => {
  const forbidden = ['长枪', '银枪', '塔盾', '盾击', '誓盾', '枪尖', '举盾', '枪锋'];
  const fidelia = FRONTLINE_HEROES.fidelia;
  const weapon = WEAPON_CATALOG.wpn_fidelia_lance;
  const dossier = COMBAT_DOSSIERS.fidelia;
  const reg = CHARACTER_REGISTRY.fidelia;
  const theater = THEATER_QUEUE_VIGNETTES.find((v) => v.heroineId === 'fidelia')!;

  // Exact requested module labels & skill names/descriptions
  assert.equal(fidelia.moduleLabels.A, 'A模组 · 白银誓剑');
  assert.equal(fidelia.moduleLabels.B, 'B模组 · 圣银破甲');

  const basic = fidelia.skills.find((s) => s.id === 'fidelia_basic')!;
  assert.equal(basic.name, '圣银直刺');
  assert.equal(basic.desc, '以圣银长剑精准直刺单体，回复 +1 TP（命中弱刺额外 +1 TP）。');
  assert.equal(basic.tpCost, 0);
  assert.equal(basic.mult, 1.0);
  assert.equal(basic.shieldBreak, 1);

  const taunt = fidelia.skills.find((s) => s.id === 'fidelia_a1')!;
  assert.equal(taunt.name, '横剑铁壁嘲讽');
  assert.equal(taunt.desc, '横持圣银长剑进入铁壁守势（受到伤害减半，防御 +35%）并吸引单体攻击。');
  assert.equal(taunt.tpCost, 1);
  assert.equal(taunt.special, 'taunt_guard');

  const ultA = fidelia.skills.find((s) => s.id === 'fidelia_a2')!;
  assert.equal(ultA.name, '奥义 · 圣银贯刺破阵');
  assert.equal(ultA.desc, '以剑脊震开敌方架势再接全力圣银贯刺，强力削减 3 格护盾。');
  assert.equal(ultA.tpCost, 3);
  assert.equal(ultA.mult, 1.9);
  assert.equal(ultA.shieldBreak, 3);

  // Weapon numeric stats strictly preserved
  assert.equal(weapon.baseAtk, 11);
  assert.equal(weapon.atkPerLevel, 5);
  assert.equal(weapon.bonusDefPerLevel, 5);

  // Zero forbidden terms across all Fidelia combat/character/theater strings
  const allFideliaTexts = [
    weapon.name,
    weapon.passiveDesc,
    fidelia.moniker,
    fidelia.roleLabel,
    fidelia.passiveName,
    fidelia.passiveDesc,
    fidelia.moduleLabels.A,
    fidelia.moduleLabels.B,
    ...fidelia.skills.flatMap((s) => [s.name, s.desc]),
    dossier.codename,
    dossier.passiveName,
    dossier.passiveDesc,
    ...dossier.skills.flatMap((s) => [s.name, s.desc]),
    reg.moniker,
    reg.poseDefault,
    ...theater.lines.map((l) => l.text),
  ];

  for (const text of allFideliaTexts) {
    for (const bad of forbidden) {
      assert.equal(text.includes(bad), false, `Forbidden term "${bad}" found in "${text}"`);
    }
  }

  // Verify live battle log produced by Fidelia taunt + basic has zero forbidden terms
  const meta = createDefaultMetaState();
  const run = createInitialRunState('CHAPTER_02', meta);
  let state = createBattleState('BATTLE_CH02_JAGER', run);
  state = {
    ...state,
    phase: 'player_turn',
    activeUnitId: 'fidelia',
    allies: state.allies.map((a) => (a.id === 'fidelia' ? { ...a, tp: 3 } : a)),
  };
  const { state: afterTaunt } = executeAllySkill(state, run, taunt, undefined, 1.0);
  const fideliaAfter = afterTaunt.allies.find((a) => a.id === 'fidelia')!;
  assert.equal(fideliaAfter.guarding, true);
  assert.equal(fideliaAfter.taunting, true);
  assert.ok(fideliaAfter.defMod >= 0.35);
  const lastLog = afterTaunt.logs[afterTaunt.logs.length - 1]?.text || '';
  assert.ok(lastLog.includes('横剑铁壁嘲讽'));
  for (const bad of forbidden) {
    assert.equal(lastLog.includes(bad), false);
  }
});

