import {
  CHAPTER_PORTRAIT_IDS,
  CHARACTER_REGISTRY,
  UI_ASSETS,
  isRealAssetAvailable,
  resolveBgAsset,
  resolveCgAsset,
  resolveCharacterBySpeaker,
  resolveCharacterBySpriteId,
} from '../config/assetRegistry';
import { getChapterGraph } from '../engine/storyEngine';
import type { ChapterId, StoryNode } from '../types/game';

/**
 * Persistent in-memory Map retaining loaded HTMLImageElement instances so the browser
 * never garbage-collects decoded portrait/BG bitmaps during chapter playback.
 */
const persistentImageCache = new Map<string, HTMLImageElement>();
const decodedReadyUrls = new Set<string>();
const failedUrls = new Set<string>();
const inflightLoads = new Map<string, Promise<boolean>>();

/**
 * Check synchronously whether an image URL is already loaded, decoded, and pinned in memory.
 */
export function isImageDecoded(url?: string): boolean {
  return Boolean(url && decodedReadyUrls.has(url));
}

/**
 * Check synchronously whether an image URL failed to load in this session.
 */
export function isImageFailed(url?: string): boolean {
  return Boolean(url && failedUrls.has(url));
}

/**
 * Return current in-memory cache counts (for tests / diagnostics only).
 */
export function getPreloaderStats(): {
  cachedCount: number;
  decodedCount: number;
  inflightCount: number;
} {
  return {
    cachedCount: persistentImageCache.size,
    decodedCount: decodedReadyUrls.size,
    inflightCount: inflightLoads.size,
  };
}

/**
 * Preload a single verified WebP asset, await `img.decode()` off the main thread when supported,
 * and pin the HTMLImageElement in `persistentImageCache` to prevent browser eviction.
 */
export function preloadAndDecodeImage(url?: string): Promise<boolean> {
  if (!url || !isRealAssetAvailable(url)) {
    return Promise.resolve(false);
  }
  if (decodedReadyUrls.has(url)) {
    return Promise.resolve(true);
  }
  if (failedUrls.has(url)) {
    return Promise.resolve(false);
  }
  const existing = inflightLoads.get(url);
  if (existing) {
    return existing;
  }
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(false);
  }

  const task = new Promise<boolean>((resolve) => {
    const img = new Image();
    img.decoding = 'async';

    const finishDecode = () => {
      const finalizeOk = () => {
        const valid = img.naturalWidth > 2 && img.naturalHeight > 2;
        if (valid) {
          persistentImageCache.set(url, img);
          decodedReadyUrls.add(url);
        } else {
          failedUrls.add(url);
        }
        inflightLoads.delete(url);
        resolve(valid);
      };

      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(finalizeOk)
          .catch(() => {
            // Some browsers reject decode() on already-decoded or animated webp; naturalWidth confirms validity
            finalizeOk();
          });
      } else {
        finalizeOk();
      }
    };

    img.onload = finishDecode;
    img.onerror = () => {
      failedUrls.add(url);
      inflightLoads.delete(url);
      resolve(false);
    };

    img.src = url;
    if (img.complete && img.naturalWidth > 2) {
      finishDecode();
    }
  });

  inflightLoads.set(url, task);
  return task;
}

/**
 * Preload and decode a list of URLs in parallel, skipping already-decoded or non-real URLs.
 */
export function preloadAndDecodeBatch(urls: readonly string[]): Promise<boolean[]> {
  const unique = Array.from(new Set(urls.filter((u) => isRealAssetAvailable(u) && !decodedReadyUrls.has(u))));
  if (unique.length === 0) return Promise.resolve([]);
  return Promise.all(unique.map((u) => preloadAndDecodeImage(u)));
}

/**
 * Pure helper: extract all verified real WebP URLs (BG, CG, sprites) referenced by one StoryNode.
 */
export function extractNodeAssetUrls(node: StoryNode | null | undefined, adultAwakened = false): string[] {
  if (!node) return [];
  const urls: string[] = [];
  const pushIfReal = (src?: string) => {
    if (src && isRealAssetAvailable(src) && !urls.includes(src)) {
      urls.push(src);
    }
  };

  if (node.bg && node.bg !== 'BLACK') {
    pushIfReal(resolveBgAsset(node.bg).src);
  }
  if (node.cgId) {
    const cg = resolveCgAsset(node.cgId, node.cgCaption);
    pushIfReal(cg.src);
    if (cg.ngPlusRealitySrc) {
      pushIfReal(cg.ngPlusRealitySrc);
    }
  }
  if (Array.isArray(node.sprites)) {
    for (const sp of node.sprites) {
      const char = resolveCharacterBySpriteId(sp.id, adultAwakened);
      if (char?.hasRealPortrait) pushIfReal(char.src);
    }
  }
  if (node.speaker || node.speakerId) {
    const char = resolveCharacterBySpeaker(node.speaker, adultAwakened, node.speakerId);
    if (char?.hasRealPortrait) pushIfReal(char.src);
  }
  return urls;
}

