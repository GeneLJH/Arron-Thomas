import type { ChapterId, StoryNode } from '../types/game';

export type FideliaOutfit = 'armor' | 'casual';

export type MiliaChildExpression =
  | 'neutral'
  | 'surprised'
  | 'happy'
  | 'smile'
  | 'sad'
  | 'blush'
  | 'determined'
  | 'cheer';

export type FideliaArmorExpression = 'angry' | 'calm';

export type FideliaCasualExpression =
  | 'serious'
  | 'blush'
  | 'surprised'
  | 'calm'
  | 'worried'
  | 'shy_cover'
  | 'smile'
  | 'gentle_smile';

export type BlancheExpression =
  | 'neutral'
  | 'smug'
  | 'scheming'
  | 'curtsy'
  | 'blush'
  | 'yandere_laugh'
  | 'angry';

// ============================================================
// FIRST BATCH OF 25 CHARACTER EXPRESSION DIFFERENTIAL WEBP SPRITES
// Uniform 854x1500 transparent cutouts under public/assets/sprites/expressions/
// ============================================================
export const MILIA_CHILD_EXPRESSION_MAP: Record<MiliaChildExpression, string> = {
  neutral: './assets/sprites/expressions/01_米蕾_幼年/01_milia_child_01_neutral.webp',
  surprised: './assets/sprites/expressions/01_米蕾_幼年/01_milia_child_02_surprised.webp',
  happy: './assets/sprites/expressions/01_米蕾_幼年/01_milia_child_03_happy.webp',
  smile: './assets/sprites/expressions/01_米蕾_幼年/01_milia_child_04_smile.webp',
  sad: './assets/sprites/expressions/01_米蕾_幼年/01_milia_child_05_sad.webp',
  blush: './assets/sprites/expressions/01_米蕾_幼年/01_milia_child_06_blush.webp',
  determined: './assets/sprites/expressions/01_米蕾_幼年/01_milia_child_07_determined.webp',
  cheer: './assets/sprites/expressions/01_米蕾_幼年/01_milia_child_08_cheer.webp',
};

export const FIDELIA_ARMOR_EXPRESSION_MAP: Record<FideliaArmorExpression, string> = {
  angry: './assets/sprites/expressions/02_菲德莉娅/02_fidelia_armor_01_angry.webp',
  calm: './assets/sprites/expressions/02_菲德莉娅/02_fidelia_armor_02_calm.webp',
};

export const FIDELIA_CASUAL_EXPRESSION_MAP: Record<FideliaCasualExpression, string> = {
  serious: './assets/sprites/expressions/02_菲德莉娅/02_fidelia_casual_01_serious.webp',
  blush: './assets/sprites/expressions/02_菲德莉娅/02_fidelia_casual_02_blush.webp',
  surprised: './assets/sprites/expressions/02_菲德莉娅/02_fidelia_casual_03_surprised.webp',
  calm: './assets/sprites/expressions/02_菲德莉娅/02_fidelia_casual_04_calm.webp',
  worried: './assets/sprites/expressions/02_菲德莉娅/02_fidelia_casual_05_worried.webp',
  shy_cover: './assets/sprites/expressions/02_菲德莉娅/02_fidelia_casual_06_shy_cover.webp',
  smile: './assets/sprites/expressions/02_菲德莉娅/02_fidelia_casual_07_smile.webp',
  gentle_smile: './assets/sprites/expressions/02_菲德莉娅/02_fidelia_casual_08_gentle_smile.webp',
};

export const BLANCHE_EXPRESSION_MAP: Record<BlancheExpression, string> = {
  neutral: './assets/sprites/expressions/05_布兰琪/05_blanche_01_neutral.webp',
  smug: './assets/sprites/expressions/05_布兰琪/05_blanche_02_smug.webp',
  scheming: './assets/sprites/expressions/05_布兰琪/05_blanche_03_scheming.webp',
  curtsy: './assets/sprites/expressions/05_布兰琪/05_blanche_04_curtsy.webp',
  blush: './assets/sprites/expressions/05_布兰琪/05_blanche_05_blush.webp',
  yandere_laugh: './assets/sprites/expressions/05_布兰琪/05_blanche_06_yandere_laugh.webp',
  angry: './assets/sprites/expressions/05_布兰琪/05_blanche_07_angry.webp',
};

