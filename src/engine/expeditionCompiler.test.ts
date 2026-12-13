import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPEDITION_DEFS,
  EXPEDITION_ORDER,
  applyExpeditionFinalRewards,
  evaluateTheaterQueueForSlot,
  getExpeditionStagePlan,
} from './expeditionCompiler';
import {
  EXPEDITION_Y2_Y3_GRAPH,
  createDefaultMetaState,
  createInitialRunState,
  getStoryNode,
  transitionToNextChapter,
} from './storyEngine';
import {
  BATTLE_ENCOUNTERS,
  computeHeroCombatStats,
  createBattleState,
  executeAllySkill,
  getUnitAvailableSkills,
} from './battleEngine';
import {
  isRealAssetAvailable,
  resolveBgAsset,
  resolveCharacterBySpriteId,
} from '../config/assetRegistry';

test('all 4 expeditions have 5/6/7/8 stages (26 battles total) and register cleanly in BATTLE_ENCOUNTERS', () => {
  assert.equal(EXPEDITION_ORDER.length, 4);
  assert.deepEqual(
    EXPEDITION_ORDER.map((e) => e.stages.length),
    [5, 6, 7, 8]
  );

  let totalBattles = 0;
  for (const exp of EXPEDITION_ORDER) {
    for (const st of exp.stages) {
      totalBattles += 1;
      const enc = BATTLE_ENCOUNTERS[st.battleId];
      assert.ok(enc, `Missing battle encounter ${st.battleId}`);
      assert.ok(enc.enemies.length > 0, `Battle ${st.battleId} must have enemies`);
    }
  }
  assert.equal(totalBattles, 26);
});

test('all sprites and BGs in EXPEDITION_Y2_Y3 resolve to real WebP assets (including yvresse and milia_child)', () => {
  const nodes = Object.values(EXPEDITION_Y2_Y3_GRAPH);
  assert.ok(nodes.length > 400);

  const yvresseEntry = resolveCharacterBySpriteId('yvresse');
  assert.ok(yvresseEntry && yvresseEntry.id === 'ivresse' && yvresseEntry.hasRealPortrait);
  assert.equal(isRealAssetAvailable(yvresseEntry.src), true);

  const miliaEntry = resolveCharacterBySpriteId('milia_child');
  assert.ok(miliaEntry && miliaEntry.id === 'milia' && miliaEntry.hasRealPortrait);
  assert.equal(isRealAssetAvailable(miliaEntry.src), true);

  for (const node of nodes) {
    if (node.bg) {
      const bg = resolveBgAsset(node.bg);
      assert.equal(isRealAssetAvailable(bg.src), true, `BG ${node.bg} -> ${bg.src} must exist`);
    }
    if (node.sprites) {
      for (const sp of node.sprites) {
        const ch = resolveCharacterBySpriteId(sp.id);
        assert.ok(ch && ch.hasRealPortrait, `Sprite ${sp.id} on ${node.id} must resolve to real portrait`);
        assert.equal(isRealAssetAvailable(ch.src), true, `Sprite ${sp.id} asset ${ch.src} must exist`);
      }
    }
  }
});

test('multi-wave battle (BATTLE_EXP01_S04) spawns Wave 2 upon clearing Wave 1', () => {
  const meta = createDefaultMetaState();
  const run = createInitialRunState('EXPEDITION_Y2_Y3', meta);
  const state = createBattleState('BATTLE_EXP01_S04', run);

  assert.equal(state.totalWaves, 2);
  assert.equal(state.currentWaveIndex, 0);
  assert.equal(state.enemies.length, 2);

  // Set wave 1 enemies to 1 HP and finish with an AoE/single strike
  state.enemies[0].hp = 1;
  state.enemies[1].hp = 0;

  const revenSkills = getUnitAvailableSkills('reven', run);
  const basic = revenSkills.find((s) => s.tpCost === 0)!;
  const { state: afterKill } = executeAllySkill(state, run, basic, state.enemies[0].id, 1.0);

  assert.equal(afterKill.phase, 'player_turn');
  assert.equal(afterKill.currentWaveIndex, 1);
  assert.equal(afterKill.enemies.length, 3);
  assert.ok(afterKill.logs.some((l) => l.text.includes('第 2/2 波敌军增援')));
});

