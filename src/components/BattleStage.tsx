import React, { useEffect, useState } from 'react';
import {
  Backpack,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Sparkles,
  RotateCcw,
  LogOut,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  CONSUMABLE_CATALOG,
  FRONTLINE_HEROES,
  SUPPORT_CARD_CATALOG,
} from '../data/gameCatalog';
import {
  CHARACTER_REGISTRY,
  isRealAssetAvailable,
  resolveBgAsset,
  resolveCharacterBySpeakerId,
  resolveMobAsset,
} from '../config/assetRegistry';
import {
  DEFAULT_BATTLE_TUTORIAL_STEPS,
  createBattleState,
  executeAllySkill,
  executeBattleItem,
  executeEnemyTurn,
  getUnitAvailableSkills,
  executeSupportCard,
} from '../engine/battleEngine';
import { SmartAsset } from './SmartAsset';
import { ParticleCanvas } from './ParticleCanvas';
import { BaroqueFrame } from './BaroqueFrame';
import { BreakAttrIcon, ItemSvgIcon, SilverCoinIcon } from './SvgIcons';
import { PocketWatchBadge } from './PocketWatchBadge';
import { TopAudioControl } from './TopAudioControl';
import { audioManager } from '../utils/AudioManager';
import { ANDROID_BACK_MODAL_EVENT } from '../utils/androidBackHandler';
import type {
  BattleResultSummary,
  BattleState,
  BreakAttr,
  MetaState,
  RunState,
  SkillModuleKey,
  UnitSkillDef,
} from '../types/game';

const BREAK_ATTR_LABEL: Record<BreakAttr, string> = {
  slash: '斩击',
  pierce: '突刺',
  magitech: '魔导',
  mental: '精神',
  support: '支援',
};

const SKILL_TARGET_LABEL: Record<UnitSkillDef['target'], string> = {
  enemy: '敌方单体',
  all_enemies: '敌方全体',
  ally: '我方单体',
  self: '自身',
  all_allies: '我方全体',
};

export interface BattleExpeditionContext {
  expeditionTitle: string;
  stageNumber: number;
  totalStagesInRun: number;
  stageName: string;
  campBuffs: string[];
  carryOverHp?: Record<string, number>;
  carryOverTp?: Record<string, number>;
  victoryButtonLabel?: string;
}

export interface BattleAllySnapshot {
  hp: Record<string, number>;
  tp: Record<string, number>;
}

interface BattleStageProps {
  battleId: string;
  runState: RunState;
  metaState: MetaState;
  expeditionContext?: BattleExpeditionContext;
  onBattleVictory: (
    result: BattleResultSummary,
    consumedItems: Record<string, number>,
    allySnapshot?: BattleAllySnapshot
  ) => void;
  onBattleRetreat?: () => void;
  onSwapSkillModule: (heroId: string, mod: SkillModuleKey) => void;
  onRewindDefeatRetry: () => void;
}

