import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  FIDELIA_ARMOR_EXPRESSION_MAP,
  FIDELIA_CASUAL_EXPRESSION_MAP,
  resolveCharacterExpressionSprite,
  resolveFideliaOutfit,
  setFideliaOutfitOverride,
} from '../config/expressionRegistry';
import {
  CHARACTER_REGISTRY,
  isOffscreenSpeaker,
  resolveCharacterBySpeaker,
} from '../config/assetRegistry';
import { createEmptyStageRoster, updateStageRoster } from './stageRoster';
import { normalizeScriptNodes } from './scriptNormalizer';
import { STORY_REGISTRY, normalizeDynamicScriptV2 } from '../config/storyRegistry';
import {
  AudioManager,
  type AudioElementLike,
  type BgmManifest,
} from '../utils/AudioManager';
import type { StoryNode } from '../types/game';

function createMockAudio(options?: { deferPlay?: boolean }) {
  const listeners = new Map<string, Set<() => void>>();
  let resolveDeferredPlay: (() => void) | null = null;
  let playCalls = 0;
  let pauseCalls = 0;

  const el: AudioElementLike & {
    getPlayCalls: () => number;
    getPauseCalls: () => number;
    flushDeferredPlay: () => void;
  } = {
    src: '',
    loop: false,
    preload: '',
    volume: 1,
    paused: true,
    ended: false,
    currentTime: 0,
    play() {
      playCalls += 1;
      el.paused = false;
      if (options?.deferPlay) {
        return new Promise<void>((resolve) => {
          resolveDeferredPlay = resolve;
        });
      }
      return Promise.resolve();
    },
    pause() {
      pauseCalls += 1;
      el.paused = true;
    },
    load() {
      // no-op
    },
    addEventListener(event: string, handler: () => void) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(handler);
    },
    removeEventListener(event: string, handler: () => void) {
      listeners.get(event)?.delete(handler);
    },
    getPlayCalls: () => playCalls,
    getPauseCalls: () => pauseCalls,
    flushDeferredPlay: () => {
      if (resolveDeferredPlay) {
        const fn = resolveDeferredPlay;
        resolveDeferredPlay = null;
        fn();
      }
    },
  };
  return el;
}

test('1. Strict anti-cross-outfit lock: Fidelia stays in armor across mainline/indoor scenes & all expressions', () => {
  setFideliaOutfitOverride('auto');

  const mainlineChapters = [
    'PROLOGUE',
    'CHAPTER_01',
    'CHAPTER_02',
    'EXPEDITION_Y2_Y3',
    'CHAPTER_03',
    'CHAPTER_04',
    'CHAPTER_05',
    'CHAPTER_06',
    'BRANCH_LOYAL_5ROUTES',
  ] as const;

  const casualOnlyTags = ['serious', 'surprised', 'worried', 'blush', 'shy_cover', 'gentle_smile', 'sad'];

  for (const ch of mainlineChapters) {
    for (const tag of casualOnlyTags) {
      const res = resolveCharacterExpressionSprite({
        charKey: 'fidelia',
        baseSrc: CHARACTER_REGISTRY.fidelia.src,
        chapterId: ch,
        node: {
          bg: 'BG-05_safehouse_attic',
          expression: tag,
          text: '请立即核查卷宗。',
        },
      });
      assert.equal(res.outfit, 'armor', `${ch} + tag=${tag} must lock to armor`);
      assert.ok(
        !res.src.includes('fidelia_casual'),
        `${ch} + tag=${tag} MUST NEVER borrow casual sprite: got ${res.src}`
      );
      if (tag === 'serious') {
        assert.equal(res.src, FIDELIA_ARMOR_EXPRESSION_MAP.angry);
      } else {
        assert.equal(res.src, FIDELIA_ARMOR_EXPRESSION_MAP.calm);
      }
    }
  }

  // Allowed casual scenarios: (a) manual override, (b) AFF_02_FIDELIA / daily afterstories, (c) explicit outfit-change text
  assert.equal(
    resolveFideliaOutfit('CHAPTER_01', { bg: 'BG-02_slum_street', text: '巡防。' }, 'casual'),
    'casual'
  );
  assert.equal(
    resolveFideliaOutfit('AFF_02_FIDELIA', { bg: 'BG-05_safehouse_attic', text: '今天难得安静。' }, 'auto'),
    'casual'
  );
  assert.equal(
    resolveFideliaOutfit('TRUE_ENDING_1V1_AFTERSTORIES', { bg: 'BG-13_wahrheit_parlor', text: '早安。' }, 'auto'),
    'casual'
  );
  assert.equal(
    resolveFideliaOutfit('CHAPTER_02', { bg: 'BG-05', text: '她卸甲换上了一件清爽的白衬衫。' }, 'auto'),
    'casual'
  );

  // Inside casual mode, casual expressions resolve normally
  const casualWorried = resolveCharacterExpressionSprite({
    charKey: 'fidelia',
    baseSrc: CHARACTER_REGISTRY.fidelia.src,
    chapterId: 'AFF_02_FIDELIA',
    node: { expression: 'worried', text: '你脸色不太好。' },
    fideliaOutfitOverride: 'auto',
  });
  assert.equal(casualWorried.outfit, 'casual');
  assert.equal(casualWorried.src, FIDELIA_CASUAL_EXPRESSION_MAP.worried);
});

