import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  LIGHT_HAREM_SECTIONS,
  TRUE_ENDING_1V1_SECTIONS,
  getStoryRegistryEntry,
  normalizeDynamicScriptV2,
  resolveMidBranchBeAfterstoryTarget,
  resolveNextLightHaremSection,
  resolveStartNodeForSection,
} from './storyRegistry';
import {
  ALL_EXPRESSION_ASSET_PATHS,
  BLANCHE_EXPRESSION_MAP,
  FIDELIA_ARMOR_EXPRESSION_MAP,
  FIDELIA_CASUAL_EXPRESSION_MAP,
  MILIA_CHILD_EXPRESSION_MAP,
  resolveCharacterExpressionSprite,
  resolveFideliaOutfit,
} from './expressionRegistry';
import { AVAILABLE_REAL_ASSETS, CHARACTER_REGISTRY } from './assetRegistry';
import { isTemporalGlitchExempt, resolveAutoTemporalGlitch } from '../utils/temporalGlitch';

test('1. All 5 new afterstory JSONs exist on disk and support direct sectionEntryNodes jumps', () => {
  const dataDir = path.resolve(process.cwd(), 'public', 'data');
  const expected: Array<{
    id:
      | 'TRUE_ENDING_1V1_AFTERSTORIES'
      | 'LIGHT_HAREM_AFTERSTORY'
      | 'BE_AFTERSTORY_ESCAPE'
      | 'BE_AFTERSTORY_LOYAL'
      | 'BE_AFTERSTORY_LONE';
    filename: string;
    expectedSectionCount: number;
    sampleKey: string;
  }> = [
    {
      id: 'TRUE_ENDING_1V1_AFTERSTORIES',
      filename: 'crimson_scar_true_ending_1v1_15routes_v1_aistudio.json',
      expectedSectionCount: 15,
      sampleKey: 'TE1V1_01_MILIA',
    },
    {
      id: 'LIGHT_HAREM_AFTERSTORY',
      filename: 'crimson_scar_light_harem_afterstory_12parts_v1_aistudio.json',
      expectedSectionCount: 12,
      sampleKey: 'LH_ACT_06',
    },
    {
      id: 'BE_AFTERSTORY_ESCAPE',
      filename: 'crimson_scar_be_afterstory_escape_7routes_v1_aistudio.json',
      expectedSectionCount: 7,
      sampleKey: 'BE_AFTER_ESCAPE_MILIA',
    },
    {
      id: 'BE_AFTERSTORY_LOYAL',
      filename: 'crimson_scar_be_afterstory_loyal_5routes_v1_aistudio.json',
      expectedSectionCount: 5,
      sampleKey: 'BE_AFTER_LOYAL_FIDELIA',
    },
    {
      id: 'BE_AFTERSTORY_LONE',
      filename: 'crimson_scar_be_afterstory_lone_3routes_v1_aistudio.json',
      expectedSectionCount: 3,
      sampleKey: 'BE_AFTER_LONE_KAREN',
    },
  ];

  for (const item of expected) {
    const entry = getStoryRegistryEntry(item.id);
    assert.ok(entry, `${item.id} must be registered`);
    assert.equal(entry.filename, item.filename);
    const fullPath = path.join(dataDir, item.filename);
    assert.ok(fs.existsSync(fullPath), `${item.filename} must exist on disk`);

    const raw = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    const loaded = normalizeDynamicScriptV2(raw, entry);
    assert.equal(Object.keys(loaded.sectionEntryNodes).length, item.expectedSectionCount);

    // Default entryNode when no sectionKey is supplied
    assert.equal(resolveStartNodeForSection(loaded), loaded.entryNode);
    // Directed jump when sectionKey is supplied
    const directStart = resolveStartNodeForSection(loaded, item.sampleKey);
    assert.equal(directStart, loaded.sectionEntryNodes[item.sampleKey]);
    assert.ok(loaded.nodes[directStart]);
  }
});