export const BattleStage: React.FC<BattleStageProps> = ({
  battleId,
  runState,
  metaState,
  expeditionContext,
  onBattleVictory,
  onBattleRetreat,
  onSwapSkillModule,
  onRewindDefeatRetry,
}) => {
  const [battle, setBattle] = useState<BattleState>(() =>
    createBattleState(battleId, runState, {
      activeCampBuffs: expeditionContext?.campBuffs,
      carryOverHp: expeditionContext?.carryOverHp,
      carryOverTp: expeditionContext?.carryOverTp,
    })
  );
  const [selectedEnemyId, setSelectedEnemyId] = useState<string>(() => battle.enemies[0]?.id || '');
  const [showBag, setShowBag] = useState(false);
  const [breakBanner, setBreakBanner] = useState(false);
  const [ngSnowFlash, setNgSnowFlash] = useState(false);
  const [lungeActorId, setLungeActorId] = useState<string | null>(null);
  const [hitUnitId, setHitUnitId] = useState<string | null>(null);

  // Trigger encounter BGM via AudioManager (crossfades smoothly, preserves same-track continuity)
  useEffect(() => {
    void audioManager.playBgm(battle.encounter.bgm || 'BGM-06');
  }, [battle.encounter.id, battle.encounter.bgm]);
  const [damageFloat, setDamageFloat] = useState<{ unitId: string; val: number } | null>(null);

  const tutorialSteps =
    battle.encounter.tutorialSteps && battle.encounter.tutorialSteps.length > 0
      ? battle.encounter.tutorialSteps
      : battle.encounter.isTutorial
      ? DEFAULT_BATTLE_TUTORIAL_STEPS
      : [];
  const hasTutorial = tutorialSteps.length > 0;
  const [showTutorial, setShowTutorial] = useState<boolean>(() =>
    Boolean(battle.encounter.isTutorial && battle.round === 1)
  );
  const [tutorialStepIdx, setTutorialStepIdx] = useState<number>(0);

  useEffect(() => {
    if (!showBag && !showTutorial) return;
    const onBackModal = (e: Event) => {
      e.preventDefault();
      if (showBag) setShowBag(false);
      else if (showTutorial) setShowTutorial(false);
    };
    window.addEventListener(ANDROID_BACK_MODAL_EVENT, onBackModal);
    return () => window.removeEventListener(ANDROID_BACK_MODAL_EVENT, onBackModal);
  }, [showBag, showTutorial]);

  // Ensure selected enemy stays alive
  useEffect(() => {
    const cur = battle.enemies.find((e) => e.id === selectedEnemyId && e.hp > 0);
    if (!cur) {
      const nextAlive = battle.enemies.find((e) => e.hp > 0);
      if (nextAlive) setSelectedEnemyId(nextAlive.id);
    }
  }, [battle.enemies, selectedEnemyId]);

  // NG+ 0.2s snow glitch flash on ngPlusFlashHuman / ngPlusGlitchTitle enemies
  useEffect(() => {
    if (!metaState.ng_plus_active) return;
    const hasGlitchEnemy = battle.enemies.some((e) => e.ngPlusFlashHuman || e.ngPlusGlitchTitle);
    if (!hasGlitchEnemy) return;
    setNgSnowFlash(true);
    const t = window.setTimeout(() => setNgSnowFlash(false), 260);
    return () => window.clearTimeout(t);
  }, [battle.round, metaState.ng_plus_active]);

  // Auto-run enemy turns cleanly with brief readable pacing
  useEffect(() => {
    if (battle.phase !== 'enemy_turn') return;
    const actingEnemyId = battle.activeUnitId;
    const timer = window.setTimeout(() => {
      setLungeActorId(actingEnemyId);
      const next = executeEnemyTurn(battle, runState);
      setBattle(next);
      window.setTimeout(() => setLungeActorId(null), 360);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [battle, runState]);

  const activeAlly = battle.allies.find((a) => a.id === battle.activeUnitId && a.hp > 0);
  const activeSkills: UnitSkillDef[] = activeAlly ? getUnitAvailableSkills(activeAlly.id, runState) : [];
  const bgAsset = resolveBgAsset(battle.encounter.bg);

  const handleUseSkill = (skill: UnitSkillDef) => {
    if (!activeAlly || battle.phase !== 'player_turn') return;
    setShowBag(false);
    setLungeActorId(activeAlly.id);
    const target = selectedEnemyId || battle.enemies.find((e) => e.hp > 0)?.id;
    const { state: next, triggeredBreak, totalDamage } = executeAllySkill(battle, runState, skill, target);
    setBattle(next);
    if (target && totalDamage > 0) {
      setHitUnitId(target);
      setDamageFloat({ unitId: target, val: totalDamage });
      window.setTimeout(() => {
        setHitUnitId(null);
        setDamageFloat(null);
      }, 880);
    }
    if (triggeredBreak) {
      setBreakBanner(true);
      window.setTimeout(() => setBreakBanner(false), 1050);
    }
    window.setTimeout(() => setLungeActorId(null), 360);
  };

  const handleUseItem = (itemId: string) => {
    if (battle.phase !== 'player_turn') return;
    const item = CONSUMABLE_CATALOG[itemId];
    if (!item) return;
    const targetId =
      item.target === 'ally'
        ? battle.allies.filter((a) => a.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]?.id
        : selectedEnemyId;
    const { state: next, consumed, triggeredBreak } = executeBattleItem(battle, runState, itemId, targetId);
    if (consumed) {
      setShowBag(false);
      setBattle(next);
      if (triggeredBreak) {
        setBreakBanner(true);
        window.setTimeout(() => setBreakBanner(false), 1050);
      }
    }
  };

  const handleUseSupport = (cardId: string) => {
    if (battle.phase !== 'player_turn') return;
    const { state: next, triggeredBreak } = executeSupportCard(battle, runState, cardId, selectedEnemyId);
    setBattle(next);
    if (triggeredBreak) {
      setBreakBanner(true);
      window.setTimeout(() => setBreakBanner(false), 1050);
    }
  };

  const handleRewindRetry = () => {
    onRewindDefeatRetry();
    // Recreate fresh battle state using latest runState (with swapped A/B modules, camp buffs & zero-loss refunded items!)
    const fresh = createBattleState(battleId, runState, {
      activeCampBuffs: expeditionContext?.campBuffs,
    });
    setBattle(fresh);
    setSelectedEnemyId(fresh.enemies[0]?.id || '');
    setShowBag(false);
  };

  const availableConsumables = Object.values(CONSUMABLE_CATALOG).filter((item) => {
    const remaining =
      (battle.battleInventorySnapshot[item.id] || 0) - (battle.itemsConsumedThisBattle[item.id] || 0);
    return remaining > 0;
  });

  const isPostCh4 = runState.chapterId === 'CHAPTER_04' || runState.chapterId === 'CHAPTER_05';

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0A0406] text-[#F5ECE0] select-none"
      data-testid="battle-stage"
      data-battle-id={battleId}
      data-battle-phase={battle.phase}
    >
      {/* Background & Particles */}
      <SmartAsset kind="bg" assetKey={battle.encounter.bg} className="absolute inset-0 h-full w-full opacity-80" />
      <ParticleCanvas preset={bgAsset.particlePreset} />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#090305]/85 via-transparent to-[#090305]/95" />

      {/* NG+ 0.2s Snow Static Overlay */}
      {ngSnowFlash && <div className="fx-snow-overlay pointer-events-none absolute inset-0 z-50" />}

      {/* TOP 8-SLOT CT/SPD ACTION ORDER BAR */}
      <div className="battle-compact-top relative z-30 flex shrink-0 items-center justify-between gap-3 border-b border-[#D4AF37]/40 bg-[#14070A]/92 px-4 py-2">
        <div className="flex items-center gap-2.5">
          <PocketWatchBadge hiddenSoulWear={runState.protagonist.soul_wear} size="sm" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className="truncate font-display text-xs font-bold tracking-[0.14em] text-[#F5DE98]">
                {battle.encounter.name}
              </div>
              {expeditionContext && (
                <span className="rounded-sm border border-[#D4AF37]/50 bg-[#2C0E14] px-1.5 py-0.5 font-num text-[10px] font-bold text-[#F5DE98]">
                  进度 {expeditionContext.stageNumber}/{expeditionContext.totalStagesInRun}
                </span>
              )}
              {battle.totalWaves > 1 && (
                <span
                  data-testid="battle-wave-badge"
                  className="rounded-sm border border-[#F59E0B]/70 bg-[#3B180B] px-1.5 py-0.5 font-num text-[10px] font-bold text-[#FDE68A]"
                >
                  WAVE {battle.currentWaveIndex + 1}/{battle.totalWaves}
                </span>
              )}
              {battle.activeCampBuffs.map((buffId) => (
                <span
                  key={buffId}
                  className="rounded-sm border border-[#4ADE80]/45 bg-[#10291B] px-1.5 py-0.5 text-[10px] font-medium text-[#BBF7D0]"
                >
                  {buffId === 'buff_break_plus1'
                    ? '营地·破盾压制'
                    : buffId === 'buff_crit_15'
                    ? '营地·锋刃蓄势'
                    : buffId === 'buff_regen_12'
                    ? '营地·战地炊烟'
                    : buffId}
                </span>
              ))}
            </div>
            <div className="font-num text-[10px] text-[#CBBBA6]">
              ROUND {battle.round} · CT/SPD 行动序
            </div>
          </div>
        </div>

        {/* 8-Slot Speed Action Queue (forced object-position: top center) */}
        <div className="flex items-center gap-1.5" data-testid="ct-action-bar">
          {battle.turnOrderPreview.slice(0, 8).map((slot, idx) => {
            const isEnemy = slot.side === 'enemy';
            const charEntry =
              CHARACTER_REGISTRY[slot.unitId] ||
              (slot.unitId.toLowerCase().startsWith('boss_')
                ? resolveCharacterBySpeakerId(slot.unitId, false, slot.name)
                : null);
            return (
              <div
                key={`${slot.unitId}_${idx}`}
                title={`${slot.name} (${isEnemy ? '敌方' : '我方'})`}
                className={[
                  'relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-sm border transition-all',
                  slot.isCurrent
                    ? 'scale-110 border-[#FFF3C4] bg-[radial-gradient(circle_at_50%_38%,rgba(198,148,54,0.45)_0%,#230B12_85%)] ring-2 ring-[#C82333] shadow-[0_0_14px_rgba(200,35,51,0.75)]'
                    : isEnemy
                    ? 'border-[#C82333]/85 bg-[radial-gradient(circle_at_50%_38%,rgba(195,46,72,0.72)_0%,#2B0B14_82%)]'
                    : 'border-[#A8842E]/75 bg-[radial-gradient(circle_at_50%_38%,rgba(168,132,46,0.35)_0%,#1B1218_82%)]',
                ].join(' ')}
              >
                <SmartAsset
                  kind={charEntry ? 'sprite' : 'mob'}
                  assetKey={slot.unitId}
                  alt={slot.name}
                  objectTopCenter
                  compactCard
                  className="h-full w-full"
                />
                <span
                  className={`absolute right-0 bottom-0 px-1 text-[8px] font-bold ${
                    isEnemy ? 'bg-[#8B1525] text-white' : 'bg-[#A8842E] text-[#14070A]'
                  }`}
                >
                  {idx === 0 ? 'NOW' : idx + 1}
                </span>
              </div>
            );
          })}
        </div>

        {/* Top-Right: Tutorial Guide Trigger & Optional Retreat Button */}
        <div className="flex items-center gap-2">
          {hasTutorial && (
            <button
              type="button"
              data-testid="battle-tutorial-trigger"
              onClick={() => {
                setTutorialStepIdx(0);
                setShowTutorial(true);
              }}
              className="baroque-interactive flex items-center gap-1 rounded-sm border border-[#D4AF37]/80 bg-[#230B11] px-2.5 py-1 text-xs font-medium text-[#F5DE98] hover:text-white cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>教学提示</span>
            </button>
          )}
          {battle.encounter.allowRetreat && onBattleRetreat && (
            <button
              type="button"
              onClick={onBattleRetreat}
              className="flex items-center gap-1 rounded-sm border border-[#A8842E]/65 bg-[#1C080D] px-2.5 py-1 text-xs text-[#D8C7B2] hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>撤离</span>
            </button>
          )}
          <TopAudioControl compact />
        </div>
      </div>

      {/* BREAK!! SLAM OVERLAY */}
      {breakBanner && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center">
          <div className="battle-break-slam border-y-2 border-[#FFF3C4] bg-gradient-to-r from-transparent via-[#9E1B32]/95 to-transparent px-16 py-3 font-latin text-4xl font-black tracking-[0.3em] text-[#FFF4CC] shadow-[0_0_40px_rgba(200,35,51,0.85)]">
            BREAK!! 1.65×
          </div>
        </div>
      )}

      {/* HORIZONTAL CUT-IN BANNER (ULTIMATE / SUPPORT CARD) */}
      {battle.lastCutin && (
        <div
          key={battle.lastCutin.id}
          className="pointer-events-none absolute inset-x-0 top-[24%] z-40 flex justify-center"
        >
          <div
            className="battle-cutin-banner flex w-[88%] max-w-3xl items-center justify-between border-y-2 border-[#F3D98B] bg-gradient-to-r from-[#140508]/95 via-[#6E1224]/95 to-[#140508]/95 px-8 py-3 shadow-[0_14px_38px_rgba(0,0,0,0.85)]"
            style={{ borderColor: battle.lastCutin.accentColor }}
          >
            <div>
              <div className="font-latin text-[10px] tracking-[0.28em] text-[#F5DE98]">TACTICAL CUT-IN</div>
              <div className="font-display text-xl font-black tracking-[0.16em] text-white">
                {battle.lastCutin.title}
              </div>
              <div className="mt-0.5 font-story text-xs text-[#FCE7C8]">{battle.lastCutin.quote}</div>
            </div>
            <SmartAsset
              kind="sprite"
              assetKey={battle.lastCutin.actorId}
              compactCard
              objectTopCenter
              className="h-14 w-14 shrink-0"
            />
          </div>
        </div>
      )}

      {/* MAIN HORIZONTAL BATTLEFIELD (ALLIES LEFT vs ENEMIES RIGHT) */}
      <div className="battle-compact-arena relative z-20 grid min-h-0 flex-1 grid-cols-12 items-start gap-4 overflow-y-auto px-6 py-3 lg:items-center">
        {/* Left: Frontline Allies */}
        <div className="battle-unit-col col-span-5 flex flex-col gap-2.5">
          {battle.allies.map((ally) => {
            const isCurrent = battle.phase === 'player_turn' && battle.activeUnitId === ally.id;
            const dead = ally.hp <= 0;
            const hpPct = Math.max(0, Math.min(100, (ally.hp / ally.maxHp) * 100));

            return (
              <div
                key={ally.id}
                className={[
                  'battle-unit-card relative flex items-center gap-3 rounded-sm border p-2.5 transition-all',
                  dead
                    ? 'border-[#523438]/50 bg-[#120709]/65 opacity-45 grayscale'
                    : isCurrent
                    ? 'border-[#F3D98B] bg-gradient-to-r from-[#2D0D15]/95 to-[#18080C]/95 shadow-[0_0_22px_rgba(212,175,55,0.3)]'
                    : 'border-[#A8842E]/60 bg-[#17080B]/90',
                  lungeActorId === ally.id ? 'battle-ally-lunge' : !dead ? 'battle-breathe' : '',
                ].join(' ')}
              >
                <SmartAsset
                  kind="sprite"
                  assetKey={ally.id}
                  compactCard
                  objectTopCenter
                  className="battle-unit-avatar h-16 w-16 shrink-0 rounded-sm border border-[#D4AF37]/45 bg-[radial-gradient(circle_at_50%_30%,rgba(168,132,46,0.32)_0%,#1D0B11_80%)]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-sm font-bold text-[#FFF4DC]">{ally.name}</span>
                      {ally.guarding && (
                        <span className="rounded-sm bg-[#2B4E75] px-1.5 py-0.5 text-[10px] text-[#DBEAFE]">
                          铁壁嘲讽
                        </span>
                      )}
                      {ally.atkMod > 0 && (
                        <span className="rounded-sm bg-[#7A1D2B] px-1.5 py-0.5 text-[10px] text-[#FDE68A]">
                          攻+{Math.round(ally.atkMod * 100)}%
                        </span>
                      )}
                    </div>
                    <span className="font-num text-xs font-bold text-[#F5ECE0]">
                      {ally.hp} / {ally.maxHp}
                    </span>
                  </div>

                  {/* HP Bar */}
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#2B1216]">
                    <div
                      className="h-full bg-gradient-to-r from-[#A61B2E] to-[#E04F5F] transition-all duration-300"
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>

                  {/* Individual TP Pips (0–5) */}
                  <div className="mt-1.5 flex items-center justify-between">
                    <div className="flex items-center gap-1" aria-label={`${ally.name} TP ${ally.tp}/${ally.maxTp}`}>
                      <span className="font-latin text-[10px] font-bold text-[#D4AF37]">TP</span>
                      {Array.from({ length: ally.maxTp }).map((_, idx) => (
                        <span
                          key={idx}
                          className={[
                            'h-2.5 w-2.5 rotate-45 border',
                            idx < ally.tp
                              ? 'border-[#FFF6D6] bg-[#F5C542] shadow-[0_0_6px_#F5C542]'
                              : 'border-[#6A5130] bg-[#1A0D0E]',
                          ].join(' ')}
                        />
                      ))}
                      <span className="ml-1 font-num text-[10px] text-[#F3D98B]">
                        {ally.tp}/{ally.maxTp}
                      </span>
                    </div>
                    <span className="font-num text-[10px] text-[#B8A692]">SPD {ally.spd}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Center: Compact Live Combat Feed */}
        <div className="col-span-2 flex h-full max-h-[270px] flex-col justify-end">
          <div className="overflow-y-auto rounded-sm border border-[#A8842E]/40 bg-[#120609]/85 p-2 text-[11px] leading-relaxed">
            {battle.logs.slice(-6).map((l) => (
              <div
                key={l.id}
                className={
                  l.tone === 'break'
                    ? 'font-bold text-[#F5DE98]'
                    : l.tone === 'warning'
                    ? 'text-[#FF8A95]'
                    : l.tone === 'enemy'
                    ? 'text-[#FCA5A5]'
                    : l.tone === 'ally'
                    ? 'text-[#D8F3DC]'
                    : 'text-[#CBBBA6]'
                }
              >
                • {l.text}
              </div>
            ))}
          </div>
        </div>

        {/* Right: Enemy Formation */}
        <div className="battle-unit-col col-span-5 flex flex-col gap-2.5">
          {battle.enemies.map((enemy) => {
            const dead = enemy.hp <= 0;
            const selected = selectedEnemyId === enemy.id && !dead;
            const hpPct = Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100));
            const isBossOrElite = enemy.archetype === 'boss' || enemy.archetype === 'elite';

            const charAsset =
              CHARACTER_REGISTRY[enemy.id] ||
              (enemy.id.toLowerCase().startsWith('boss_')
                ? resolveCharacterBySpeakerId(enemy.id, false, enemy.name)
                : null);
            const mobAsset = resolveMobAsset(enemy.id);
            const hasRealEnemyCutout = Boolean(
              (charAsset?.hasRealPortrait && isRealAssetAvailable(charAsset.src)) ||
                (mobAsset && isRealAssetAvailable(mobAsset.src))
            );

            return (
              <button
                key={enemy.id}
                type="button"
                disabled={dead}
                onClick={() => setSelectedEnemyId(enemy.id)}
                className={[
                  'battle-unit-card relative flex w-full items-center gap-3 rounded-sm border p-2.5 text-left transition-all cursor-pointer',
                  dead
                    ? 'battle-defeat-dissolve border-[#3A1E22]/40 bg-[#100608]/55 cursor-default'
                    : selected
                    ? 'border-[#F3D98B] bg-gradient-to-l from-[#320C15]/95 to-[#18080C]/95 shadow-[0_0_24px_rgba(200,35,51,0.45)]'
                    : 'border-[#A8842E]/55 bg-[#17080B]/90 hover:border-[#D4AF37]',
                  lungeActorId === enemy.id
                    ? 'battle-enemy-lunge'
                    : hitUnitId === enemy.id
                    ? 'battle-hit-right'
                    : !dead
                    ? 'battle-breathe'
                    : '',
                ].join(' ')}
              >
                {/* Floating Damage Popup */}
                {damageFloat && damageFloat.unitId === enemy.id && (
                  <div className="battle-damage-pop pointer-events-none absolute -top-2 left-1/2 z-30 font-num text-2xl font-black text-[#FFF3C4] drop-shadow-[0_2px_8px_#C82333]">
                    -{damageFloat.val}
                  </div>
                )}

                <SmartAsset
                  kind={charAsset ? 'sprite' : 'mob'}
                  assetKey={enemy.id}
                  alt={enemy.name}
                  compactCard={!hasRealEnemyCutout}
                  objectTopCenter
                  className={
                    hasRealEnemyCutout
                      ? isBossOrElite
                        ? 'battle-enemy-avatar h-28 w-28 shrink-0 rounded-sm bg-[radial-gradient(circle_at_50%_54%,rgba(205,45,72,0.44)_0%,rgba(82,18,32,0.22)_58%,transparent_80%)]'
                        : 'battle-enemy-avatar h-24 w-24 shrink-0 rounded-sm bg-[radial-gradient(circle_at_50%_54%,rgba(205,45,72,0.44)_0%,rgba(82,18,32,0.22)_58%,transparent_80%)]'
                      : isBossOrElite
                      ? 'battle-unit-avatar h-16 w-16 shrink-0'
                      : 'battle-unit-avatar h-14 w-14 shrink-0'
                  }
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="truncate font-display text-sm font-bold text-[#FFF4DC]">
                      {metaState.ng_plus_active && ngSnowFlash && enemy.ngPlusGlitchTitle
                        ? enemy.ngPlusGlitchTitle
                        : enemy.name}
                    </div>
                    <span className="shrink-0 font-num text-xs font-bold text-[#FCA5A5]">
                      {enemy.hp}/{enemy.maxHp}
                    </span>
                  </div>

                  {/* Enemy HP Bar */}
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#2B1216]">
                    <div
                      className="h-full bg-gradient-to-r from-[#881337] to-[#E11D48] transition-all duration-300"
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>

                  {/* Shields + Weaknesses + Red-Light Charge Warning */}
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      {enemy.broken ? (
                        <span className="rounded-sm border border-[#F3D98B] bg-[#8E182B] px-1.5 py-0.5 font-latin text-[10px] font-bold text-[#FFF4CC]">
                          BREAK 1.65×
                        </span>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-[#D4AF37]">盾</span>
                          {Array.from({ length: enemy.maxShield }).map((_, i) => (
                            <span
                              key={i}
                              className={`h-2.5 w-2.5 rotate-45 border ${
                                i < enemy.shield
                                  ? 'border-[#FFF2C2] bg-[#D4AF37]'
                                  : 'border-[#574226] bg-transparent'
                              }`}
                            />
                          ))}
                        </div>
                      )}

                      {/* Weakness Icons */}
                      <div className="ml-1 flex items-center gap-0.5">
                        <span className="text-[10px] text-[#B8A692]">弱:</span>
                        {enemy.weaknesses.map((w) => (
                          <BreakAttrIcon key={w} attr={w} className="h-3.5 w-3.5" />
                        ))}
                      </div>
                    </div>

                    {enemy.isCharging && enemy.chargeSkill && (
                      <span className="flex items-center gap-1 rounded-sm border border-[#FF6B7A] bg-[#7A0E1D] px-1.5 py-0.5 text-[10px] font-bold text-[#FFE4E6] animate-pulse">
                        <ShieldAlert className="h-3 w-3" />
                        <span>红灯蓄力：{enemy.chargeSkill.name}</span>
                      </span>
                    )}
                    {enemy.bountyMarked && (
                      <span className="rounded-sm bg-[#8A6518] px-1.5 py-0.5 text-[10px] text-[#FFF4CC]">
                        悬赏易伤+25%
                      </span>
                    )}
                    {enemy.onDeathTrigger === 'barrel_chain_break_1' && !dead && (
                      <span className="rounded-sm bg-[#7C2D12] px-1.5 py-0.5 text-[10px] text-[#FED7AA]">
                        火药桶殉爆
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* BOTTOM BAROQUE COMMAND DOCK */}
      <div className="battle-compact-dock relative z-30 shrink-0 border-t border-[#D4AF37]/45 bg-[#130609]/96 px-4 py-3">
        <div className="grid grid-cols-12 gap-2 md:gap-3">
          {/* Active Hero Skills (A/B Module) */}
          <div className="col-span-7">
            <div className="mb-1.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-display text-xs font-bold text-[#F5DE98]">
                  {activeAlly ? `${activeAlly.name} 的回合` : '敌方行动中……'}
                </span>
                {activeAlly && (
                  <span className="rounded-sm border border-[#A8842E]/50 bg-[#230B11] px-2 py-0.5 text-[10px] text-[#D8C7B2]">
                    {FRONTLINE_HEROES[activeAlly.id]?.moduleLabels[runState.skillModules[activeAlly.id] || 'A']}
                  </span>
                )}
              </div>

              {/* Bag Toggle (3 items max per battle) */}
              <button
                type="button"
                disabled={battle.phase !== 'player_turn'}
                onClick={() => setShowBag((v) => !v)}
                className="baroque-interactive flex items-center gap-1.5 rounded-sm border border-[#A8842E]/80 bg-[#230B11] px-2.5 py-1 text-xs text-[#F5DE98] disabled:opacity-40 cursor-pointer"
              >
                <Backpack className="h-3.5 w-3.5" />
                <span>
                  行囊道具 ({battle.itemsUsedCount}/{battle.maxItemsPerBattle})
                </span>
              </button>
            </div>

            <div className="grid grid-cols-3 items-stretch gap-2">
              {activeSkills.map((skill, idx) => {
                const canUse = Boolean(activeAlly && battle.phase === 'player_turn' && activeAlly.tp >= skill.tpCost);
                const tooltipAlignClass =
                  idx === 0
                    ? 'left-0'
                    : idx === activeSkills.length - 1
                    ? 'right-0'
                    : 'left-1/2 -translate-x-1/2';
                const caretAlignClass =
                  idx === 0
                    ? 'left-8'
                    : idx === activeSkills.length - 1
                    ? 'right-8'
                    : 'left-1/2 -translate-x-1/2';

                return (
                  <div
                    key={skill.id}
                    className="group relative flex h-full"
                    data-testid={`skill-card-wrap-${skill.id}`}
                  >
                    {/* Hover Tooltip floating directly above card (works even when skill is disabled/insufficient TP) */}
                    <div
                      role="tooltip"
                      data-testid={`skill-tooltip-${skill.id}`}
                      className={`pointer-events-none invisible absolute bottom-full z-50 mb-2.5 w-72 rounded-sm border border-[#D4AF37]/95 bg-[#19060B]/98 p-3 opacity-0 shadow-[0_14px_34px_rgba(0,0,0,0.92)] transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 ${tooltipAlignClass}`}
                    >
                      <div className="flex items-start justify-between gap-2 border-b border-[#D4AF37]/30 pb-2">
                        <div className="flex items-start gap-1.5">
                          <BreakAttrIcon attr={skill.attr} className="mt-0.5 h-4 w-4 shrink-0" />
                          <span className="font-display text-sm font-bold leading-snug text-[#FFF4DC] whitespace-normal break-words">
                            {skill.name}
                          </span>
                        </div>
                        <span className="shrink-0 rounded-sm border border-[#D4AF37]/50 bg-[#3B0D18] px-1.5 py-0.5 font-num text-[11px] font-bold text-[#F5DE98]">
                          {skill.tpCost === 0 ? '+1 TP' : `${skill.tpCost} TP`}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded-sm border border-[#A8842E]/60 bg-[#260B12] px-1.5 py-0.5 text-[#F3D98B]">
                          属性：{BREAK_ATTR_LABEL[skill.attr]}
                        </span>
                        <span className="rounded-sm border border-[#C82333]/65 bg-[#330A13] px-1.5 py-0.5 text-[#FFD5DB]">
                          {skill.shieldBreak > 0 ? `削盾 ${skill.shieldBreak} 格` : '战术/无削盾'}
                        </span>
                        <span className="rounded-sm border border-[#A8842E]/40 bg-[#1F0B10] px-1.5 py-0.5 text-[#D8C7B2]">
                          {SKILL_TARGET_LABEL[skill.target]}
                        </span>
                        {skill.isUltimate && (
                          <span className="rounded-sm border border-[#F3D98B]/80 bg-[#7A1226] px-1.5 py-0.5 font-bold text-[#FFF4CC]">
                            奥义
                          </span>
                        )}
                      </div>
                      <p className="mt-2 font-story text-xs leading-relaxed text-[#F5ECE0] whitespace-normal break-words">
                        {skill.desc}
                      </p>
                      <span
                        aria-hidden="true"
                        className={`absolute -bottom-1.5 h-3 w-3 rotate-45 border-r border-b border-[#D4AF37]/95 bg-[#19060B] ${caretAlignClass}`}
                      />
                    </div>

                    <button
                      type="button"
                      disabled={!canUse}
                      onClick={() => handleUseSkill(skill)}
                      data-testid={`skill-card-${skill.id}`}
                      className={[
                        'battle-action-card baroque-interactive flex h-auto w-full flex-col justify-between rounded-sm border p-2.5 text-left cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
                        skill.isUltimate
                          ? 'border-[#F3D98B] bg-gradient-to-br from-[#520D1B] to-[#23080E]'
                          : 'border-[#A8842E]/70 bg-[#1B090E]',
                      ].join(' ')}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="flex items-start gap-1.5 min-w-0">
                          <BreakAttrIcon attr={skill.attr} className="mt-0.5 h-4 w-4 shrink-0" />
                          <span className="battle-card-title font-display text-xs leading-snug font-bold text-[#FFF4DC] whitespace-normal break-words">
                            {skill.name}
                          </span>
                        </div>
                        <span className="shrink-0 rounded-sm bg-[#2D1016] px-1.5 py-0.5 font-num text-[10px] font-bold text-[#F5DE98]">
                          {skill.tpCost === 0 ? '+1 TP' : `${skill.tpCost} TP`}
                        </span>
                      </div>
                      <p className="battle-skill-desc mt-1.5 text-xs leading-relaxed text-[#D8C7B2] whitespace-normal break-words">
                        {skill.desc}
                      </p>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Max 3 Independent CD Support Cards (1 Activation Per Round) */}
          <div className="col-span-5">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 text-xs font-bold text-[#D4AF37]">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                <span>后排支援卡（上限 3 槽 · 每回合限 1 张）</span>
              </div>
              {battle.supportUsedThisTurn && (
                <span
                  data-testid="support-turn-locked-badge"
                  className="rounded-sm border border-[#A8842E]/70 bg-[#2C1016] px-1.5 py-0.5 text-[10px] font-bold text-[#F5B8C0]"
                >
                  本回合已发动 · 下回合解锁
                </span>
              )}
            </div>
            {battle.supportCards.length === 0 ? (
              <div className="flex min-h-[82px] items-center justify-center rounded-sm border border-[#A8842E]/30 bg-[#14070A]/70 px-3 py-4 text-xs text-[#9E8E7E]">
                {battle.encounter.supportLocked ? '本场教学战暂未启用后排支援位' : '当前未编入后排支援同伴'}
              </div>
            ) : (
              <div className="grid grid-cols-1 items-stretch gap-2 sm:grid-cols-3">
                {battle.supportCards.slice(0, 3).map((slot, idx) => {
                  const def = SUPPORT_CARD_CATALOG[slot.cardId];
                  if (!def) return null;
                  const ready =
                    slot.remainingCd === 0 &&
                    battle.phase === 'player_turn' &&
                    !battle.supportUsedThisTurn;
                  const tooltipAlignClass =
                    idx === 2 ? 'right-0' : idx === 1 ? 'left-1/2 -translate-x-1/2' : 'left-0';
                  const caretAlignClass =
                    idx === 2 ? 'right-8' : idx === 1 ? 'left-1/2 -translate-x-1/2' : 'left-8';

                  return (
                    <div
                      key={slot.cardId}
                      className="group relative flex h-full"
                      data-testid={`support-card-wrap-${slot.cardId}`}
                    >
                      {/* Hover Tooltip floating directly above support card */}
                      <div
                        role="tooltip"
                        data-testid={`support-tooltip-${slot.cardId}`}
                        className={`pointer-events-none invisible absolute bottom-full z-50 mb-2.5 w-72 rounded-sm border border-[#D4AF37]/95 bg-[#19060B]/98 p-3 opacity-0 shadow-[0_14px_34px_rgba(0,0,0,0.92)] transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 ${tooltipAlignClass}`}
                      >
                        <div className="flex items-start justify-between gap-2 border-b border-[#D4AF37]/30 pb-2">
                          <div className="flex items-start gap-1.5">
                            <BreakAttrIcon attr={def.attr} className="mt-0.5 h-4 w-4 shrink-0" />
                            <span className="font-display text-sm font-bold leading-snug text-[#FFF3D1] whitespace-normal break-words">
                              {def.name}
                            </span>
                          </div>
                          <span className="shrink-0 rounded-sm border border-[#D4AF37]/50 bg-[#3B0D18] px-1.5 py-0.5 font-num text-[11px] font-bold text-[#F5DE98]">
                            {slot.remainingCd > 0
                              ? `CD ${slot.remainingCd}T`
                              : battle.supportUsedThisTurn
                              ? '本回合已锁定'
                              : `就绪 (${def.cdTurns}T)`}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="rounded-sm border border-[#A8842E]/60 bg-[#260B12] px-1.5 py-0.5 text-[#F3D98B]">
                            属性：{BREAK_ATTR_LABEL[def.attr]}
                          </span>
                          <span className="rounded-sm border border-[#D4AF37]/50 bg-[#2A1410] px-1.5 py-0.5 text-[#F8E3A3]">
                            独立 CD · 每回合限 1 张
                          </span>
                        </div>
                        <p className="mt-2 font-story text-xs leading-relaxed text-[#F5ECE0] whitespace-normal break-words">
                          {def.desc}
                        </p>
                        {def.cutinQuote && (
                          <p className="mt-1.5 border-t border-[#D4AF37]/20 pt-1.5 font-story text-[11px] italic text-[#D4AF37]/90 whitespace-normal break-words">
                            {def.cutinQuote}
                          </p>
                        )}
                        <span
                          aria-hidden="true"
                          className={`absolute -bottom-1.5 h-3 w-3 rotate-45 border-r border-b border-[#D4AF37]/95 bg-[#19060B] ${caretAlignClass}`}
                        />
                      </div>

                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => handleUseSupport(slot.cardId)}
                        data-testid={`support-card-${slot.cardId}`}
                        className={[
                          'battle-action-card baroque-interactive flex h-auto w-full flex-col justify-between rounded-sm border p-2.5 text-left cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
                          ready
                            ? 'border-[#D4AF37]/85 bg-gradient-to-br from-[#2B0D16] to-[#17070B]'
                            : 'border-[#5C4532]/50 bg-[#14070A]',
                        ].join(' ')}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <span className="battle-card-title font-display text-xs leading-snug font-bold text-[#FFF3D1] whitespace-normal break-words">
                            {def.name}
                          </span>
                          <span className="shrink-0 font-num text-[10px] font-bold text-[#F3D98B]">
                            {slot.remainingCd > 0
                              ? `CD ${slot.remainingCd}`
                              : battle.supportUsedThisTurn
                              ? '已用'
                              : `就绪(${def.cdTurns}T)`}
                          </span>
                        </div>
                        <p className="battle-skill-desc mt-1.5 text-xs leading-relaxed text-[#D8C7B2] whitespace-normal break-words">
                          {def.desc}
                        </p>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Bag Consumables Popover */}
        {showBag && (
          <div className="absolute right-4 bottom-full z-40 mb-2 w-full max-w-md">
            <BaroqueFrame className="p-3.5">
              <div className="flex items-center justify-between border-b border-[#D4AF37]/30 pb-2">
                <span className="font-display text-xs font-bold text-[#F5DE98]">
                  选择战斗道具（本战剩余次数：{battle.maxItemsPerBattle - battle.itemsUsedCount}）
                </span>
                <button
                  type="button"
                  onClick={() => setShowBag(false)}
                  className="text-xs text-[#CBBBA6] hover:text-white cursor-pointer"
                >
                  关闭
                </button>
              </div>
              <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto">
                {availableConsumables.length === 0 ? (
                  <p className="py-3 text-center text-xs text-[#9E8E7E]">行囊中暂无可用战斗道具。</p>
                ) : (
                  availableConsumables.map((item) => {
                    const qty =
                      (battle.battleInventorySnapshot[item.id] || 0) -
                      (battle.itemsConsumedThisBattle[item.id] || 0);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={battle.itemsUsedCount >= battle.maxItemsPerBattle}
                        onClick={() => handleUseItem(item.id)}
                        className="baroque-interactive flex w-full items-center justify-between gap-2 rounded-sm border border-[#A8842E]/50 bg-[#1B090E] px-2.5 py-2 text-left disabled:opacity-45 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <ItemSvgIcon iconKey={item.iconKey} className="h-4 w-4 shrink-0" />
                          <div className="min-w-0">
                            <div className="truncate font-display text-xs font-bold text-[#FFF4DC]">
                              {item.name} ×{qty}
                            </div>
                            <div className="truncate text-[10px] text-[#CBBBA6]">{item.desc}</div>
                          </div>
                        </div>
                        <span className="shrink-0 text-[10px] font-bold text-[#F3D98B]">使用</span>
                      </button>
                    );
                  })
                )}
              </div>
            </BaroqueFrame>
          </div>
        )}
      </div>

      {/* VICTORY MODAL */}
      {battle.phase === 'victory' && battle.result && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/78 p-6">
          <BaroqueFrame crimsonHighlight className="w-full max-w-lg p-6 text-center">
            <div className="font-latin text-xs tracking-[0.34em] text-[#F3D98B]">VICTORY</div>
            <h3 className="mt-1 font-display text-2xl font-bold tracking-[0.18em] text-[#FFF4DC]">
              战局凯旋
            </h3>
            <div className="mx-auto my-3 h-[1px] w-44 bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent" />

            <div className="grid grid-cols-2 gap-3 text-left">
              <div className="rounded-sm border border-[#A8842E]/60 bg-[#18070B] p-3">
                <div className="text-[11px] text-[#CBBBA6]">全队共享经验池（后排 100%）</div>
                <div className="mt-1 font-num text-xl font-bold text-[#F5DE98]">
                  +{battle.result.expGained} EXP
                </div>
                {battle.result.leveledUpTo > battle.result.leveledUpFrom && (
                  <div className="mt-0.5 text-xs font-bold text-[#7DE0AE]">
                    LEVEL UP! Lv.{battle.result.leveledUpFrom} → Lv.{battle.result.leveledUpTo}
                  </div>
                )}
              </div>
              <div className="rounded-sm border border-[#A8842E]/60 bg-[#18070B] p-3">
                <div className="text-[11px] text-[#CBBBA6]">缴获银币</div>
                <div className="mt-1 flex items-center gap-1.5 font-num text-xl font-bold text-[#F5DE98]">
                  <SilverCoinIcon className="h-5 w-5" />
                  <span>+{battle.result.totalSilver} S</span>
                </div>
                {battle.result.felisBonusSilver > 0 && (
                  <div className="mt-0.5 text-[11px] text-[#F3D98B]">
                    含菲莉丝翻倍上限加成 +{battle.result.felisBonusSilver} S
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const snapshot: BattleAllySnapshot = {
                  hp: Object.fromEntries(battle.allies.map((a) => [a.id, Math.max(1, a.hp)])),
                  tp: Object.fromEntries(battle.allies.map((a) => [a.id, a.tp])),
                };
                onBattleVictory(battle.result!, battle.itemsConsumedThisBattle, snapshot);
              }}
              className="baroque-interactive mt-5 rounded-sm border border-[#F3D98B] bg-[#9E1B32] px-8 py-2.5 font-display text-sm font-bold tracking-[0.18em] text-white cursor-pointer"
            >
              {expeditionContext?.victoryButtonLabel || '收剑继续剧情'}
            </button>
          </BaroqueFrame>
        </div>
      )}

      {/* DEFEAT MODAL (ZERO-LOSS RETRY + PRE-BATTLE A/B MODULE SWAP) */}
      {battle.phase === 'defeat' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/84 p-6">
          <BaroqueFrame className="w-full max-w-xl p-6 text-center">
            <div className="font-latin text-xs tracking-[0.34em] text-[#C82333]">DEFEAT</div>
            <h3 className="mt-1 font-display text-2xl font-bold tracking-[0.16em] text-[#FFD8DD]">
              战线失守
            </h3>
            <p className="mt-2 font-story text-xs leading-relaxed text-[#D8C7B2]">
              零损重开保护已生效：本战消耗的道具已全额返还。你可以在下方即时切换前排技能模组，再重新应战。
            </p>

            {/* Quick Pre-Battle A/B Module Swap */}
            <div className="mt-4 space-y-2 text-left">
              {battle.allies.map((ally) => {
                const heroDef = FRONTLINE_HEROES[ally.id];
                if (!heroDef) return null;
                const currentMod = runState.skillModules[ally.id] || 'A';
                return (
                  <div
                    key={ally.id}
                    className="flex items-center justify-between rounded-sm border border-[#A8842E]/50 bg-[#18070B] px-3 py-2"
                  >
                    <span className="font-display text-xs font-bold text-[#FFF4DC]">{heroDef.name}</span>
                    <div className="flex gap-1.5">
                      {(['A', 'B'] as SkillModuleKey[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => onSwapSkillModule(ally.id, m)}
                          className={`rounded-sm border px-2.5 py-1 text-[11px] cursor-pointer ${
                            currentMod === m
                              ? 'border-[#F3D98B] bg-[#8E182B] text-white'
                              : 'border-[#A8842E]/45 bg-[#120608] text-[#CBBBA6]'
                          }`}
                        >
                          {heroDef.moduleLabels[m]}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleRewindRetry}
                className="baroque-interactive flex items-center gap-2 rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] to-[#A61E35] px-7 py-2.5 font-display text-sm font-bold tracking-[0.16em] text-[#FFF6E0] cursor-pointer"
              >
                {isPostCh4 ? <RefreshCw className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
                <span>{isPostCh4 ? '重新挑战本战' : '拨回青铜指针'}</span>
              </button>
            </div>
          </BaroqueFrame>
        </div>
      )}
      {/* PAGINATED 3-STEP COMBAT TUTORIAL OVERLAY CARD */}
      {showTutorial && hasTutorial && (
        <div
          data-testid="battle-tutorial-modal"
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/74 p-6"
        >
          <BaroqueFrame crimsonHighlight className="w-full max-w-lg p-6">
            <div className="flex items-start justify-between gap-3 border-b border-[#D4AF37]/35 pb-3">
              <div>
                <div className="font-latin text-[10px] tracking-[0.3em] text-[#D4AF37]">
                  COMBAT TUTORIAL · STEP {tutorialStepIdx + 1} / {tutorialSteps.length}
                </div>
                <h3 className="mt-1 font-display text-lg font-bold tracking-[0.12em] text-[#FFF4DC]">
                  {tutorialSteps[tutorialStepIdx]?.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTutorial(false)}
                aria-label="关闭战斗教学"
                className="rounded-sm border border-[#A8842E]/60 p-1 text-[#D8C7B2] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 min-h-[84px] font-story text-sm leading-relaxed text-[#F5ECE0] md:text-[15px]">
              {tutorialSteps[tutorialStepIdx]?.text}
            </p>

            {/* Step Indicator + Navigation Buttons */}
            <div className="mt-5 flex items-center justify-between border-t border-[#D4AF37]/25 pt-4">
              <div className="flex items-center gap-1.5">
                {tutorialSteps.map((s, idx) => (
                  <button
                    key={s.step}
                    type="button"
                    aria-label={`教学第 ${idx + 1} 步`}
                    onClick={() => setTutorialStepIdx(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === tutorialStepIdx ? 'w-6 bg-[#F3D98B]' : 'w-2 bg-[#6E4F26] hover:bg-[#A8842E]'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={tutorialStepIdx === 0}
                  onClick={() => setTutorialStepIdx((i) => Math.max(0, i - 1))}
                  className="flex items-center gap-1 rounded-sm border border-[#A8842E]/70 bg-[#1B090E] px-3 py-1.5 text-xs text-[#E5D3BC] hover:text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>上一步</span>
                </button>
                {tutorialStepIdx < tutorialSteps.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setTutorialStepIdx((i) => Math.min(tutorialSteps.length - 1, i + 1))}
                    className="baroque-interactive flex items-center gap-1 rounded-sm border border-[#F3D98B] bg-[#8E182B] px-4 py-1.5 font-display text-xs font-bold tracking-[0.12em] text-[#FFF7E2] cursor-pointer"
                  >
                    <span>下一步</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowTutorial(false)}
                    className="baroque-interactive rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#8E182B] to-[#B4233C] px-5 py-1.5 font-display text-xs font-bold tracking-[0.14em] text-[#FFF7E2] cursor-pointer"
                  >
                    开始战斗
                  </button>
                )}
              </div>
            </div>
          </BaroqueFrame>
        </div>
      )}
    </div>
  );
};
