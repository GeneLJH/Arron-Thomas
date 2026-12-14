import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  STORY_REGISTRY,
  clearStoryScriptCache,
  getStoryRegistryByCategory,
  loadStoryScript,
  normalizeDynamicScriptV2,
  resolveStartNodeForSection,
  resolveStoryDataUrl,
  StoryScriptNotFoundError,
} from '../config/storyRegistry';
import {
  AVAILABLE_REAL_ASSETS,
  CHARACTER_REGISTRY,
  MOB_REGISTRY,
  resolveCharacterBySpeaker,
  resolveCharacterBySpeakerId,
  resolveMobAsset,
} from '../config/assetRegistry';
import { createDefaultMetaState, createInitialRunState, getChapterGraph } from './storyEngine';

test('1. STORY_REGISTRY registers all 38 scripts (33 core + 5 afterstories) across 7 categories with unique IDs and filenames', () => {
  assert.equal(STORY_REGISTRY.length, 38);
  assert.equal(getStoryRegistryByCategory('mainline').length, 10);
  assert.equal(getStoryRegistryByCategory('expedition_chaos').length, 5);
  assert.equal(getStoryRegistryByCategory('affection').length, 15);
  assert.equal(getStoryRegistryByCategory('mid_branch').length, 3);
  assert.equal(getStoryRegistryByCategory('true_ending_1v1').length, 1);
  assert.equal(getStoryRegistryByCategory('light_harem').length, 1);
  assert.equal(getStoryRegistryByCategory('be_afterstory').length, 3);

  const ids = new Set(STORY_REGISTRY.map((e) => e.id));
  const files = new Set(STORY_REGISTRY.map((e) => e.filename));
  assert.equal(ids.size, 38);
  assert.equal(files.size, 38);

  // Check affection 15 heroines each have 4 default stages
  for (const aff of getStoryRegistryByCategory('affection')) {
    assert.equal(aff.defaultSections?.length, 4, `${aff.id} must have 4 affection stages`);
    assert.ok(aff.filename.startsWith('crimson_scar_aff_'));
  }

  // Check mid-branch 7 / 5 / 3 routes
  const mid = getStoryRegistryByCategory('mid_branch');
  assert.equal(mid.find((m) => m.id === 'BRANCH_ESCAPE_7ROUTES')?.defaultSections?.length, 7);
  assert.equal(mid.find((m) => m.id === 'BRANCH_LOYAL_5ROUTES')?.defaultSections?.length, 5);
  assert.equal(mid.find((m) => m.id === 'BRANCH_LONE_3ROUTES')?.defaultSections?.length, 3);

  // Check offline-safe relative URL resolution
  assert.equal(resolveStoryDataUrl('crimson_scar_ch3_v2_latest_aistudio.json'), './data/crimson_scar_ch3_v2_latest_aistudio.json');
});

test('2. Dynamic v2.0 JSON normalizer handles missing bg inheritance, speakerId boss_*, sectionEntryNodes, and next: null', () => {
  const ch3Entry = STORY_REGISTRY.find((e) => e.id === 'CHAPTER_03')!;
  const loaded = normalizeDynamicScriptV2(
    {
      schemaVersion: '2.0-aistudio-baroque-crimson',
      chapterId: 'CHAPTER_03',
      title: '第三章：沙漏的裂纹',
      entryNode: 'c3_001',
      sectionEntryNodes: {
        stage_1: 'c3_001',
        stage_2: 'c3_002',
      },
      nodes: [
        {
          id: 'c3_001',
          section: 'S1',
          type: 'dialogue',
          bg: 'BG-10',
          speaker: '伊格纳茨',
          speakerId: 'boss_05_ignaz',
          text: '药剂已经生效了。',
          next: 'c3_002',
        },
        {
          id: 'c3_002',
          section: 'S2',
          type: 'narration',
          // bg intentionally omitted -> should inherit BG-10
          text: '寒冬的暴雪落在广场石砖上。',
          next: null,
        },
      ],
    },
    ch3Entry
  );

  assert.equal(loaded.entryNode, 'c3_001');
  assert.equal(loaded.nodes['c3_001'].speakerId, 'boss_05_ignaz');
  assert.equal(loaded.nodes['c3_002'].bg, 'BG-10');
  assert.equal(loaded.nodes['c3_002'].next, null);
  assert.equal(resolveStartNodeForSection(loaded, 'stage_2'), 'c3_002');
  assert.equal(resolveStartNodeForSection(loaded, 2), 'c3_002');
});

