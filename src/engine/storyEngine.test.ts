import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CHAPTER1_GRAPH,
  CHAPTER2_GRAPH,
  PROLOGUE_GRAPH,
  applyStoryEffects,
  canAssignAllyToTask,
  createDefaultMetaState,
  createInitialRunState,
  enableVoluntaryNgPlus,
  evaluateConditionBranch,
  formatHudTimestamp,
  isDirectorInstructionLine,
  paginateDialogueText,
  resolveEndingMetaUpdate,
  rewindFromEarlyBadEnd,
  sanitizeChoiceLabel,
  sanitizeDialogueText,
  settleActiveAssignments,
} from './storyEngine';
import {
  AVAILABLE_REAL_ASSETS,
  CHARACTER_REGISTRY,
  UI_ASSETS,
  isRealAssetAvailable,
  resolveAssetUrl,
  resolveCgAsset,
  resolveCharacterBySpeaker,
  resolveCharacterBySpriteId,
  resolveNgPlusRealityCg,
} from '../config/assetRegistry';
import { parseCh2StateDelta } from './chapter2Compiler';
import { collectChapterAssetUrls, collectLookaheadAssetUrls } from '../utils/imagePreloader';
import { applyRewindSoulWear } from '../utils/storage';
import { resolveAndroidBackAction } from '../utils/androidBackHandler';
import { applyExpGain, expRequiredForNextLevel, WORLD_MAP_LANDMARKS } from '../data/gameCatalog';
import type { StoryNode } from '../types/game';

test('Prologue, Ch1, and compiled Ch2 graphs load with expected entry and key nodes', () => {
  assert.ok(PROLOGUE_GRAPH.p1_001, 'Prologue entry node exists');
  assert.ok(PROLOGUE_GRAPH.p3_four_choice, 'Prologue four-choice node exists');
  assert.ok(CHAPTER1_GRAPH.c1_s1_001, 'Ch1 entry node exists');
  assert.ok(CHAPTER1_GRAPH.c1_s2_sandbox, 'Ch1 Turn 1 sandbox exists');
  assert.ok(CHAPTER2_GRAPH.c2_n0001, 'Ch2 entry node exists');
  assert.equal(CHAPTER2_GRAPH.c2_n0001.next, 'c2_n0007', 'Ch2 skips outline bullets c2_n0002..c2_n0006');
  assert.ok(CHAPTER2_GRAPH.ch2_sandbox_t1, 'Ch2 Turn 1 sandbox compiled');
  assert.ok(CHAPTER2_GRAPH.ch2_victor_bomb_branch, 'Ch2 Victor bomb condition branch compiled');
  assert.ok(CHAPTER2_GRAPH.c2_ending_clear, 'Ch2 clear ending compiled');
});

test('Ch2 compiler transforms choice_header into interactive branching choices that never replay sibling branches', () => {
  const choiceNode = CHAPTER2_GRAPH.c2_n0027;
  assert.equal(choiceNode.type, 'choice');
  assert.equal(choiceNode.choices?.length, 2);

  const opt1 = choiceNode.choices![0];
  const opt2 = choiceNode.choices![1];
  assert.notEqual(opt1.next, opt2.next);

  // Trace option 1 until reaching Scene 2-1-2 (c2_n0063) — must never visit branch 1-B (c2_n0047..c2_n0062)
  let cur: string | null | undefined = opt1.next;
  const visited = new Set<string>();
  let reachedMerge = false;
  for (let i = 0; i < 60 && cur; i++) {
    assert.ok(!cur.startsWith('c2_n0047') && cur !== 'c2_n0049', `Should not enter sibling branch 1-B: visited ${cur}`);
    if (cur === 'c2_n0063') {
      reachedMerge = true;
      break;
    }
    visited.add(cur);
    cur = CHAPTER2_GRAPH[cur]?.next;
  }
  assert.equal(reachedMerge, true, 'Branch 1-A cleanly merges into Scene 2-1-2 (c2_n0063)');
});

test('Ch2 state_delta parser extracts funds, affection, trust, district_intel, clues, and inventory cleanly', () => {
  const parsed = parseCh2StateDelta(
    "（系统结算：funds -5 银币，trust['ticta'] +15，affection['ticta'] +10，royal_alert -5%，district_intel['black_market'] +15，获得 item_armor_piercer_proto ×1）"
  );
  assert.equal(parsed.macro?.funds, -5);
  assert.equal(parsed.trust?.ticta, 15);
  assert.equal(parsed.affection?.ticta, 10);
  assert.equal(parsed.macro?.royal_alert, -5);
  assert.equal(parsed.district_intel?.black_market, 15);
  assert.equal(parsed.addInventory?.item_armor_piercer_proto, 1);
});

test('Ch2 Victor bomb condition_branch routes to 4-C with prototype bomb and 4-D without', () => {
  const meta = createDefaultMetaState();
  const baseRun = createInitialRunState('CHAPTER_02', meta);
  const branchNode = CHAPTER2_GRAPH.ch2_victor_bomb_branch;

  assert.equal(evaluateConditionBranch(baseRun, branchNode), 'c2_n0485');
  const withBomb = applyStoryEffects(baseRun, { addInventory: { item_armor_piercer_proto: 1 } });
  assert.equal(evaluateConditionBranch(withBomb, branchNode), 'c2_n0467');
});

test('Choice label sanitizer strips spoiler stat previews while keeping action copy intact', () => {
  const cleaned = sanitizeChoiceLabel('帮安妮玛垫付药费（银币-10，安妮玛好感+15）');
  assert.equal(cleaned, '帮安妮玛垫付药费');
});

