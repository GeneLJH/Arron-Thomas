import { isRealAssetAvailable, resolveCgAsset } from '../config/assetRegistry';
import type { StoryNode } from '../types/game';

/**
 * Rule 1: Pure standalone speaker header line (e.g. `米蕾：`, `雷文：`, `* 雷文：`, `王女布兰琪：`).
 */
const PURE_SPEAKER_LINE_RE = /^(?:\*\s*)?([^\s：:（）()【】《》*]{1,12})[：:]$/;

/**
 * Rule 2: Speaker + parenthetical action description + colon
 * (e.g. `雷文（叉起一小块松软金黄的松饼咬了一口，甜而不腻的麦香在舌尖散开）：`).
 */
const SPEAKER_ACTION_LINE_RE = /^(?:\*\s*)?([^\s：:（）()【】《》*]{1,12})[（(]([^）)]{1,150})[）)]\s*[：:]$/;

/**
 * Rule 3: Opening quote marker for spoken dialogue lines (`"`, `“`, `「`, `『`).
 */
const OPENING_QUOTE_RE = /^["“「『]/;

/**
 * Rule 4: Internal design-doc / planner metadata lines to strip silently with ID redirection.
 */
const PLANNER_NOTE_PREFIX_RE =
  /^(?:\*\s*(?:解锁|数值|调用|剧场|触发|所属|时间|出场|角色|叙事|信物|防膨胀|关键|永久|场景|专属|满心|沙盘|好感|信赖|额外|校验|支援|合体|终极|终局|路线|分支|前置|激活|剧情|故事|知情|画面|光影|氛围|系统|获得|铭刻|物品|派遣|战力|战技|银币|BGM|BG|SE|当前|边界|随身|战术|回忆|图鉴|战斗|基础|新解锁|历法|委任|状态|本回合|行动|王室|地点|玩法|我方|敌方|BOSS|随从|核心|完整度|终章|主干|独立|规范|全线|承接|人物|伴侣|后续|达成|结局|跨周目|严格|夫妻|分流|后台|节点|对应|站位|立绘|开发|教学|按钮|破局|全员|下一章|flag_|【|（|选项|A[：:]|B[：:]|C[：:]|D[：:]|[1-4]\.|第\s*[0-9]+\s*年|战役|关底|资金|装备|战略|换季|真·反叛|一周目|阶段|机制|时限|原型机|巨额|单兵|隔空|——)|\*\s*$)/;

/**
 * Bare metadata/section header lines without `* ` or `【】`.
 */
const BARE_METADATA_LINE_RE =
  /^(?:剧场元数据|路线元信息|后日谈元信息|章节元信息[^\n]{0,30}|关卡编号|触发条件[：:]|剧情简介[：:]|（?本[幕卷篇]完）?|完结|——\s*全[^\n]{0,30}完\s*$|第\s*\d+\s*年\s*[·・]\s*\d+\s*月\s*\d+\s*日[^｜|]*[｜|][^（(]*（BG-)/;

/**
 * Technical bracket directives (stage cues, BGM, SE, BG, VFX, system/branch annotations).
 * Kept strictly scoped so real combat/skill prose like `【红莲裂空斩 · 炽】！这一剑...` or `【子盘残剑】发出...` is NEVER stripped.
 */
const TECHNICAL_BRACKET_PREFIX_RE =
  /^【(?:Scene\b|界面切换|场景\s*\/?\s*BG|场景切换|场景环境|场景|BG|BGM|SE|特效|CG|时间|地点|光影|镜头|演出|氛围|背景氛围|背景|立绘|环境音|字幕|战斗|分支|交互|互动|选项|三选一|关键|满心亲密|满心秘藏|亲密|防膨胀|数值|解锁|永久|已解锁|已激活|触发|专属画廊|特殊演出|画面|支线归属|核心关系|系统|开发备注|剧本元信息|完结|阶段|剧场|副官|副本|换季|一号|二号|三号|关底|在场|参战|战果|孤军|冰冷|以命|绯红之刻|桃源|红披风|若选择|选择选项|第二章|第三章|第四章|终章|暗黑分支|标题|旁白|注|说明|提示|小结|后日谈|间章|序幕|条件|路线|推进|状态|好感|切换|内务总管[^】]*核准[】]?$)/i;

/**
 * Any line whose entire trimmed content is a single `【...】` bracket tag (stage/branch/end marker).
 */
const SOLO_BRACKET_TAG_RE = /^【[^】]+】$/;

/**
 * Square-bracket or arrow technical markers.
 */
const SQUARE_OR_ARROW_META_RE =
  /^(?:\[(?:Scene|分支|结局|孤勇|决策节点|ERROR\s+0x07|菲德莉娅高好感差分)|▶\s*分支|>\s*【系统跳转】)/i;

/**
 * End-of-act / completion markers that should be skipped silently without showing a Title Banner.
 */
const END_MARKER_HEADER_RE =
  /(?:^|[\s·・（(\[【])(?:完结|全卷完|全篇完|剧场完成|剧场完结|圆满收官|阶段\s*[IVX0-9]+\s*(?:剧场)?完成|第[一二三四五六七八九十0-9]+节完|完)\s*[】\])]?$/;

/**
 * Non-character labels that must not be mistaken for a character speaker in Rule 1 / Rule 2.
 */
const NON_SPEAKER_LABEL_RE =
  /^(?:旁白|时间|场景|地点|天气|氛围|光影|光影与色调|镜头|演出|BGM|BG|SE|立绘|特效|结局|分流|剧场元数据|出场人物|核心衔接|结局类型|路线承接|时间锚点|核心镜像意象|完整度|全线闭环校验|下一阶段|终章入轨状态确认|角色|剧场标题|触发条件|解锁奖励|调用美术资产|剧情简介)$/;

const SENTENCE_TERMINAL_RE = /[。！？!?…」』”"—]$/;
const TRAILING_SOFT_PUNCT_RE = /[，、；：,:]+$/;

export interface NormalizeScriptGraphOptions {
  entryNode?: string;
  sectionEntryNodes?: Record<string, string>;
}

export interface NormalizeScriptGraphResult {
  nodes: StoryNode[];
  idRedirectMap: Record<string, string | null>;
  entryNode?: string;
  sectionEntryNodes?: Record<string, string>;
}

function isInteractiveOrStructuralNode(node: StoryNode): boolean {
  if (
    node.type !== 'narration' &&
    node.type !== 'dialogue' &&
    node.type !== 'subtitle'
  ) {
    return true;
  }
  return Boolean(
    (node.choices && node.choices.length > 0) ||
      node.battleId ||
      node.expeditionId ||
      node.sandboxTurnId ||
      node.cgId ||
      node.condition ||
      node.endingId ||
      node.recordClearedDungeon ||
      node.recordSeenScene ||
      node.triggerTheaterQueueSlot
  );
}

function hasNoExplicitSpeaker(node: StoryNode): boolean {
  const sp = typeof node.speaker === 'string' ? node.speaker.trim() : '';
  return (!sp || sp === '旁白') && !node.speakerId;
}

function formatActionNarration(speakerName: string, actionBody: string): string {
  const cleanBody = actionBody.trim().replace(TRAILING_SOFT_PUNCT_RE, '');
  if (!cleanBody) return `${speakerName}。`;
  const combined = `${speakerName}${cleanBody}`;
  if (SENTENCE_TERMINAL_RE.test(combined)) {
    return combined;
  }
  return `${combined}。`;
}

export function isInternalPlannerNoteLine(text?: string): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;
  return (
    PLANNER_NOTE_PREFIX_RE.test(trimmed) ||
    BARE_METADATA_LINE_RE.test(trimmed) ||
    SQUARE_OR_ARROW_META_RE.test(trimmed) ||
    TECHNICAL_BRACKET_PREFIX_RE.test(trimmed) ||
    SOLO_BRACKET_TAG_RE.test(trimmed)
  );
}

const BGM_DIRECTIVE_LINE_RE = /^(?:【BGM|【BGM提示|\*\s*(?:BGM|调用音频))/i;
const BG_DIRECTIVE_LINE_RE = /^(?:【(?:场景\s*\/?\s*BG|场景切换|场景环境|场景|背景氛围|背景|BG)|\*?\s*(?:场景\s*\/?\s*BG|调用美术))/i;
const SE_DIRECTIVE_LINE_RE = /^【(?:SE|环境音)/i;
const CG_DIRECTIVE_LINE_RE = /^【(?:CG切入|CG\s*切入|CG\s*演出|CG|CG解锁|专属画廊插画切入|触发专属\s*CG)/i;
const VFX_DIRECTIVE_LINE_RE = /^【特效/i;
const TRANSITION_DIRECTIVE_LINE_RE =
  /^【(?:Scene\b|时间|场景\s*\/?\s*BG|场景切换|场景环境|场景|地点|BG|光影与色调|光影|BGM|SE|环境音|镜头|演出|氛围|背景氛围|特效|CG|立绘)/i;
const BGM_TOKEN_EXTRACT_RE = /\b(BGM[-_][A-Za-z0-9_-]+)\b/i;
const BG_TOKEN_EXTRACT_RE = /\b(BG-\d+b?(?:_[A-Za-z0-9_.-]+)?)\b/i;
const SE_TOKEN_EXTRACT_RE = /\b(SE_[A-Z0-9_]+)\b/i;
const CG_TOKEN_EXTRACT_RE = /\b(CG-[A-Z0-9_-]+)\b/i;

function extractBgmKeyFromNode(node: StoryNode): string | undefined {
  if (typeof node.bgm === 'string' && node.bgm.trim()) {
    const raw = node.bgm.trim();
    // Explicit directive line overrides inherited bgm if it names a new token or STOP
    const text = typeof node.text === 'string' ? node.text.trim() : '';
    if (text && BGM_DIRECTIVE_LINE_RE.test(text)) {
      if (/骤停|彻底静默|\bSTOP\b|\bNONE\b|\bSILENCE\b/i.test(text)) {
        return 'STOP';
      }
      const m = text.match(BGM_TOKEN_EXTRACT_RE);
      if (m && m[1]) return m[1].toUpperCase();
    }
    return raw;
  }
  const text = typeof node.text === 'string' ? node.text.trim() : '';
  if (text && BGM_DIRECTIVE_LINE_RE.test(text)) {
    if (/骤停|彻底静默|\bSTOP\b|\bNONE\b|\bSILENCE\b/i.test(text)) {
      return 'STOP';
    }
    const m = text.match(BGM_TOKEN_EXTRACT_RE);
    if (m && m[1]) return m[1].toUpperCase();
  }
  return undefined;
}

function extractBgKeyFromText(text: string): string | undefined {
  if (!text) return undefined;
  if (BG_DIRECTIVE_LINE_RE.test(text) || /（BG-/.test(text)) {
    const m = text.match(BG_TOKEN_EXTRACT_RE);
    if (m && m[1]) return m[1];
  }
  return undefined;
}

function extractDirectiveOverrides(node: StoryNode): Partial<StoryNode> {
  const text = typeof node.text === 'string' ? node.text.trim() : '';
  const extracted: Partial<StoryNode> = {};

  if (text) {
    const bgToken = extractBgKeyFromText(text);
    if (bgToken) extracted.bg = bgToken;

    if (BGM_DIRECTIVE_LINE_RE.test(text)) {
      if (/骤停|彻底静默|\bSTOP\b|\bNONE\b|\bSILENCE\b/i.test(text)) {
        extracted.bgm = 'STOP';
      } else {
        const m = text.match(BGM_TOKEN_EXTRACT_RE);
        if (m && m[1]) extracted.bgm = m[1].toUpperCase();
      }
    }

    if (SE_DIRECTIVE_LINE_RE.test(text)) {
      const m = text.match(SE_TOKEN_EXTRACT_RE);
      if (m && m[1]) extracted.se = m[1];
    }

    if (CG_DIRECTIVE_LINE_RE.test(text)) {
      const m = text.match(CG_TOKEN_EXTRACT_RE);
      if (m && m[1]) {
        const candidateCg = m[1].toUpperCase();
        if (isRealAssetAvailable(resolveCgAsset(candidateCg).src)) {
          extracted.cgId = candidateCg;
          extracted.hideSprites = true;
        }
      }
    }

    if (VFX_DIRECTIVE_LINE_RE.test(text)) {
      if (/雪花|磨损|故障|撕裂/.test(text)) {
        extracted.vfxGlitch = /重|剧烈|强烈/.test(text) ? 'heavy' : /轻|微/.test(text) ? 'light' : 'medium';
      }
      if (/震|摇晃/.test(text)) {
        extracted.effect = /剧烈|重/.test(text) ? 'shake_heavy' : 'shake_medium';
      }
    }
  }

  return extracted;
}

export interface ExtractedTitleBanner {
  overline?: string;
  title?: string;
  skipWithoutBanner?: boolean;
}

export function extractTitleBanner(node: Pick<StoryNode, 'type' | 'text' | 'bannerOverline' | 'bannerTitle'>): ExtractedTitleBanner | null {
  const rawText = typeof node.text === 'string' ? node.text.trim() : '';
  const preOverline = typeof node.bannerOverline === 'string' ? node.bannerOverline.trim() : undefined;
  const preTitle = typeof node.bannerTitle === 'string' ? node.bannerTitle.trim() : undefined;

  if (!rawText) {
    if (preTitle) return { overline: preOverline, title: preTitle };
    return null;
  }

  // Never turn technical bracket tags, Scene index dividers, or end-of-act closers into banners
  if (
    /^【/.test(rawText) ||
    /^\[/.test(rawText) ||
    /^\*/.test(rawText) ||
    /^>/.test(rawText) ||
    /^▶/.test(rawText) ||
    /^Scene\s+/i.test(rawText)
  ) {
    // Special exception: hidden epilogue header `【满心隐藏后日谈 · ...】` reads nicely as a banner without brackets
    const hiddenAfterMatch = rawText.match(/^【(满心隐藏后日谈[^】]{1,60})】$/);
    if (hiddenAfterMatch) {
      return { overline: preOverline, title: hiddenAfterMatch[1].trim() };
    }
    return null;
  }

  if (END_MARKER_HEADER_RE.test(rawText)) {
    return { skipWithoutBanner: true };
  }

  // `node.type === 'subtitle'` that is a true scene/chapter/act title
  if (node.type === 'subtitle' && rawText.length <= 96) {
    return splitBannerText(rawText, preOverline);
  }

  if (rawText.length > 96) return null;

  // Exclude actual sentences ending with dialogue quotes or period/exclamation unless inside 《...》
  if (OPENING_QUOTE_RE.test(rawText)) return null;

  const isTitlePattern =
    /^《绯红刻痕[^》]*》/.test(rawText) ||
    /^[^\s《》「」『』：:*【】()（）]{1,12}《[^》]{2,64}》(?:\s*[·・(（][^）)]{1,24}[）)]?)?$/.test(rawText) ||
    /^(?:序章|序幕|终章|间章|换季间章[一二三四五六七八九十0-9]*)(?:$|[\s·・:：《\-—])/.test(rawText) ||
    /^第\s*[一二三四五六七八九十百0-9]+\s*[章节幕篇弹卷部](?:$|[\s·・:：《\-—])/.test(rawText) ||
    /^第\s*[一二三四五六七八九十百0-9]+\s*节\s*[·・:：《\-—]/.test(rawText) ||
    /^《[^》]{2,68}》$/.test(rawText) ||
    /^(?:真结局\s*1v1\s*个人后日谈|轻后宫结局后日谈|避世线悲剧后日谈|愚忠线悲剧后日谈|孤勇线悲剧后日谈|米蕾核心三结局合卷)/.test(
      rawText
    );

  if (!isTitlePattern) return null;
  return splitBannerText(rawText, preOverline);
}

function splitBannerText(rawText: string, explicitOverline?: string): ExtractedTitleBanner {
  if (explicitOverline) {
    return { overline: explicitOverline, title: rawText };
  }
  const colonSplit = rawText.match(
    /^(《绯红刻痕[^》]*》[^\n：:]{0,24})[：:]\s*([^\s《》「」『』：:*【】()（）]{1,12}《[^》]+》|《[^》]+》|.+)$/
  );
  if (colonSplit && colonSplit[1] && colonSplit[2]) {
    return {
      overline: colonSplit[1].trim(),
      title: colonSplit[2].trim(),
    };
  }
  return { title: rawText };
}

function isSceneTransitionDirectiveNode(node: StoryNode): boolean {
  if (node.type === 'subtitle') return true;
  const text = typeof node.text === 'string' ? node.text.trim() : '';
  if (!text) return false;
  return (
    TRANSITION_DIRECTIVE_LINE_RE.test(text) ||
    isInternalPlannerNoteLine(text) ||
    Boolean(extractTitleBanner(node))
  );
}

function isVisibleStoryNode(node: StoryNode): boolean {
  if (node.type !== 'dialogue' && node.type !== 'narration') return false;
  const text = typeof node.text === 'string' ? node.text.trim() : '';
  if (!text) return false;
  return !isSceneTransitionDirectiveNode(node);
}

/**
 * Aligns background transitions with immediately following BGM directive nodes (`subtitle` / `【BGM】` / `【SE】`).
 * Whenever a node changes `bg` (or announces `【场景 / BG】`) and is followed within 1..4 transition directive
 * nodes by a new `bgm`, hoists that new `bgm` onto the `bg`-changing node, any intervening directives, and
 * the first visible node of the new scene so visual and musical transitions occur on the exact same beat.
 */
function alignBgAndBgmTransitions(rawNodes: StoryNode[]): StoryNode[] {
  if (rawNodes.length <= 1) return rawNodes.map((n) => ({ ...n }));
  const nodes = rawNodes.map((n) => ({ ...n }));

  let prevBg: string | undefined;
  let prevBgm: string | undefined;
  let prevSection: string | undefined = nodes[0]?.section;

  for (let i = 0; i < nodes.length; i++) {
    const cur = nodes[i];
    if (!cur) continue;

    if (cur.section !== prevSection) {
      prevBg = undefined;
      prevBgm = undefined;
      prevSection = cur.section;
    }

    const curText = typeof cur.text === 'string' ? cur.text.trim() : '';
    const extractedCurBg = extractBgKeyFromText(curText);
    if (extractedCurBg) {
      cur.bg = extractedCurBg;
    }
    const curBg = typeof cur.bg === 'string' && cur.bg.trim() ? cur.bg.trim() : undefined;
    const isBgChange =
      Boolean(curBg && curBg !== 'BLACK' && curBg !== prevBg) ||
      Boolean(curText && BG_DIRECTIVE_LINE_RE.test(curText));

    const curBgm = extractBgmKeyFromNode(cur);
    if (curBgm && curBgm !== cur.bgm) {
      cur.bgm = curBgm;
    }

    if (isBgChange) {
      // Look ahead across the next 1..5 nodes while stepping through consecutive transition directives / title banners
      // in the same section.
      let hoistedBgm: string | undefined;
      let hoistedAtIndex = -1;
      let directiveCount = 0;

      for (let k = 1; k <= 5 && i + k < nodes.length; k++) {
        const nextNode = nodes[i + k];
        if (!nextNode || nextNode.section !== cur.section) break;

        const nextText = typeof nextNode.text === 'string' ? nextNode.text.trim() : '';
        const nextBg =
          extractBgKeyFromText(nextText) ||
          (typeof nextNode.bg === 'string' && nextNode.bg.trim() ? nextNode.bg.trim() : undefined);
        // Stop lookahead if a completely different subsequent visible scene starts another BG switch
        if (nextBg && curBg && nextBg !== curBg && !isSceneTransitionDirectiveNode(nextNode)) {
          break;
        }

        const nextIsDirective = isSceneTransitionDirectiveNode(nextNode);
        if (!nextIsDirective) {
          // Stop once we pass the transition directive cluster into normal scene body
          break;
        }
        directiveCount += 1;
        if (directiveCount > 5) break;

        const candidateBgm = extractBgmKeyFromNode(nextNode);
        if (candidateBgm && candidateBgm !== curBgm && candidateBgm !== prevBgm) {
          hoistedBgm = candidateBgm;
          hoistedAtIndex = i + k;
          break;
        }
      }

      if (hoistedBgm && hoistedAtIndex > i) {
        for (let m = i; m <= hoistedAtIndex; m++) {
          nodes[m].bgm = hoistedBgm;
        }
        // Also ensure the very first visible node immediately after the directive cluster inherits hoistedBgm
        for (let m = hoistedAtIndex + 1; m <= Math.min(nodes.length - 1, hoistedAtIndex + 4); m++) {
          const tail = nodes[m];
          if (!tail || tail.section !== cur.section) break;
          if (isVisibleStoryNode(tail)) {
            if (!tail.bgm || tail.bgm === curBgm || tail.bgm === prevBgm) {
              tail.bgm = hoistedBgm;
            }
            break;
          }
          if (isSceneTransitionDirectiveNode(tail)) {
            if (!tail.bgm || tail.bgm === curBgm) {
              tail.bgm = hoistedBgm;
            }
          } else {
            break;
          }
        }
      }
    }

    if (curBg && curBg !== 'BLACK') prevBg = curBg;
    const effectiveBgm = extractBgmKeyFromNode(nodes[i]);
    if (effectiveBgm) prevBgm = effectiveBgm;
  }

  return nodes;
}

/**
 * Core script-node preprocessing pipeline:
 * 0. Aligns `bg` scene transitions with immediately following `subtitle` / `【BGM】` / `【SE】` directives
 *    so visual background changes and BGM switches fire synchronously on the first visible node.
 * 1. Strips all chapter/theater/act title headers & `type === 'subtitle'` announcements from the dialogue stream
 *    while carrying clean `bannerOverline` / `bannerTitle` onto the next kept visible body node for translucent UI display.
 * 2. Filters all pure technical/metadata/planner notes (`【Scene】`, `【场景/BG】`, `【BGM】`, `【SE】`, `【特效】`,
 *    `【时间】`, `【地点】`, `* 剧场标题：`, `* 触发条件：`, `* 解锁奖励：`, `* 调用美术资产：`, etc.),
 *    extracting & carrying their `bg` / `bgm` / `se` / `vfx` / `cgId` onto the next body node with zero dangling links.
 * 3. Detects pure standalone speaker headers (`米蕾：`, `* 雷文：`, `旁白：`), captures `currentSpeaker`, skips the shell node,
 *    and redirects its ID to the next valid node without breaking `next` or `sectionEntryNodes`.
 * 4. Detects speaker + parenthetical action lines (`雷文（...）：`), captures `currentSpeaker`, and rewrites them
 *    into clean natural narration (`type: "narration"`, `speaker: "旁白"`).
 * 5. Attributes subsequent 1..N quoted lines (`"..."` / `“...”` / `「...」` / `『...』`) with empty/`"旁白"` speaker
 *    to `type: "dialogue"`, `speaker: currentSpeaker`, until a non-quote narration, explicit new speaker,
 *    structural node, or section boundary resets `currentSpeaker = null`.
 * 6. Rewrites all `next`, `trueNext`, `falseNext`, `rewindTargetNodeId`, `choices[].next`, `entryNode`, and
 *    `sectionEntryNodes` pointers transitively so zero links break.
 */
export function normalizeScriptGraph(
  rawInputNodes: StoryNode[],
  options?: NormalizeScriptGraphOptions
): NormalizeScriptGraphResult {
  if (!Array.isArray(rawInputNodes) || rawInputNodes.length === 0) {
    return {
      nodes: [],
      idRedirectMap: {},
      entryNode: options?.entryNode,
      sectionEntryNodes: options?.sectionEntryNodes ? { ...options.sectionEntryNodes } : undefined,
    };
  }

  // Pass 0: Synchronize scene background transitions with immediately following BGM directive nodes
  const inputNodes = alignBgAndBgmTransitions(rawInputNodes);

  const rawRedirect = new Map<string, string | null>();
  const keptNodes: StoryNode[] = [];
  let currentSpeaker: string | null = null;
  let lastSection: string | undefined = inputNodes[0]?.section;

  // Carry over stage directives & chapter title banner if a skipped node owned them
  let carriedDirectives: Partial<
    Pick<
      StoryNode,
      | 'bg'
      | 'bgm'
      | 'se'
      | 'effect'
      | 'vfx'
      | 'vfxGlitch'
      | 'theme'
      | 'resetStageRoster'
      | 'exitCharKeys'
      | 'sceneId'
      | 'sprites'
      | 'cgId'
      | 'cgCaption'
      | 'hideSprites'
      | 'silentEffects'
      | 'bannerOverline'
      | 'bannerTitle'
    > & { bgExplicit?: boolean }
  > | null = null;

  const mergeBannerFields = (
    prevOverline?: string,
    prevTitle?: string,
    nextOverline?: string,
    nextTitle?: string
  ): { bannerOverline?: string; bannerTitle?: string } => {
    if (!nextTitle && !nextOverline) {
      return { bannerOverline: prevOverline, bannerTitle: prevTitle };
    }
    // If previous banner exists and a new title arrives, promote previous overarching title to overline
    if (prevTitle && nextTitle && prevTitle !== nextTitle) {
      return {
        bannerOverline: nextOverline || prevTitle || prevOverline,
        bannerTitle: nextTitle,
      };
    }
    return {
      bannerOverline: nextOverline || prevOverline,
      bannerTitle: nextTitle || prevTitle,
    };
  };

  const mergeCarriedDirectives = (skipped: StoryNode, banner?: ExtractedTitleBanner | null) => {
    const prev = carriedDirectives || {};
    const extracted = extractDirectiveOverrides(skipped);
    const mergedBanner = mergeBannerFields(
      prev.bannerOverline,
      prev.bannerTitle,
      banner && !banner.skipWithoutBanner ? banner.overline : skipped.bannerOverline,
      banner && !banner.skipWithoutBanner ? banner.title : skipped.bannerTitle
    );

    carriedDirectives = {
      bg: extracted.bg || (prev.bgExplicit ? prev.bg : skipped.bg || prev.bg),
      bgExplicit: Boolean(extracted.bg || prev.bgExplicit),
      bgm: extracted.bgm || skipped.bgm || prev.bgm,
      se: extracted.se || skipped.se || prev.se,
      effect: extracted.effect || skipped.effect || prev.effect,
      vfx: skipped.vfx || prev.vfx,
      vfxGlitch: extracted.vfxGlitch || skipped.vfxGlitch || prev.vfxGlitch,
      theme: skipped.theme || prev.theme,
      resetStageRoster: Boolean(prev.resetStageRoster || skipped.resetStageRoster) || undefined,
      exitCharKeys: skipped.exitCharKeys || prev.exitCharKeys,
      sceneId: skipped.sceneId || prev.sceneId,
      sprites: skipped.sprites || prev.sprites,
      cgId: extracted.cgId || skipped.cgId || prev.cgId,
      cgCaption: skipped.cgCaption || prev.cgCaption,
      hideSprites: Boolean(prev.hideSprites || skipped.hideSprites || extracted.hideSprites) || undefined,
      silentEffects: skipped.silentEffects || prev.silentEffects,
      bannerOverline: mergedBanner.bannerOverline,
      bannerTitle: mergedBanner.bannerTitle,
    };
  };

  const applyCarriedDirectives = (node: StoryNode): StoryNode => {
    if (!carriedDirectives) return node;
    const c = carriedDirectives;
    carriedDirectives = null;
    const mergedBanner = mergeBannerFields(
      c.bannerOverline,
      c.bannerTitle,
      node.bannerOverline,
      node.bannerTitle
    );
    return {
      ...node,
      bg:
        c.bgExplicit && c.bg
          ? c.bg
          : c.bg && (!node.bg || node.bg === 'BG-05')
          ? c.bg
          : node.bg || c.bg,
      bgm: c.bgm || node.bgm,
      se: node.se || c.se,
      effect: node.effect || c.effect,
      vfx: node.vfx || c.vfx,
      vfxGlitch: node.vfxGlitch || c.vfxGlitch,
      theme: node.theme || c.theme,
      resetStageRoster: node.resetStageRoster || c.resetStageRoster,
      exitCharKeys: node.exitCharKeys || c.exitCharKeys,
      sceneId: node.sceneId || c.sceneId,
      sprites: node.sprites || c.sprites,
      cgId: node.cgId || c.cgId,
      cgCaption: node.cgCaption || c.cgCaption,
      hideSprites: node.hideSprites || c.hideSprites,
      silentEffects: node.silentEffects || c.silentEffects,
      bannerOverline: mergedBanner.bannerOverline,
      bannerTitle: mergedBanner.bannerTitle,
    };
  };

  for (let i = 0; i < inputNodes.length; i++) {
    const original = inputNodes[i];
    if (!original) continue;

    // Reset active speaker across route/section boundaries in multi-route bundles
    if (original.section !== lastSection) {
      currentSpeaker = null;
      lastSection = original.section;
    }

    const fallbackNextId =
      original.next !== undefined
        ? original.next
        : i + 1 < inputNodes.length
        ? inputNodes[i + 1]?.id ?? null
        : null;

    const trimmedText = typeof original.text === 'string' ? original.text.trim() : '';
    const structural = isInteractiveOrStructuralNode(original);
    const unattributed = hasNoExplicitSpeaker(original);

    // Rule 0: Always strip `type === 'subtitle'` (either to a translucent Title Banner or silently as a directive)
    if (original.type === 'subtitle') {
      currentSpeaker = null;
      const banner = extractTitleBanner(original);
      rawRedirect.set(original.id, fallbackNextId);
      mergeCarriedDirectives(original, banner);
      continue;
    }

    // Rule 4a: Filter internal planner/technical/metadata directive lines (extracting bg/bgm/se/cg/vfx first)
    if (!structural && trimmedText && isInternalPlannerNoteLine(trimmedText)) {
      const maybeBanner = extractTitleBanner(original);
      if (/^【(?:Scene|场景)/i.test(trimmedText)) {
        currentSpeaker = null;
      }
      rawRedirect.set(original.id, fallbackNextId);
      mergeCarriedDirectives(original, maybeBanner);
      continue;
    }

    // Rule 4b: Strip chapter / theater / act title lines from dialogue & narration (carry as translucent Title Banner)
    if (!structural && (unattributed || /^《/.test(original.speaker || ''))) {
      const banner = extractTitleBanner(original);
      if (banner) {
        currentSpeaker = null;
        rawRedirect.set(original.id, fallbackNextId);
        mergeCarriedDirectives(original, banner);
        continue;
      }
    }

    // Structural node (choice, battle, ending, cg_cutin, etc.) always resets currentSpeaker
    if (structural) {
      currentSpeaker = null;
      keptNodes.push(applyCarriedDirectives({ ...original }));
      continue;
    }

    // Rule 1: Pure standalone speaker header line (`米蕾：`, `* 雷文：`, or standalone `旁白：`)
    if (unattributed && trimmedText) {
      const pureMatch = trimmedText.match(PURE_SPEAKER_LINE_RE);
      if (pureMatch) {
        const candidateName = pureMatch[1].trim();
        if (candidateName === '旁白') {
          currentSpeaker = null;
          rawRedirect.set(original.id, fallbackNextId);
          mergeCarriedDirectives(original);
          continue;
        }
        if (candidateName && !NON_SPEAKER_LABEL_RE.test(candidateName)) {
          currentSpeaker = candidateName;
          rawRedirect.set(original.id, fallbackNextId);
          mergeCarriedDirectives(original);
          continue;
        }
      }

      // Rule 2: Speaker + parenthetical action description + colon (`雷文（动作描写）：`)
      const actionMatch = trimmedText.match(SPEAKER_ACTION_LINE_RE);
      if (actionMatch) {
        const candidateName = actionMatch[1].trim();
        const actionDesc = actionMatch[2].trim();
        if (candidateName && actionDesc && !NON_SPEAKER_LABEL_RE.test(candidateName)) {
          currentSpeaker = candidateName;
          keptNodes.push(
            applyCarriedDirectives({
              ...original,
              type: 'narration',
              speaker: '旁白',
              text: formatActionNarration(candidateName, actionDesc),
            })
          );
          continue;
        }
      }

      // Any remaining `* ` bullet line (after Rule 1/2 speaker checks) is planner/directive metadata -> skip silently
      if (/^\*(?:\s|$)/.test(trimmedText)) {
        rawRedirect.set(original.id, fallbackNextId);
        mergeCarriedDirectives(original);
        continue;
      }

      // Rule 3: Auto-attribute subsequent 1..N quoted lines to `currentSpeaker`
      if (currentSpeaker && OPENING_QUOTE_RE.test(trimmedText)) {
        keptNodes.push(
          applyCarriedDirectives({
            ...original,
            type: 'dialogue',
            speaker: currentSpeaker,
            text: original.text,
          })
        );
        continue;
      }

      // Non-quote ordinary narration resets `currentSpeaker`
      currentSpeaker = null;
      keptNodes.push(
        applyCarriedDirectives({
          ...original,
        })
      );
      continue;
    }

    // Explicit speaker on this node: clear carried prose speaker so it doesn't bleed into unrelated narration
    currentSpeaker = null;
    keptNodes.push(applyCarriedDirectives({ ...original }));
  }

  // Build transitive resolution map for all skipped IDs
  const keptIdSet = new Set<string>(keptNodes.map((n) => n.id));
  const resolvedRedirectMap: Record<string, string | null> = {};

  const resolveTargetId = (id: string | null | undefined): string | null | undefined => {
    if (id === undefined || id === null || id === '') return id;
    if (keptIdSet.has(id)) return id;
    if (!rawRedirect.has(id)) return id;

    const visited = new Set<string>();
    let cur: string | null | undefined = id;
    while (cur && rawRedirect.has(cur) && !visited.has(cur)) {
      visited.add(cur);
      cur = rawRedirect.get(cur);
    }
    if (cur && visited.has(cur)) return null;
    return cur ?? null;
  };

  for (const skippedId of rawRedirect.keys()) {
    resolvedRedirectMap[skippedId] = resolveTargetId(skippedId) ?? null;
  }

  // Rewrite all pointer references across kept nodes so chains never break
  const finalizedNodes: StoryNode[] = keptNodes.map((node) => {
    let changed = false;
    const nextVal = resolveTargetId(node.next);
    const trueNextVal = resolveTargetId(node.trueNext);
    const falseNextVal = resolveTargetId(node.falseNext);
    const rewindVal = resolveTargetId(node.rewindTargetNodeId);

    if (
      nextVal !== node.next ||
      trueNextVal !== node.trueNext ||
      falseNextVal !== node.falseNext ||
      rewindVal !== node.rewindTargetNodeId
    ) {
      changed = true;
    }

    let nextChoices = node.choices;
    if (node.choices && node.choices.length > 0) {
      let choicesChanged = false;
      const mapped = node.choices.map((c) => {
        const remapped = resolveTargetId(c.next);
        const finalChoiceNext = typeof remapped === 'string' ? remapped : '';
        if (finalChoiceNext !== c.next) {
          choicesChanged = true;
          return { ...c, next: finalChoiceNext };
        }
        return c;
      });
      if (choicesChanged) {
        nextChoices = mapped;
        changed = true;
      }
    }

    if (!changed) return node;
    return {
      ...node,
      next: nextVal,
      trueNext: typeof trueNextVal === 'string' ? trueNextVal : undefined,
      falseNext: typeof falseNextVal === 'string' ? falseNextVal : undefined,
      rewindTargetNodeId: typeof rewindVal === 'string' ? rewindVal : undefined,
      choices: nextChoices,
    };
  });

  // Remap entryNode and sectionEntryNodes if supplied
  let remappedEntryNode = options?.entryNode;
  if (remappedEntryNode) {
    const resolved = resolveTargetId(remappedEntryNode);
    remappedEntryNode =
      typeof resolved === 'string' && keptIdSet.has(resolved)
        ? resolved
        : finalizedNodes[0]?.id || '';
  }

  let remappedSectionEntryNodes: Record<string, string> | undefined;
  if (options?.sectionEntryNodes) {
    remappedSectionEntryNodes = {};
    for (const [secKey, targetId] of Object.entries(options.sectionEntryNodes)) {
      const resolved = resolveTargetId(targetId);
      if (typeof resolved === 'string' && resolved) {
        remappedSectionEntryNodes[secKey] = resolved;
      }
    }
  }

  return {
    nodes: finalizedNodes,
    idRedirectMap: resolvedRedirectMap,
    entryNode: remappedEntryNode,
    sectionEntryNodes: remappedSectionEntryNodes,
  };
}

/**
 * Convenience preprocessing entry point returning the cleaned, link-intact `StoryNode[]`.
 */
export function normalizeScriptNodes(nodes: StoryNode[]): StoryNode[] {
  return normalizeScriptGraph(nodes).nodes;
}