test('3. loadStoryScript fetches JSON, caches in memory, wires into getChapterGraph, and rejects HTML SPA fallback cleanly', async () => {
  clearStoryScriptCache();

  // Mock valid JSON response
  let fetchCount = 0;
  const mockJsonFetch = (async () => {
    fetchCount += 1;
    return {
      ok: true,
      text: async () =>
        JSON.stringify({
          schemaVersion: '2.0-aistudio-baroque-crimson',
          chapterId: 'CHAPTER_04',
          title: '第四章动态加载测试',
          entryNode: 'c4_start',
          nodes: [
            { id: 'c4_start', type: 'dialogue', bg: 'BG-11', speaker: '多米尼克', speakerId: 'boss_09_dominic', text: '审讯开始。', next: null },
          ],
        }),
    } as unknown as Response;
  }) as typeof fetch;

  const first = await loadStoryScript('CHAPTER_04', { fetchImpl: mockJsonFetch });
  const second = await loadStoryScript('CHAPTER_04', { fetchImpl: mockJsonFetch });
  assert.equal(fetchCount, 1, 'Second load should hit in-memory cache');
  assert.equal(first, second);
  assert.equal(getChapterGraph('CHAPTER_04')['c4_start']?.speakerId, 'boss_09_dominic');

  // Mock Vite SPA HTML 200 fallback -> must throw StoryScriptNotFoundError
  const mockHtmlFetch = (async () => ({
    ok: true,
    text: async () => '<!doctype html><html><body>SPA fallback</body></html>',
  }) as unknown as Response) as typeof fetch;

  await assert.rejects(
    () => loadStoryScript('CHAPTER_05A', { fetchImpl: mockHtmlFetch }),
    (err: unknown) => err instanceof StoryScriptNotFoundError && err.expectedPath.includes('crimson_scar_ch5a_v3_latest_aistudio.json')
  );

  clearStoryScriptCache();
});

test('4. All 16 Boss portraits and all 23 Mobs exist on disk and resolve cleanly', () => {
  const publicDir = path.resolve(process.cwd(), 'public');

  const bossIds = [
    'boss_01_scar',
    'boss_02_jager',
    'boss_03_victor',
    'boss_04_marcus',
    'boss_05_ignaz',
    'boss_06_gold',
    'boss_07_judas',
    'boss_08_corvo',
    'boss_09_dominic',
    'boss_10_mors',
    'boss_11_balk',
    'boss_12_king_rex',
    'boss_exp01_frost_behemoth',
    'boss_exp02_swamp_captain',
    'boss_exp03_crystal_golem',
    'boss_exp04_militia_commander',
  ];

  for (const id of bossIds) {
    const resolved = resolveCharacterBySpeakerId(id);
    assert.ok(resolved, `Boss ${id} must resolve`);
    assert.equal(resolved.hasRealPortrait, true);
    assert.equal(resolved.src, `./assets/bosses/${id}.webp`);
    assert.ok(AVAILABLE_REAL_ASSETS.has(resolved.src), `${resolved.src} must be in AVAILABLE_REAL_ASSETS`);
    const diskPath = path.join(publicDir, resolved.src.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(diskPath), `Boss file missing on disk: ${diskPath}`);
  }

  // SpeakerId priority check
  const viaSpeaker = resolveCharacterBySpeaker('神秘反派', false, 'boss_10_mors');
  assert.equal(viaSpeaker?.src, './assets/bosses/boss_10_mors.webp');

  // Unproduced friendly NPC still falls back to baroque card (hasRealPortrait: false)
  assert.equal(CHARACTER_REGISTRY.volt.hasRealPortrait, false);

  const mobIds = [
    'mob_grain_shadow',
    'mob_thug',
    'mob_crossbow',
    'mob_bomber',
    'mob_arson_merc',
    'mob_victor_guard',
    'mob_snow_wolf',
    'mob_iron_borer',
    'mob_frost_golem',
    'mob_spore_bat',
    'mob_rift_wraith',
    'mob_heavy_shield',
    'mob_chain_hunter',
    'mob_royal_halberdier',
    'mob_obsidian_guard',
    'mob_flag_bearer',
    'mob_royal_lancer',
    'mob_temple_monk',
    'mob_temple_priest',
    'mob_poison_agent',
    'mob_rogue_crow',
    'mob_crystal_mage',
    'mob_arcane_turret',
  ];

  for (const id of mobIds) {
    const entry = MOB_REGISTRY[id];
    assert.ok(entry, `Mob ${id} must be registered`);
    assert.ok(AVAILABLE_REAL_ASSETS.has(entry.src), `${entry.src} must be in AVAILABLE_REAL_ASSETS`);
    const diskPath = path.join(publicDir, entry.src.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(diskPath), `Mob file missing on disk: ${diskPath}`);
  }

  // Expedition numbered alias check (e.g. mob_snow_wolf_2 -> mob_snow_wolf.webp)
  assert.equal(resolveMobAsset('mob_snow_wolf_2')?.src, './assets/mobs/mob_snow_wolf.webp');
  assert.equal(resolveMobAsset('mob_blackshield_centurion')?.src, './assets/mobs/mob_heavy_shield.webp');
});