test('camp buffs (buff_break_plus1) and permanentPartyGrowth apply accurately in combat', () => {
  const meta = createDefaultMetaState();
  const baseRun = createInitialRunState('EXPEDITION_Y2_Y3', meta);
  const baseStats = computeHeroCombatStats('reven', baseRun);

  const boostedRun = {
    ...baseRun,
    permanentPartyGrowth: { hp: 60, atk: 8, def: 6, spd: 4 },
  };
  const boostedStats = computeHeroCombatStats('reven', boostedRun);
  assert.equal(boostedStats.maxHp, baseStats.maxHp + 60);
  assert.equal(boostedStats.atk, baseStats.atk + 8);
  assert.equal(boostedStats.def, baseStats.def + 6);
  assert.equal(boostedStats.spd, baseStats.spd + 4);

  // Test buff_break_plus1 grants +1 extra shield break on weakness hit
  const stNormal = createBattleState('BATTLE_EXP01_S01', baseRun);
  const stBuffed = createBattleState('BATTLE_EXP01_S01', baseRun, { activeCampBuffs: ['buff_break_plus1'] });
  const targetNormal = stNormal.enemies[0];
  const targetBuffed = stBuffed.enemies[0];
  targetNormal.shield = 4;
  targetBuffed.shield = 4;
  targetNormal.weaknesses = ['slash'];
  targetBuffed.weaknesses = ['slash'];

  const slashSkill = getUnitAvailableSkills('reven', baseRun).find((s) => s.attr === 'slash' && s.tpCost === 0)!;
  const resNormal = executeAllySkill(stNormal, baseRun, slashSkill, targetNormal.id, 1.0);
  const resBuffed = executeAllySkill(stBuffed, baseRun, slashSkill, targetBuffed.id, 1.0);

  assert.equal(resNormal.state.enemies[0].shield, 3);
  assert.equal(resBuffed.state.enemies[0].shield, 2);
});

test('Final Boss #4 (BATTLE_EXP04_S08) triggers Phase 2 at <= 50% HP', () => {
  const meta = createDefaultMetaState();
  const run = createInitialRunState('EXPEDITION_Y2_Y3', meta);
  const st = createBattleState('BATTLE_EXP04_S08', run);
  const boss = st.enemies[0];
  assert.equal(boss.phase2TriggerHpPct, 50);
  boss.hp = Math.floor(boss.maxHp * 0.51);
  boss.shield = 0;
  boss.broken = true;

  const skill = getUnitAvailableSkills('reven', run)[0];
  const { state: afterHit } = executeAllySkill(st, run, skill, boss.id, 1.0);
  assert.equal(afterHit.enemies[0].phase2Activated, true);
  assert.ok(afterHit.enemies[0].atkMod >= 0.2);
});

test('NG+ Elite Skip filters stages to mid/final bosses while final rewards grant full merits/growth and 0 affection/trust', () => {
  assert.deepEqual(
    EXPEDITION_ORDER.map((e) => getExpeditionStagePlan(e, true).map((s) => s.stage)),
    [[3, 5], [3, 6], [3, 7], [3, 6, 8]]
  );

  const meta = createDefaultMetaState();
  const run = createInitialRunState('EXPEDITION_Y2_Y3', meta);
  const prevFideliaAff = run.heroines.fidelia.affection;
  const prevFideliaTrust = run.heroines.fidelia.trust;

  const exp1 = EXPEDITION_DEFS.EXP_Y2_SPRING_01;
  const { nextRun, nextMeta, felisBonusSilver } = applyExpeditionFinalRewards(run, meta, exp1, true);

  assert.equal(nextRun.macro.merits, run.macro.merits + 1);
  assert.equal(felisBonusSilver, 150);
  assert.equal(nextRun.macro.funds, run.macro.funds + 260 + 150);
  assert.equal(nextRun.permanentPartyGrowth?.hp, 60);
  assert.equal(nextRun.inventory.item_frost_bear_core, 1);
  assert.equal(nextRun.heroines.fidelia.affection, prevFideliaAff);
  assert.equal(nextRun.heroines.fidelia.trust, prevFideliaTrust);
  assert.ok(nextMeta.cleared_dungeons.includes('EXP_Y2_SPRING_01'));
});