test('2. Mid-branch BE auto-continuation maps all 15 routes (7 Escape + 5 Loyal + 3 Lone) to exact BE afterstories', () => {
  const routes: Array<[string, string, string, string]> = [
    ['BRANCH_ESCAPE_7ROUTES', 'ESCAPE_MILIA', 'BE_AFTERSTORY_ESCAPE', 'BE_AFTER_ESCAPE_MILIA'],
    ['BRANCH_ESCAPE_7ROUTES', 'ESCAPE_FELIS', 'BE_AFTERSTORY_ESCAPE', 'BE_AFTER_ESCAPE_FELIS'],
    ['BRANCH_ESCAPE_7ROUTES', 'ESCAPE_ANIMA', 'BE_AFTERSTORY_ESCAPE', 'BE_AFTER_ESCAPE_ANIMA'],
    ['BRANCH_ESCAPE_7ROUTES', 'ESCAPE_AURELIA', 'BE_AFTERSTORY_ESCAPE', 'BE_AFTER_ESCAPE_AURELIA'],
    ['BRANCH_ESCAPE_7ROUTES', 'ESCAPE_TICKTA', 'BE_AFTERSTORY_ESCAPE', 'BE_AFTER_ESCAPE_TICKTA'],
    ['BRANCH_ESCAPE_7ROUTES', 'ESCAPE_IVRESSE', 'BE_AFTERSTORY_ESCAPE', 'BE_AFTER_ESCAPE_IVRESSE'],
    ['BRANCH_ESCAPE_7ROUTES', 'ESCAPE_ELENA_CLAIRE', 'BE_AFTERSTORY_ESCAPE', 'BE_AFTER_ESCAPE_ELENA_CLAIRE'],

    ['BRANCH_LOYAL_5ROUTES', 'LOYAL_MILIA', 'BE_AFTERSTORY_LOYAL', 'BE_AFTER_LOYAL_MILIA'],
    ['BRANCH_LOYAL_5ROUTES', 'LOYAL_FIDELIA', 'BE_AFTERSTORY_LOYAL', 'BE_AFTER_LOYAL_FIDELIA'],
    ['BRANCH_LOYAL_5ROUTES', 'LOYAL_NULL', 'BE_AFTERSTORY_LOYAL', 'BE_AFTER_LOYAL_NULL'],
    ['BRANCH_LOYAL_5ROUTES', 'LOYAL_BLANCHE', 'BE_AFTERSTORY_LOYAL', 'BE_AFTER_LOYAL_BLANCHE'],
    ['BRANCH_LOYAL_5ROUTES', 'LOYAL_TWINS', 'BE_AFTERSTORY_LOYAL', 'BE_AFTER_LOYAL_TWINS'],

    ['BRANCH_LONE_3ROUTES', 'LONE_MILIA', 'BE_AFTERSTORY_LONE', 'BE_AFTER_LONE_MILIA'],
    ['BRANCH_LONE_3ROUTES', 'LONE_KAREN', 'BE_AFTERSTORY_LONE', 'BE_AFTER_LONE_KAREN'],
    ['BRANCH_LONE_3ROUTES', 'LONE_MEMORIA', 'BE_AFTERSTORY_LONE', 'BE_AFTER_LONE_MEMORIA'],
  ];

  for (const [srcChapter, srcSection, targetChapter, targetSection] of routes) {
    const res = resolveMidBranchBeAfterstoryTarget(srcChapter, srcSection);
    assert.ok(res, `${srcSection} must map to a BE afterstory`);
    assert.equal(res.chapterId, targetChapter);
    assert.equal(res.sectionKey, targetSection);
  }

  // Also works from node ID prefixes (e.g. "loyal_fidelia_n0420_end")
  const byNode = resolveMidBranchBeAfterstoryTarget('BRANCH_LOYAL_5ROUTES', 'loyal_fidelia_n0420_end');
  assert.equal(byNode?.sectionKey, 'BE_AFTER_LOYAL_FIDELIA');

  // True Ending tracks must NEVER resolve to a BE afterstory
  assert.equal(resolveMidBranchBeAfterstoryTarget('TRUE_ENDING_1V1_AFTERSTORIES', 'TE1V1_01_MILIA'), null);
  assert.equal(resolveMidBranchBeAfterstoryTarget('LIGHT_HAREM_AFTERSTORY', 'LH_ACT_01'), null);
});