test('5. createInitialRunState safely initializes all 33 ChapterIds without throwing', () => {
  const meta = createDefaultMetaState();
  for (const entry of STORY_REGISTRY) {
    const run = createInitialRunState(entry.id, meta);
    assert.equal(run.chapterId, entry.id);
    assert.ok(run.party.frontline.length >= 1);
  }
});

test('7. All 33 imported public/data/*.json files exist, normalize cleanly, resolve all BGs and sectionEntryNodes', async () => {
  const { resolveBgAsset } = await import('../config/assetRegistry');
  const dataDir = path.resolve(process.cwd(), 'public', 'data');
  const publicDir = path.resolve(process.cwd(), 'public');

  for (const entry of STORY_REGISTRY) {
    const filePath = path.join(dataDir, entry.filename);
    assert.ok(fs.existsSync(filePath), `Missing JSON script on disk: ${entry.filename}`);

    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const normalized = normalizeDynamicScriptV2(raw, entry);

    assert.ok(normalized.nodeOrder.length > 0, `${entry.id} must have at least 1 node`);
    assert.ok(normalized.nodes[normalized.entryNode], `${entry.id} entryNode ${normalized.entryNode} must exist`);

    // Every sectionEntryNodes target must exist in nodes
    for (const [secKey, targetId] of Object.entries(normalized.sectionEntryNodes)) {
      assert.ok(normalized.nodes[targetId], `${entry.id} section ${secKey} -> ${targetId} must exist`);
    }

    // Every UI defaultSection must resolve to a valid node in the loaded script
    if (entry.defaultSections) {
      const resolvedTargets = new Set<string>();
      const useKeyDirectly =
        entry.category === 'mid_branch' ||
        entry.category === 'true_ending_1v1' ||
        entry.category === 'light_harem' ||
        entry.category === 'be_afterstory';
      for (const sec of entry.defaultSections) {
        const startId = resolveStartNodeForSection(normalized, useKeyDirectly ? sec.key : sec.stageIndex ?? sec.key);
        assert.ok(normalized.nodes[startId], `${entry.id} defaultSection ${sec.key} resolved to missing node ${startId}`);
        resolvedTargets.add(startId);
      }
      assert.equal(
        resolvedTargets.size,
        entry.defaultSections.length,
        `${entry.id} all ${entry.defaultSections.length} sections must jump to distinct entry nodes`
      );
    }

    // Every node BG must resolve to an existing real WebP file on disk; every speakerId must resolve
    for (const node of Object.values(normalized.nodes)) {
      if (node.bg && node.bg !== 'BLACK') {
        const bgAsset = resolveBgAsset(node.bg);
        assert.ok(
          AVAILABLE_REAL_ASSETS.has(bgAsset.src),
          `${entry.id}/${node.id} bg=${node.bg} resolved to unknown src=${bgAsset.src}`
        );
        const bgDisk = path.join(publicDir, bgAsset.src.replace(/^\.\//, ''));
        assert.ok(fs.existsSync(bgDisk), `Resolved BG missing on disk: ${bgDisk}`);
      }
      if (node.speakerId) {
        const ch = resolveCharacterBySpeakerId(node.speakerId, false, node.speaker);
        assert.ok(ch, `${entry.id}/${node.id} speakerId=${node.speakerId} failed to resolve`);
      }
    }
  }
});

test('8. Prose-converted v2.0 scripts auto-parse speaker headers & inline quotes into dialogue nodes with portraits', () => {
  const dataDir = path.resolve(process.cwd(), 'public', 'data');

  // Affection Milia uses two-node "米蕾：" + "「...」" format
  const miliaEntry = STORY_REGISTRY.find((e) => e.id === 'AFF_01_MILIA')!;
  const miliaRaw = JSON.parse(fs.readFileSync(path.join(dataDir, miliaEntry.filename), 'utf8'));
  const miliaNorm = normalizeDynamicScriptV2(miliaRaw, miliaEntry);
  const miliaDialogues = Object.values(miliaNorm.nodes).filter((n) => n.type === 'dialogue' && n.speaker === '米蕾');
  assert.ok(miliaDialogues.length >= 10, `Expected >=10 parsed Milia dialogues, got ${miliaDialogues.length}`);

  // Branch Escape uses inline "米蕾（...）：「...」" format
  const escapeEntry = STORY_REGISTRY.find((e) => e.id === 'BRANCH_ESCAPE_7ROUTES')!;
  const escapeRaw = JSON.parse(fs.readFileSync(path.join(dataDir, escapeEntry.filename), 'utf8'));
  const escapeNorm = normalizeDynamicScriptV2(escapeRaw, escapeEntry);
  const escapeDialogues = Object.values(escapeNorm.nodes).filter((n) => n.type === 'dialogue' && n.speaker === '米蕾');
  assert.ok(escapeDialogues.length >= 5, `Expected >=5 parsed inline Milia dialogues, got ${escapeDialogues.length}`);
});

