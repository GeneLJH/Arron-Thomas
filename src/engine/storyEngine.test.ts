import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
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
import { STORY_REGISTRY, normalizeDynamicScriptV2 } from '../config/storyRegistry';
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
import {
  collectChapterAssetUrls,
  collectLookaheadAssetUrls,
  collectNextNodeBackgroundUrls,
  preloadChapterEntryAssets,
} from '../utils/imagePreloader';
import { applyRewindSoulWear } from '../utils/storage';
import { resolveAndroidBackAction } from '../utils/androidBackHandler';
import { applyExpGain, expRequiredForNextLevel, WORLD_MAP_LANDMARKS } from '../data/gameCatalog';
import type { ChapterId, StoryNode } from '../types/game';

function loadLatestMainline(chapterId: ChapterId) {
  const entry = STORY_REGISTRY.find((e) => e.id === chapterId)!;
  const raw = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'public/data', entry.filename), 'utf8')
  );
  return normalizeDynamicScriptV2(raw, entry);
}

const PROLOGUE_LOADED = loadLatestMainline('PROLOGUE');
const CHAPTER1_LOADED = loadLatestMainline('CHAPTER_01');
const CHAPTER2_LOADED = loadLatestMainline('CHAPTER_02');

const PROLOGUE_GRAPH = PROLOGUE_LOADED.nodes;
const CHAPTER1_GRAPH = CHAPTER1_LOADED.nodes;
const CHAPTER2_GRAPH = CHAPTER2_LOADED.nodes;

test('Latest Prologue, Ch1, and Ch2 scripts load with expected entry and compiled interactive nodes', () => {
  assert.ok(PROLOGUE_LOADED.entryNode && PROLOGUE_GRAPH[PROLOGUE_LOADED.entryNode], 'Prologue entry node exists');
  assert.equal(PROLOGUE_GRAPH.p0_n0399?.type, 'four_choice', 'Prologue four-choice node exists');
  assert.equal(PROLOGUE_GRAPH.p0_n0240?.battleId, 'BATTLE_PROLOGUE_01', 'Prologue tutorial battle wired');

  assert.ok(CHAPTER1_LOADED.entryNode && CHAPTER1_GRAPH[CHAPTER1_LOADED.entryNode], 'Ch1 entry node exists');
  assert.equal(CHAPTER1_GRAPH.c1_n0159?.sandboxTurnId, 'turn_1', 'Ch1 Turn 1 sandbox exists');
  assert.equal(CHAPTER1_GRAPH.c1_sandbox_t2?.sandboxTurnId, 'turn_2', 'Ch1 Turn 2 sandbox exists');

  assert.ok(CHAPTER2_LOADED.entryNode && CHAPTER2_GRAPH[CHAPTER2_LOADED.entryNode], 'Ch2 entry node exists');
  assert.equal(CHAPTER2_GRAPH.c2_n0142?.sandboxTurnId, 'ch2_turn_1', 'Ch2 Turn 1 sandbox compiled');
  assert.equal(CHAPTER2_GRAPH.c2_n0646?.type, 'condition_branch', 'Ch2 Victor bomb condition branch compiled');
  assert.ok(CHAPTER2_GRAPH.c2_ending_clear, 'Ch2 clear ending compiled');
});