test('WorldMapHub exposes all 9 Eldon landmarks with exact coordinates', () => {
  assert.equal(WORLD_MAP_LANDMARKS.length, 9);
  const safehouse = WORLD_MAP_LANDMARKS.find((l) => l.id === 'loc_safehouse');
  assert.deepEqual({ x: safehouse?.xPct, y: safehouse?.yPct }, { x: 22, y: 68 });
});

test('Soul wear adds +8 on pre-Ch4 rewind and 0 post-Ch4, while EXP curve follows round(60 * L^1.55)', () => {
  const meta = createDefaultMetaState();
  const run = createInitialRunState('CHAPTER_01', meta);
  assert.equal(run.protagonist.soul_wear, 0);

  const rewound = applyRewindSoulWear(run, true);
  assert.equal(rewound.protagonist.soul_wear, 8);

  const postCh4 = applyRewindSoulWear(rewound, false);
  assert.equal(postCh4.protagonist.soul_wear, 8);

  assert.equal(expRequiredForNextLevel(1), 60);
  assert.equal(expRequiredForNextLevel(2), Math.round(60 * Math.pow(2, 1.55)));
  const lvRes = applyExpGain(1, 0, 60);
  assert.equal(lvRes.level, 2);
  assert.equal(lvRes.leveledUp, true);
});

test('Prologue early Bad End (kill Milia) unlocks BAD_END_00 ONLY without NG+ or soul_wear and rewinds purely to p3_four_choice', () => {
  const badEndNode = PROLOGUE_GRAPH.p3_short_end_01;
  assert.ok(badEndNode, 'p3_short_end_01 exists');
  assert.equal(badEndNode.endingId, 'BAD_END_00');
  assert.equal(badEndNode.endingCategory, 'early_bad_end');
  assert.equal(badEndNode.unlockNgPlus, false);
  assert.equal(badEndNode.rewindTargetNodeId, 'p3_four_choice');
  assert.equal(PROLOGUE_GRAPH.p3_c_future.theme, 'chaos_tyrant');

  const meta = createDefaultMetaState();
  const outcome = resolveEndingMetaUpdate(meta, badEndNode);
  assert.deepEqual(outcome.meta.endings_unlocked, ['BAD_END_00']);
  assert.equal(outcome.meta.ng_plus_active, false, 'BAD_END_00 must NEVER set ng_plus_active = true');
  assert.equal(outcome.autoUnlockedNgPlus, false);
  assert.equal(outcome.offerVoluntaryNgPlus, false);

  const runBeforeRewind = {
    ...createInitialRunState('PROLOGUE', outcome.meta),
    currentNodeId: 'p3_short_end_01',
    uiTheme: 'chaos_tyrant' as const,
  };
  const rewound = rewindFromEarlyBadEnd(runBeforeRewind, 'p3_four_choice');
  assert.equal(rewound.currentNodeId, 'p3_four_choice');
  assert.equal(rewound.uiTheme, 'royal_illusion');
  assert.equal(rewound.protagonist.soul_wear, 0, 'Early Bad End rewind must NOT add soul_wear');
  assert.equal(rewound.flags.ng_plus_active, false);
});

test('Strict NG+ policy: mid_branch offers voluntary opt-in, while final_chapter auto-unlocks NG+', () => {
  const baseMeta = createDefaultMetaState();

  const midBranchNode: StoryNode = {
    id: 'ch4_mid_branch_end',
    type: 'ending',
    endingId: 'MID_BRANCH_01',
    endingCategory: 'mid_branch',
    rewindTargetNodeId: 'ch4_split_choice',
    title: '中期分岔结局',
  };
  const midRes = resolveEndingMetaUpdate(baseMeta, midBranchNode);
  assert.equal(midRes.meta.ng_plus_active, false, 'Mid-branch ending must not force NG+');
  assert.equal(midRes.offerVoluntaryNgPlus, true);
  assert.ok(midRes.meta.endings_unlocked.includes('MID_BRANCH_01'));

  const optedIn = enableVoluntaryNgPlus(midRes.meta);
  assert.equal(optedIn.ng_plus_active, true, 'Voluntary opt-in enables NG+');

  const finalNode: StoryNode = {
    id: 'ch5_true_ending',
    type: 'ending',
    endingId: 'TRUE_END_01',
    endingCategory: 'final_chapter',
    title: '终章真结局',
  };
  const finalRes = resolveEndingMetaUpdate(baseMeta, finalNode);
  assert.equal(finalRes.meta.ng_plus_active, true, 'Final chapter ending automatically unlocks NG+');
  assert.equal(finalRes.autoUnlockedNgPlus, true);
  assert.ok(finalRes.meta.endings_unlocked.includes('TRUE_END_01'));
});

test('paginateDialogueText splits long >78-char Chinese lines cleanly along punctuation without losing text', () => {
  const shortLine = '雨滴顺着残破的石檐坠落，昏黄的提灯在冷雾中微微摇晃。';
  assert.deepEqual(paginateDialogueText(shortLine, 78), [shortLine]);

  const longLine =
    '冷雨如针般刺透贫民窟的石板小巷，远处的纯白钟楼在浓雾后隐约敲响了午夜的十二下钟声。怀表在胸口剧烈发烫，指针逆向震颤着发出细碎的金属哀鸣！他紧紧握住剑柄，低声吐出一口白雾；身后的红披风少女却轻轻拉住了他的衣角。';
  const pages = paginateDialogueText(longLine, 78);
  assert.ok(pages.length >= 2, 'Long line > 78 chars must split into multiple pages');
  for (const page of pages) {
    assert.ok(page.length <= 78, `Each page must be <= 78 chars, got ${page.length}`);
  }
  assert.equal(pages.join(''), longLine, 'Concatenated pages preserve exact original text');
});

