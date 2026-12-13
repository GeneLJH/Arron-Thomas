import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STAGE_SLOT_PERCENTAGES,
  createEmptyStageRoster,
  extractCanonicalCharKey,
  getSlotLeftPercent,
  updateStageRoster,
} from './stageRoster';

test('Adaptive 1..5 slot percentages match exact fixed coordinates', () => {
  assert.deepEqual(STAGE_SLOT_PERCENTAGES[1], [50]);
  assert.deepEqual(STAGE_SLOT_PERCENTAGES[2], [28, 72]);
  assert.deepEqual(STAGE_SLOT_PERCENTAGES[3], [20, 50, 80]);
  assert.deepEqual(STAGE_SLOT_PERCENTAGES[4], [15, 38, 62, 85]);
  assert.deepEqual(STAGE_SLOT_PERCENTAGES[5], [11, 30.5, 50, 69.5, 89]);
  assert.equal(getSlotLeftPercent(0, 2), 28);
  assert.equal(getSlotLeftPercent(1, 2), 72);
  assert.equal(getSlotLeftPercent(2, 5), 50);
});

test('extractCanonicalCharKey strips sprite prefixes and expression suffixes consistently', () => {
  assert.equal(extractCanonicalCharKey('SPR_KAREN_ANGRY'), 'karen');
  assert.equal(extractCanonicalCharKey('SPR_KAREN_SMILE'), 'karen');
  assert.equal(extractCanonicalCharKey('SPR_REVEN_KNEEL'), 'reven');
  assert.equal(extractCanonicalCharKey('CHAR_MILIA_CHILD'), 'milia');
  assert.equal(extractCanonicalCharKey('CHAR_MILIA_ADULT'), 'milia_adult');
});

test('Two-character back-and-forth dialogue NEVER swaps or reorders horizontal slots', () => {
  let roster = createEmptyStageRoster();

  // Beat 1: Reven (left) & Fidelia (right), Reven speaks
  roster = updateStageRoster(roster, {
    bg: 'BG-02_slum_street',
    sprites: [
      { id: 'SPR_FIDELIA_ALERT', pos: 'right' },
      { id: 'SPR_REVEN_NORMAL', pos: 'left' },
    ],
    speaker: '雷文',
  });
  assert.deepEqual(
    roster.entries.map((e) => e.charKey),
    ['reven', 'fidelia'],
    'Initial beat sorts by left < center < right'
  );

  // Beat 2: Same BG, Fidelia speaks (even if JSON lists Fidelia first or reverses pos!)
  roster = updateStageRoster(roster, {
    bg: 'BG-02_slum_street',
    sprites: [
      { id: 'SPR_FIDELIA_ANGRY', pos: 'left' },
      { id: 'SPR_REVEN_CALM', pos: 'right' },
    ],
    speaker: '菲德莉娅',
  });
  assert.deepEqual(
    roster.entries.map((e) => e.charKey),
    ['reven', 'fidelia'],
    'Switching speaker to Fidelia must NOT reorder existing indices'
  );

  // Beat 3: Same BG, sprites omitted / empty [], Reven speaks again
  roster = updateStageRoster(roster, {
    bg: 'BG-02_slum_street',
    sprites: [],
    speaker: '雷文',
  });
  assert.deepEqual(
    roster.entries.map((e) => e.charKey),
    ['reven', 'fidelia'],
    'Empty sprites array on same bg preserves full stageRoster and exact slot indices'
  );
});

test('Ensemble scene supports 5 characters and replaces ONLY the LRU slot in-place when a 6th character speaks', () => {
  let roster = createEmptyStageRoster();

  // Add 5 characters sequentially on the same BG
  const order = ['雷文', '菲德莉娅', '米蕾', '卡莲', '菲莉丝'];
  for (const speaker of order) {
    roster = updateStageRoster(roster, {
      bg: 'BG-07_tavern_hall',
      sprites: [],
      speaker,
    });
  }
  assert.deepEqual(
    roster.entries.map((e) => e.charKey),
    ['reven', 'fidelia', 'milia', 'karen', 'felis']
  );

  // Reven speaks again so Fidelia (index 1) becomes the least-recently-spoken (LRU) character!
  roster = updateStageRoster(roster, {
    bg: 'BG-07_tavern_hall',
    sprites: [],
    speaker: '雷文',
  });
  assert.deepEqual(
    roster.entries.map((e) => e.charKey),
    ['reven', 'fidelia', 'milia', 'karen', 'felis']
  );

  // 6th character (Anima) speaks -> must replace ONLY index 1 (fidelia, LRU) in-place!
  roster = updateStageRoster(roster, {
    bg: 'BG-07_tavern_hall',
    sprites: [],
    speaker: '安妮玛',
  });
  assert.equal(roster.entries.length, 5, 'Stage caps at 5 slots');
  assert.deepEqual(
    roster.entries.map((e) => e.charKey),
    ['reven', 'anima', 'milia', 'karen', 'felis'],
    '6th character replaces ONLY LRU slot (index 1) while all other 4 slots remain immovable'
  );
});