test('2. Offscreen voices NEVER spawn portraits; Ch1 v7 opening (c1_n0037 -> c1_n0045/c1_n0048) self-test', () => {
  setFideliaOutfitOverride('auto');

  const offscreenLabels = [
    '门外女声',
    '门外传来的声音',
    '画外音',
    '菲德莉娅（画外音）',
    '远处的声音',
    '远处呼喊',
    '？？？',
    '???',
    '王城广播',
    '神秘声音',
  ];
  for (const label of offscreenLabels) {
    assert.equal(isOffscreenSpeaker(label), true, `Expected offscreen speaker: ${label}`);
    assert.equal(
      resolveCharacterBySpeaker(label, false),
      null,
      `Offscreen speaker "${label}" must NOT resolve to any character portrait`
    );
  }

  // Real Chapter 1 v7 opening sequence: safehouse attic -> "门外女声" -> meeting Fidelia on BG-02
  const ch1Entry = STORY_REGISTRY.find((e) => e.id === 'CHAPTER_01')!;
  const ch1Raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'public/data', ch1Entry.filename), 'utf8'));
  const ch1Graph = normalizeDynamicScriptV2(ch1Raw, ch1Entry).nodes;

  const nOpen = ch1Graph.c1_n0021;
  const nDoor = ch1Graph.c1_n0037;
  const nMeetNarration = ch1Graph.c1_n0045;
  const nMeetDialogue = ch1Graph.c1_n0048;
  assert.ok(nOpen && nDoor && nMeetNarration && nMeetDialogue, 'Chapter 1 v7 opening nodes must exist');
  assert.equal(nDoor.speaker, '门外女声');
  assert.ok((nDoor.text || '').includes('菲德莉娅·冯·凯特'));

  let roster = createEmptyStageRoster();
  for (const n of [nOpen, nDoor]) {
    roster = updateStageRoster(roster, {
      bg: n.bg,
      sprites: n.sprites,
      speaker: n.speaker,
      speakerId: n.speakerId,
      adultAwakened: false,
    });
  }

  // At c1_n0037 ("门外女声：王室近卫骑士团第一队队长，菲德莉娅·冯·凯特……"), Fidelia MUST NOT appear on stage
  assert.equal(
    roster.entries.some((e) => e.charKey === 'fidelia'),
    false,
    'Fidelia portrait must NOT appear during offscreen "门外女声" line (c1_n0037)'
  );

  // Advance outside the door onto BG-02, face-to-face with Fidelia
  for (const n of [nMeetNarration, nMeetDialogue]) {
    roster = updateStageRoster(roster, {
      bg: n.bg,
      sprites: n.sprites,
      speaker: n.speaker,
      speakerId: n.speakerId,
      adultAwakened: false,
    });
  }
  assert.deepEqual(
    roster.entries.map((e) => e.charKey),
    ['reven', 'fidelia']
  );

  const fideliaEntry = roster.entries.find((e) => e.charKey === 'fidelia')!;
  const fideliaExpr = resolveCharacterExpressionSprite({
    charKey: 'fidelia',
    baseSrc: fideliaEntry.char.src,
    chapterId: 'CHAPTER_01',
    node: nMeetDialogue,
    spriteId: fideliaEntry.lastSpriteId,
    fideliaOutfitOverride: 'auto',
  });
  assert.equal(fideliaExpr.outfit, 'armor', 'Meeting Fidelia in Ch1 must be in silver armor');
  assert.equal(
    fideliaExpr.src,
    FIDELIA_ARMOR_EXPRESSION_MAP.angry,
    'SPR_FIDELIA_STRICT in Ch1 opening must render white-silver armor (angry/serious), never casual white shirt'
  );
  assert.ok(!fideliaExpr.src.includes('casual'));
});