test('All 64 manifest v2 WebP assets (17 sprites incl. Reven, 27 BGs, 6 mobs, 5 Prologue CGs, UI & 8-frame SD) exist on disk and resolve cleanly', () => {
  // Every single registered real asset MUST physically exist under public/
  assert.ok(AVAILABLE_REAL_ASSETS.size >= 64, `Expected >= 64 real WebP assets, got ${AVAILABLE_REAL_ASSETS.size}`);
  for (const relUrl of AVAILABLE_REAL_ASSETS) {
    assert.ok(relUrl.startsWith('./assets/'), `Offline APK asset must use relative ./assets/ path: ${relUrl}`);
    const diskPath = path.join(process.cwd(), 'public', relUrl.replace(/^(\.\/|\/)+/, ''));
    assert.ok(fs.existsSync(diskPath), `Missing real WebP asset on disk: ${diskPath}`);
  }

  assert.ok(AVAILABLE_REAL_ASSETS.has(UI_ASSETS.dialogueBox));
  assert.ok(AVAILABLE_REAL_ASSETS.has(UI_ASSETS.worldMapHub));
  assert.ok(AVAILABLE_REAL_ASSETS.has(UI_ASSETS.titleBg));
  assert.ok(AVAILABLE_REAL_ASSETS.has(UI_ASSETS.titleEmblemWatch));
  assert.ok(AVAILABLE_REAL_ASSETS.has(UI_ASSETS.pocketWatch3States));
  assert.ok(AVAILABLE_REAL_ASSETS.has(UI_ASSETS.miliaSdChild));
  assert.ok(AVAILABLE_REAL_ASSETS.has(UI_ASSETS.miliaSdAdult));

  const realPortraitIds = [
    'reven',
    'milia',
    'milia_adult',
    'fidelia',
    'memoria',
    'felis',
    'blanche',
    'anima',
    'karen',
    'aurelia',
    'noor',
    'ticta',
    'ivresse',
    'elena',
    'claire',
    'soleil',
    'luna',
  ];
  for (const id of realPortraitIds) {
    const entry = CHARACTER_REGISTRY[id];
    assert.ok(entry?.hasRealPortrait, `${id} should have hasRealPortrait=true`);
    assert.ok(entry.src.startsWith('./assets/'), `${id} src must be relative: ${entry.src}`);
    assert.ok(AVAILABLE_REAL_ASSETS.has(entry.src), `${entry.src} must exist in AVAILABLE_REAL_ASSETS`);
    assert.ok(
      fs.existsSync(path.join(process.cwd(), 'public', entry.src.replace(/^(\.\/|\/)+/, ''))),
      `Real WebP file must exist on disk for ${id}: public/${entry.src}`
    );
  }

  // Verify Reven & Felis & heroines map to ./assets/sprites/ without placeholder fallback
  assert.equal(resolveCharacterBySpriteId('SPR_REVEN_SERIOUS')?.src, './assets/sprites/00_雷文_绯红披风单手剑.webp');
  assert.equal(resolveCharacterBySpeaker('雷文')?.src, './assets/sprites/00_雷文_绯红披风单手剑.webp');
  assert.equal(resolveCharacterBySpriteId('SPR_FELIS_CAUGHT')?.id, 'felis');
  assert.equal(resolveCharacterBySpriteId('SPR_FELIS_CAUGHT')?.hasRealPortrait, true);
  assert.equal(resolveCharacterBySpriteId('SPR_FELIS_CAUGHT')?.src, './assets/sprites/04_菲莉丝_皮质背心热裤.webp');
  assert.equal(resolveCharacterBySpriteId('SPR_FELIS_SMILE')?.src, './assets/sprites/04_菲莉丝_皮质背心热裤.webp');
  assert.equal(resolveCharacterBySpeaker('菲莉丝')?.src, './assets/sprites/04_菲莉丝_皮质背心热裤.webp');
  assert.equal(resolveCharacterBySpeaker('菲莉丝·克莱')?.src, './assets/sprites/04_菲莉丝_皮质背心热裤.webp');
  assert.equal(resolveCharacterBySpeaker('黑夜银铃')?.src, './assets/sprites/04_菲莉丝_皮质背心热裤.webp');

  const heroineChecks: Array<[string, string, string]> = [
    ['SPR_FIDELIA_STRICT', '菲德莉娅', 'fidelia'],
    ['SPR_MEMORIA_NORMAL', '梅莫莉亚', 'memoria'],
    ['SPR_BLANCHE_NORMAL', '布兰琪', 'blanche'],
    ['SPR_ANIMA_GENTLE', '安妮玛', 'anima'],
    ['SPR_KAREN_ANGRY', '卡莲', 'karen'],
    ['SPR_AURELIA_SMUG', '奥蕾莉亚', 'aurelia'],
    ['SPR_NOOR_STEALTH', '努尔', 'noor'],
    ['SPR_TICTA_EXCITED', '蒂克塔', 'ticta'],
    ['SPR_IVRESSE_SMILE', '伊芙蕾丝', 'ivresse'],
    ['SPR_ELENA_CALM', '埃琳娜', 'elena'],
    ['SPR_CLAIRE_WORRIED', '克莱尔', 'claire'],
    ['SPR_SOLEIL_PRAY', '索莱尔', 'soleil'],
    ['SPR_LUNA_QUIET', '露娜', 'luna'],
  ];
  for (const [spr, spk, expectedId] of heroineChecks) {
    assert.equal(resolveCharacterBySpriteId(spr)?.id, expectedId);
    assert.equal(resolveCharacterBySpriteId(spr)?.hasRealPortrait, true);
    assert.equal(resolveCharacterBySpeaker(spk)?.id, expectedId);
    assert.equal(resolveCharacterBySpeaker(spk)?.hasRealPortrait, true);
  }

  assert.equal(resolveCharacterBySpeaker('幼年米蕾')?.src, './assets/sprites/01_米蕾_幼年麻布衣.webp');
  assert.equal(resolveCharacterBySpeaker('成年米蕾')?.src, './assets/sprites/01_米蕾_成年红披风.webp');
  assert.equal(resolveCharacterBySpriteId('CHAR_MILIA_CHILD')?.src, './assets/sprites/01_米蕾_幼年麻布衣.webp');
  assert.equal(resolveCharacterBySpriteId('CHAR_MILIA_ADULT')?.src, './assets/sprites/01_米蕾_成年红披风.webp');

  // Verify resolveAssetUrl & backward-compatible isRealAssetAvailable normalization
  assert.equal(resolveAssetUrl('/assets/ui/title_bg_crimson_throne.webp'), './assets/ui/title_bg_crimson_throne.webp');
  assert.equal(isRealAssetAvailable('/assets/ui/title_bg_crimson_throne.webp'), true);
  assert.equal(isRealAssetAvailable('./assets/ui/title_bg_crimson_throne.webp'), true);

  // Verify Prologue Section 1 shows clockless burning throne first (p1_002..p1_c1_b), then CG-P01a -> CG-P01b at pocket-watch reveal
  assert.equal(PROLOGUE_GRAPH.p1_003?.cgId, undefined);
  assert.equal(PROLOGUE_GRAPH.p1_005?.cgId, undefined);
  assert.equal(PROLOGUE_GRAPH.p1_003?.bg, 'BG-20_throne_burning');
  assert.ok((PROLOGUE_GRAPH.p1_003?.sprites?.length || 0) >= 2, 'p1_003 renders Reven + Rex sprites over BG-20_throne_burning');
  assert.equal(PROLOGUE_GRAPH.p1_006?.cgId, 'CG-P01a');
  assert.equal(PROLOGUE_GRAPH.p1_008?.cgId, 'CG-P01b');
  assert.equal(PROLOGUE_GRAPH.p1_010?.cgId, 'CG-P01b');
  assert.equal(PROLOGUE_GRAPH.p3_001?.cgId, 'CG-P02a');
  assert.equal(PROLOGUE_GRAPH.p3_branch_b?.cgId, 'CG-P02b');
  assert.equal(PROLOGUE_GRAPH.p3_ab_merge?.cgId, 'CG-P03');
  assert.equal(PROLOGUE_GRAPH.p3_ab_merge?.hideSprites, true);
  assert.equal(PROLOGUE_GRAPH.p2_001b !== undefined, true, 'Prologue v4 Galgame split node p2_001b exists');
});

