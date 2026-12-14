import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizeScriptGraph,
  normalizeScriptNodes,
} from './scriptNormalizer';
import {
  STORY_REGISTRY,
  normalizeDynamicScriptV2,
} from '../config/storyRegistry';
import { resolveCharacterBySpeaker } from '../config/assetRegistry';
import { resolveCharacterExpressionSprite } from '../config/expressionRegistry';
import type { StoryNode } from '../types/game';

function makeNode(overrides: Partial<StoryNode> & { id: string }): StoryNode {
  return {
    chapterId: 'TEST_CHAPTER',
    type: 'narration',
    ...overrides,
  };
}

test('Rule 2 + Rule 3: converts speaker(action): into clean narration and attributes multiple consecutive "..." lines', () => {
  const input: StoryNode[] = [
    makeNode({
      id: 'n1',
      type: 'narration',
      text: '米蕾（得意地晃了晃手里刚出炉的烤面包，鼻尖还沾着一点面粉）：',
      next: 'n2',
    }),
    makeNode({
      id: 'n2',
      type: 'narration',
      text: '"雷文哥哥，快尝尝看！"',
      next: 'n3',
    }),
    makeNode({
      id: 'n3',
      type: 'narration',
      speaker: '旁白',
      text: '"今天我专门多放了一勺蜂蜜，保证比集市上卖的还香！"',
      next: 'n4',
    }),
    makeNode({
      id: 'n4',
      type: 'narration',
      text: '清晨的阳光顺着窗棂洒在木桌上。',
      next: 'n5',
    }),
    makeNode({
      id: 'n5',
      type: 'narration',
      text: '“风铃轻轻响了一声。”',
      next: null,
    }),
  ];

  const cleaned = normalizeScriptNodes(input);
  assert.equal(cleaned.length, 5);

  // Action line -> clean narration with speaker '旁白', no parentheses or trailing colon
  assert.equal(cleaned[0].type, 'narration');
  assert.equal(cleaned[0].speaker, '旁白');
  assert.equal(
    cleaned[0].text,
    '米蕾得意地晃了晃手里刚出炉的烤面包，鼻尖还沾着一点面粉。'
  );

  // Both consecutive quoted lines -> dialogue attributed to 米蕾
  assert.equal(cleaned[1].type, 'dialogue');
  assert.equal(cleaned[1].speaker, '米蕾');
  assert.equal(cleaned[1].text, '"雷文哥哥，快尝尝看！"');

  assert.equal(cleaned[2].type, 'dialogue');
  assert.equal(cleaned[2].speaker, '米蕾');
  assert.equal(
    cleaned[2].text,
    '"今天我专门多放了一勺蜂蜜，保证比集市上卖的还香！"'
  );

  // Ordinary narration resets currentSpeaker
  assert.equal(cleaned[3].type, 'narration');
  assert.equal(cleaned[3].speaker, undefined);

  // Quote after ordinary narration is NOT misattributed to 米蕾
  assert.equal(cleaned[4].type, 'narration');
  assert.notEqual(cleaned[4].speaker, '米蕾');

  // Verify portrait + expression resolution works directly on the cleaned dialogue node
  const char = resolveCharacterBySpeaker(cleaned[1].speaker, false);
  assert.ok(char, 'Expected cleaned speaker 米蕾 to resolve a character portrait');
  const expr = resolveCharacterExpressionSprite({
    charKey: 'milia',
    baseSrc: char.src,
    adultAwakened: false,
    chapterId: 'AFF_01_MILIA',
    node: cleaned[1],
  });
  assert.ok(expr.src, 'Expected expression sprite path to resolve');
});