/**
 * Pure helper: bounded BFS from `startNodeId` scanning the next `lookaheadDepth` (default 8)
 * dialogue/branch nodes to return prioritized real BG, CG, and portrait URLs.
 */
export function collectLookaheadAssetUrls(
  graph: Record<string, StoryNode>,
  startNodeId: string,
  lookaheadDepth = 8,
  adultAwakened = false
): string[] {
  const urls: string[] = [];
  const seenUrls = new Set<string>();
  const visitedNodes = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [{ id: startNodeId, depth: 0 }];

  const addUrls = (list: string[]) => {
    for (const u of list) {
      if (!seenUrls.has(u)) {
        seenUrls.add(u);
        urls.push(u);
      }
    }
  };

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visitedNodes.has(current.id)) continue;
    visitedNodes.add(current.id);

    const node = graph[current.id];
    if (!node) continue;

    addUrls(extractNodeAssetUrls(node, adultAwakened));

    if (current.depth >= lookaheadDepth) continue;

    const nextIds: string[] = [];
    if (node.next) nextIds.push(node.next);
    if (node.trueNext) nextIds.push(node.trueNext);
    if (node.falseNext) nextIds.push(node.falseNext);
    if (Array.isArray(node.choices)) {
      for (const opt of node.choices) {
        if (opt.next) nextIds.push(opt.next);
      }
    }

    for (const nid of nextIds) {
      if (!visitedNodes.has(nid) && graph[nid]) {
        queue.push({ id: nid, depth: current.depth + 1 });
      }
    }
  }

  return urls;
}

/**
 * Pure helper: scan every node in a chapter graph and return all unique verified BG, CG, and sprite URLs.
 */
export function collectChapterAssetUrls(
  graph: Record<string, StoryNode>,
  adultAwakened = false
): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();
  for (const node of Object.values(graph)) {
    for (const u of extractNodeAssetUrls(node, adultAwakened)) {
      if (!seen.has(u)) {
        seen.add(u);
        urls.push(u);
      }
    }
  }
  return urls;
}

/**
 * Collect unique real BG URLs across the current node and upcoming `count` (default 5) reachable nodes.
 */
export function collectNextNodeBackgroundUrls(
  graph: Record<string, StoryNode>,
  startNodeId: string,
  count = 5
): string[] {
  if (!startNodeId || !graph[startNodeId]) return [];
  const bgUrls: string[] = [];
  const seenUrls = new Set<string>();
  const visited = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [{ id: startNodeId, depth: 0 }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current.id)) continue;
    visited.add(current.id);

    const node = graph[current.id];
    if (!node) continue;

    if (node.bg && node.bg !== 'BLACK') {
      const src = resolveBgAsset(node.bg).src;
      if (isRealAssetAvailable(src) && !seenUrls.has(src)) {
        seenUrls.add(src);
        bgUrls.push(src);
      }
    }

    if (current.depth >= count) continue;

    const nextIds: string[] = [];
    if (node.next) nextIds.push(node.next);
    if (node.trueNext) nextIds.push(node.trueNext);
    if (node.falseNext) nextIds.push(node.falseNext);
    if (Array.isArray(node.choices)) {
      for (const opt of node.choices) {
        if (opt.next) nextIds.push(opt.next);
      }
    }
    for (const nid of nextIds) {
      if (!visited.has(nid) && graph[nid]) {
        queue.push({ id: nid, depth: current.depth + 1 });
      }
    }
  }

  return bgUrls;
}

/**
 * On entering a chapter, immediately background-preload using `new Image()`:
 * 1) The chapter's main character portraits (`CHAPTER_PORTRAIT_IDS` + early-node speakers);
 * 2) Background images for the upcoming 5 nodes starting at `startNodeId`.
 */