test('Ch1 blacksmith forging dialogue chain splits c1_s4_b1_1_ext1 into 7 beats linking back to ext2 and updates ext3_p2', () => {
  const expectedChain: Array<{ id: string; speaker: string; next: string }> = [
    { id: 'c1_s4_b1_1_ext1', speaker: '加雷斯', next: 'c1_s4_b1_1_ext1_b2' },
    { id: 'c1_s4_b1_1_ext1_b2', speaker: '雷文', next: 'c1_s4_b1_1_ext1_b3' },
    { id: 'c1_s4_b1_1_ext1_b3', speaker: '加雷斯', next: 'c1_s4_b1_1_ext1_b4' },
    { id: 'c1_s4_b1_1_ext1_b4', speaker: '雷文', next: 'c1_s4_b1_1_ext1_b5' },
    { id: 'c1_s4_b1_1_ext1_b5', speaker: '加雷斯', next: 'c1_s4_b1_1_ext1_b6' },
    { id: 'c1_s4_b1_1_ext1_b6', speaker: '卡莲', next: 'c1_s4_b1_1_ext1_b7' },
    { id: 'c1_s4_b1_1_ext1_b7', speaker: '菲德莉娅', next: 'c1_s4_b1_1_ext2' },
  ];

  for (const step of expectedChain) {
    const node = CHAPTER1_GRAPH[step.id];
    assert.ok(node, `Node ${step.id} should exist in CHAPTER1_GRAPH`);
    assert.equal(node.section, 'CH01_04_REV');
    assert.equal(node.bg, 'BG-06_blackmarket_alley');
    assert.equal(node.speaker, step.speaker);
    assert.equal(node.next, step.next);
  }

  assert.equal(
    CHAPTER1_GRAPH.c1_s4_b1_1_ext3_p2?.text,
    '小子，看在这二十枚银币、还有你没真伸手扒拉老头子烤红薯的份上，白送你一句保命的实话——斯卡尔那种满脑子肥油、连大字都不识几个的粗胚，哪来的门路弄到王室的紫红火漆印？'
  );
});