test('Rule 1 + Rule 3: skips bare "米蕾：" shell line, attributes 「...」 / 『...』, and redirects next & sectionEntryNodes', () => {
  const input: StoryNode[] = [
    makeNode({
      id: 'intro',
      type: 'narration',
      text: '炭炉里的火光轻轻跳动。',
      next: 'sp_milia',
    }),
    makeNode({
      id: 'sp_milia',
      type: 'narration',
      bg: 'BG-05',
      bgm: 'BGM-02',
      text: '米蕾：',
      next: 'line_1',
    }),
    makeNode({
      id: 'line_1',
      type: 'narration',
      text: '「雷文哥哥，手伸出来，我帮你把围巾系好。」',
      next: 'line_2',
    }),
    makeNode({
      id: 'line_2',
      type: 'narration',
      text: '『外面下雪了，可不能再着凉啦。』',
      next: 'sp_raven',
    }),
    makeNode({
      id: 'sp_raven',
      type: 'narration',
      text: '雷文：',
      next: 'line_3',
    }),
    makeNode({
      id: 'line_3',
      type: 'narration',
      text: '“好，都听你的。”',
      next: null,
    }),
  ];

  const result = normalizeScriptGraph(input, {
    entryNode: 'sp_milia',
    sectionEntryNodes: {
      SEC_MILIA: 'sp_milia',
      SEC_RAVEN: 'sp_raven',
    },
  });

  // Bare speaker header nodes must be removed
  assert.equal(result.nodes.some((n) => n.id === 'sp_milia' || n.id === 'sp_raven'), false);
  assert.equal(result.nodes.length, 4);

  // Pointer & sectionEntryNodes chain remains unbroken
  assert.equal(result.nodes[0].id, 'intro');
  assert.equal(result.nodes[0].next, 'line_1');
  assert.equal(result.entryNode, 'line_1');
  assert.equal(result.sectionEntryNodes?.SEC_MILIA, 'line_1');
  assert.equal(result.sectionEntryNodes?.SEC_RAVEN, 'line_3');

  // Carried stage directives from skipped node are preserved onto line_1
  assert.equal(result.nodes[1].id, 'line_1');
  assert.equal(result.nodes[1].bg, 'BG-05');
  assert.equal(result.nodes[1].bgm, 'BGM-02');
  assert.equal(result.nodes[1].type, 'dialogue');
  assert.equal(result.nodes[1].speaker, '米蕾');

  // Second consecutive quote stays 米蕾; next pointer redirects around sp_raven
  assert.equal(result.nodes[2].id, 'line_2');
  assert.equal(result.nodes[2].type, 'dialogue');
  assert.equal(result.nodes[2].speaker, '米蕾');
  assert.equal(result.nodes[2].next, 'line_3');

  // New speaker switches cleanly to 雷文
  assert.equal(result.nodes[3].id, 'line_3');
  assert.equal(result.nodes[3].type, 'dialogue');
  assert.equal(result.nodes[3].speaker, '雷文');
});

test('Rule 4 + transitive redirects: filters planner notes & standalone 旁白： while keeping choices, entryNode, and speaker intact', () => {
  const input: StoryNode[] = [
    makeNode({
      id: 'meta_1',
      type: 'narration',
      text: '* 解锁收益：解锁米蕾沙盘战略委任资格',
      next: 'meta_2',
    }),
    makeNode({
      id: 'meta_2',
      type: 'narration',
      text: '* 数值结算声明：affection += 0, trust += 0',
      next: 'meta_3',
    }),
    makeNode({
      id: 'meta_3',
      type: 'narration',
      text: '* 调用美术与音频资产：BG-05_safehouse_winter.webp',
      next: 'meta_4',
    }),
    makeNode({
      id: 'meta_4',
      type: 'narration',
      text: '【光影与色调】窗棂透入清亮的冬日晨光。',
      next: 'nar_hdr',
    }),
    makeNode({
      id: 'nar_hdr',
      type: 'narration',
      text: '旁白：',
      next: 'real_start',
    }),
    makeNode({
      id: 'real_start',
      type: 'choice',
      text: '要怎么回应？',
      choices: [{ id: 'c1', label: '点头', next: 'sp_act' }],
    }),
    makeNode({
      id: 'sp_act',
      type: 'narration',
      text: '雷文（笑着伸手揉了揉她的银发！）：',
      next: 'se_note',
    }),
    makeNode({
      id: 'se_note',
      type: 'narration',
      text: '【SE】SE_FIRE_CRACKLE（炭盆噼啪声）',
      next: 'quote_after_se',
    }),
    makeNode({
      id: 'quote_after_se',
      type: 'narration',
      text: '「走吧，今天去集市买双新靴子。」',
      next: null,
    }),
  ];

  const result = normalizeScriptGraph(input, {
    entryNode: 'meta_1',
    sectionEntryNodes: { STAGE_1: 'meta_1', AFTER_SE: 'se_note' },
  });

  assert.equal(result.entryNode, 'real_start');
  assert.equal(result.sectionEntryNodes?.STAGE_1, 'real_start');
  assert.equal(result.sectionEntryNodes?.AFTER_SE, 'quote_after_se');
  assert.deepEqual(
    result.nodes.map((n) => n.id),
    ['real_start', 'sp_act', 'quote_after_se']
  );

  // Action narration already ending in ！ must not gain a duplicate 。
  assert.equal(result.nodes[1].text, '雷文笑着伸手揉了揉她的银发！');
  assert.equal(result.nodes[1].next, 'quote_after_se');

  // Skipping 【SE】 between action line and quote keeps currentSpeaker = 雷文
  assert.equal(result.nodes[2].type, 'dialogue');
  assert.equal(result.nodes[2].speaker, '雷文');
});

