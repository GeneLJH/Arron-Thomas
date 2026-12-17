import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import {
  ACCESSORY_CATALOG,
  ASSIGNMENT_TASKS,
  CONSUMABLE_CATALOG,
  SANDBOX_TURNS,
  WEAPON_CATALOG,
  applyExpGain,
} from './data/gameCatalog';
import {
  applyStoryEffects,
  canAssignAllyToTask,
  createInitialRunState,
  enableVoluntaryNgPlus,
  evaluateConditionBranch,
  formatExactDate,
  getBundledChapterFallback,
  getSoulWearSensoryWhisper,
  getStoryNode,
  isDirectorInstructionLine,
  resolveEndingMetaUpdate,
  rewindFromEarlyBadEnd,
  setSupportSlot,
  settleActiveAssignments,
  transitionToNextChapter,
} from './engine/storyEngine';
import {
  StoryScriptNotFoundError,
  TRUE_ENDING_1V1_SECTIONS,
  getStoryRegistryEntry,
  loadStoryScript,
  resolveMidBranchBeAfterstoryTarget,
  resolveNextLightHaremSection,
  resolveStartNodeForSection,
  type StoryRegistryEntry,
} from './config/storyRegistry';
import {
  applyRewindSoulWear,
  deleteManualSlot,
  loadAutoRun,
  loadManualSlots,
  loadMetaState,
  resetMetaState,
  saveAutoRun,
  saveMetaState,
  saveToManualSlot,
} from './utils/storage';
import { preloadCoreAndChapterAssets, resolveBgAsset } from './config/assetRegistry';
import {
  preloadChapterEntryAssets,
  preloadChapterSilentBatched,
  preloadLookaheadForNode,
} from './utils/imagePreloader';
import { audioManager, useAudioManager } from './utils/AudioManager';
import { soundEngine } from './utils/soundEngine';
import { ANDROID_BACK_MODAL_EVENT, resolveAndroidBackAction } from './utils/androidBackHandler';
import { TitleScreen } from './components/TitleScreen';
import { VisualNovelStage, type HistoryEntry } from './components/VisualNovelStage';
import { EldonMapHub } from './components/EldonMapHub';
import { BattleStage } from './components/BattleStage';
import { ExpeditionStage } from './components/ExpeditionStage';
import { TheaterQueueOverlay } from './components/TheaterQueueOverlay';
import { StatusDrawer } from './components/StatusDrawer';
import { SaveLoadModal } from './components/SaveLoadModal';
import { DebugPanelModal } from './components/DebugPanelModal';
import { MiliaWardrobeModal } from './components/MiliaWardrobeModal';
import { EndingScreen } from './components/EndingScreen';
import { BaroqueFrame } from './components/BaroqueFrame';
import { MiliaSdSprite } from './components/MiliaSdSprite';
import { RoguelikeMirageStage } from './components/RoguelikeMirageStage';
import { TemporalGlitchOverlay } from './components/TemporalGlitchOverlay';
import {
  isTemporalGlitchExempt,
  resolveAutoTemporalGlitch,
  resolveDefeatRewindGlitch,
  triggerTemporalGlitch,
  type TemporalGlitchLevel,
} from './utils/temporalGlitch';
import {
  EXPEDITION_DEFS,
  INTERMISSION_SKIP_TARGETS,
  applyExpeditionFinalRewards,
  evaluateTheaterQueueForSlot,
} from './engine/expeditionCompiler';
import type {
  BattleResultSummary,
  ChapterId,
  ExpeditionDef,
  MetaState,
  PermanentPartyGrowth,
  RunState,
  SandboxSpotDef,
  SaveSlotRecord,
  ScreenMode,
  SkillModuleKey,
  StoryChoiceOption,
  StoryNode,
  TheaterQueueVignette,
} from './types/game';