test('sanitizeDialogueText removes Chinese/English parentheticals cleanly and ZERO dialogue nodes across all chapters retain parentheses', () => {
  assert.equal(
    sanitizeDialogueText('两个月前（11 月 16 日）黑牙帮……'),
    '两个月前黑牙帮……'
  );
  assert.equal(
    sanitizeDialogueText('那是真的 (confirmed by seal) ，绝对不会错。'),
    '那是真的，绝对不会错。'
  );
  assert.equal(
    sanitizeDialogueText('「话音落下。（低声叹息（几乎听不见））」'),
    '「话音落下。」'
  );
  assert.equal(
    sanitizeDialogueText('特派官（绯红督察使）已抵达。'),
    '特派官已抵达。'
  );

  // Global invariant: every single character dialogue node across Prologue, Ch1, and Ch2 must contain zero () or （）
  const graphs: Array<[string, Record<string, StoryNode>]> = [
    ['PROLOGUE', PROLOGUE_GRAPH],
    ['CHAPTER_01', CHAPTER1_GRAPH],
    ['CHAPTER_02', CHAPTER2_GRAPH],
  ];
  const offenders: string[] = [];
  for (const [chapterName, graph] of graphs) {
    for (const node of Object.values(graph)) {
      if (node.type === 'dialogue' && node.text && /[（）()]/.test(node.text)) {
        offenders.push(`${chapterName}:${node.id}: ${node.text}`);
      }
    }
  }
  assert.deepEqual(offenders, [], `Found uncleaned parentheses in dialogue nodes: ${offenders.join(' | ')}`);

  // Spot check key scrubbed nodes remain fluent
  assert.equal(
    CHAPTER2_GRAPH.c2_n0014?.text,
    '「两个月前咱们端黑牙帮的时候，一斤黑麦面粉还只要三枚银币。如今官道刚封三天，马库斯商会门口的牌价就翻到了十五银币——连我们攒了快两个月的这点家底，换算成麦粉都不够贫民窟撑过半个月。」'
  );
  assert.ok(!PROLOGUE_GRAPH.p1_008?.text?.includes('（'));
  assert.ok(!CHAPTER1_GRAPH.c1_s2_a1_1_ext6?.text?.includes('（'));
  assert.ok(!CHAPTER1_GRAPH.c1_s5_003?.text?.includes('（'));
});

test('Image preloader lookahead (8 nodes) and chapter scanners collect deduplicated verified real WebP assets only', () => {
  const prologueLookahead = collectLookaheadAssetUrls(PROLOGUE_GRAPH, 'p1_001', 8, false);
  assert.ok(prologueLookahead.length >= 2, `Expected >=2 lookahead assets from p1_001, got ${prologueLookahead.length}`);
  assert.ok(prologueLookahead.some((u) => u.includes('BG-20b')), 'Prologue lookahead includes BG-20b');

  const ch1Lookahead = collectLookaheadAssetUrls(CHAPTER1_GRAPH, 'c1_s1_001', 8, false);
  assert.ok(ch1Lookahead.length >= 3, `Expected >=3 lookahead assets from c1_s1_001, got ${ch1Lookahead.length}`);
  assert.ok(ch1Lookahead.some((u) => u.includes('00_雷文')), 'Ch1 lookahead includes Reven portrait');
  assert.ok(ch1Lookahead.some((u) => u.includes('02_菲德莉娅')), 'Ch1 lookahead includes Fidelia portrait');

  for (const graph of [PROLOGUE_GRAPH, CHAPTER1_GRAPH, CHAPTER2_GRAPH]) {
    const allUrls = collectChapterAssetUrls(graph, false);
    assert.ok(allUrls.length >= 5, 'Each chapter collects multiple unique real WebP assets');
    assert.equal(new Set(allUrls).size, allUrls.length, 'Collected chapter asset URLs must be deduplicated');
    for (const url of allUrls) {
      assert.equal(isRealAssetAvailable(url), true, `Preloader must never request non-existent asset: ${url}`);
    }
  }
});