test('Ch2 compiler transforms prose options into interactive branching choices that never replay sibling branches', () => {
  const choiceNode = CHAPTER2_GRAPH.c2_n0043;
  assert.equal(choiceNode.type, 'choice');
  assert.equal(choiceNode.choices?.length, 2);

  const opt1 = choiceNode.choices![0];
  const opt2 = choiceNode.choices![1];
  assert.notEqual(opt1.next, opt2.next);

  // Trace option 1 until reaching Scene 2-1-2 (`c2_n0084`) — must never visit branch 2 (`c2_n0068`)
  let cur: string | null | undefined = opt1.next;
  let reachedMerge = false;
  for (let i = 0; i < 60 && cur; i++) {
    assert.notEqual(cur, opt2.next, `Should not enter sibling branch 2: visited ${cur}`);
    if (cur === 'c2_n0084' || cur === 'c2_n0087') {
      reachedMerge = true;
      break;
    }
    cur = CHAPTER2_GRAPH[cur]?.next;
  }
  assert.equal(reachedMerge, true, 'Branch 1 cleanly merges back into Scene 2-1-2');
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

test('Ch2 Victor bomb condition_branch routes to prototype path with item and fallback path without', () => {
  const meta = createDefaultMetaState();
  const baseRun = createInitialRunState('CHAPTER_02', meta);
  const branchNode = CHAPTER2_GRAPH.c2_n0646;

  assert.equal(evaluateConditionBranch(baseRun, branchNode), branchNode.falseNext);
  const withBomb = applyStoryEffects(baseRun, { addInventory: { item_armor_piercer_proto: 1 } });
  assert.equal(evaluateConditionBranch(withBomb, branchNode), branchNode.trueNext);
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

test('Prologue early Bad End (kill Milia) unlocks BAD_END_00 ONLY without NG+ or soul_wear and rewinds purely to p0_n0399', () => {
  const badEndNode = PROLOGUE_GRAPH.p0_n0513;
  assert.ok(badEndNode, 'p0_n0513 BAD_END_00 node exists');
  assert.equal(badEndNode.endingId, 'BAD_END_00');
  assert.equal(badEndNode.endingCategory, 'early_bad_end');
  assert.equal(badEndNode.unlockNgPlus, false);
  assert.equal(badEndNode.rewindTargetNodeId, 'p0_n0399');
  assert.equal(badEndNode.theme, 'chaos_tyrant');
  assert.equal(PROLOGUE_GRAPH.p0_n0494?.theme, 'chaos_tyrant');

  const meta = createDefaultMetaState();
  const outcome = resolveEndingMetaUpdate(meta, badEndNode);
  assert.deepEqual(outcome.meta.endings_unlocked, ['BAD_END_00']);
  assert.equal(outcome.meta.ng_plus_active, false, 'BAD_END_00 must NEVER set ng_plus_active = true');
  assert.equal(outcome.autoUnlockedNgPlus, false);
  assert.equal(outcome.offerVoluntaryNgPlus, false);

  const runBeforeRewind = {
    ...createInitialRunState('PROLOGUE', outcome.meta),
    currentNodeId: 'p0_n0513',
    uiTheme: 'chaos_tyrant' as const,
  };
  const rewound = rewindFromEarlyBadEnd(runBeforeRewind, 'p0_n0399');
  assert.equal(rewound.currentNodeId, 'p0_n0399');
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

  assert.equal(resolveCharacterBySpriteId('SPR_REVEN_SERIOUS')?.src, './assets/sprites/00_雷文_绯红披风单手剑.webp');
  assert.equal(resolveCharacterBySpeaker('雷文')?.src, './assets/sprites/00_雷文_绯红披风单手剑.webp');
  assert.equal(resolveCharacterBySpriteId('SPR_FELIS_CAUGHT')?.id, 'felis');
  assert.equal(resolveCharacterBySpriteId('SPR_FELIS_CAUGHT')?.hasRealPortrait, true);
  assert.equal(resolveCharacterBySpriteId('SPR_FELIS_CAUGHT')?.src, './assets/sprites/04_菲莉丝_皮质背心热裤.webp');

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
  assert.equal(resolveAssetUrl('/assets/ui/title_bg_crimson_throne.webp'), './assets/ui/title_bg_crimson_throne.webp');
  assert.equal(isRealAssetAvailable('/assets/ui/title_bg_crimson_throne.webp'), true);
});

test('sanitizeDialogueText removes Chinese/English parentheticals cleanly and ZERO dialogue nodes across all latest mainline chapters retain parentheses', () => {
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
});

test('Image preloader lookahead and chapter scanners collect deduplicated verified real WebP assets only', () => {
  const prologueLookahead = collectLookaheadAssetUrls(PROLOGUE_GRAPH, PROLOGUE_LOADED.entryNode, 8, false);
  assert.ok(prologueLookahead.length >= 2, `Expected >=2 lookahead assets from Prologue entry, got ${prologueLookahead.length}`);

  const ch1Lookahead = collectLookaheadAssetUrls(CHAPTER1_GRAPH, CHAPTER1_LOADED.entryNode, 8, false);
  assert.ok(ch1Lookahead.length >= 3, `Expected >=3 lookahead assets from Ch1 entry, got ${ch1Lookahead.length}`);
  assert.ok(ch1Lookahead.some((u) => u.includes('00_雷文')), 'Ch1 lookahead includes Reven portrait');

  for (const graph of [PROLOGUE_GRAPH, CHAPTER1_GRAPH, CHAPTER2_GRAPH]) {
    const allUrls = collectChapterAssetUrls(graph, false);
    assert.ok(allUrls.length >= 5, 'Each chapter collects multiple unique real WebP assets');
    assert.equal(new Set(allUrls).size, allUrls.length, 'Collected chapter asset URLs must be deduplicated');
    for (const url of allUrls) {
      assert.equal(isRealAssetAvailable(url), true, `Preloader must never request non-existent asset: ${url}`);
    }
  }

  const next5Bgs = collectNextNodeBackgroundUrls(
    {
      n0: { id: 'n0', type: 'narration', bg: 'BG-01', next: 'n1' },
      n1: { id: 'n1', type: 'narration', bg: 'BG-02', next: 'n2' },
      n2: { id: 'n2', type: 'narration', bg: 'BG-03', next: 'n3' },
      n3: { id: 'n3', type: 'narration', bg: 'BG-04', next: 'n4' },
      n4: { id: 'n4', type: 'narration', bg: 'BG-05', next: 'n5' },
      n5: { id: 'n5', type: 'narration', bg: 'BG-06', next: 'n6' },
      n6: { id: 'n6', type: 'narration', bg: 'BG-07', next: null },
    },
    'n0',
    5
  );
  assert.equal(next5Bgs.length, 6, 'Collects start node + next 5 nodes unique BGs (stops before n6)');
  assert.equal(next5Bgs.some((u) => u.includes('BG-07')), false);

  const entryAssets = preloadChapterEntryAssets('CHAPTER_05A', undefined, true);
  assert.ok(entryAssets.some((u) => u.includes('00_雷文')));
  assert.ok(entryAssets.some((u) => u.includes('01_米蕾_成年红披风')));
});

test('Director directives, old draft terms, and 【】 in dialogues are cleaned across compiled latest mainline chapters', () => {
  assert.equal(
    isDirectorInstructionLine('【界面切换】进入 【王都六区战略沙盘（形态 1：虚假圣辉烫金羊皮纸主题 · 冬雪覆盖态）】'),
    true
  );
  assert.equal(isDirectorInstructionLine('【开发备注】待补立绘'), true);
  assert.equal(isDirectorInstructionLine('就在两人准备离开马库斯总行台阶时，街角斜对面突然传来一声清脆骄纵的折扇开合声。'), false);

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
        assert.ok(!/魔潮暴民|魔潮暴乱|杂鱼勇者/.test(node.text), `${chapterName}:${node.id} still has old draft term`);
        assert.equal(
          isDirectorInstructionLine(node.text),
          false,
          `${chapterName}:${node.id} leaked director instruction: ${node.text}`
        );
      }
    }
  }
});

test('Prologue Section 1 displays 王历 742 年 · 霜月 · 王城陷落之夜 and switches to 第 1 年 · 11 月 14 日 · 雨夜 after watch rewind', () => {
  const meta = createDefaultMetaState();
  const initialRun = createInitialRunState('PROLOGUE', meta);

  const s1Node = PROLOGUE_GRAPH[PROLOGUE_LOADED.entryNode];
  assert.equal(formatHudTimestamp(initialRun.timeline, s1Node), '王历 742 年 · 霜月 · 王城陷落之夜');

  const s2Start = PROLOGUE_LOADED.nodeOrder
    .map((id) => PROLOGUE_GRAPH[id])
    .find((n) => n.section === 'PROLOGUE_02');
  assert.ok(s2Start?.silentEffects?.advanceTimeline, 'PROLOGUE_02 first node resets timeline for 7 years earlier');
  const afterRewind = applyStoryEffects(initialRun, s2Start!.silentEffects!);
  assert.equal(formatHudTimestamp(afterRewind.timeline, s2Start), '第 1 年 · 11 月 14 日 · 雨夜');
});

test('Strategic assignments reject child Milia on exposed fieldwork, block duplicate regional tasks, and auto-settle cleanly on turn advance', () => {
  const miliaMarket = canAssignAllyToTask('milia', 'task_market_ledger', [], 0);
  assert.equal(miliaMarket.allowed, false);
  const miliaSafehouse = canAssignAllyToTask('milia', 'task_safehouse_logistics', [], 0);
  assert.equal(miliaSafehouse.allowed, true);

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

  const meta = createDefaultMetaState();
  const run = { ...createInitialRunState('CHAPTER_02', meta), activeAssignments: active };
  const beforeFunds = run.macro.funds;
  const { nextState, summary } = settleActiveAssignments(run);
  assert.equal(nextState.macro.funds, beforeFunds + 55);
  assert.equal(nextState.activeAssignments.length, 0);
  assert.ok(summary?.includes('55 银币'), 'Settlement summary uses 银币 unit');
  assert.equal(settleActiveAssignments(nextState).summary, null, 'Empty assignments return null summary');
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
  assert.equal(isRealAssetAvailable(filterCg.src), true);
  assert.equal(isRealAssetAvailable(realityCg.src), true);

  const metaP1 = createDefaultMetaState();
  assert.equal(resolveNgPlusRealityCg(filterCg, metaP1), null);

  const ngByFlag = resolveNgPlusRealityCg(filterCg, { ...metaP1, ng_plus_active: true });
  assert.equal(ngByFlag?.id, 'CG-M03_REALITY');
  const ngByLoop = resolveNgPlusRealityCg(filterCg, { ...metaP1, ng_plus_active: false, loop_count: 2 });
  assert.equal(ngByLoop?.id, 'CG-M03_REALITY');

  assert.equal(PROLOGUE_GRAPH.p0_n0225?.cgId, 'CG-M03_FILTER');
  assert.equal(PROLOGUE_GRAPH.p0_n0225?.hideSprites, true);

  const lookahead = collectLookaheadAssetUrls(PROLOGUE_GRAPH, 'p0_n0225', 2, false);
  assert.ok(lookahead.includes(filterCg.src), 'Preloader includes Playthrough 1 illusion CG 130');
  assert.ok(lookahead.includes(realityCg.src), 'Preloader includes NG+ reality CG 04');
});

test('CG-P02c (kill Milia branch) resolves to uploaded CG and plays on first visible node after choosing C', () => {
  const killCg = resolveCgAsset('CG-P02c');
  assert.equal(killCg.src, './assets/aistudio/Anima______00133__d7797b85.png');
  assert.equal(isRealAssetAvailable(killCg.src), true);
  assert.equal(PROLOGUE_GRAPH.p0_n0477, undefined, 'Directive node p0_n0477 is stripped from dialogue stream');
  const choiceC = PROLOGUE_GRAPH.p0_n0399?.choices?.find((c) => c.key === 'C');
  assert.ok(choiceC?.next && PROLOGUE_GRAPH[choiceC.next], 'Choice C points to a valid kept node');
  assert.equal(PROLOGUE_GRAPH[choiceC.next]?.cgId, 'CG-P02c');
  assert.equal(PROLOGUE_GRAPH[choiceC.next]?.hideSprites, true);

  const choiceLookahead = collectLookaheadAssetUrls(PROLOGUE_GRAPH, 'p0_n0399', 2, false);
  assert.ok(choiceLookahead.includes(killCg.src), 'Preloader from p0_n0399 preloads CG-P02c');
});