export const ALL_EXPRESSION_ASSET_PATHS: readonly string[] = [
  ...Object.values(MILIA_CHILD_EXPRESSION_MAP),
  ...Object.values(FIDELIA_ARMOR_EXPRESSION_MAP),
  ...Object.values(FIDELIA_CASUAL_EXPRESSION_MAP),
  ...Object.values(BLANCHE_EXPRESSION_MAP),
];

export interface ExpressionResolutionContext {
  charKey: string;
  baseSrc: string;
  adultAwakened?: boolean;
  chapterId?: ChapterId;
  node?: Pick<StoryNode, 'bg' | 'section' | 'text' | 'speaker' | 'expression' | 'emotion' | 'mood' | 'costume'> | null;
  /** Optional explicit override tag (e.g. from unit tests or direct UI). */
  explicitTag?: string;
}

export interface ResolvedExpressionResult {
  src: string;
  fallbackSrc: string;
  expressionKey: string | null;
  outfit?: FideliaOutfit;
  isDifferential: boolean;
}

const CASUAL_CHAPTER_SET = new Set<string>([
  'TRUE_ENDING_1V1_AFTERSTORIES',
  'LIGHT_HAREM_AFTERSTORY',
  'AFF_02_FIDELIA',
]);

const CASUAL_BG_RE = /BG-03|BG-04|BG-05|BG-07|BG-08|BG-12|BG-13|BG-15|BG-22|BG-23|BG-26|safehouse|tavern|manor|parlor|bedroom|greenhouse|conservatory|wheatfield|clinic|orphanage/i;
const ARMOR_TEXT_RE = /银甲|铠甲|盔甲|甲胄|战甲|护胸|披甲|佩剑|长剑出鞘|拔剑|举剑|近卫队|近卫团|迎敌|巡逻|冲锋|铠靴|铁甲/;
const CASUAL_TEXT_RE = /便服|常服|私服|卸甲|脱下.*甲|换下.*甲|换上.*裙|素色长裙|居家|围裙|茶杯|休假|晨光下|宅邸|花房|麦田|花园/;

/**
 * Determine whether Fidelia is currently wearing silver armor or casual attire
 * based on explicit costume field, chapter/scene background, and narrative cues.
 */
export function resolveFideliaOutfit(
  chapterId?: string,
  node?: Pick<StoryNode, 'bg' | 'section' | 'text' | 'costume' | 'expression' | 'emotion' | 'mood'> | null
): FideliaOutfit {
  const costume = (node?.costume || '').trim().toLowerCase();
  if (costume === 'casual' || costume === 'civilian' || costume === 'dress' || costume === '便服') {
    return 'casual';
  }
  if (costume === 'armor' || costume === 'knight' || costume === '银甲') {
    return 'armor';
  }

  const text = node?.text || '';
  if (CASUAL_TEXT_RE.test(text)) return 'casual';
  if (ARMOR_TEXT_RE.test(text)) return 'armor';

  // Explicit casual-only expressions imply casual state unless text explicitly insists on armor
  const explicit = (node?.expression || node?.emotion || node?.mood || '').trim().toLowerCase();
  if (
    explicit === 'shy_cover' ||
    explicit === 'gentle_smile' ||
    explicit === 'blush' ||
    explicit === 'smile' ||
    explicit === 'happy' ||
    explicit === 'serious' ||
    explicit === 'worried' ||
    explicit === 'sad'
  ) {
    return 'casual';
  }

  if (chapterId && CASUAL_CHAPTER_SET.has(chapterId)) {
    return 'casual';
  }
  if (node?.bg && CASUAL_BG_RE.test(node.bg)) {
    return 'casual';
  }
  return 'armor';
}

