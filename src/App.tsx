import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import {
  ACCESSORY_CATALOG,
  ASSIGNMENT_TASKS,
  CHAPTER_CATALOG,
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
import { preloadChapterSilentBatched, preloadLookaheadForNode } from './utils/imagePreloader';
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
import { EndingScreen } from './components/EndingScreen';
import { MiliaSdSprite } from './components/MiliaSdSprite';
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
  const [saveModalMode, setSaveModalMode] = useState<null | 'save_and_load' | 'load_only'>(null);
  const [muted, setMuted] = useState(false);
  const [chapterLoadingTitle, setChapterLoadingTitle] = useState<string | null>(null);
  const [sensoryWhisper, setSensoryWhisper] = useState<string | null>(null);
  const [assignmentToast, setAssignmentToast] = useState<string | null>(null);
  const [exitPromptToast, setExitPromptToast] = useState<string | null>(null);
  const lastBackPressRef = useRef<number>(0);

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
  }, [showDossier, saveModalMode]);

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

  // Support ?autostart=1 for automated testing & quick boot
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const chParam = (params.get('chapter') as ChapterId | null) || 'PROLOGUE';
      startChapterFresh(chParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistAutoSave = useCallback((state: RunState) => {
    const chInfo = CHAPTER_CATALOG.find((c) => c.id === state.chapterId);
    const node = getStoryNode(state.chapterId, state.currentNodeId);
    const bgTitle = resolveBgAsset(node?.bg).title;
    const record: SaveSlotRecord = {
      slotId: 'autosave',
      label: '自动存档',
      savedAt: new Date().toISOString(),
      chapterTitle: chInfo?.title || state.chapterId,
      dateLabel: formatExactDate(state.timeline),
      locationLabel: bgTitle,
      level: state.progression.level,
      funds: state.macro.funds,
      runState: state,
    };
    saveAutoRun(record);
    setAutoSave(record);
  }, []);

  const flashChapterTransition = useCallback((label: string, callback: () => void) => {
    setChapterLoadingTitle(label);
    window.setTimeout(() => {
      callback();
      window.setTimeout(() => setChapterLoadingTitle(null), 420);
    }, 320);
  }, []);

  /**
   * Enter a story node, auto-evaluating condition_branch, ng_plus_glitch skipping,
   * sandbox_hub switching, battle triggers, and ending screens cleanly.
   */
  const enterNode = useCallback(
    (rawState: RunState, targetNodeId: string, currentMeta: MetaState) => {
      let state = { ...rawState };
      let nodeId: string | null = targetNodeId;
      let guard = 0;

      while (nodeId && guard < 30) {
        guard++;
        const node = getStoryNode(state.chapterId, nodeId);
        if (!node) {
          setScreen('title');
          return;
        }

        // Skip NG+ only nodes on first playthrough
        if (node.isNgPlusOnly && !currentMeta.ng_plus_active) {
          nodeId = node.next || null;
          continue;
        }

        // Auto-apply silent effects attached to node
        if (node.silentEffects) {
          state = applyStoryEffects(state, node.silentEffects);
        }
        if (node.theme) {
          state = { ...state, uiTheme: node.theme };
        }
        if (node.se && !muted) {
          soundEngine.playSfx(node.se);
        }

        // Auto-evaluate condition_branch
        if (node.type === 'condition_branch') {
          nodeId = evaluateConditionBranch(state, node);
          continue;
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
          setScreen('title');
          return;
        }

        // Sandbox Hub node
        if (node.type === 'sandbox_hub' && node.sandboxTurnId) {
          const turnCfg = SANDBOX_TURNS[node.sandboxTurnId];
          // Check if AP is depleted for this turn -> auto advance mainline!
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

          state = { ...state, currentNodeId: node.id };
          setRunState(state);
          persistAutoSave(state);
          setActiveSandboxTurnId(node.sandboxTurnId);
          setScreen('map_hub');
          return;
        }

        // Multi-Stage Expedition node (EXPEDITION_Y2_Y3)
        if (node.type === 'expedition_trigger' && node.expeditionId && EXPEDITION_DEFS[node.expeditionId]) {
          state = { ...state, currentNodeId: node.id };
          setRunState(state);
          persistAutoSave(state);
          setActiveExpeditionId(node.expeditionId);
          setScreen('expedition');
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
          const { meta: nextMeta } = resolveEndingMetaUpdate(currentMeta, node);
          setMeta(nextMeta);
          saveMetaState(nextMeta);
          setRunState(state);
          persistAutoSave(state);
          setScreen('ending');
          return;
        }

        // Regular interactive VN node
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
        return;
      }
    },
    [muted, persistAutoSave, showAssignmentSettlementToast]
  );

  const startChapterFresh = useCallback(
    (chapterId: ChapterId) => {
      const chInfo = CHAPTER_CATALOG.find((c) => c.id === chapterId);
      if (!chInfo || !chInfo.playable) return;
      flashChapterTransition(chInfo.title, () => {
        const fresh = createInitialRunState(chapterId, meta);
        setHistory([]);
        enterNode(fresh, chInfo.entryNode, meta);
      });
    },
    [enterNode, flashChapterTransition, meta]
  );

  const handleAdvanceChapter = (nextChapter: ChapterId) => {
    const chInfo = CHAPTER_CATALOG.find((c) => c.id === nextChapter);
    if (!chInfo || !chInfo.playable) return;
    flashChapterTransition(chInfo.title, () => {
      const nextState = transitionToNextChapter(runState, nextChapter, meta);
      setHistory([]);
      enterNode(nextState, chInfo.entryNode, meta);
    });
  };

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
    enterNode(nextState, choice.next, meta);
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
    const isPreCh4 = runState.chapterId !== 'CHAPTER_04' && runState.chapterId !== 'CHAPTER_05';
    const next = applyRewindSoulWear(runState, isPreCh4);
    setRunState(next);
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
    const chInfo = CHAPTER_CATALOG.find((c) => c.id === runState.chapterId);
    const node = getStoryNode(runState.chapterId, runState.currentNodeId);
    const record: SaveSlotRecord = {
      slotId,
      label: slotId,
      savedAt: new Date().toISOString(),
      chapterTitle: chInfo?.title || runState.chapterId,
      dateLabel: formatExactDate(runState.timeline),
      locationLabel: resolveBgAsset(node?.bg).title,
      level: runState.progression.level,
      funds: runState.macro.funds,
      runState,
    };
    setManualSlots(saveToManualSlot(slotId, record));
  };

  const handleLoadRecord = (record: SaveSlotRecord) => {
    setSaveModalMode(null);
    setRunState(record.runState);
    enterNode(record.runState, record.runState.currentNodeId, meta);
  };

  const handleToggleMute = () => {
    setMuted((m) => {
      soundEngine.setMuted(!m);
      return !m;
    });
  };

  const activeTurnConfig = SANDBOX_TURNS[activeSandboxTurnId] || SANDBOX_TURNS.turn_1;

  return (
    <div className="mobile-safe-shell flex items-center justify-center bg-[#060304] p-0 lg:p-2">
      {/* Centered 16:9 Baroque Game Stage Container on Desktop, Full-Viewport Landscape on Mobile */}
      <main className="relative h-full w-full max-w-[1600px] overflow-hidden border-[#D4AF37]/30 bg-[#0B0507] shadow-[0_0_70px_rgba(0,0,0,0.95)] lg:aspect-video lg:h-auto lg:max-h-[96dvh] lg:border">
        {screen === 'title' && (
          <TitleScreen
            meta={meta}
            autoSave={autoSave}
            hasAnyManualSave={Object.keys(manualSlots).length > 0}
            muted={muted}
            onStartNewGame={() => startChapterFresh('PROLOGUE')}
            onContinueGame={() => autoSave && handleLoadRecord(autoSave)}
            onOpenLoadModal={() => setSaveModalMode('load_only')}
            onJumpChapter={startChapterFresh}
            onResetNgPlus={() => setMeta(resetMetaState())}
            onToggleMute={handleToggleMute}
          />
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
            onToggleMute={handleToggleMute}
            onReturnTitle={() => setScreen('title')}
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
            onLoadRecord={handleLoadRecord}
            onDeleteSlot={(slotId) => setManualSlots(deleteManualSlot(slotId))}
            onClose={() => setSaveModalMode(null)}
          />
        )}

        {/* Chapter Transition Loading Overlay with Animated 4-Frame Milia SD */}
        {chapterLoadingTitle && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#090305]/96 text-center">
            <MiliaSdSprite adultAwakened={Boolean(runState.flags.milia_adult_awakened)} interactive={false} size="lg" />
            <div className="mt-4 font-latin text-[11px] tracking-[0.34em] text-[#D4AF37]">
              NOW LOADING CHRONICLE
            </div>
            <div className="mt-1.5 font-display text-xl font-bold tracking-[0.18em] text-[#FFF4DC]">
              {chapterLoadingTitle}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
