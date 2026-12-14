import type { ChapterId, StoryNode } from '../types/game';

export type FideliaOutfit = 'armor' | 'casual';
export type FideliaOutfitOverride = 'auto' | 'armor' | 'casual';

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

// ============================================================
// MANUAL OUTFIT OVERRIDE STORE (Wardrobe / Debug Panel)
// ============================================================
const STORAGE_FIDELIA_OUTFIT_KEY = 'crimson_scar_fidelia_outfit_override_v1';
const outfitOverrideListeners = new Set<() => void>();
let inMemoryFideliaOverride: FideliaOutfitOverride | null = null;

export function getFideliaOutfitOverride(): FideliaOutfitOverride {
  if (inMemoryFideliaOverride !== null) return inMemoryFideliaOverride;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_FIDELIA_OUTFIT_KEY);
      if (raw === 'armor' || raw === 'casual' || raw === 'auto') {
        inMemoryFideliaOverride = raw;
        return raw;
      }
    }
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

export function setFideliaOutfitOverride(mode: FideliaOutfitOverride): void {
  inMemoryFideliaOverride = mode;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_FIDELIA_OUTFIT_KEY, mode);
    }
  } catch {
    // ignore storage errors
  }
  outfitOverrideListeners.forEach((fn) => fn());
}

export function subscribeOutfitOverrides(listener: () => void): () => void {
  outfitOverrideListeners.add(listener);
  return () => {
    outfitOverrideListeners.delete(listener);
  };
}

// ============================================================
// UNIVERSAL SAME-OUTFIT EXPRESSION RESOLVER (IRON RULE)
// Never borrow an expression sprite from a different outfit!
// ============================================================
export function resolveExpressionWithinOutfit<TExpr extends string>(params: {
  outfitMap: Record<TExpr, string>;
  defaultKey: TExpr;
  matchedKey: TExpr | null;
  baseFallbackSrc: string;
}): { expressionKey: TExpr; src: string; fallbackSrc: string } {
  const { outfitMap, defaultKey, matchedKey, baseFallbackSrc } = params;
  const finalKey: TExpr = matchedKey && outfitMap[matchedKey] ? matchedKey : defaultKey;
  return {
    expressionKey: finalKey,
    src: outfitMap[finalKey],
    fallbackSrc: baseFallbackSrc,
  };
}

export interface ExpressionResolutionContext {
  charKey: string;
  baseSrc: string;
  adultAwakened?: boolean;
  chapterId?: ChapterId;
  node?: Pick<
    StoryNode,
    'bg' | 'section' | 'text' | 'speaker' | 'expression' | 'emotion' | 'mood' | 'costume'
  > | null;
  /** Optional explicit override tag (e.g. from unit tests or direct UI). */
  explicitTag?: string;
  /** Optional raw sprite ID from `node.sprites` (e.g. `SPR_FIDELIA_STRICT`) for same-outfit cueing. */
  spriteId?: string;
  /** Optional explicit outfit override (e.g. from wardrobe/debug UI or unit tests). */
  fideliaOutfitOverride?: FideliaOutfitOverride;
}

export interface ResolvedExpressionResult {
  src: string;
  fallbackSrc: string;
  expressionKey: string | null;
  outfit?: FideliaOutfit;
  isDifferential: boolean;
}

/**
 * Chapters where Fidelia's private / daily / off-duty attire (`casual`) is permitted by default
 * (unless the current scene explicitly calls for armor/patrol/combat).
 * Mainline chapters, expeditions, battles, patrols, and royal duty scenes are ALWAYS locked to `armor`.
 */
const FIDELIA_CASUAL_CHAPTER_SET = new Set<string>([
  'TRUE_ENDING_1V1_AFTERSTORIES',
  'LIGHT_HAREM_AFTERSTORY',
  'CHAOS_AFTERSTORY',
  'AFF_02_FIDELIA',
]);

/** Explicit private outfit-change markers allowing casual wear even outside daily chapters. */
const FIDELIA_CASUAL_CHANGE_TEXT_RE =
  /便装|便服|常服|私服|卸甲|脱下.{0,8}甲|换下.{0,8}甲|白衬衫|衬衫|休假|约会|换上.{0,8}裙|素色长裙/;

/** Explicit armor / patrol / royal duty markers keeping Fidelia in silver armor. */
const FIDELIA_ARMOR_DUTY_TEXT_RE =
  /银甲|铠甲|盔甲|甲胄|战甲|板甲|护胸|披甲|佩剑|长剑出鞘|拔剑|举剑|近卫队|近卫团|迎敌|巡逻|巡防|冲锋|铠靴|铁甲|协防条例|核验信物/;