function normalizeRawTag(raw?: string): string {
  return (raw || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function matchMiliaChildTag(tag: string): MiliaChildExpression | null {
  switch (tag) {
    case 'neutral':
    case 'normal':
    case 'calm':
    case 'default':
    case '平静':
      return 'neutral';
    case 'surprised':
    case 'shock':
    case 'shocked':
    case 'startle':
    case '惊讶':
    case '震惊':
      return 'surprised';
    case 'happy':
    case 'joy':
    case 'glad':
    case '开心':
    case '高兴':
      return 'happy';
    case 'smile':
    case 'gentle':
    case 'warm':
    case '微笑':
      return 'smile';
    case 'sad':
    case 'cry':
    case 'crying':
    case 'tears':
    case 'worried':
    case 'hurt':
    case '难过':
    case '哭':
    case '委屈':
      return 'sad';
    case 'blush':
    case 'shy':
    case 'embarrassed':
    case '脸红':
    case '害羞':
      return 'blush';
    case 'determined':
    case 'serious':
    case 'resolve':
    case 'angry':
    case '坚定':
    case '认真':
      return 'determined';
    case 'cheer':
    case 'excited':
    case 'celebrate':
    case '欢呼':
    case '雀跃':
      return 'cheer';
    default:
      return null;
  }
}

function inferMiliaChildFromText(text: string): MiliaChildExpression | null {
  if (!text) return null;
  if (/欢呼|雀跃|太好啦|万岁|蹦起来|高举双手|举起小手/.test(text)) return 'cheer';
  if (/脸红|害羞|羞红|红了脸|耳根发烫|耳尖泛红|不好意思|羞怯/.test(text)) return 'blush';
  if (/震惊|惊讶|惊呼|睁大.*眼|瞪大.*眼|愣住|一愣|吃惊|吓了一跳|倒吸一口/.test(text)) return 'surprised';
  if (/哭|落泪|眼泪|泪水|抽泣|哽咽|难过|委屈|发抖|颤抖|眼眶泛红|眼眶发红|低下头/.test(text)) return 'sad';
  if (/坚定|决意|握紧小拳|攥紧|咬紧牙关|绝不|一定要保护|不会退缩|眼神锐利/.test(text)) return 'determined';
  if (/开心|高兴|喜悦|笑出声|咯咯笑|眉开眼笑|亮晶晶/.test(text)) return 'happy';
  if (/微笑|轻笑|弯起眉眼|嘴角扬起|露出一抹笑|笑意/.test(text)) return 'smile';
  return null;
}

function matchFideliaTag(
  tag: string,
  outfit: FideliaOutfit
): { key: string; src: string; resolvedOutfit: FideliaOutfit } | null {
  if (outfit === 'armor') {
    switch (tag) {
      case 'angry':
      case 'mad':
      case 'furious':
      case 'glare':
      case 'stern':
      case '愤怒':
      case '生气':
        return { key: 'angry', src: FIDELIA_ARMOR_EXPRESSION_MAP.angry, resolvedOutfit: 'armor' };
      case 'calm':
      case 'neutral':
      case 'normal':
      case 'default':
      case 'serious':
      case '平静':
      case '冷静':
        return { key: 'calm', src: FIDELIA_ARMOR_EXPRESSION_MAP.calm, resolvedOutfit: 'armor' };
      default:
        return null;
    }
  }

  switch (tag) {
    case 'serious':
    case 'stern':
    case 'focused':
    case 'determined':
    case 'angry':
    case '严肃':
    case '认真':
      return { key: 'serious', src: FIDELIA_CASUAL_EXPRESSION_MAP.serious, resolvedOutfit: 'casual' };
    case 'shy_cover':
    case 'cover_face':
    case 'flustered':
    case '捂脸':
    case '羞涩捂脸':
      return { key: 'shy_cover', src: FIDELIA_CASUAL_EXPRESSION_MAP.shy_cover, resolvedOutfit: 'casual' };
    case 'blush':
    case 'shy':
    case 'embarrassed':
    case '脸红':
    case '害羞':
      return { key: 'blush', src: FIDELIA_CASUAL_EXPRESSION_MAP.blush, resolvedOutfit: 'casual' };
    case 'surprised':
    case 'shock':
    case 'shocked':
    case 'startle':
    case '惊讶':
    case '震惊':
      return { key: 'surprised', src: FIDELIA_CASUAL_EXPRESSION_MAP.surprised, resolvedOutfit: 'casual' };
    case 'calm':
    case 'neutral':
    case 'normal':
    case 'default':
    case '平静':
    case '冷静':
      return { key: 'calm', src: FIDELIA_CASUAL_EXPRESSION_MAP.calm, resolvedOutfit: 'casual' };
    case 'worried':
    case 'sad':
    case 'anxious':
    case 'troubled':
    case 'concern':
    case '担忧':
    case '难过':
    case '忧虑':
      return { key: 'worried', src: FIDELIA_CASUAL_EXPRESSION_MAP.worried, resolvedOutfit: 'casual' };
    case 'gentle_smile':
    case 'happy':
    case 'warm_smile':
    case 'tender':
    case '温柔笑':
    case '温柔微笑':
    case '开心':
      return { key: 'gentle_smile', src: FIDELIA_CASUAL_EXPRESSION_MAP.gentle_smile, resolvedOutfit: 'casual' };
    case 'smile':
    case 'pleased':
    case '微笑':
      return { key: 'smile', src: FIDELIA_CASUAL_EXPRESSION_MAP.smile, resolvedOutfit: 'casual' };
    default:
      return null;
  }
}

function inferFideliaFromText(
  text: string,
  outfit: FideliaOutfit
): { key: string; src: string; resolvedOutfit: FideliaOutfit } | null {
  if (!text) return null;

  if (outfit === 'armor') {
    if (/愤怒|怒喝|怒斥|厉声|冷哼|拔剑相向|岂有此理|住手|放肆|可恶|咬牙/.test(text)) {
      return { key: 'angry', src: FIDELIA_ARMOR_EXPRESSION_MAP.angry, resolvedOutfit: 'armor' };
    }
    return { key: 'calm', src: FIDELIA_ARMOR_EXPRESSION_MAP.calm, resolvedOutfit: 'armor' };
  }

  if (/捂住脸|捂脸|遮住脸|把脸埋|羞得捂|双手掩面/.test(text)) {
    return { key: 'shy_cover', src: FIDELIA_CASUAL_EXPRESSION_MAP.shy_cover, resolvedOutfit: 'casual' };
  }
  if (/脸红|害羞|耳根发烫|耳尖泛红|红透|羞怯|别过脸|支支吾吾/.test(text)) {
    return { key: 'blush', src: FIDELIA_CASUAL_EXPRESSION_MAP.blush, resolvedOutfit: 'casual' };
  }
  if (/震惊|惊讶|惊呼|愣住|一愣|睁大.*眼|吃惊|难以置信/.test(text)) {
    return { key: 'surprised', src: FIDELIA_CASUAL_EXPRESSION_MAP.surprised, resolvedOutfit: 'casual' };
  }
  if (/担忧|担心|忧虑|蹙眉|皱起眉|难过|悲伤|叹息|不安|落泪/.test(text)) {
    return { key: 'worried', src: FIDELIA_CASUAL_EXPRESSION_MAP.worried, resolvedOutfit: 'casual' };
  }
  if (/温柔.*笑|柔声笑|柔和.*笑意|满眼温柔|幸福地笑|开心|由衷地笑/.test(text)) {
    return { key: 'gentle_smile', src: FIDELIA_CASUAL_EXPRESSION_MAP.gentle_smile, resolvedOutfit: 'casual' };
  }
  if (/微笑|轻笑|唇角微扬|嘴角上扬|笑了笑/.test(text)) {
    return { key: 'smile', src: FIDELIA_CASUAL_EXPRESSION_MAP.smile, resolvedOutfit: 'casual' };
  }
  if (/严肃|凝重|正色|沉声|认真|神情一肃|收起笑意/.test(text)) {
    return { key: 'serious', src: FIDELIA_CASUAL_EXPRESSION_MAP.serious, resolvedOutfit: 'casual' };
  }
  return { key: 'calm', src: FIDELIA_CASUAL_EXPRESSION_MAP.calm, resolvedOutfit: 'casual' };
}

function matchBlancheTag(tag: string): BlancheExpression | null {
  switch (tag) {
    case 'neutral':
    case 'normal':
    case 'calm':
    case 'default':
    case '平静':
      return 'neutral';
    case 'smug':
    case 'proud':
    case 'haughty':
    case 'arrogant':
    case '得意':
    case '傲慢':
      return 'smug';
    case 'scheming':
    case 'plot':
    case 'cunning':
    case 'sinister':
    case 'dark':
    case '算计':
    case '阴谋':
      return 'scheming';
    case 'curtsy':
    case 'bow':
    case 'salute':
    case 'greeting':
    case '行礼':
    case '屈膝礼':
      return 'curtsy';
    case 'blush':
    case 'shy':
    case 'embarrassed':
    case '脸红':
    case '害羞':
      return 'blush';
    case 'yandere_laugh':
    case 'yandere':
    case 'crazy':
    case 'maniac':
    case 'insane':
    case 'mad_laugh':
    case '病娇':
    case '病娇狂笑':
    case '狂笑':
    case '癫狂':
      return 'yandere_laugh';
    case 'angry':
    case 'mad':
    case 'furious':
    case 'cold_rage':
    case '愤怒':
    case '生气':
      return 'angry';
    default:
      return null;
  }
}

function inferBlancheFromText(text: string): BlancheExpression | null {
  if (!text) return null;
  if (/病娇|癫狂|狂笑|神经质.*笑|放声大笑|疯笑|哈哈哈哈|咯咯咯|扭曲的笑|病态.*笑/.test(text)) {
    return 'yandere_laugh';
  }
  if (/屈膝|行礼|提裙|提着裙摆|宫廷礼|微微欠身|优雅地欠身/.test(text)) return 'curtsy';
  if (/愤怒|怒意|厉声|放肆|冷着脸|脸色铁青|震怒|咬牙切齿|生气/.test(text)) return 'angry';
  if (/脸红|害羞|耳根泛红|别开视线|红了脸|羞恼|慌乱/.test(text)) return 'blush';
  if (/算计|盘算|眸色一沉|眼底闪过.*寒光|意味深长|阴冷|棋子|布局|暗中/.test(text)) return 'scheming';
  if (/得意|傲慢|嗤笑|轻蔑|扬起下巴|居高临下|掩唇轻笑|嘴角勾起/.test(text)) return 'smug';
  return null;
}

/**
 * Pure resolver: maps a character (`milia` child / `fidelia` / `blanche`) plus node metadata
 * (`expression` / `emotion` / `mood` / `costume` / `bg` / `text`) to the corresponding
 * 854x1500 transparent expression WebP, with guaranteed fallback to `baseSrc`.
 */
export function resolveCharacterExpressionSprite(
  ctx: ExpressionResolutionContext
): ResolvedExpressionResult {
  const { charKey, baseSrc, adultAwakened = false, chapterId, node, explicitTag } = ctx;
  const rawTag = normalizeRawTag(explicitTag || node?.expression || node?.emotion || node?.mood);
  const text = node?.text || '';

  // 1. Milia (Child form ONLY — adult Milia always uses her base adult sprite)
  if ((charKey === 'milia' && !adultAwakened) || charKey === 'milia_child') {
    const matched = rawTag ? matchMiliaChildTag(rawTag) : inferMiliaChildFromText(text);
    const finalKey: MiliaChildExpression = matched || 'neutral';
    return {
      src: MILIA_CHILD_EXPRESSION_MAP[finalKey],
      fallbackSrc: baseSrc,
      expressionKey: finalKey,
      isDifferential: true,
    };
  }

  // 2. Fidelia (Silver Armor vs Casual outfit auto-resolution)
  if (charKey === 'fidelia') {
    const outfit = resolveFideliaOutfit(chapterId, node);
    const byTag = rawTag ? matchFideliaTag(rawTag, outfit) : null;
    if (byTag) {
      return {
        src: byTag.src,
        fallbackSrc: baseSrc,
        expressionKey: byTag.key,
        outfit: byTag.resolvedOutfit,
        isDifferential: true,
      };
    }
    const byText = inferFideliaFromText(text, outfit);
    if (byText) {
      return {
        src: byText.src,
        fallbackSrc: baseSrc,
        expressionKey: byText.key,
        outfit: byText.resolvedOutfit,
        isDifferential: true,
      };
    }
    const fallbackOutfitSrc =
      outfit === 'casual' ? FIDELIA_CASUAL_EXPRESSION_MAP.calm : FIDELIA_ARMOR_EXPRESSION_MAP.calm;
    return {
      src: fallbackOutfitSrc,
      fallbackSrc: baseSrc,
      expressionKey: 'calm',
      outfit,
      isDifferential: true,
    };
  }

  // 3. Blanche
  if (charKey === 'blanche') {
    const matched = rawTag ? matchBlancheTag(rawTag) : inferBlancheFromText(text);
    const finalKey: BlancheExpression = matched || 'neutral';
    return {
      src: BLANCHE_EXPRESSION_MAP[finalKey],
      fallbackSrc: baseSrc,
      expressionKey: finalKey,
      isDifferential: true,
    };
  }

  // 4. All other characters seamlessly retain their existing base portrait
  return {
    src: baseSrc,
    fallbackSrc: baseSrc,
    expressionKey: null,
    isDifferential: false,
  };
}