export function preloadChapterEntryAssets(
  chapterId: ChapterId,
  startNodeId?: string,
  adultAwakened = false
): string[] {
  const urls = new Set<string>();

  const portraitIds = CHAPTER_PORTRAIT_IDS[chapterId] || ['reven', 'milia', 'fidelia', 'karen', 'felis'];
  for (const id of portraitIds) {
    const char = CHARACTER_REGISTRY[id];
    if (char?.hasRealPortrait && char.src && isRealAssetAvailable(char.src)) {
      urls.add(char.src);
    }
  }
  if (adultAwakened && CHARACTER_REGISTRY.milia_adult?.src) {
    urls.add(CHARACTER_REGISTRY.milia_adult.src);
  }

  const graph = getChapterGraph(chapterId);
  const effectiveStart = startNodeId || Object.keys(graph)[0];
  if (effectiveStart && graph[effectiveStart]) {
    for (const bgUrl of collectNextNodeBackgroundUrls(graph, effectiveStart, 5)) {
      urls.add(bgUrl);
    }
    for (const assetUrl of collectLookaheadAssetUrls(graph, effectiveStart, 5, adultAwakened)) {
      urls.add(assetUrl);
    }
  }

  const targetList = Array.from(urls);
  void preloadAndDecodeBatch(targetList);
  return targetList;
}

/**
 * Immediately preload & `img.decode()` the upcoming 5~8 nodes from the current story position.
 */
export function preloadLookaheadForNode(
  chapterId: ChapterId,
  nodeId: string,
  adultAwakened = false,
  lookaheadDepth = 8
): Promise<boolean[]> {
  const graph = getChapterGraph(chapterId);
  const lookaheadUrls = collectLookaheadAssetUrls(graph, nodeId, lookaheadDepth, adultAwakened);
  return preloadAndDecodeBatch(lookaheadUrls);
}

/**
 * Priority batched silent preloader for an entire chapter:
 * 1) Immediately preloads + decodes core UI assets and the next 8 lookahead nodes.
 * 2) Silently decodes all remaining chapter BGs, CGs, and portraits in small idle batches (4 per chunk).
 * Returns a cancel function for pending background batches when switching chapters.
 */
export function preloadChapterSilentBatched(
  chapterId: ChapterId,
  startNodeId?: string,
  adultAwakened = false
): () => void {
  let cancelled = false;
  const timers: number[] = [];

  const graph = getChapterGraph(chapterId);
  const coreUiUrls: string[] = [
    UI_ASSETS.dialogueBox,
    UI_ASSETS.miliaSdChild,
    UI_ASSETS.pocketWatch3States,
    UI_ASSETS.worldMapHub,
  ];
  if (adultAwakened) {
    coreUiUrls.push(UI_ASSETS.miliaSdAdult);
  }

  const priorityUrls = startNodeId
    ? collectLookaheadAssetUrls(graph, startNodeId, 8, adultAwakened)
    : [];
  const immediateSet = new Set<string>([...coreUiUrls, ...priorityUrls]);
  const allChapterUrls = collectChapterAssetUrls(graph, adultAwakened);
  const deferredUrls = allChapterUrls.filter((u) => !immediateSet.has(u) && !decodedReadyUrls.has(u));

  // Priority 1: immediate load + decode
  void preloadAndDecodeBatch(Array.from(immediateSet));

  // Priority 2: silent background chunks of 4 images to avoid blocking animations or interaction
  const CHUNK_SIZE = 4;
  let cursor = 0;

  const scheduleNextChunk = () => {
    if (cancelled || cursor >= deferredUrls.length) return;
    const chunk = deferredUrls.slice(cursor, cursor + CHUNK_SIZE);
    cursor += CHUNK_SIZE;

    const runChunk = () => {
      if (cancelled) return;
      void preloadAndDecodeBatch(chunk).then(() => {
        if (!cancelled && cursor < deferredUrls.length) {
          scheduleNextChunk();
        }
      });
    };

    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(runChunk, { timeout: 350 });
      timers.push(idleId);
    } else {
      const t = globalThis.setTimeout(runChunk, 60) as unknown as number;
      timers.push(t);
    }
  };

  if (deferredUrls.length > 0 && typeof window !== 'undefined') {
    const bootTimer = globalThis.setTimeout(scheduleNextChunk, 120) as unknown as number;
    timers.push(bootTimer);
  }

  return () => {
    cancelled = true;
    for (const id of timers) {
      globalThis.clearTimeout(id);
      if (typeof window !== 'undefined' && typeof window.cancelIdleCallback === 'function') {
        try {
          window.cancelIdleCallback(id);
        } catch {
          // ignore mismatched timer id
        }
      }
    }
  };
}