/**
 * Determine whether Fidelia is currently wearing silver armor (`armor`) or casual attire (`casual`).
 *
 * STRICT ANTI-CROSS-OUTFIT IRON RULE:
 * - Mainline, expedition, battle, patrol, and royal-duty scenes DEFAULT-LOCK to `armor`.
 * - NEVER switch from `armor` to `casual` just to satisfy an expression tag (`serious`, `worried`, `surprised`, `blush`, etc.)
 *   or merely because a mainline scene takes place indoors (e.g., safehouse / tavern / parlor).
 * - Only allow `casual` when:
 *   (a) Player manually chose `casual` in wardrobe / debug panel, OR
 *   (b) Explicit `node.costume` requests casual, OR
 *   (c) Current text explicitly marks a private outfit change (`便装 / 私服 / 卸甲 / 休假 / 白衬衫 / 约会`), OR
 *   (d) Current chapter is `AFF_02_FIDELIA` (private/daily scenes) or daily peaceful afterstories
 *       (`TRUE_ENDING_1V1_AFTERSTORIES`, `LIGHT_HAREM_AFTERSTORY`, `CHAOS_AFTERSTORY`) without armor/duty cues.
 */
export function resolveFideliaOutfit(
  chapterId?: string,
  node?: Pick<StoryNode, 'bg' | 'section' | 'text' | 'costume' | 'expression' | 'emotion' | 'mood'> | null,
  manualOverride?: FideliaOutfitOverride
): FideliaOutfit {
  // (a) Manual player / debug override takes top priority
  const override = manualOverride ?? getFideliaOutfitOverride();
  if (override === 'casual') return 'casual';
  if (override === 'armor') return 'armor';

  // Explicit node.costume directive
  const costume = (node?.costume || '').trim().toLowerCase();
  if (
    costume === 'casual' ||
    costume === 'civilian' ||
    costume === 'dress' ||
    costume === '便服' ||
    costume === '便装' ||
    costume === '私服'
  ) {
    return 'casual';
  }
  if (costume === 'armor' || costume === 'knight' || costume === '银甲' || costume === '盔甲') {
    return 'armor';
  }

  const text = node?.text || '';

  // (c) Explicit casual outfit-change text cue
  if (FIDELIA_CASUAL_CHANGE_TEXT_RE.test(text)) {
    return 'casual';
  }

  // Explicit armor/duty text cue always keeps armor
  if (FIDELIA_ARMOR_DUTY_TEXT_RE.test(text)) {
    return 'armor';
  }

  // (b) Personal affection theater (aff_02_fidelia) or peaceful daily afterstories
  const normalizedChapterId = (chapterId || '').trim().toUpperCase();
  if (normalizedChapterId && FIDELIA_CASUAL_CHAPTER_SET.has(normalizedChapterId)) {
    return 'casual';
  }

  // Default: strictly locked to silver armor in all mainline, expedition, battle, patrol, and royal-duty scenes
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

/**
 * Fidelia ARMOR-ONLY tag matcher.
 * Maps serious / questioning / alert / battle / angry -> `angry`,
 * calm / neutral / default -> `calm`, and returns null for unmapped tags
 * (so `resolveExpressionWithinOutfit` strictly falls back to armor `calm`, NEVER casual!).
 */
function matchFideliaArmorTag(tag: string): FideliaArmorExpression | null {
  switch (tag) {
    case 'angry':
    case 'mad':
    case 'furious':
    case 'glare':
    case 'stern':
    case 'strict':
    case 'serious':
    case 'alert':
    case 'battle':
    case 'combat':
    case 'interrogate':
    case 'determined':
    case '愤怒':
    case '生气':
    case '严肃':
    case '严厉':
    case '质问':
    case '警戒':
    case '战斗':
      return 'angry';
    case 'calm':
    case 'neutral':
    case 'normal':
    case 'default':
    case '平静':
    case '冷静':
      return 'calm';
    default:
      return null;
  }
}

function inferFideliaArmorFromCue(text: string, spriteId?: string): FideliaArmorExpression | null {
  const spUpper = (spriteId || '').toUpperCase();
  if (/(STRICT|ANGRY|ALERT|BATTLE|STERN|SERIOUS|GLARE|COMBAT)/.test(spUpper)) {
    return 'angry';
  }
  if (/(CALM|NORMAL|NEUTRAL|SOFT|SMILE)/.test(spUpper)) {
    return 'calm';
  }
  if (
    text &&
    /愤怒|怒喝|怒斥|厉声|冷哼|拔剑|举剑|岂有此理|住手|放肆|可恶|咬牙|质问|警戒|严肃|严厉|凝重|正色|迎敌|备战|有权确认/.test(
      text
    )
  ) {
    return 'angry';
  }
  return null;
}

/**
 * Fidelia CASUAL-ONLY tag matcher.
 */
function matchFideliaCasualTag(tag: string): FideliaCasualExpression | null {
  switch (tag) {
    case 'serious':
    case 'stern':
    case 'strict':
    case 'focused':
    case 'determined':
    case 'angry':
    case '严肃':
    case '认真':
      return 'serious';
    case 'shy_cover':
    case 'cover_face':
    case 'flustered':
    case '捂脸':
    case '羞涩捂脸':
      return 'shy_cover';
    case 'blush':
    case 'shy':
    case 'embarrassed':
    case '脸红':
    case '害羞':
      return 'blush';
    case 'surprised':
    case 'shock':
    case 'shocked':
    case 'startle':
    case '惊讶':
    case '震惊':
      return 'surprised';
    case 'calm':
    case 'neutral':
    case 'normal':
    case 'default':
    case '平静':
    case '冷静':
      return 'calm';
    case 'worried':
    case 'sad':
    case 'anxious':
    case 'troubled':
    case 'concern':
    case '担忧':
    case '难过':
    case '忧虑':
      return 'worried';
    case 'gentle_smile':
    case 'happy':
    case 'warm_smile':
    case 'tender':
    case '温柔笑':
    case '温柔微笑':
    case '开心':
      return 'gentle_smile';
    case 'smile':
    case 'pleased':
    case '微笑':
      return 'smile';
    default:
      return null;
  }
}

function inferFideliaCasualFromText(text: string): FideliaCasualExpression | null {
  if (!text) return null;
  if (/捂住脸|捂脸|遮住脸|把脸埋|羞得捂|双手掩面/.test(text)) return 'shy_cover';
  if (/脸红|害羞|耳根发烫|耳尖泛红|红透|羞怯|别过脸|支支吾吾/.test(text)) return 'blush';
  if (/震惊|惊讶|惊呼|愣住|一愣|睁大.*眼|吃惊|难以置信/.test(text)) return 'surprised';
  if (/担忧|担心|忧虑|蹙眉|皱起眉|难过|悲伤|叹息|不安|落泪/.test(text)) return 'worried';
  if (/温柔.*笑|柔声笑|柔和.*笑意|满眼温柔|幸福地笑|开心|由衷地笑/.test(text)) return 'gentle_smile';
  if (/微笑|轻笑|唇角微扬|嘴角上扬|笑了笑/.test(text)) return 'smile';
  if (/严肃|凝重|正色|沉声|认真|神情一肃|收起笑意/.test(text)) return 'serious';
  return null;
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
 * (`expression` / `emotion` / `mood` / `costume` / `bg` / `text` / `spriteId`) to the corresponding
 * 854x1500 transparent expression WebP, strictly enforcing same-outfit fallback (never cross-outfit).
 */
export function resolveCharacterExpressionSprite(
  ctx: ExpressionResolutionContext
): ResolvedExpressionResult {
  const {
    charKey,
    baseSrc,
    adultAwakened = false,
    chapterId,
    node,
    explicitTag,
    spriteId,
    fideliaOutfitOverride,
  } = ctx;
  const rawTag = normalizeRawTag(explicitTag || node?.expression || node?.emotion || node?.mood);
  const text = node?.text || '';

  // 1. Milia (Child form ONLY — adult Milia always stays on her adult base sprite)
  if ((charKey === 'milia' && !adultAwakened) || charKey === 'milia_child') {
    const matched = rawTag ? matchMiliaChildTag(rawTag) : inferMiliaChildFromText(text);
    const resolved = resolveExpressionWithinOutfit({
      outfitMap: MILIA_CHILD_EXPRESSION_MAP,
      defaultKey: 'neutral',
      matchedKey: matched,
      baseFallbackSrc: baseSrc,
    });
    return {
      ...resolved,
      isDifferential: true,
    };
  }

  // 2. Fidelia (Strictly isolated Armor vs Casual outfits — zero cross-outfit expression borrowing)
  if (charKey === 'fidelia') {
    const outfit = resolveFideliaOutfit(chapterId, node, fideliaOutfitOverride);
    if (outfit === 'armor') {
      const matched = rawTag
        ? matchFideliaArmorTag(rawTag)
        : inferFideliaArmorFromCue(text, spriteId);
      const resolved = resolveExpressionWithinOutfit({
        outfitMap: FIDELIA_ARMOR_EXPRESSION_MAP,
        defaultKey: 'calm',
        matchedKey: matched,
        baseFallbackSrc: baseSrc,
      });
      return {
        ...resolved,
        outfit: 'armor',
        isDifferential: true,
      };
    }

    const matched = rawTag ? matchFideliaCasualTag(rawTag) : inferFideliaCasualFromText(text);
    const resolved = resolveExpressionWithinOutfit({
      outfitMap: FIDELIA_CASUAL_EXPRESSION_MAP,
      defaultKey: 'calm',
      matchedKey: matched,
      baseFallbackSrc: baseSrc,
    });
    return {
      ...resolved,
      outfit: 'casual',
      isDifferential: true,
    };
  }

  // 3. Blanche
  if (charKey === 'blanche') {
    const matched = rawTag ? matchBlancheTag(rawTag) : inferBlancheFromText(text);
    const resolved = resolveExpressionWithinOutfit({
      outfitMap: BLANCHE_EXPRESSION_MAP,
      defaultKey: 'neutral',
      matchedKey: matched,
      baseFallbackSrc: baseSrc,
    });
    return {
      ...resolved,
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