test('all 4 seasonal intermissions chain cleanly, hide NG+ micro-FX in NG1, merge stray quote, and reach chapter_end', () => {
  // Walk full graph from exp01_intro to y2_y3_chapter_complete
  let cur = getStoryNode('EXPEDITION_Y2_Y3', 'exp01_intro');
  let steps = 0;
  const visitedSections = new Set<string>();

  while (cur && steps < 2000) {
    steps += 1;
    if (cur.section) visitedSections.add(cur.section);
    if (cur.id === 'y2_y3_chapter_complete') break;
    cur = cur.next ? getStoryNode('EXPEDITION_Y2_Y3', cur.next) : null;
  }

  assert.ok(cur && cur.id === 'y2_y3_chapter_complete' && cur.type === 'ending');
  assert.equal(cur.endingId, 'EXPEDITION_Y2_Y3_CLEAR');
  for (const sec of [
    'EXP_Y2_SPRING_01',
    'INT_Y2_SUMMER_01',
    'EXP_Y2_AUTUMN_02',
    'INT_Y2_WINTER_02',
    'EXP_Y3_SPRING_03',
    'INT_Y3_SUMMER_03',
    'EXP_Y3_AUTUMN_04',
    'INT_Y3_WINTER_04',
  ]) {
    assert.ok(visitedSections.has(sec), `Missing section ${sec} in main chain`);
  }

  // Stray quote merged cleanly
  assert.equal(getStoryNode('EXPEDITION_Y2_Y3', 'int_y2_winter_02_n0112'), null);
  const n111 = getStoryNode('EXPEDITION_Y2_Y3', 'int_y2_winter_02_n0111');
  assert.ok(n111 && n111.text?.endsWith('」'));

  // NG+ exclusive micro-FX lines flagged and stripped of technical prefix
  const ng1 = getStoryNode('EXPEDITION_Y2_Y3', 'int_y2_winter_02_n0102');
  const ng2 = getStoryNode('EXPEDITION_Y2_Y3', 'int_y3_winter_04_n0055');
  assert.equal(ng1?.isNgPlusOnly, true);
  assert.equal(ng2?.isNgPlusOnly, true);
  assert.ok(!ng1?.text?.includes('metaState'));
  assert.ok(!ng2?.text?.includes('metaState'));

  // All 4 intermission end nodes reduce soul_wear by 10 and record seen_scenes
  for (const [nodeId, sceneId] of [
    ['int_y2_summer_01_n0129', 'INT_Y2_SUMMER_01'],
    ['int_y2_winter_02_n0118', 'INT_Y2_WINTER_02'],
    ['int_y3_summer_03_n0134', 'INT_Y3_SUMMER_03'],
    ['int_y3_winter_04_n0083', 'INT_Y3_WINTER_04'],
  ]) {
    const endNode = getStoryNode('EXPEDITION_Y2_Y3', nodeId);
    assert.equal(endNode?.silentEffects?.protagonist?.soul_wear, -10, `${nodeId} soul_wear -10`);
    assert.equal(endNode?.recordSeenScene, sceneId, `${nodeId} recordSeenScene ${sceneId}`);
  }
});

test('theater queue formula min(2, max(1, ceil(Q / S))) paces vignettes across S1..S4', () => {
  const meta = createDefaultMetaState();
  const run = createInitialRunState('EXPEDITION_Y2_Y3', meta);
  // 6 eligible heroines in default post-Ch2 state:
  // S1 (S=4): ceil(6/4)=2 -> 2 triggered
  const s1 = evaluateTheaterQueueForSlot(run, 'S1');
  assert.equal(s1.totalQueueSize, 6);
  assert.equal(s1.triggered.length, 2);

  // Mark those 2 viewed -> 4 left, S2 (S=3): ceil(4/3)=2 -> 2 triggered
  const run2 = { ...run, viewedTheaters: s1.triggered.map((v) => v.id) };
  const s2 = evaluateTheaterQueueForSlot(run2, 'S2');
  assert.equal(s2.triggered.length, 2);

  // Mark those 2 viewed -> 2 left, S3 (S=2): ceil(2/2)=1 -> 1 triggered
  const run3 = { ...run2, viewedTheaters: [...run2.viewedTheaters, ...s2.triggered.map((v) => v.id)] };
  const s3 = evaluateTheaterQueueForSlot(run3, 'S3');
  assert.equal(s3.triggered.length, 1);

  // Chapter 2 transition preserves progression into EXPEDITION_Y2_Y3
  const ch2Run = createInitialRunState('CHAPTER_02', meta);
  ch2Run.macro.funds = 500;
  const transitioned = transitionToNextChapter(ch2Run, 'EXPEDITION_Y2_Y3', meta);
  assert.equal(transitioned.chapterId, 'EXPEDITION_Y2_Y3');
  assert.equal(transitioned.currentNodeId, 'exp01_intro');
  assert.equal(transitioned.macro.funds, 500);
  assert.deepEqual(transitioned.party.support, ['milia', 'felis', 'aurelia']);
});
