import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TEMPORAL_GLITCH_PRESETS,
  isTemporalGlitchExempt,
  resolveAutoTemporalGlitch,
  resolveDefeatRewindGlitch,
  subscribeTemporalGlitch,
  triggerTemporalGlitch,
  type TemporalGlitchEvent,
} from './temporalGlitch';
import type { StoryNode } from '../types/game';

test('Temporal glitch presets match exact duration, opacity, shake, audio, and hot-plug texture specs', () => {
  assert.equal(TEMPORAL_GLITCH_PRESETS.light.durationMs, 220);
  assert.equal(TEMPORAL_GLITCH_PRESETS.light.opacity, 0.2);
  assert.equal(TEMPORAL_GLITCH_PRESETS.light.shakePx, 0);
  assert.equal(TEMPORAL_GLITCH_PRESETS.light.playAudio, false);
  assert.equal(TEMPORAL_GLITCH_PRESETS.light.texturePath, './assets/vfx/vfx_glitch_snow_light.webp');

  assert.equal(TEMPORAL_GLITCH_PRESETS.medium.durationMs, 550);
  assert.equal(TEMPORAL_GLITCH_PRESETS.medium.opacity, 0.45);
  assert.equal(TEMPORAL_GLITCH_PRESETS.medium.shakePx, 4);
  assert.equal(TEMPORAL_GLITCH_PRESETS.medium.sliceCountMin, 3);
  assert.equal(TEMPORAL_GLITCH_PRESETS.medium.sliceCountMax, 5);
  assert.equal(TEMPORAL_GLITCH_PRESETS.medium.playAudio, false);
  assert.equal(TEMPORAL_GLITCH_PRESETS.medium.texturePath, './assets/vfx/vfx_glitch_snow_medium.webp');

  assert.equal(TEMPORAL_GLITCH_PRESETS.heavy.durationMs, 1100);
  assert.equal(TEMPORAL_GLITCH_PRESETS.heavy.opacity, 0.82);
  assert.equal(TEMPORAL_GLITCH_PRESETS.heavy.shakePx, 10);
  assert.equal(TEMPORAL_GLITCH_PRESETS.heavy.playAudio, true);
  assert.equal(TEMPORAL_GLITCH_PRESETS.heavy.audioDurationSec, 0.25);
  assert.equal(TEMPORAL_GLITCH_PRESETS.heavy.texturePath, './assets/vfx/vfx_glitch_snow_heavy.webp');
});

test('triggerTemporalGlitch dispatches events to active subscribers and cleans up on unsubscribe', () => {
  const received: TemporalGlitchEvent[] = [];
  const unsub = subscribeTemporalGlitch((evt) => received.push(evt));

  triggerTemporalGlitch('light', { reason: 'unit_test' });
  triggerTemporalGlitch('heavy', { bypassExemption: true });
  assert.equal(received.length, 2);
  assert.equal(received[0].level, 'light');
  assert.equal(received[1].level, 'heavy');
  assert.equal(received[1].bypassExemption, true);

  unsub();
  triggerTemporalGlitch('medium');
  assert.equal(received.length, 2, 'Unsubscribed listener no longer receives events');
});

test('Explicit node.vfxGlitch triggers matching level, while exempt afterstories always return null', () => {
  const explicitNode: StoryNode = {
    id: 'ch1_custom',
    type: 'dialogue',
    text: '普通台词',
    vfxGlitch: 'medium',
  };
  assert.equal(resolveAutoTemporalGlitch({ chapterId: 'CHAPTER_01', node: explicitNode }), 'medium');

  // Absolute exemption zones override even explicit vfxGlitch and keywords
  const exempt1v1Node: StoryNode = {
    id: 'ep_001',
    section: 'TRUE_ENDING_1V1_AFTERSTORIES',
    type: 'dialogue',
    text: '怀表与子盘碎裂早已成为过去',
    vfxGlitch: 'heavy',
  };
  assert.equal(isTemporalGlitchExempt('CHAPTER_06A', exempt1v1Node), true);
  assert.equal(resolveAutoTemporalGlitch({ chapterId: 'CHAPTER_06A', node: exempt1v1Node }), null);

  const exemptHaremNode: StoryNode = {
    id: 'harem_001',
    type: 'ending',
    text: '光明后宫的清晨',
    vfxGlitch: 'heavy',
  };
  assert.equal(isTemporalGlitchExempt('LIGHT_HAREM_AFTERSTORY', exemptHaremNode), true);
  assert.equal(resolveAutoTemporalGlitch({ chapterId: 'LIGHT_HAREM_AFTERSTORY', node: exemptHaremNode }), null);
  assert.equal(resolveDefeatRewindGlitch('TRUE_ENDING_1V1_AFTERSTORIES'), null);
});