test('3. True Ending 1v1 and Light Harem are strictly isolated and permanently exempt from temporal snow glitches', () => {
  assert.equal(TRUE_ENDING_1V1_SECTIONS.length, 15);
  assert.equal(LIGHT_HAREM_SECTIONS.length, 12);

  // Light Harem chains strictly within its 12 parts and stops at LH_PATCH_EASTGATE
  assert.equal(resolveNextLightHaremSection('LH_ACT_01')?.key, 'LH_ACT_02');
  assert.equal(resolveNextLightHaremSection('LH_ACT_06')?.key, 'LH_VOL_02');
  assert.equal(resolveNextLightHaremSection('LH_VOL_06')?.key, 'LH_PATCH_EASTGATE');
  assert.equal(resolveNextLightHaremSection('LH_PATCH_EASTGATE'), null);

  // Permanent temporal glitch exemption (even if a node explicitly asks for heavy glitch or contains keywords)
  assert.equal(isTemporalGlitchExempt('TRUE_ENDING_1V1_AFTERSTORIES'), true);
  assert.equal(isTemporalGlitchExempt('LIGHT_HAREM_AFTERSTORY'), true);
  assert.equal(
    resolveAutoTemporalGlitch({
      chapterId: 'TRUE_ENDING_1V1_AFTERSTORIES',
      node: {
        id: 'te1v1_01_milia_n0010',
        type: 'dialogue',
        vfxGlitch: 'heavy',
        text: '怀表子盘碎裂耳鸣裂纹磨损',
      },
    }),
    null
  );
  assert.equal(
    resolveAutoTemporalGlitch({
      chapterId: 'LIGHT_HAREM_AFTERSTORY',
      node: {
        id: 'lh_act_01_n0010',
        type: 'dialogue',
        vfxGlitch: 'heavy',
        text: '怀表逆转重影',
      },
    }),
    null
  );
});

test('4. All 25 character expression differential WebP files exist on disk and are registered in AVAILABLE_REAL_ASSETS', () => {
  const publicDir = path.resolve(process.cwd(), 'public');
  assert.equal(ALL_EXPRESSION_ASSET_PATHS.length, 25);

  for (const relPath of ALL_EXPRESSION_ASSET_PATHS) {
    assert.ok(AVAILABLE_REAL_ASSETS.has(relPath), `Missing from AVAILABLE_REAL_ASSETS: ${relPath}`);
    const diskPath = path.join(publicDir, relPath.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(diskPath), `Expression WebP missing on disk: ${diskPath}`);
  }
});