test('Director directives, acting parentheticals, old draft terms, 【】 in dialogues, and 148cm are completely cleaned across all chapters', () => {
  assert.equal(
    isDirectorInstructionLine('【界面切换】进入 【王都六区战略沙盘（形态 1：虚假圣辉烫金羊皮纸主题 · 冬雪覆盖态）】'),
    true
  );
  assert.equal(isDirectorInstructionLine('【开发备注】待补立绘'), true);
  assert.equal(isDirectorInstructionLine('就在两人准备离开马库斯总行台阶时，街角斜对面突然传来一声清脆骄纵的折扇开合声。'), false);

  // Acting stage directions (e.g. c2_n0064, c2_n0069, c2_n0072, c2_n0075) must NEVER be compiled as playable narration
  assert.equal(CHAPTER2_GRAPH.c2_n0064, undefined, 'Acting cue c2_n0064 must not be emitted as standalone narration');
  assert.equal(CHAPTER2_GRAPH.c2_n0069, undefined, 'Acting cue c2_n0069 must not be emitted as standalone narration');
  assert.equal(CHAPTER2_GRAPH.c2_n0072, undefined, 'Acting cue c2_n0072 must not be emitted as standalone narration');
  assert.equal(CHAPTER2_GRAPH.c2_n0075, undefined, 'Acting cue c2_n0075 must not be emitted as standalone narration');
  assert.equal(CHAPTER2_GRAPH.c2_n0111, undefined, 'UI switch spoiler line c2_n0111 must be filtered out');

  // Scene 2-1-2 missing transition narration is present right before Aurelia opening line
  assert.equal(
    CHAPTER2_GRAPH.c2_n0063_trans?.text,
    '就在两人准备离开马库斯总行台阶时，街角斜对面突然传来一声清脆骄纵的折扇开合声。'
  );
  assert.equal(CHAPTER2_GRAPH.c2_n0063_trans?.next, 'c2_n0065');
  assert.equal(CHAPTER2_GRAPH.c2_n0063_trans?.sceneId, 'Scene 2-1-2');

  // Revised Aurelia & Sebastian lines + Branch 2-A height cleanup
  assert.equal(
    CHAPTER2_GRAPH.c2_n0065?.text,
    '「噗噗～我还当是谁有这么大本事，敢把马库斯那头老狐狸气得连茶都不请就摔门呢？结果走近一瞧，原来就是传闻里那个从铁匠铺提拔上来、连骑士勋章都没有的杂鱼红披风督察使呀～♪」'
  );
  assert.equal(
    CHAPTER2_GRAPH.c2_n0068?.text,
    '「二位大人请见谅，我家大小姐奥蕾莉亚·多尔向来嘴上不饶人。不过方才在二楼窗边瞧见二位没被维克多副团长压住气势，她确实连茶都顾不上喝完，便急着命老奴撑伞下楼迎客了。」'
  );
  assert.ok(CHAPTER2_GRAPH.c2_n0073?.text?.includes('杂鱼骑士'));
  assert.ok(CHAPTER2_GRAPH.c2_n0082?.text?.includes('正好平视这位比自己矮了快两头的金发大小姐'));

  // Ch1 ending montage epilogue addition
  const ch1Montage = CHAPTER1_GRAPH.c1_s5_montage;
  assert.ok(
    ch1Montage?.paragraphs?.some((p) => p.includes('把这位草莽特派官叫成了『绯红督察使』')),
    'Ch1 montage epilogue includes the Crimson Inspector nickname origin paragraph'
  );

  // Global invariants across all compiled dialogue & narration nodes
  for (const [chapterName, graph] of [
    ['PROLOGUE', PROLOGUE_GRAPH],
    ['CHAPTER_01', CHAPTER1_GRAPH],
    ['CHAPTER_02', CHAPTER2_GRAPH],
  ] as const) {
    for (const node of Object.values(graph)) {
      if (node.type === 'dialogue' && node.text) {
        assert.ok(!/[【】]/.test(node.text), `${chapterName}:${node.id} dialogue still has 【】`);
        assert.ok(!/[（）()]/.test(node.text), `${chapterName}:${node.id} dialogue still has ()`);
      }
      if ((node.type === 'dialogue' || node.type === 'narration') && node.text) {
        assert.ok(!/魔潮暴民|魔潮暴乱|杂鱼勇者|148cm/.test(node.text), `${chapterName}:${node.id} still has old draft term`);
        assert.equal(
          isDirectorInstructionLine(node.text),
          false,
          `${chapterName}:${node.id} leaked director instruction: ${node.text}`
        );
      }
    }
  }
});

test('Ch2 sandbox unlock assignment guidance uses natural non-numeric copy with zero markdown bullets or English variables', () => {
  assert.equal(isDirectorInstructionLine('* 当前状态栏：'), true);
  assert.equal(isDirectorInstructionLine('* 委任规则：affection >= 20'), true);

  assert.equal(CHAPTER2_GRAPH.c2_n0112?.type, 'system_notice');
  assert.equal(CHAPTER2_GRAPH.c2_n0112?.next, 'c2_n0113');
  assert.equal(
    CHAPTER2_GRAPH.c2_n0113?.text,
    '如今在王都沙盘中，你最多可以委派两位关系渐熟的同行伙伴，长期驻守在各自擅长的区域。随着时日推进，她们会在暗中替你稳住局势、分担筹措；彼此信赖越深，办事也越发得力。'
  );
  assert.equal(CHAPTER2_GRAPH.c2_n0113?.next, 'c2_n0114');
  assert.equal(
    CHAPTER2_GRAPH.c2_n0114?.text,
    '例如，将菲莉丝留在黑市与酒馆打点，她既能帮你悄悄压下王室眼线的警觉，也能稳稳攒下一笔日常开销所需的银币。'
  );
  assert.equal(CHAPTER2_GRAPH.c2_n0114?.next, 'ch2_sandbox_t1');

  // Ensure c2_n0115..c2_n0125 design-doc remnants are completely absent
  for (let idNum = 115; idNum <= 125; idNum++) {
    assert.equal(CHAPTER2_GRAPH[`c2_n0${idNum}`], undefined, `c2_n0${idNum} must be removed`);
  }

  // Ensure NO playable Ch2 dialogue/narration contains `* ` or raw English variable names
  const forbiddenPattern = /^\*\s+|当前状态栏|\b(?:affection|trust|royal_alert|soul_wear|slum_morale|district_intel)\b/;
  for (const node of Object.values(CHAPTER2_GRAPH)) {
    if ((node.type === 'dialogue' || node.type === 'narration' || node.type === 'system_notice') && node.text) {
      assert.equal(
        forbiddenPattern.test(node.text),
        false,
        `Ch2 node ${node.id} leaked design-doc/variable text: ${node.text}`
      );
    }
  }
});