export default function App() {
  const [meta, setMeta] = useState<MetaState>(() => loadMetaState());
  const [autoSave, setAutoSave] = useState<SaveSlotRecord | null>(() => loadAutoRun());
  const [manualSlots, setManualSlots] = useState<Record<string, SaveSlotRecord>>(() => loadManualSlots());
  const [runState, setRunState] = useState<RunState>(() => createInitialRunState('PROLOGUE', loadMetaState()));
  const [screen, setScreen] = useState<ScreenMode>('title');
  const [activeBattleId, setActiveBattleId] = useState<string | null>(null);
  const [activeExpeditionId, setActiveExpeditionId] = useState<string | null>(null);
  const [pendingTheater, setPendingTheater] = useState<{
    vignettes: TheaterQueueVignette[];
    slotId: 'S1' | 'S2' | 'S3' | 'S4';
    nextNodeId: string;
    nextRun: RunState;
    nextMeta: MetaState;
  } | null>(null);
  const [battleReturnMode, setBattleReturnMode] = useState<'story' | 'map_hub'>('story');
  const [activeSandboxTurnId, setActiveSandboxTurnId] = useState<string>('turn_1');
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [showDossier, setShowDossier] = useState(false);
  const [showDebugPanel, setShowDebugPanel] = useState(false);
  const [showMiliaWardrobe, setShowMiliaWardrobe] = useState(false);
  const [saveModalMode, setSaveModalMode] = useState<null | 'save_and_load' | 'load_only'>(null);
  const audioSnap = useAudioManager();
  const muted = audioSnap.muted;
  const [chapterLoadingTitle, setChapterLoadingTitle] = useState<string | null>(null);
  const [chapterCompleteEntry, setChapterCompleteEntry] = useState<{
    entry: StoryRegistryEntry;
    completedSection?: string;
    completedNodeId?: string;
  } | null>(null);
  const [missingScriptModal, setMissingScriptModal] = useState<{
    entry: StoryRegistryEntry;
    expectedPath: string;
  } | null>(null);
  const [sensoryWhisper, setSensoryWhisper] = useState<string | null>(null);
  const [assignmentToast, setAssignmentToast] = useState<string | null>(null);
  const [exitPromptToast, setExitPromptToast] = useState<string | null>(null);
  const [glitchShake, setGlitchShake] = useState<{ level: TemporalGlitchLevel | null; key: number }>({
    level: null,
    key: 0,
  });
  const lastBackPressRef = useRef<number>(0);
  const lastNodeRef = useRef<StoryNode | null>(null);
  const lastAutoGlitchAtRef = useRef<number>(0);

  const showAssignmentSettlementToast = useCallback((msg: string) => {
    setAssignmentToast(msg);
    window.setTimeout(() => setAssignmentToast((cur) => (cur === msg ? null : cur)), 4600);
  }, []);

  // Unlock mobile WebView AudioContext on the very first touch/click/key gesture
  useEffect(() => {
    const handleFirstGesture = () => {
      soundEngine.unlockAudio();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('touchstart', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, []);

  // Android hardware back button protection via Capacitor App plugin (safely skipped on web)
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    let removeListener: (() => void) | null = null;

    void CapacitorApp.addListener('backButton', () => {
      if (missingScriptModal) {
        setMissingScriptModal(null);
        return;
      }
      if (chapterCompleteEntry) {
        setChapterCompleteEntry(null);
        setScreen('title');
        return;
      }
      if (showMiliaWardrobe) {
        setShowMiliaWardrobe(false);
        return;
      }
      if (showDebugPanel) {
        setShowDebugPanel(false);
        return;
      }
      if (showDossier) {
        setShowDossier(false);
        return;
      }
      if (saveModalMode) {
        setSaveModalMode(null);
        return;
      }
      const subModalEvent = new CustomEvent(ANDROID_BACK_MODAL_EVENT, { cancelable: true });
      window.dispatchEvent(subModalEvent);
      if (subModalEvent.defaultPrevented) {
        return;
      }

      const decision = resolveAndroidBackAction({
        hasOpenModal: false,
        lastBackPressAt: lastBackPressRef.current,
        now: Date.now(),
      });
      if (decision.kind === 'exit_app') {
        void CapacitorApp.exitApp();
      } else if (decision.kind === 'prompt_exit') {
        lastBackPressRef.current = decision.nextLastBackPressAt;
        const msg = '再按一次退出游戏';
        setExitPromptToast(msg);
        window.setTimeout(() => {
          setExitPromptToast((cur) => (cur === msg ? null : cur));
        }, 2100);
      }
    })
      .then((handle) => {
        if (!active) {
          void handle.remove();
        } else {
          removeListener = () => {
            void handle.remove();
          };
        }
      })
      .catch(() => {
        // Ignore if native App plugin is unavailable
      });

    return () => {
      active = false;
      removeListener?.();
    };
  }, [showDossier, showDebugPanel, showMiliaWardrobe, saveModalMode, chapterCompleteEntry, missingScriptModal]);

  // Priority batched silent preloading + img.decode() for the entire active chapter (BGs, CGs, sprites)
  useEffect(() => {
    const adultAwakened = Boolean(runState.flags.milia_adult_awakened);
    preloadCoreAndChapterAssets(runState.chapterId);
    const cancelBatch = preloadChapterSilentBatched(
      runState.chapterId,
      runState.currentNodeId,
      adultAwakened
    );
    return cancelBatch;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runState.chapterId, runState.flags.milia_adult_awakened]);

  // Every dialogue/node advance: immediately prioritize preloading & img.decode() for the next 8 nodes
  useEffect(() => {
    const adultAwakened = Boolean(runState.flags.milia_adult_awakened);
    void preloadLookaheadForNode(runState.chapterId, runState.currentNodeId, adultAwakened, 8);
  }, [runState.chapterId, runState.currentNodeId, runState.flags.milia_adult_awakened]);

  // Sync theme & game state machine attributes on document.body
  useEffect(() => {
    document.documentElement.setAttribute('data-ui-theme', runState.uiTheme);
    document.body.dataset.state =
      screen === 'title' ? 'title' : screen === 'ending' ? 'gameover' : 'playing';
  }, [runState.uiTheme, screen]);

  // Screen-level BGM transitions (Title / Map Hub); VN nodes & battles trigger their own BGM
  useEffect(() => {
    if (screen === 'title') {
      void audioManager.playBgm('BGM-13');
    } else if (screen === 'map_hub') {
      void audioManager.playBgm('BGM-14');
    }
  }, [screen]);

  const persistAutoSave = useCallback((state: RunState) => {
    const regEntry = getStoryRegistryEntry(state.chapterId);
    const node = getStoryNode(state.chapterId, state.currentNodeId);
    const bgTitle = resolveBgAsset(node?.bg).title;
    const record: SaveSlotRecord = {
      slotId: 'autosave',
      label: '自动存档',
      savedAt: new Date().toISOString(),
      chapterTitle: regEntry?.title || state.chapterId,
      dateLabel: formatExactDate(state.timeline),
      locationLabel: bgTitle,
      level: state.progression.level,
      funds: state.macro.funds,
      runState: state,
    };
    saveAutoRun(record);
    setAutoSave(record);
  }, []);

  const triggerGracefulChapterComplete = useCallback(
    (
      chapterId: ChapterId,
      customSummary?: string,
      nextChapterOverride?: ChapterId,
      completedSection?: string,
      completedNodeId?: string
    ) => {
      const baseEntry = getStoryRegistryEntry(chapterId) || {
        id: chapterId,
        category: 'mainline' as const,
        filename: '',
        shortLabel: chapterId,
        title: chapterId,
        subtitle: '本篇章已播放完毕',
        eraLabel: '',
      };
      // Persist chapter completion milestone into MetaState for wardrobe & gallery unlocks
      setMeta((prev) => {
        const sceneMarker = `${chapterId}_COMPLETE`;
        const nextSeen = (prev.seen_scenes || []).includes(sceneMarker)
          ? prev.seen_scenes || []
          : [...(prev.seen_scenes || []), sceneMarker];
        const endingMarker = chapterId === 'CHAPTER_06A' ? 'CHAPTER_06A_CLEAR' : null;
        const nextEndings =
          endingMarker && !(prev.endings_unlocked || []).includes(endingMarker)
            ? [...(prev.endings_unlocked || []), endingMarker]
            : prev.endings_unlocked || [];
        if (nextSeen === prev.seen_scenes && nextEndings === prev.endings_unlocked) {
          return prev;
        }
        const updated: MetaState = {
          ...prev,
          seen_scenes: nextSeen,
          endings_unlocked: nextEndings,
        };
        saveMetaState(updated);
        return updated;
      });
      setChapterCompleteEntry({
        entry: {
          ...baseEntry,
          subtitle: customSummary?.trim() || baseEntry.subtitle,
          nextChapterId: nextChapterOverride || baseEntry.nextChapterId,
        },
        completedSection,
        completedNodeId,
      });
    },
    []
  );

  /**
   * Enter a story node, auto-evaluating condition_branch, ng_plus_glitch skipping,
   * sandbox_hub switching, battle triggers, graceful chapter_end / next: null completion, and ending screens cleanly.
   */
  const enterNode = useCallback(
    (rawState: RunState, targetNodeId: string | null, currentMeta: MetaState) => {
      let state = { ...rawState };
      let nodeId: string | null = targetNodeId;
      let guard = 0;
      let pendingBgm: string | undefined;

      const flushPendingBgm = () => {
        if (pendingBgm) {
          void audioManager.playBgm(pendingBgm);
        }
      };

      const preloadUpcomingBgms = (chapterId: ChapterId, fromNode: StoryNode) => {
        const upcoming: string[] = [];
        const visited = new Set<string>([fromNode.id]);
        let cursorId: string | null | undefined = fromNode.next;
        let steps = 0;
        while (cursorId && steps < 40 && upcoming.length < 4 && !visited.has(cursorId)) {
          visited.add(cursorId);
          const nextNode = getStoryNode(chapterId, cursorId);
          if (!nextNode) break;
          if (nextNode.bgm && nextNode.bgm !== pendingBgm) {
            upcoming.push(nextNode.bgm);
          }
          cursorId = nextNode.next;
          steps += 1;
        }
        if (upcoming.length > 0) {
          audioManager.preloadBgms(upcoming, 2);
        }
      };

      if (!nodeId) {
        triggerGracefulChapterComplete(state.chapterId);
        return;
      }

      while (nodeId && guard < 120) {
        guard++;
        const node = getStoryNode(state.chapterId, nodeId);
        if (!node) {
          flushPendingBgm();
          triggerGracefulChapterComplete(state.chapterId);
          return;
        }

        // Skip NG+ only nodes on first playthrough
        if (node.isNgPlusOnly && !currentMeta.ng_plus_active) {
          nodeId = node.next || null;
          if (!nodeId) {
            flushPendingBgm();
            triggerGracefulChapterComplete(state.chapterId);
            return;
          }
          continue;
        }

        // Auto-apply silent effects attached to node
        if (node.silentEffects) {
          state = applyStoryEffects(state, node.silentEffects);
        }
        if (node.theme) {
          state = { ...state, uiTheme: node.theme };
        }
        if (node.bgm) {
          pendingBgm = node.bgm;
        }
        if (node.se && !muted) {
          soundEngine.playSfx(node.se);
        }

        // Auto-evaluate condition_branch
        if (node.type === 'condition_branch') {
          nodeId = evaluateConditionBranch(state, node);
          if (!nodeId) {
            flushPendingBgm();
            triggerGracefulChapterComplete(state.chapterId);
            return;
          }
          continue;
        }

        // Graceful v2.0 chapter_end node -> show Baroque chapter completion modal with closing summary
        if (node.type === 'chapter_end') {
          flushPendingBgm();
          state = { ...state, currentNodeId: node.id };
          setRunState(state);
          persistAutoSave(state);
          setScreen('vn');
          const endGlitch = resolveAutoTemporalGlitch({
            chapterId: state.chapterId,
            node,
            prevNode: lastNodeRef.current,
          });
          lastNodeRef.current = node;
          if (endGlitch) {
            triggerTemporalGlitch(endGlitch, { reason: `chapter_end:${node.id}` });
          }
          triggerGracefulChapterComplete(
            state.chapterId,
            node.text || node.title,
            node.nextChapterId,
            node.section,
            node.id
          );
          return;
        }

        // Internal subtitle / Scene X-X-X markers and director instruction lines are index-only:
        // transparently skip them without displaying cards or recording into Backlog
        if (
          node.type === 'subtitle' ||
          ((node.type === 'narration' || node.type === 'dialogue') && isDirectorInstructionLine(node.text))
        ) {
          if (node.next) {
            nodeId = node.next;
            continue;
          }
          triggerGracefulChapterComplete(state.chapterId);
          return;
        }

        // Sandbox Hub node
        if (node.type === 'sandbox_hub' && node.sandboxTurnId) {
          const turnCfg = SANDBOX_TURNS[node.sandboxTurnId];
          const isNewTurn = state.flags.active_sandbox_turn !== node.sandboxTurnId;
          if (isNewTurn && turnCfg) {
            state = {
              ...state,
              flags: { ...state.flags, active_sandbox_turn: node.sandboxTurnId },
              timeline: {
                ...state.timeline,
                ap: turnCfg.maxAp,
                max_ap: turnCfg.maxAp,
                time_of_day: turnCfg.timeOfDay,
              },
            };
          } else if (turnCfg && state.timeline.ap <= 0) {
            const settled = settleActiveAssignments(state);
            state = settled.nextState;
            if (settled.summary) {
              showAssignmentSettlementToast(settled.summary);
            }
            nodeId = turnCfg.nextNodeAfterApDepleted;
            continue;
          }

          flushPendingBgm();
          state = { ...state, currentNodeId: node.id };
          setRunState(state);
          persistAutoSave(state);
          setActiveSandboxTurnId(node.sandboxTurnId);
          setScreen('map_hub');
          return;
        }

        // Multi-Stage Expedition node (EXPEDITION_Y2_Y3)
        if (node.type === 'expedition_trigger') {
          if (node.expeditionId && EXPEDITION_DEFS[node.expeditionId]) {
            flushPendingBgm();
            state = { ...state, currentNodeId: node.id };
            setRunState(state);
            persistAutoSave(state);
            setActiveExpeditionId(node.expeditionId);
            setScreen('expedition');
            return;
          }
          if (node.next) {
            nodeId = node.next;
            continue;
          }
          flushPendingBgm();
          triggerGracefulChapterComplete(state.chapterId, node.text, node.nextChapterId);
          return;
        }

        // Record seen intermission scene into MetaState if present
        if (node.recordSeenScene && !(currentMeta.seen_scenes || []).includes(node.recordSeenScene)) {
          const updatedMeta: MetaState = {
            ...currentMeta,
            seen_scenes: [...(currentMeta.seen_scenes || []), node.recordSeenScene],
          };
          currentMeta = updatedMeta;
          setMeta(updatedMeta);
          saveMetaState(updatedMeta);
        }

        // Battle node
        if (node.type === 'battle' && node.battleId) {
          flushPendingBgm();
          state = { ...state, currentNodeId: node.id };
          setRunState(state);
          persistAutoSave(state);
          setActiveBattleId(node.battleId);
          setBattleReturnMode('story');
          setScreen('battle');
          return;
        }

        // Ending node
        if (node.type === 'ending') {
          state = { ...state, currentNodeId: node.id };
          if (node.bgm || pendingBgm) {
            void audioManager.playBgm(node.bgm || pendingBgm);
          } else {
            if (node.endingCategory === 'early_bad_end' || node.endingId === 'BAD_END_00') {
              void audioManager.playBgm('STOP');
            } else if (node.endingCategory === 'final_chapter') {
              void audioManager.playBgm('BGM-15');
            } else {
              void audioManager.playBgm('BGM-05');
            }
          }
          const { meta: nextMeta } = resolveEndingMetaUpdate(currentMeta, node);
          setMeta(nextMeta);
          saveMetaState(nextMeta);
          setRunState(state);
          persistAutoSave(state);
          setScreen('ending');
          const endingGlitch = resolveAutoTemporalGlitch({
            chapterId: state.chapterId,
            node,
            prevNode: lastNodeRef.current,
          });
          lastNodeRef.current = node;
          if (endingGlitch) {
            triggerTemporalGlitch(endingGlitch, { reason: `ending:${node.id}` });
          }
          return;
        }

        // Regular interactive VN node
        flushPendingBgm();
        preloadUpcomingBgms(state.chapterId, node);
        state = { ...state, currentNodeId: node.id };
        if (
          (node.type === 'dialogue' || node.type === 'narration') &&
          node.text &&
          !isDirectorInstructionLine(node.text)
        ) {
          setHistory((prev) => [
            ...prev.slice(-120),
            {
              id: `${node.id}_${Date.now()}_${prev.length}`,
              speaker: node.speaker || '旁白',
              text: node.text || '',
            },
          ]);
        }
        setRunState(state);
        persistAutoSave(state);
        setScreen('vn');

        // Auto-trigger Temporal Watch Snow Glitch (explicit vfxGlitch or chapter/keyword fallback; respects exemption)
        const prevNode = lastNodeRef.current;
        const isChapterStart = !prevNode || prevNode.chapterId !== state.chapterId;
        const autoGlitch = resolveAutoTemporalGlitch({
          chapterId: state.chapterId,
          node,
          prevNode,
          isChapterStart,
        });
        lastNodeRef.current = node;
        if (autoGlitch) {
          const now = Date.now();
          const isExplicitOrHeavy = Boolean(node.vfxGlitch) || autoGlitch === 'heavy';
          if (isExplicitOrHeavy || now - lastAutoGlitchAtRef.current >= 1400) {
            lastAutoGlitchAtRef.current = now;
            triggerTemporalGlitch(autoGlitch, { reason: `node:${node.id}` });
          }
        }
        return;
      }
    },
    [muted, persistAutoSave, showAssignmentSettlementToast, triggerGracefulChapterComplete]
  );

  /**
   * Async lazy-loader for ALL 33 registered scripts (`public/data/<filename>`).
   * Displays the Baroque Milia SD transition overlay while fetching/parsing,
   * cleans up prior stage modals/expeditions, and handles missing hot-plug JSONs gracefully.
   */
  const launchRegisteredChapter = useCallback(
    async (
      chapterId: ChapterId,
      options?: {
        sectionKeyOrIndex?: string | number;
        carryOverFromRun?: RunState;
      }
    ) => {
      const regEntry = getStoryRegistryEntry(chapterId);
      const loadingLabel = regEntry?.title || chapterId;
      setChapterCompleteEntry(null);
      setMissingScriptModal(null);
      setActiveBattleId(null);
      setActiveExpeditionId(null);
      setPendingTheater(null);
      setChapterLoadingTitle(loadingLabel);

      const minTransition = new Promise((resolve) => window.setTimeout(resolve, 260));

      try {
        const [loaded] = await Promise.all([
          loadStoryScript(chapterId, { fallbackProvider: getBundledChapterFallback }),
          minTransition,
        ]);

        const startNodeId = resolveStartNodeForSection(loaded, options?.sectionKeyOrIndex);

        // Background-preload all deduplicated final .mp3 BGM tracks used in this chapter
        const startIdx = Math.max(0, loaded.nodeOrder.indexOf(startNodeId));
        const orderedBgms: string[] = [];
        for (let i = startIdx; i < loaded.nodeOrder.length; i++) {
          const b = loaded.nodes[loaded.nodeOrder[i]]?.bgm;
          if (b) orderedBgms.push(b);
        }
        for (let i = 0; i < startIdx; i++) {
          const b = loaded.nodes[loaded.nodeOrder[i]]?.bgm;
          if (b) orderedBgms.push(b);
        }
        audioManager.preloadBgms(orderedBgms);

        const nextRun = options?.carryOverFromRun
          ? transitionToNextChapter(options.carryOverFromRun, chapterId, meta)
          : createInitialRunState(chapterId, meta);
        nextRun.currentNodeId = startNodeId;

        preloadChapterEntryAssets(
          chapterId,
          startNodeId,
          Boolean(nextRun.flags.milia_adult_awakened)
        );

        setHistory([]);
        enterNode(nextRun, startNodeId, meta);
        window.setTimeout(() => setChapterLoadingTitle(null), 220);
      } catch (err) {
        setChapterLoadingTitle(null);
        if (err instanceof StoryScriptNotFoundError) {
          setMissingScriptModal({ entry: err.entry, expectedPath: err.expectedPath });
        } else if (regEntry) {
          setMissingScriptModal({
            entry: regEntry,
            expectedPath: `public/data/${regEntry.filename}`,
          });
        }
      }
    },
    [enterNode, meta]
  );

  const startChapterFresh = useCallback(
    (chapterId: ChapterId, sectionKeyOrIndex?: string | number) => {
      void launchRegisteredChapter(chapterId, { sectionKeyOrIndex });
    },
    [launchRegisteredChapter]
  );

  const handleAdvanceChapter = useCallback(
    (nextChapter: ChapterId) => {
      void launchRegisteredChapter(nextChapter, { carryOverFromRun: runState });
    },
    [launchRegisteredChapter, runState]
  );

  // Support ?autostart=1&chapter=<id>&section=<key> for automated testing & quick boot
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const chParam = (params.get('chapter') as ChapterId | null) || 'PROLOGUE';
      const secParam = params.get('section') || undefined;
      void launchRegisteredChapter(chParam, { sectionKeyOrIndex: secParam });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pure NG1 rewind from Early Bad End (0 soul wear, no NG+ mutation)
  const handleRewindToChoice = (targetNodeId: string) => {
    const rewound = rewindFromEarlyBadEnd(runState, targetNodeId);
    enterNode(rewound, targetNodeId, meta);
  };

  // Voluntary NG+ opt-in for mid-game branch endings
  const handleEnableVoluntaryNgPlus = () => {
    const nextMeta = enableVoluntaryNgPlus(meta);
    setMeta(nextMeta);
    saveMetaState(nextMeta);
  };

  const currentNode: StoryNode | null = getStoryNode(runState.chapterId, runState.currentNodeId);

  const handleAdvanceVn = () => {
    if (!currentNode) return;
    let nextState = runState;

    // Apply system_notice direct recruitment/turn effects (Ch1 JSON compatibility)
    if (currentNode.type === 'system_notice') {
      nextState = applyStoryEffects(nextState, {
        recruitHeroine: currentNode.recruitHeroine,
        addFrontline: currentNode.addFrontline,
        addSupport: currentNode.addSupport,
        addClues: currentNode.addClues,
        advanceTimeline: currentNode.advanceTurn
          ? {
              day: nextState.timeline.day + 1,
              turn: nextState.timeline.turn + 1,
              ap: 2,
              max_ap: 2,
              time_of_day: '白昼',
            }
          : undefined,
      });
      if (currentNode.id === 'c1_s4_o_join') {
        nextState = applyStoryEffects(nextState, { addInventory: { item_backdoor_key: 1 } });
      }
    }

    if (currentNode.next) {
      enterNode(nextState, currentNode.next, meta);
    } else {
      // Defensive graceful completion when dynamically loaded script reaches `next: null`
      triggerGracefulChapterComplete(
        nextState.chapterId,
        undefined,
        currentNode.nextChapterId,
        currentNode.section,
        currentNode.id
      );
    }
  };

  const handleSelectChoice = (choice: StoryChoiceOption) => {
    let nextState = runState;
    if (choice.effects) {
      nextState = applyStoryEffects(nextState, choice.effects);
    }
    if (choice.setFlags || choice.addInventory || choice.addClues) {
      nextState = applyStoryEffects(nextState, {
        flags: choice.setFlags,
        addInventory: choice.addInventory,
        addClues: choice.addClues,
      });
    }
    if (choice.theme) {
      nextState = { ...nextState, uiTheme: choice.theme };
    }
    enterNode(nextState, choice.next || null, meta);
  };

  // Map Hub Handlers
  const handleEnterSpot = (spot: SandboxSpotDef) => {
    const nextState: RunState = {
      ...runState,
      timeline: {
        ...runState.timeline,
        ap: Math.max(0, runState.timeline.ap - spot.apCost),
      },
      visitedSpots: [...new Set([...runState.visitedSpots, spot.spotId])],
    };
    enterNode(nextState, spot.targetNodeId, meta);
  };

  const handleBuyConsumable = (itemId: string) => {
    const item = CONSUMABLE_CATALOG[itemId];
    if (!item || runState.macro.funds < item.price) return;
    const next = applyStoryEffects(runState, {
      macro: { funds: -item.price },
      addInventory: { [itemId]: 1 },
    });
    setRunState(next);
    persistAutoSave(next);
  };

  const handleBuyAccessory = (accId: string) => {
    const acc = ACCESSORY_CATALOG[accId];
    if (!acc || runState.macro.funds < acc.price || runState.ownedAccessories.includes(accId)) return;
    const next: RunState = {
      ...runState,
      macro: { ...runState.macro, funds: runState.macro.funds - acc.price },
      ownedAccessories: [...runState.ownedAccessories, accId],
    };
    setRunState(next);
    persistAutoSave(next);
  };

  const handleTemperWeapon = (heroId: string) => {
    const loadout = runState.equipment[heroId];
    const weapon = loadout ? WEAPON_CATALOG[loadout.weaponId] : null;
    if (!loadout || !weapon || loadout.weaponLevel >= 5) return;
    const cost = weapon.temperCosts[loadout.weaponLevel - 1] || 999;
    if (runState.macro.funds < cost) return;
    const next: RunState = {
      ...runState,
      macro: { ...runState.macro, funds: runState.macro.funds - cost },
      equipment: {
        ...runState.equipment,
        [heroId]: { ...loadout, weaponLevel: loadout.weaponLevel + 1 },
      },
    };
    setRunState(next);
    persistAutoSave(next);
  };

  const handleAssignTask = (slotIndex: number, assigneeId: string, taskId: string) => {
    const task = ASSIGNMENT_TASKS.find((t) => t.id === taskId);
    if (!task) return;
    const validation = canAssignAllyToTask(assigneeId, taskId, runState.activeAssignments, slotIndex);
    if (!validation.allowed) return;
    const next: RunState = {
      ...runState,
      activeAssignments: [
        ...runState.activeAssignments.filter((a) => a.slotIndex !== slotIndex),
        {
          slotIndex,
          assigneeId,
          taskId: task.id,
          taskName: task.name,
          turnsRemaining: task.turns,
          rewardSilver: task.rewardSilver,
          rewardIntelDistrict: task.district,
          rewardIntelAmount: task.rewardIntelAmount,
          rewardMorale: task.rewardMorale,
          rewardItem: task.rewardItem,
        },
      ],
    };
    setRunState(next);
    persistAutoSave(next);
  };

  const handleRemoveAssignment = (slotIndex: number) => {
    const next: RunState = {
      ...runState,
      activeAssignments: runState.activeAssignments.filter((a) => a.slotIndex !== slotIndex),
    };
    setRunState(next);
    persistAutoSave(next);
  };

  const handleAdvanceMainlineFromHub = (nextId: string) => {
    const settled = settleActiveAssignments(runState);
    if (settled.summary) {
      showAssignmentSettlementToast(settled.summary);
    }
    enterNode(settled.nextState, nextId, meta);
  };

  // Battle Handlers
  const handleBattleVictory = (result: BattleResultSummary, consumedItems: Record<string, number>) => {
    const expRes = applyExpGain(runState.progression.level, runState.progression.exp, result.expGained);
    let next: RunState = applyStoryEffects(runState, {
      macro: { funds: result.totalSilver },
      consumeInventory: consumedItems,
    });
    next = {
      ...next,
      progression: {
        level: expRes.level,
        exp: expRes.exp,
        nextLevelExp: expRes.nextLevelExp,
      },
    };

    if (battleReturnMode === 'map_hub') {
      next = {
        ...next,
        patrolCompletedTurns: [...new Set([...next.patrolCompletedTurns, activeSandboxTurnId])],
      };
      setRunState(next);
      persistAutoSave(next);
      setActiveBattleId(null);
      setScreen('map_hub');
      return;
    }

    setActiveBattleId(null);
    const battleNode = getStoryNode(next.chapterId, next.currentNodeId);
    if (battleNode?.next) {
      enterNode(next, battleNode.next, meta);
    } else {
      setRunState(next);
      setScreen('vn');
    }
  };

  const handleExpeditionStageProgress = (
    result: BattleResultSummary,
    consumedItems: Record<string, number>,
    midBossGrowth?: PermanentPartyGrowth
  ) => {
    const expRes = applyExpGain(runState.progression.level, runState.progression.exp, result.expGained);
    let next: RunState = applyStoryEffects(runState, {
      macro: { funds: result.totalSilver },
      consumeInventory: consumedItems,
      permanentPartyGrowth: midBossGrowth,
    });
    next = {
      ...next,
      progression: {
        level: expRes.level,
        exp: expRes.exp,
        nextLevelExp: expRes.nextLevelExp,
      },
    };
    setRunState(next);
    persistAutoSave(next);
  };

  const handleCompleteExpedition = (expedition: ExpeditionDef, felisActive: boolean) => {
    const { nextRun, nextMeta } = applyExpeditionFinalRewards(runState, meta, expedition, felisActive);
    setMeta(nextMeta);
    saveMetaState(nextMeta);
    setActiveExpeditionId(null);

    const triggerNode = getStoryNode(nextRun.chapterId, nextRun.currentNodeId);
    const clearNode = triggerNode?.next ? getStoryNode(nextRun.chapterId, triggerNode.next) : null;
    const afterClearNodeId = clearNode?.next || triggerNode?.next || 'y2_y3_chapter_complete';

    const queueEval = evaluateTheaterQueueForSlot(nextRun, expedition.theaterQueueSlot);
    if (queueEval.triggered.length > 0) {
      const viewedIds = queueEval.triggered.map((v) => v.id);
      const markedRun: RunState = {
        ...nextRun,
        viewedTheaters: [...new Set([...(nextRun.viewedTheaters || []), ...viewedIds])],
      };
      setRunState(markedRun);
      persistAutoSave(markedRun);
      setPendingTheater({
        vignettes: queueEval.triggered,
        slotId: expedition.theaterQueueSlot,
        nextNodeId: afterClearNodeId,
        nextRun: markedRun,
        nextMeta,
      });
      return;
    }

    enterNode(nextRun, afterClearNodeId, nextMeta);
  };

  const handleSkipSeenIntermission = () => {
    if (!currentNode?.section) return;
    const skipTarget = INTERMISSION_SKIP_TARGETS[currentNode.section];
    if (!skipTarget) return;
    enterNode(runState, skipTarget, meta);
  };

  const handleRewindDefeatRetry = () => {
    const isPreCh4 =
      runState.chapterId !== 'CHAPTER_04' &&
      !runState.chapterId.startsWith('CHAPTER_05') &&
      !runState.chapterId.startsWith('CHAPTER_06');
    const next = applyRewindSoulWear(runState, isPreCh4);
    setRunState(next);
    const defeatGlitch = resolveDefeatRewindGlitch(runState.chapterId);
    if (defeatGlitch) {
      triggerTemporalGlitch(defeatGlitch, { reason: 'defeat_rewind' });
    }
    if (isPreCh4) {
      setSensoryWhisper(getSoulWearSensoryWhisper(next.protagonist.soul_wear));
      window.setTimeout(() => setSensoryWhisper(null), 4600);
    }
  };

  const handleSwapSkillModule = (heroId: string, mod: SkillModuleKey) => {
    const next: RunState = {
      ...runState,
      skillModules: { ...runState.skillModules, [heroId]: mod },
    };
    setRunState(next);
    persistAutoSave(next);
  };

  const handleEquipAccessory = (heroId: string, accId: string | null) => {
    const cur = runState.equipment[heroId];
    if (!cur) return;
    const next: RunState = {
      ...runState,
      equipment: { ...runState.equipment, [heroId]: { ...cur, accessoryId: accId } },
    };
    setRunState(next);
    persistAutoSave(next);
  };

  const handleSetSupportSlot = (slotIndex: number, supportId: string) => {
    const next = setSupportSlot(runState, slotIndex, supportId);
    setRunState(next);
    persistAutoSave(next);
  };

  // Manual Save / Load (Strictly 0 soul wear cost!)
  const handleSaveSlot = (slotId: string) => {
    const regEntry = getStoryRegistryEntry(runState.chapterId);
    const node = getStoryNode(runState.chapterId, runState.currentNodeId);
    const record: SaveSlotRecord = {
      slotId,
      label: slotId,
      savedAt: new Date().toISOString(),
      chapterTitle: regEntry?.title || runState.chapterId,
      dateLabel: formatExactDate(runState.timeline),
      locationLabel: resolveBgAsset(node?.bg).title,
      level: runState.progression.level,
      funds: runState.macro.funds,
      runState,
    };
    setManualSlots(saveToManualSlot(slotId, record));
  };

  const handleLoadRecord = async (record: SaveSlotRecord) => {
    setSaveModalMode(null);
    setChapterCompleteEntry(null);
    const chId = record.runState.chapterId;
    if (!getStoryNode(chId, record.runState.currentNodeId)) {
      try {
        const loaded = await loadStoryScript(chId, { fallbackProvider: getBundledChapterFallback });
        const bgms = loaded.nodeOrder
          .map((id) => loaded.nodes[id]?.bgm)
          .filter((b): b is string => Boolean(b));
        audioManager.preloadBgms(bgms);
      } catch (err) {
        if (err instanceof StoryScriptNotFoundError) {
          setMissingScriptModal({ entry: err.entry, expectedPath: err.expectedPath });
          return;
        }
      }
    }
    preloadChapterEntryAssets(
      chId,
      record.runState.currentNodeId,
      Boolean(record.runState.flags.milia_adult_awakened)
    );
    setRunState(record.runState);
    enterNode(record.runState, record.runState.currentNodeId, meta);
  };

  const handleToggleMute = () => {
    audioManager.toggleMute();
  };

  const activeTurnConfig = SANDBOX_TURNS[activeSandboxTurnId] || SANDBOX_TURNS.turn_1;
  const isGlitchExemptZone = isTemporalGlitchExempt(runState.chapterId, currentNode);
  const stageGlitchShakeClass =
    glitchShake.level === 'heavy'
      ? 'fx-temporal-shake-heavy'
      : glitchShake.level === 'medium'
      ? 'fx-temporal-shake-medium'
      : '';

  return (
    <div className="mobile-safe-shell flex items-center justify-center bg-[#060304] p-0 lg:p-2">
      {/* Centered 16:9 Baroque Game Stage Container on Desktop, Full-Viewport Landscape on Mobile */}
      <main
        className={`relative h-full w-full max-w-[1600px] overflow-hidden border-[#D4AF37]/30 bg-[#0B0507] shadow-[0_0_70px_rgba(0,0,0,0.95)] lg:aspect-video lg:h-auto lg:max-h-[96dvh] lg:border ${stageGlitchShakeClass}`}
      >
        {screen === 'title' && (
          <TitleScreen
            meta={meta}
            runState={runState}
            autoSave={autoSave}
            hasAnyManualSave={Object.keys(manualSlots).length > 0}
            muted={muted}
            onStartNewGame={() => startChapterFresh('PROLOGUE')}
            onContinueGame={() => autoSave && void handleLoadRecord(autoSave)}
            onOpenLoadModal={() => setSaveModalMode('load_only')}
            onJumpChapter={startChapterFresh}
            onOpenMiliaWardrobe={() => setShowMiliaWardrobe(true)}
            onOpenDebugPanel={() => setShowDebugPanel(true)}
            onOpenRoguelike={() => setScreen('roguelike')}
            onResetNgPlus={() => setMeta(resetMetaState())}
            onToggleMute={handleToggleMute}
          />
        )}

        {screen === 'roguelike' && (
          <RoguelikeMirageStage onReturnTitle={() => setScreen('title')} />
        )}

        {screen === 'vn' && currentNode && (
          <VisualNovelStage
            node={currentNode}
            runState={runState}
            metaState={meta}
            history={history}
            muted={muted}
            sensoryWhisper={sensoryWhisper}
            onAdvance={handleAdvanceVn}
            onSelectChoice={handleSelectChoice}
            onOpenDossier={() => setShowDossier(true)}
            onOpenSaveLoad={() => setSaveModalMode('save_and_load')}
            onOpenMiliaWardrobe={() => setShowMiliaWardrobe(true)}
            onOpenDebugPanel={() => setShowDebugPanel(true)}
            onToggleMute={handleToggleMute}
            onReturnTitle={() => {
              setChapterCompleteEntry(null);
              setScreen('title');
            }}
            onSkipSeenIntermission={handleSkipSeenIntermission}
          />
        )}

        {screen === 'map_hub' && (
          <EldonMapHub
            turnConfig={activeTurnConfig}
            runState={runState}
            onEnterSpot={handleEnterSpot}
            onAdvanceMainline={handleAdvanceMainlineFromHub}
            onStartPatrolBattle={(bId) => {
              setActiveBattleId(bId);
              setBattleReturnMode('map_hub');
              setScreen('battle');
            }}
            onBuyConsumable={handleBuyConsumable}
            onBuyAccessory={handleBuyAccessory}
            onTemperWeapon={handleTemperWeapon}
            onAssignTask={handleAssignTask}
            onRemoveAssignment={handleRemoveAssignment}
            onOpenDossier={() => setShowDossier(true)}
            onOpenSaveLoad={() => setSaveModalMode('save_and_load')}
            onReturnTitle={() => setScreen('title')}
          />
        )}

        {screen === 'battle' && activeBattleId && (
          <BattleStage
            battleId={activeBattleId}
            runState={runState}
            metaState={meta}
            onBattleVictory={handleBattleVictory}
            onBattleRetreat={
              battleReturnMode === 'map_hub'
                ? () => {
                    setActiveBattleId(null);
                    setScreen('map_hub');
                  }
                : undefined
            }
            onSwapSkillModule={handleSwapSkillModule}
            onRewindDefeatRetry={handleRewindDefeatRetry}
          />
        )}

        {screen === 'expedition' && activeExpeditionId && EXPEDITION_DEFS[activeExpeditionId] && (
          <ExpeditionStage
            key={activeExpeditionId}
            expedition={EXPEDITION_DEFS[activeExpeditionId]}
            runState={runState}
            metaState={meta}
            onStageProgress={handleExpeditionStageProgress}
            onCompleteExpedition={handleCompleteExpedition}
            onOpenDossier={() => setShowDossier(true)}
            onSwapSkillModule={handleSwapSkillModule}
            onRewindDefeatRetry={handleRewindDefeatRetry}
            onReturnTitle={() => {
              setActiveExpeditionId(null);
              setScreen('title');
            }}
          />
        )}

        {screen === 'ending' && currentNode && (
          <EndingScreen
            node={currentNode}
            ngPlusActive={meta.ng_plus_active}
            metaState={meta}
            runState={runState}
            beAfterstoryTarget={resolveMidBranchBeAfterstoryTarget(
              runState.chapterId,
              currentNode.section || currentNode.id
            )}
            onLaunchAfterstory={(cid, sec) => startChapterFresh(cid, sec)}
            onAdvanceChapter={handleAdvanceChapter}
            onReturnTitle={() => setScreen('title')}
            onRewindToChoice={handleRewindToChoice}
            onEnableVoluntaryNgPlus={handleEnableVoluntaryNgPlus}
            onReplayPrologue={() => startChapterFresh('PROLOGUE')}
          />
        )}

        {/* Theater Queue Differential Mini-Theater Overlay (Slots S1..S4) */}
        {pendingTheater && (
          <TheaterQueueOverlay
            vignettes={pendingTheater.vignettes}
            slotId={pendingTheater.slotId}
            onFinish={() => {
              const pt = pendingTheater;
              setPendingTheater(null);
              enterNode(pt.nextRun, pt.nextNodeId, pt.nextMeta);
            }}
          />
        )}

        {/* Global Dossier & Equipment Modal */}
        {showDossier && (
          <StatusDrawer
            runState={runState}
            onClose={() => setShowDossier(false)}
            onSwapSkillModule={handleSwapSkillModule}
            onEquipAccessory={handleEquipAccessory}
            onSetSupportSlot={handleSetSupportSlot}
          />
        )}

        {/* Global Debug Panel (All 38 Scripts Quick Jump & Dev Toggles) */}
        {showDebugPanel && (
          <DebugPanelModal
            activeChapterId={runState.chapterId}
            onLaunchScript={startChapterFresh}
            onOpenMiliaWardrobe={() => setShowMiliaWardrobe(true)}
            onClose={() => setShowDebugPanel(false)}
          />
        )}

        {/* Global Milia Growth Wardrobe Modal (6-Stage Pseudo-Live2D & Spoiler Guard) */}
        {showMiliaWardrobe && (
          <MiliaWardrobeModal
            metaState={meta}
            runState={runState}
            onClose={() => setShowMiliaWardrobe(false)}
          />
        )}

        {/* Graceful Baroque Chapter Complete Modal (with True Ending 6-A Dual-Track Isolation & Mid-Branch BE Auto-Continuation) */}
        {chapterCompleteEntry &&
          (() => {
            const { entry, completedSection, completedNodeId } = chapterCompleteEntry;
            const isTrueEnding6A = entry.id === 'CHAPTER_06A';
            const isIsolated1v1 = entry.id === 'TRUE_ENDING_1V1_AFTERSTORIES';
            const isIsolatedLightHarem = entry.id === 'LIGHT_HAREM_AFTERSTORY';
            const beAfterstoryTarget = resolveMidBranchBeAfterstoryTarget(
              entry.id,
              completedSection || completedNodeId
            );
            const nextLightHaremPart = isIsolatedLightHarem
              ? resolveNextLightHaremSection(completedSection || completedNodeId)
              : null;

            return (
              <div
                data-testid="chapter-complete-modal"
                className="absolute inset-0 z-50 flex items-center justify-center bg-black/82 p-4 md:p-6"
              >
                <BaroqueFrame
                  crimsonHighlight
                  className={`w-full ${isTrueEnding6A ? 'max-w-3xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto p-5 text-center md:p-6`}
                >
                  <div className="font-latin text-[11px] tracking-[0.34em] text-[#D4AF37]">
                    {isTrueEnding6A
                      ? 'TRUE ENDING · DUAL-TRACK EPILOGUE'
                      : isIsolated1v1
                      ? 'TRUE ENDING · 1V1 WORLDLINE COMPLETE'
                      : isIsolatedLightHarem
                      ? 'TRUE ENDING · LIGHT HAREM CHRONICLE'
                      : beAfterstoryTarget
                      ? 'MID-BRANCH ENDING COMPLETE'
                      : 'CHRONICLE CHAPTER COMPLETE'}
                  </div>
                  <h3 className="mt-2 font-display text-2xl font-bold tracking-[0.16em] text-[#FFF4DC]">
                    {isTrueEnding6A ? '终章 · 绯红破晓 完结' : '本篇章完结'}
                  </h3>
                  <p className="mt-1.5 font-display text-sm text-[#F5DE98]">{entry.title}</p>
                  <div className="mx-auto my-3.5 h-[1px] w-44 bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent" />
                  <p className="font-story text-xs leading-relaxed text-[#D8C7B2]">
                    {entry.subtitle || '命运的齿轮已记录下这一段篇章，您可以返回目录或继续推进下一章。'}
                  </p>

                  {/* TRUE ENDING 6-A STRICT DUAL-TRACK SELECTOR (1v1 Worldline vs Light Harem Worldline) */}
                  {isTrueEnding6A && (
                    <div
                      data-testid="true-ending-dual-track"
                      className="mt-4 grid grid-cols-1 gap-3 text-left md:grid-cols-12"
                    >
                      {/* Track 1: Strictly Isolated 1v1 Personal Afterstories */}
                      <div className="rounded-sm border border-[#D4AF37]/60 bg-[#17070C]/92 p-3.5 md:col-span-8">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold tracking-wider text-[#FFF4DC]">
                            轨道 A · 单人 1v1 个人后日谈（15 线）
                          </span>
                          <span className="font-ui text-[10px] text-[#F5DE98]">独立单人世界线</span>
                        </div>
                        <p className="mt-1 font-story text-[11px] text-[#CBBBA6]">
                          仅与 1 位倾心女主缔结终局羁绊；进入后与光明后宫线完全隔离，永久豁免时空故障。
                        </p>
                        <div className="mt-2.5 grid max-h-44 grid-cols-3 gap-1.5 overflow-y-auto pr-1">
                          {TRUE_ENDING_1V1_SECTIONS.map((sec) => {
                            const rel = sec.heroineId ? runState.heroines[sec.heroineId] : undefined;
                            const isQualified = Boolean(
                              sec.heroineId === 'milia' ||
                                (rel && (rel.affection >= 30 || rel.trust >= 30 || rel.recruited))
                            );
                            return (
                              <button
                                key={sec.key}
                                type="button"
                                data-testid={`te6a-1v1-${sec.key}`}
                                onClick={() => {
                                  setChapterCompleteEntry(null);
                                  void launchRegisteredChapter('TRUE_ENDING_1V1_AFTERSTORIES', {
                                    sectionKeyOrIndex: sec.key,
                                    carryOverFromRun: runState,
                                  });
                                }}
                                className={[
                                  'baroque-interactive flex items-center justify-between gap-1 rounded-sm border px-2 py-1.5 text-left font-ui text-[11px] cursor-pointer',
                                  isQualified
                                    ? 'border-[#F3D98B]/85 bg-[#2B0C14]/95 text-[#FFF5E2]'
                                    : 'border-[#A8842E]/45 bg-[#1B080D]/85 text-[#D8C7B2] hover:border-[#D4AF37]',
                                ].join(' ')}
                              >
                                <span className="truncate font-medium">{sec.label}</span>
                                {isQualified && (
                                  <span className="shrink-0 font-ui text-[9px] text-[#F3D98B]">已达标</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Track 2: Strictly Isolated Light Harem Afterstory */}
                      <div className="flex flex-col justify-between rounded-sm border border-[#F3D98B]/70 bg-gradient-to-b from-[#2A0B14]/95 to-[#15060A]/95 p-3.5 md:col-span-4">
                        <div>
                          <div className="font-display text-sm font-bold tracking-wider text-[#FFF4DC]">
                            轨道 B · 光明后宫线
                          </div>
                          <div className="mt-0.5 font-ui text-[10px] text-[#F5DE98]">
                            全员后日谈（12 篇）
                          </div>
                          <p className="mt-2 font-story text-[11px] leading-relaxed text-[#E5D5C0]">
                            与全员共同迎来破晓之后的新秩序。本轨道与单人 1v1 路线互不混杂、互不互通，全程无时空雪花干扰。
                          </p>
                        </div>
                        <button
                          type="button"
                          data-testid="te6a-light-harem-btn"
                          onClick={() => {
                            setChapterCompleteEntry(null);
                            void launchRegisteredChapter('LIGHT_HAREM_AFTERSTORY', {
                              sectionKeyOrIndex: 'LH_ACT_01',
                              carryOverFromRun: runState,
                            });
                          }}
                          className="baroque-interactive mt-3 w-full rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] via-[#9E1B32] to-[#7C1424] px-3 py-2.5 font-display text-xs font-bold tracking-[0.14em] text-[#FFF7E2] shadow-[0_6px_18px_rgba(158,27,50,0.45)] cursor-pointer"
                        >
                          进入光明后宫后日谈 ▸
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      data-testid="chapter-complete-return-btn"
                      onClick={() => {
                        setChapterCompleteEntry(null);
                        setScreen('title');
                      }}
                      className="baroque-interactive rounded-sm border border-[#A8842E]/80 bg-[#1B090E] px-5 py-2.5 font-display text-sm font-bold tracking-[0.14em] text-[#F5ECE0] cursor-pointer"
                    >
                      返回目录
                    </button>

                    {/* Mid-Branch BE Auto-Continuation -> Exact matching Tragic Afterstory */}
                    {beAfterstoryTarget && (
                      <button
                        type="button"
                        data-testid="continue-be-afterstory-btn"
                        onClick={() => {
                          setChapterCompleteEntry(null);
                          void launchRegisteredChapter(beAfterstoryTarget.chapterId, {
                            sectionKeyOrIndex: beAfterstoryTarget.sectionKey,
                            carryOverFromRun: runState,
                          });
                        }}
                        className="baroque-interactive rounded-sm border border-[#E11D48]/90 bg-gradient-to-r from-[#580B19] via-[#8F192D] to-[#580B19] px-6 py-2.5 font-display text-sm font-bold tracking-[0.14em] text-[#FFF4DC] shadow-[0_6px_22px_rgba(158,27,50,0.55)] cursor-pointer"
                      >
                        继续阅读：悲剧后日谈（{beAfterstoryTarget.label}）▸
                      </button>
                    )}

                    {/* Light Harem Sequential Continuation (strictly within LIGHT_HAREM_AFTERSTORY, never links to 1v1) */}
                    {nextLightHaremPart && (
                      <button
                        type="button"
                        data-testid="continue-light-harem-btn"
                        onClick={() => {
                          setChapterCompleteEntry(null);
                          void launchRegisteredChapter('LIGHT_HAREM_AFTERSTORY', {
                            sectionKeyOrIndex: nextLightHaremPart.key,
                            carryOverFromRun: runState,
                          });
                        }}
                        className="baroque-interactive rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] via-[#9E1B32] to-[#7C1424] px-6 py-2.5 font-display text-sm font-bold tracking-[0.14em] text-[#FFF7E2] shadow-[0_6px_20px_rgba(158,27,50,0.5)] cursor-pointer"
                      >
                        继续下一篇：{nextLightHaremPart.label} ▸
                      </button>
                    )}

                    {/* Standard Next Chapter (skipped on isolated 1v1 / Light Harem / 6-A dual-track) */}
                    {!isTrueEnding6A && !isIsolated1v1 && !isIsolatedLightHarem && entry.nextChapterId && (
                      <button
                        type="button"
                        data-testid="chapter-complete-next-btn"
                        onClick={() => {
                          const nextId = entry.nextChapterId!;
                          setChapterCompleteEntry(null);
                          handleAdvanceChapter(nextId);
                        }}
                        className="baroque-interactive rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] via-[#9E1B32] to-[#7C1424] px-6 py-2.5 font-display text-sm font-bold tracking-[0.16em] text-[#FFF7E2] shadow-[0_6px_20px_rgba(158,27,50,0.5)] cursor-pointer"
                      >
                        进入下一章 ▸
                      </button>
                    )}
                  </div>
                </BaroqueFrame>
              </div>
            );
          })()}

        {/* Graceful Hot-Plug Missing Script JSON Modal (Zero Crash!) */}
        {missingScriptModal && (
          <div
            data-testid="missing-script-modal"
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/82 p-6"
          >
            <BaroqueFrame crimsonHighlight className="w-full max-w-lg p-6 text-center">
              <div className="font-latin text-[11px] tracking-[0.32em] text-[#D4AF37]">
                HOT-PLUG SCRIPT STANDBY
              </div>
              <h3 className="mt-2 font-display text-xl font-bold tracking-[0.14em] text-[#FFF4DC]">
                {missingScriptModal.entry.title}
              </h3>
              <div className="mx-auto my-3.5 h-[1px] w-40 bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent" />
              <p className="font-story text-sm leading-relaxed text-[#F5ECE0]">
                该剧本入口已完成注册，但尚未在本地目录检测到对应的 JSON 剧本文件。放入文件后无需重新编译即可直接热插拔游玩：
              </p>
              <div className="mt-3 rounded-sm border border-[#A8842E]/55 bg-[#120609] px-3 py-2 font-mono text-xs text-[#F5DE98] break-all">
                {missingScriptModal.expectedPath}
              </div>
              <button
                type="button"
                data-testid="close-missing-script-btn"
                onClick={() => setMissingScriptModal(null)}
                className="baroque-interactive mt-5 rounded-sm border border-[#F3D98B]/90 bg-[#8F192D] px-7 py-2 font-display text-sm font-bold tracking-[0.16em] text-[#FFF7E2] cursor-pointer"
              >
                知道了 · 返回目录
              </button>
            </BaroqueFrame>
          </div>
        )}

        {/* Turn-End Automatic Strategic Assignment Settlement Banner */}
        {assignmentToast && (
          <div
            role="status"
            data-testid="assignment-settlement-toast"
            className="pointer-events-none absolute top-16 left-1/2 z-50 -translate-x-1/2 rounded-sm border border-[#F3D98B] bg-[#1D080E]/96 px-5 py-2.5 text-center font-display text-xs font-bold tracking-[0.08em] text-[#FFF4DC] shadow-[0_12px_30px_rgba(0,0,0,0.88)]"
          >
            {assignmentToast}
          </div>
        )}

        {/* Android Back Button Double-Press Exit Toast */}
        {exitPromptToast && (
          <div
            role="status"
            data-testid="exit-confirm-toast"
            className="pointer-events-none absolute bottom-10 left-1/2 z-[60] -translate-x-1/2 rounded-sm border border-[#D4AF37]/90 bg-[#1A070C]/95 px-5 py-2 text-center font-display text-xs font-bold tracking-[0.14em] text-[#FFF4DC] shadow-[0_10px_28px_rgba(0,0,0,0.9)]"
          >
            {exitPromptToast}
          </div>
        )}

        {/* Global Save / Load Modal */}
        {saveModalMode && (
          <SaveLoadModal
            mode={saveModalMode}
            autoSave={autoSave}
            manualSlots={manualSlots}
            hiddenSoulWear={runState.protagonist.soul_wear}
            onSaveSlot={handleSaveSlot}
            onLoadRecord={(rec) => void handleLoadRecord(rec)}
            onDeleteSlot={(slotId) => setManualSlots(deleteManualSlot(slotId))}
            onClose={() => setSaveModalMode(null)}
          />
        )}

        {/* Chapter Transition Loading Overlay with Animated 4-Frame Milia SD */}
        {chapterLoadingTitle && (
          <div
            data-testid="chapter-loading-overlay"
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#090305]/96 text-center"
          >
            <MiliaSdSprite
              adultAwakened={Boolean(runState.flags.milia_adult_awakened)}
              metaState={meta}
              runState={runState}
              interactive={false}
              size="lg"
            />
            <div className="mt-4 font-latin text-[11px] tracking-[0.34em] text-[#D4AF37]">
              NOW LOADING CHRONICLE
            </div>
            <div className="mt-1.5 font-display text-xl font-bold tracking-[0.18em] text-[#FFF4DC]">
              {chapterLoadingTitle}
            </div>
          </div>
        )}

        {/* Global Temporal Pocket-Watch Soul-Wear Snow Glitch Overlay (z-[70], strictly diegetic & pointer-events-none) */}
        <TemporalGlitchOverlay
          exempt={isGlitchExemptZone}
          onActiveLevelChange={(level, id) => setGlitchShake({ level, key: id })}
        />
      </main>
    </div>
  );
}