test('Stage roster resets ONLY when scene bg genuinely changes', () => {
  let roster = createEmptyStageRoster();
  roster = updateStageRoster(roster, {
    bg: 'BG-02_slum_street',
    sprites: [
      { id: 'SPR_REVEN', pos: 'left' },
      { id: 'SPR_FIDELIA', pos: 'right' },
    ],
    speaker: '雷文',
  });
  assert.equal(roster.entries.length, 2);

  // Same BG with no sprites and narrator -> keeps roster intact
  roster = updateStageRoster(roster, {
    bg: 'BG-02_slum_street',
    speaker: '旁白',
  });
  assert.deepEqual(
    roster.entries.map((e) => e.charKey),
    ['reven', 'fidelia']
  );

  // New BG -> resets stageRoster cleanly
  roster = updateStageRoster(roster, {
    bg: 'BG-05_safehouse_attic',
    sprites: [{ id: 'CHAR_MILIA_CHILD', pos: 'center' }],
    speaker: '幼年米蕾',
  });
  assert.deepEqual(
    roster.entries.map((e) => e.charKey),
    ['milia']
  );
});

test('Scene changes on the SAME bg and explicit exitCharKeys clear departed characters (Marcus/Victor) while same-scene choice branches retain Aurelia', () => {
  let roster = createEmptyStageRoster();

  // Scene 2-1-1: Reven, Fidelia, Marcus, Victor on snow merchant street
  for (const spk of ['雷文', '菲德莉娅', '马库斯', '维克多']) {
    roster = updateStageRoster(roster, {
      bg: 'BG-09_merchant_plaza_snow.webp',
      sceneKey: 'Scene 2-1-1',
      speaker: spk,
    });
  }
  assert.deepEqual(
    roster.entries.map((e) => e.charKey),
    ['reven', 'fidelia', 'marcus', 'boss_victor']
  );

  // Mid-scene explicit exit when Marcus drags Victor behind the gate
  roster = updateStageRoster(roster, {
    bg: 'BG-09_merchant_plaza_snow.webp',
    sceneKey: 'Scene 2-1-1',
    exitCharKeys: ['marcus', 'boss_victor'],
    speaker: '旁白',
  });
  assert.deepEqual(
    roster.entries.map((e) => e.charKey),
    ['reven', 'fidelia'],
    'Explicit exitCharKeys immediately removes Marcus and Victor'
  );

  // Even if Marcus/Victor were still on stage, switching sceneKey (Scene 2-1-1 -> Scene 2-1-2) on the SAME bg force-clears them
  roster = updateStageRoster(roster, {
    bg: 'BG-09_merchant_plaza_snow.webp',
    sceneKey: 'Scene 2-1-1',
    speaker: '马库斯',
  });
  roster = updateStageRoster(roster, {
    bg: 'BG-09_merchant_plaza_snow.webp',
    sceneKey: 'Scene 2-1-2',
    sprites: [
      { id: 'SPR_REVEN', pos: 'left' },
      { id: 'SPR_FIDELIA', pos: 'right' },
    ],
    speaker: '旁白',
  });
  assert.deepEqual(
    roster.entries.map((e) => e.charKey),
    ['reven', 'fidelia'],
    'Same-BG scene transition clears stale Scene 2-1-1 characters cleanly'
  );

  // Aurelia enters Scene 2-1-2, then choice overlay runs (preserveOnly: true), then enters Branch 2-A narration
  roster = updateStageRoster(roster, {
    bg: 'BG-09_merchant_plaza_snow.webp',
    sceneKey: 'Scene 2-1-2',
    speaker: '清脆骄纵的少女声',
  });
  roster = updateStageRoster(roster, {
    bg: 'BG-09_merchant_plaza_snow.webp',
    sceneKey: 'Scene 2-1-2',
    preserveOnly: true,
  });
  roster = updateStageRoster(roster, {
    bg: 'BG-09_merchant_plaza_snow.webp',
    sceneKey: 'Scene 2-1-2',
    sprites: [
      { id: 'SPR_REVEN', pos: 'left' },
      { id: 'SPR_FIDELIA', pos: 'center' },
      { id: 'SPR_AURELIA', pos: 'right' },
    ],
    speaker: '旁白',
  });
  assert.deepEqual(
    roster.entries.map((e) => e.charKey),
    ['reven', 'fidelia', 'aurelia'],
    'Entering Branch 2-A preserves Reven, Fidelia, and Aurelia without dropping Aurelia'
  );
});