test('Prologue Section 1 displays 王历 742 年 · 霜月 · 王城陷落之夜 and switches to 第 1 年 · 11 月 14 日 · 雨夜 after watch rewind', () => {
  const meta = createDefaultMetaState();
  const initialRun = createInitialRunState('PROLOGUE', meta);

  // During PROLOGUE_01 (burning throne hall)
  assert.equal(formatHudTimestamp(initialRun.timeline, PROLOGUE_GRAPH.p1_002), '王历 742 年 · 霜月 · 王城陷落之夜');
  assert.equal(formatHudTimestamp(initialRun.timeline, PROLOGUE_GRAPH.p1_003), '王历 742 年 · 霜月 · 王城陷落之夜');

  // Prologue Section 1 order: clockless burning throne first (p1_001..p1_c1_b), then golden-clock King CGs (CG-P01a -> CG-P01b)
  for (const id of ['p1_001', 'p1_002', 'p1_002_p2', 'p1_003', 'p1_003_p2', 'p1_004', 'p1_004_p2', 'p1_005', 'p1_choice_1', 'p1_c1_a', 'p1_c1_b']) {
    assert.equal(PROLOGUE_GRAPH[id]?.cgId, undefined, `Opening node ${id} stays clockless before pocket-watch reveal`);
  }
  for (const id of ['p1_006', 'p1_007', 'p1_007_p2']) {
    assert.equal(PROLOGUE_GRAPH[id]?.cgId, 'CG-P01a', `Watch reveal node ${id} displays CG-P01a`);
    assert.equal(PROLOGUE_GRAPH[id]?.hideSprites, true);
  }
  for (const id of ['p1_008', 'p1_008_p2', 'p1_008_react', 'p1_009', 'p1_010', 'p1_010_p2']) {
    assert.equal(PROLOGUE_GRAPH[id]?.cgId, 'CG-P01b', `Wine toast / time freeze node ${id} displays CG-P01b`);
    assert.equal(PROLOGUE_GRAPH[id]?.hideSprites, true);
  }

  // Upon entering PROLOGUE_02 (p2_001 -> p2_001b after pocket watch rewind)
  assert.ok(PROLOGUE_GRAPH.p2_001?.silentEffects?.advanceTimeline, 'p2_001 resets timeline for 7 years earlier');
  const afterRewind = applyStoryEffects(initialRun, PROLOGUE_GRAPH.p2_001!.silentEffects!);
  assert.equal(formatHudTimestamp(afterRewind.timeline, PROLOGUE_GRAPH.p2_001b), '第 1 年 · 11 月 14 日 · 雨夜');
});

test('Strategic assignments reject child Milia on exposed fieldwork, block duplicate regional tasks, and auto-settle cleanly on turn advance', () => {
  // Child Milia cannot be assigned to public regional fieldwork
  const miliaMarket = canAssignAllyToTask('milia', 'task_market_ledger', [], 0);
  assert.equal(miliaMarket.allowed, false);
  const miliaSafehouse = canAssignAllyToTask('milia', 'task_safehouse_logistics', [], 0);
  assert.equal(miliaSafehouse.allowed, true);

  // Duplicate regional task in slot 1 is rejected if slot 0 already runs it
  const active = [
    {
      slotIndex: 0,
      assigneeId: 'felis',
      taskId: 'task_market_ledger',
      taskName: '商会区暗账盯梢与资金回笼',
      turnsRemaining: 1,
      rewardSilver: 55,
      rewardIntelDistrict: 'merchant',
      rewardIntelAmount: 15,
      rewardMorale: 0,
    },
  ];
  assert.equal(canAssignAllyToTask('anima', 'task_market_ledger', active, 1).allowed, false);
  assert.equal(canAssignAllyToTask('anima', 'task_nobles_archive', active, 1).allowed, true);

  // Automatic turn-end settlement distributes rewards and clears slots
  const meta = createDefaultMetaState();
  const run = { ...createInitialRunState('CHAPTER_02', meta), activeAssignments: active };
  const beforeFunds = run.macro.funds;
  const { nextState, summary } = settleActiveAssignments(run);
  assert.equal(nextState.macro.funds, beforeFunds + 55);
  assert.equal(nextState.activeAssignments.length, 0);
  assert.ok(summary?.includes('55 银币'), 'Settlement summary uses 银币 unit');
  assert.equal(settleActiveAssignments(nextState).summary, null, 'Empty assignments return null summary');
});

test('Ch2 Section 3 fixes Branch 3-A tone/anachronism, clerk speaker tag & foreshadowing, and Jäger action narration', () => {
  // Zero "空运" anachronism anywhere across Ch2
  for (const node of Object.values(CHAPTER2_GRAPH)) {
    if (node.text) {
      assert.ok(!node.text.includes('空运'), `Node ${node.id} must not contain anachronistic term 空运`);
    }
  }

  // Branch 3-A: southern clipper beans, zero premature trauma dumping
  assert.ok(CHAPTER2_GRAPH.c2_n0298?.text?.includes('南境快船特供的庄园豆'));
  for (const id of ['c2_n0301', 'c2_n0302', 'c2_n0305']) {
    const txt = CHAPTER2_GRAPH[id]?.text || '';
    assert.ok(!/父亲突然病倒|只剩塞巴斯蒂安一个老头子|我也怕得要命/.test(txt), `${id} should not trauma-dump prematurely`);
  }

  // Foreshadowing before clerk alarm + clerk speaker tag fixed
  assert.equal(CHAPTER2_GRAPH.c2_n0326_pre?.type, 'narration');
  assert.ok(CHAPTER2_GRAPH.c2_n0326_pre?.text?.includes('卡莲与菲莉丝'));
  assert.equal(CHAPTER2_GRAPH.c2_n0326_pre?.next, 'c2_n0327');
  assert.equal(CHAPTER2_GRAPH.c2_n0328?.speaker, '多尔商会伙计');

  // Jäger battle aftermath: pure narration without design outline / numbered list / BREAK!!
  assert.equal(CHAPTER2_GRAPH.c2_n0353, undefined);
  for (const id of ['c2_n0354', 'c2_n0355', 'c2_n0356', 'c2_n0357']) {
    const txt = CHAPTER2_GRAPH[id]?.text || '';
    assert.ok(txt.length > 30, `${id} should contain vivid narrative choreography`);
    assert.ok(!/^[1-4]\.\s|战斗关键转折演出|削盾\s*1\s*格|BREAK!!/.test(txt), `${id} leaked design outline: ${txt}`);
  }
});