test('Section boundary resets currentSpeaker across multi-route bundles', () => {
  const input: StoryNode[] = [
    makeNode({ id: 'a1', section: 'SEC_A', text: '米蕾：', next: 'a2' }),
    makeNode({ id: 'a2', section: 'SEC_A', text: '「再见啦。」', next: null }),
    makeNode({ id: 'b1', section: 'SEC_B', text: '「另一条路线的开场引号旁白。」', next: null }),
  ];

  const cleaned = normalizeScriptNodes(input);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].speaker, '米蕾');
  assert.equal(cleaned[1].type, 'narration');
  assert.notEqual(cleaned[1].speaker, '米蕾');
});

test('Strips subtitle, chapter/theater titles, and 【...】/* metadata while carrying bannerTitle & stage directives forward', () => {
  const input: StoryNode[] = [
    makeNode({
      id: 'sub_1',
      type: 'subtitle',
      text: '第二幕 · 绯红破晓',
      next: 'ttl_1',
    }),
    makeNode({
      id: 'ttl_1',
      type: 'narration',
      text: '米蕾《灰烬中的红披风》',
      next: 'meta_bracket',
    }),
    makeNode({
      id: 'meta_bracket',
      type: 'narration',
      text: '【背景】BG-05_safehouse_attic.webp',
      next: 'meta_star',
    }),
    makeNode({
      id: 'meta_star',
      type: 'narration',
      text: '* 任意未收录内部标记：触发晨间日常',
      next: 'chap_hdr',
    }),
    makeNode({
      id: 'chap_hdr',
      type: 'narration',
      text: '第1章 · 红披风与黑夜集市',
      next: 'body_1',
    }),
    makeNode({
      id: 'body_1',
      type: 'dialogue',
      speaker: '米蕾',
      text: '「早安，雷文哥哥。」',
      next: null,
    }),
  ];

  const result = normalizeScriptGraph(input, { entryNode: 'sub_1' });
  assert.equal(result.entryNode, 'body_1');
  assert.deepEqual(
    result.nodes.map((n) => n.id),
    ['body_1']
  );
  assert.equal(result.nodes[0].bg, 'BG-05_safehouse_attic.webp');
  assert.equal(result.nodes[0].bannerOverline, '米蕾《灰烬中的红披风》');
  assert.equal(result.nodes[0].bannerTitle, '第1章 · 红披风与黑夜集市');
});

test('Real public/data JSONs normalize cleanly with zero broken pointers or leaked speaker headers', () => {
  const sampleChapterIds = [
    'AFF_01_MILIA',
    'AFF_15_LUNA',
    'TRUE_ENDING_1V1_AFTERSTORIES',
    'LIGHT_HAREM_AFTERSTORY',
    'CHAOS_AFTERSTORY',
  ] as const;

  const PURE_SPEAKER_RE = /^([^\s：:（）()【】]{1,12})[：:]$/;
  const PLANNER_RE =
    /^(?:\*\s*(?:解锁收益|数值结算声明|调用美术与音频资产)\s*[：:]|【(?:光影与色调|SE)】)/;

  for (const chId of sampleChapterIds) {
    const entry = STORY_REGISTRY.find((e) => e.id === chId);
    assert.ok(entry, `Registry entry missing for ${chId}`);
    const filePath = path.resolve(process.cwd(), 'public/data', entry.filename);
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const loaded = normalizeDynamicScriptV2(raw, entry);

    assert.ok(loaded.entryNode && loaded.nodes[loaded.entryNode], `${chId}: entryNode must exist`);

    for (const [secKey, targetId] of Object.entries(loaded.sectionEntryNodes)) {
      assert.ok(
        loaded.nodes[targetId],
        `${chId}: sectionEntryNodes[${secKey}] -> ${targetId} must point to a valid node`
      );
    }

    let dialogueCount = 0;
    for (const node of Object.values(loaded.nodes)) {
      if (node.type === 'dialogue' && node.speaker && node.speaker !== '旁白') {
        dialogueCount++;
      }
      if (node.next) {
        assert.ok(
          loaded.nodes[node.next],
          `${chId}: node ${node.id}.next -> ${node.next} must not be dangling`
        );
      }
      if (node.choices) {
        for (const c of node.choices) {
          if (c.next) {
            assert.ok(
              loaded.nodes[c.next],
              `${chId}: choice ${c.id}.next -> ${c.next} must not be dangling`
            );
          }
        }
      }
      const trimmed = (node.text || '').trim();
      if (node.type === 'narration' && (!node.speaker || node.speaker === '旁白')) {
        assert.equal(
          PLANNER_RE.test(trimmed),
          false,
          `${chId}: planner note leaked at ${node.id}: ${trimmed}`
        );
        if (PURE_SPEAKER_RE.test(trimmed)) {
          // Only allow explicitly excluded non-speaker labels
          assert.match(trimmed, /^(?:下一阶段|终章入轨状态确认|结局|分流)[：:]$/);
        }
      }
    }

    assert.ok(dialogueCount > 0, `${chId}: expected normalized dialogue nodes with concrete speakers`);
  }
});