test('Auto-trigger fallback rules fire light (Prologue-Ch3), medium (Ch4 & Chaos), and heavy (Mid-branch BE & Ch5C)', () => {
  // Prologue-Ch3 defeat rewind -> light; Ch4+ defeat rewind -> null
  assert.equal(resolveDefeatRewindGlitch('PROLOGUE'), 'light');
  assert.equal(resolveDefeatRewindGlitch('CHAPTER_01'), 'light');
  assert.equal(resolveDefeatRewindGlitch('CHAPTER_02'), 'light');
  assert.equal(resolveDefeatRewindGlitch('CHAPTER_03'), 'light');
  assert.equal(resolveDefeatRewindGlitch('CHAPTER_04'), null);

  // Prologue & Ch3 keywords -> light
  assert.equal(
    resolveAutoTemporalGlitch({
      chapterId: 'PROLOGUE',
      node: { id: 'p1_006', type: 'dialogue', text: '胸口的青铜怀表发烫，仿佛一阵既视感刺痛太阳穴。' },
    }),
    'light'
  );
  assert.equal(
    resolveAutoTemporalGlitch({
      chapterId: 'CHAPTER_03',
      node: { id: 'c3_010', type: 'narration', text: '眼前的视野出现了一瞬的重影。' },
    }),
    'light'
  );
  // Plain line in Prologue does NOT trigger noise
  assert.equal(
    resolveAutoTemporalGlitch({
      chapterId: 'PROLOGUE',
      node: { id: 'p2_002', type: 'dialogue', text: '雨下得真大。' },
    }),
    null
  );

  // Chapter 4 & Chaos routes -> medium
  assert.equal(
    resolveAutoTemporalGlitch({
      chapterId: 'CHAPTER_04',
      node: { id: 'c4_090', type: 'narration', text: '子盘碎裂的脆响在耳畔炸开，剧烈的耳鸣袭来。' },
    }),
    'medium'
  );
  assert.equal(
    resolveAutoTemporalGlitch({
      chapterId: 'CHAPTER_05B',
      node: { id: 'c5b_012', type: 'dialogue', text: '灵魂的磨损已经渗进骨髓的裂纹里。' },
    }),
    'medium'
  );
  assert.equal(
    resolveAutoTemporalGlitch({
      chapterId: 'ENDING_CHAOS_D',
      node: { id: 'cd_001', type: 'narration', text: '灰烬飘落。' },
      isChapterStart: true,
    }),
    'medium'
  );

  // Mid-branch BE & CHAPTER_05C tragic endings / afterstories -> heavy
  assert.equal(
    resolveAutoTemporalGlitch({
      chapterId: 'BRANCH_ESCAPE_7ROUTES',
      node: { id: 'esc_end', type: 'ending', title: '避世终局' },
    }),
    'heavy'
  );
  assert.equal(
    resolveAutoTemporalGlitch({
      chapterId: 'BRANCH_LOYAL_5ROUTES',
      node: { id: 'loyal_after_1', section: 'BE_AFTERSTORY_FIDELIA', type: 'narration', text: '雪落无声。' },
      prevNode: { id: 'loyal_099', section: 'LOYAL_FIDELIA', type: 'dialogue', text: '……' },
    }),
    'heavy'
  );
  assert.equal(
    resolveAutoTemporalGlitch({
      chapterId: 'CHAPTER_05C',
      node: { id: 'c5c_end', type: 'chapter_end', title: '孤勇线终结' },
    }),
    'heavy'
  );
});