test('Android hardware back button closes open modals first and requires double-press within 2s to exit', () => {
  const closeRes = resolveAndroidBackAction({ hasOpenModal: true, lastBackPressAt: 0, now: 1000 });
  assert.equal(closeRes.kind, 'close_modal');

  const firstPress = resolveAndroidBackAction({ hasOpenModal: false, lastBackPressAt: 0, now: 5000 });
  assert.equal(firstPress.kind, 'prompt_exit');
  assert.equal(firstPress.nextLastBackPressAt, 5000);

  const secondFast = resolveAndroidBackAction({ hasOpenModal: false, lastBackPressAt: 5000, now: 6500 });
  assert.equal(secondFast.kind, 'exit_app');

  const secondSlow = resolveAndroidBackAction({ hasOpenModal: false, lastBackPressAt: 5000, now: 7500 });
  assert.equal(secondSlow.kind, 'prompt_exit');
  assert.equal(secondSlow.nextLastBackPressAt, 7500);
});

test('CG-M03_FILTER (130) and CG-M03_REALITY (04) wire Playthrough 1 illusion and NG+ reality flash cleanly', () => {
  const filterCg = resolveCgAsset('CG-M03_FILTER');
  const realityCg = resolveCgAsset('CG-M03_REALITY');

  assert.equal(filterCg.src, './assets/aistudio/Anima______00130__e0f61360.png');
  assert.equal(realityCg.src, './assets/aistudio/CG_Diff_Base_00004__e9ff5646.png');
  assert.equal(filterCg.ngPlusRealityId, 'CG-M03_REALITY');
  assert.equal(filterCg.ngPlusRealitySrc, './assets/aistudio/CG_Diff_Base_00004__e9ff5646.png');
  assert.equal(isRealAssetAvailable(filterCg.src), true);
  assert.equal(isRealAssetAvailable(realityCg.src), true);

  // Playthrough 1: strictly NO reality flash overlay
  const metaP1 = createDefaultMetaState();
  assert.equal(resolveNgPlusRealityCg(filterCg, metaP1), null);

  // NG+ via ng_plus_active flag OR loop_count >= 2: resolves to CG-M03_REALITY (04)
  const ngByFlag = resolveNgPlusRealityCg(filterCg, { ...metaP1, ng_plus_active: true });
  assert.deepEqual(ngByFlag, {
    id: 'CG-M03_REALITY',
    src: './assets/aistudio/CG_Diff_Base_00004__e9ff5646.png',
    title: realityCg.title,
  });
  const ngByLoop = resolveNgPlusRealityCg(filterCg, { ...metaP1, ng_plus_active: false, loop_count: 2 });
  assert.equal(ngByLoop?.id, 'CG-M03_REALITY');
  assert.equal(ngByLoop?.src, './assets/aistudio/CG_Diff_Base_00004__e9ff5646.png');

  // Prologue p2_004 / p2_005 reference CG-M03_FILTER with hideSprites=true
  assert.equal(PROLOGUE_GRAPH.p2_004?.cgId, 'CG-M03_FILTER');
  assert.equal(PROLOGUE_GRAPH.p2_004?.hideSprites, true);
  assert.equal(PROLOGUE_GRAPH.p2_005?.cgId, 'CG-M03_FILTER');
  assert.equal(PROLOGUE_GRAPH.p2_005?.hideSprites, true);

  // Lookahead preloader from p2_004 preloads BOTH 130 (illusion) and 04 (NG+ reality)
  const lookahead = collectLookaheadAssetUrls(PROLOGUE_GRAPH, 'p2_004', 2, false);
  assert.ok(lookahead.includes(filterCg.src), 'Preloader includes Playthrough 1 illusion CG 130');
  assert.ok(lookahead.includes(realityCg.src), 'Preloader includes NG+ reality CG 04');
});

test('CG-P02c (kill Milia branch) resolves to uploaded CG and plays on p3_branch_c after choosing C', () => {
  const killCg = resolveCgAsset('CG-P02c');
  assert.equal(killCg.src, './assets/aistudio/Anima______00133__d7797b85.png');
  assert.equal(isRealAssetAvailable(killCg.src), true);
  assert.equal(PROLOGUE_GRAPH.p3_branch_c?.cgId, 'CG-P02c');
  assert.equal(PROLOGUE_GRAPH.p3_branch_c?.hideSprites, true);

  const choiceLookahead = collectLookaheadAssetUrls(PROLOGUE_GRAPH, 'p3_four_choice', 2, false);
  assert.ok(choiceLookahead.includes(killCg.src), 'Preloader from p3_four_choice preloads CG-P02c');
});