test('3. AudioManager dual-deck 0ms outgoing fade-out, same-MP3 continuity, transitionId cancellation, and preloading', async () => {
  const manifestPath = path.resolve(process.cwd(), 'public/data/bgm_manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as BgmManifest;

  const createdAudios: Array<ReturnType<typeof createMockAudio>> = [];
  let deferNextPlay = false;

  const mgr = new AudioManager({
    manifest,
    skipAutoFetch: true,
    audioFactory: () => {
      const a = createMockAudio({ deferPlay: deferNextPlay });
      createdAudios.push(a);
      return a;
    },
  });

  mgr.setMuted(false);
  mgr.setBgmVolume(0.5);

  // Start BGM-05 on Deck A
  await mgr.playBgm('BGM-05');
  const afterFirst = mgr.getDebugDeckState();
  assert.equal(afterFirst.activeDeckId, 'A');
  assert.equal(afterFirst.deckA?.src, '/assets/audio/bgm/05_warmth_under_crimson.mp3');
  const t1 = afterFirst.transitionId;

  // Continuity: BGM-11 falls back to BGM-05 -> exact same final .mp3 path -> MUST NOT switch decks or restart!
  assert.equal(
    mgr.resolveFinalAudioPath('BGM-11'),
    '/assets/audio/bgm/05_warmth_under_crimson.mp3'
  );
  await mgr.playBgm('BGM-11');
  const afterSameMp3 = mgr.getDebugDeckState();
  assert.equal(afterSameMp3.activeDeckId, 'A');
  assert.equal(afterSameMp3.transitionId, t1, 'Same final .mp3 must keep playing without new transition');

  // Simulate Deck A having audible volume, then switch to BGM-02 while Deck B play() is deferred (network wait)
  createdAudios[0].volume = 0.4;
  createdAudios[0].paused = false;
  deferNextPlay = true;

  // Switch to BGM-02: Deck A MUST begin fading out immediately at 0ms without awaiting Deck B!
  const switchPromise = mgr.playBgm('BGM-02');
  const midSwitch = mgr.getDebugDeckState();
  assert.equal(midSwitch.activeDeckId, 'B');
  assert.equal(midSwitch.deckB?.src, '/assets/audio/bgm/02_daylight_capital.mp3');
  assert.equal(midSwitch.transitionId, t1 + 1);
  // Deck B started mounting at volume 0 while Deck A is already in active fade-out
  assert.equal(midSwitch.deckB?.volume, 0);

  // Rapid skip to BGM-06 before Deck B even finished loading -> transitionId increments and supersedes BGM-02 cleanly
  deferNextPlay = false;
  const rapidPromise = mgr.playBgm('BGM-06');
  await rapidPromise;
  createdAudios[1].flushDeferredPlay();
  await switchPromise;

  const afterRapid = mgr.getDebugDeckState();
  assert.equal(afterRapid.activeDeckId, 'A');
  assert.equal(afterRapid.deckA?.src, '/assets/audio/bgm/06_crimson_crusade.mp3');
  assert.equal(afterRapid.transitionId, t1 + 2);

  // Preload chapter BGMs deduplicates aliases + fallbackTrackId to final .mp3 paths
  const preloaded = mgr.preloadBgms(['BGM-01', 'BGM-10', 'BGM-13', 'BGM-02', 'BGM-21']);
  assert.deepEqual(preloaded, [
    '/assets/audio/bgm/01_throne_of_lies.mp3',
    '/assets/audio/bgm/02_daylight_capital.mp3',
  ]);
  mgr.stopBgm(10);
});

test('4. normalizeScriptNodes aligns background switch with immediately following subtitle / 【BGM】 / 【SE】 directives', () => {
  const input: StoryNode[] = [
    {
      id: 's1_prev',
      chapterId: 'TEST',
      section: 'S1',
      type: 'narration',
      bg: 'BG-05_safehouse_attic',
      bgm: 'BGM-05',
      text: '安全屋里炉火正旺。',
      next: 's2_bg_change',
    },
    {
      id: 's2_bg_change',
      chapterId: 'TEST',
      section: 'S1',
      type: 'narration',
      bg: 'BG-02_slum_street',
      bgm: 'BGM-05',
      text: '推开木门，冷冽的晨雾瞬间涌了进来。',
      next: 's2_bgm_dir',
    },
    {
      id: 's2_bgm_dir',
      chapterId: 'TEST',
      section: 'S1',
      type: 'subtitle',
      bg: 'BG-02_slum_street',
      bgm: 'BGM-02',
      text: '【BGM】切入 BGM-02《白昼王都的巡礼》',
      next: 's2_se_dir',
    },
    {
      id: 's2_se_dir',
      chapterId: 'TEST',
      section: 'S1',
      type: 'narration',
      bg: 'BG-02_slum_street',
      bgm: 'BGM-02',
      text: '【SE】SE_DOOR_OPEN',
      next: 's2_dialogue',
    },
    {
      id: 's2_dialogue',
      chapterId: 'TEST',
      section: 'S1',
      type: 'dialogue',
      bg: 'BG-02_slum_street',
      bgm: 'BGM-02',
      speaker: '菲德莉娅',
      text: '「令牌确为王室真品。」',
      next: null,
    },
  ];

  const cleaned = normalizeScriptNodes(input);
  const firstNewBgNode = cleaned.find((n) => n.id === 's2_bg_change');
  assert.ok(firstNewBgNode);
  assert.equal(
    firstNewBgNode.bgm,
    'BGM-02',
    'New BGM from immediately following 【BGM】 directive must be hoisted onto the first visible node of the new BG'
  );

  // Also verify on real public/data JSON (aff_01_milia: aff_milia_s2_n0008..n0012 stripped -> n0013)
  const miliaEntry = STORY_REGISTRY.find((e) => e.id === 'AFF_01_MILIA')!;
  const rawMilia = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'public/data', miliaEntry.filename), 'utf8')
  );
  const loadedMilia = normalizeDynamicScriptV2(rawMilia, miliaEntry);
  assert.equal(loadedMilia.nodes['aff_milia_s2_n0008'], undefined);
  assert.equal(loadedMilia.nodes['aff_milia_s2_n0010'], undefined);
  const s2EntryId = loadedMilia.sectionEntryNodes['AFF_MILIA_S2'];
  assert.equal(s2EntryId, 'aff_milia_s2_n0013');
  assert.equal(
    loadedMilia.nodes[s2EntryId]?.bgm,
    'BGM-14',
    'aff_milia_s2_n0013 entry node must immediately synchronize with stripped BGM-14 directive'
  );
  assert.equal(
    loadedMilia.nodes[s2EntryId]?.bg,
    'BG-34_tower_balcony_dusk.webp',
    'aff_milia_s2_n0013 entry node must inherit explicit 【场景 / BG】 BG-34'
  );
});