test('5. Expression differential resolver handles explicit tags, aliases, Fidelia armor/casual auto-detection, Chinese keywords, and safe fallback', () => {
  // Milia child: explicit tag & Chinese keyword matching
  const miliaBlush = resolveCharacterExpressionSprite({
    charKey: 'milia',
    baseSrc: CHARACTER_REGISTRY.milia.src,
    adultAwakened: false,
    node: { text: '她顿时脸红得像熟透的苹果。' },
  });
  assert.equal(miliaBlush.src, MILIA_CHILD_EXPRESSION_MAP.blush);
  assert.equal(miliaBlush.fallbackSrc, CHARACTER_REGISTRY.milia.src);

  const miliaCheer = resolveCharacterExpressionSprite({
    charKey: 'milia',
    baseSrc: CHARACTER_REGISTRY.milia.src,
    adultAwakened: false,
    node: { expression: 'cheer', text: '太好啦！' },
  });
  assert.equal(miliaCheer.src, MILIA_CHILD_EXPRESSION_MAP.cheer);

  // Adult Milia must stay on adult base sprite (never overwritten by child expression)
  const miliaAdult = resolveCharacterExpressionSprite({
    charKey: 'milia',
    baseSrc: CHARACTER_REGISTRY.milia_adult.src,
    adultAwakened: true,
    node: { expression: 'happy', text: '微笑着。' },
  });
  assert.equal(miliaAdult.src, CHARACTER_REGISTRY.milia_adult.src);
  assert.equal(miliaAdult.isDifferential, false);

  // Fidelia: armor vs casual auto-detection
  assert.equal(resolveFideliaOutfit('CHAPTER_02', { bg: 'BG-01', text: '她按住佩剑，银甲寒光凛冽。' }), 'armor');
  assert.equal(resolveFideliaOutfit('TRUE_ENDING_1V1_AFTERSTORIES', { bg: 'BG-13', text: '窗外晨光柔和。' }), 'casual');

  const fideliaArmorAngry = resolveCharacterExpressionSprite({
    charKey: 'fidelia',
    baseSrc: CHARACTER_REGISTRY.fidelia.src,
    chapterId: 'CHAPTER_02',
    node: { bg: 'BG-01', text: '「放肆！」她厉声拔剑相向。' },
  });
  assert.equal(fideliaArmorAngry.src, FIDELIA_ARMOR_EXPRESSION_MAP.angry);
  assert.equal(fideliaArmorAngry.outfit, 'armor');

  const fideliaCasualShy = resolveCharacterExpressionSprite({
    charKey: 'fidelia',
    baseSrc: CHARACTER_REGISTRY.fidelia.src,
    chapterId: 'TRUE_ENDING_1V1_AFTERSTORIES',
    node: { bg: 'BG-13', text: '她羞得捂住脸，连耳尖都透红。' },
  });
  assert.equal(fideliaCasualShy.src, FIDELIA_CASUAL_EXPRESSION_MAP.shy_cover);
  assert.equal(fideliaCasualShy.outfit, 'casual');

  const fideliaHappyAlias = resolveCharacterExpressionSprite({
    charKey: 'fidelia',
    baseSrc: CHARACTER_REGISTRY.fidelia.src,
    chapterId: 'AFF_02_FIDELIA',
    node: { emotion: 'happy', text: '嗯。' },
  });
  assert.equal(fideliaHappyAlias.src, FIDELIA_CASUAL_EXPRESSION_MAP.gentle_smile);

  // Blanche: yandere aliases (crazy / yandere / maniac) + curtsy + keyword detection
  for (const alias of ['crazy', 'yandere', 'maniac', 'yandere_laugh']) {
    const res = resolveCharacterExpressionSprite({
      charKey: 'blanche',
      baseSrc: CHARACTER_REGISTRY.blanche.src,
      node: { mood: alias, text: '...' },
    });
    assert.equal(res.src, BLANCHE_EXPRESSION_MAP.yandere_laugh, `Blanche alias ${alias} must resolve to yandere_laugh`);
  }

  const blancheCurtsy = resolveCharacterExpressionSprite({
    charKey: 'blanche',
    baseSrc: CHARACTER_REGISTRY.blanche.src,
    node: { text: '她提着裙摆优雅地行了一个宫廷屈膝礼。' },
  });
  assert.equal(blancheCurtsy.src, BLANCHE_EXPRESSION_MAP.curtsy);

  // Unmapped character (e.g. karen) safely falls back to original base sprite
  const karen = resolveCharacterExpressionSprite({
    charKey: 'karen',
    baseSrc: CHARACTER_REGISTRY.karen.src,
    node: { expression: 'happy', text: '微笑着。' },
  });
  assert.equal(karen.src, CHARACTER_REGISTRY.karen.src);
  assert.equal(karen.isDifferential, false);
});
