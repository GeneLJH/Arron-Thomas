import React, { useEffect, useMemo, useState } from 'react';
import {
  Flame,
  Shield,
  Sparkles,
  Swords,
  Users,
  CheckCircle2,
  ChevronRight,
  FastForward,
  HeartPulse,
  Trophy,
  Home,
} from 'lucide-react';
import {
  DEFAULT_CAMP_BUFF_OPTIONS,
  getExpeditionStagePlan,
} from '../engine/expeditionCompiler';
import { FRONTLINE_HEROES, SUPPORT_CARD_CATALOG } from '../data/gameCatalog';
import { resolveBgAsset } from '../config/assetRegistry';
import { SmartAsset } from './SmartAsset';
import { ParticleCanvas } from './ParticleCanvas';
import { BaroqueFrame } from './BaroqueFrame';
import { SilverCoinIcon } from './SvgIcons';
import { TopAudioControl } from './TopAudioControl';
import { BattleStage, type BattleAllySnapshot } from './BattleStage';
import { audioManager } from '../utils/AudioManager';
import type {
  BattleResultSummary,
  CampBuffOption,
  ExpeditionDef,
  MetaState,
  PermanentPartyGrowth,
  RunState,
  SkillModuleKey,
} from '../types/game';

interface ExpeditionStageProps {
  expedition: ExpeditionDef;
  runState: RunState;
  metaState: MetaState;
  onStageProgress: (
    result: BattleResultSummary,
    consumedItems: Record<string, number>,
    midBossGrowth?: PermanentPartyGrowth
  ) => void;
  onCompleteExpedition: (expedition: ExpeditionDef, felisActive: boolean) => void;
  onOpenDossier: () => void;
  onSwapSkillModule: (heroId: string, mod: SkillModuleKey) => void;
  onRewindDefeatRetry: () => void;
  onReturnTitle: () => void;
}

type ExpeditionPhase = 'briefing' | 'fighting' | 'camp_rest' | 'summary';

function formatGrowthLine(g?: PermanentPartyGrowth): string[] {
  if (!g) return [];
  const tags: string[] = [];
  if (g.hp) tags.push(`生命 +${g.hp}`);
  if (g.atk) tags.push(`攻击 +${g.atk}`);
  if (g.def) tags.push(`防御 +${g.def}`);
  if (g.spd) tags.push(`速度 +${g.spd}`);
  if (g.mdefPct) tags.push(`抗魔 +${g.mdefPct}%`);
  if (g.breakEfficiencyPct) tags.push(`破盾效率 +${g.breakEfficiencyPct}%`);
  return tags;
}

const STAGE_TYPE_LABEL: Record<string, string> = {
  normal: '常规推进',
  elite: '精英强敌',
  elite_dual_wave: '精英双波',
  mid_boss: '中 BOSS',
  final_boss: '关底 BOSS',
};

export const ExpeditionStage: React.FC<ExpeditionStageProps> = ({
  expedition,
  runState,
  metaState,
  onStageProgress,
  onCompleteExpedition,
  onOpenDossier,
  onSwapSkillModule,
  onRewindDefeatRetry,
  onReturnTitle,
}) => {
  const canUseEliteSkip =
    expedition.ngPlusEliteSkipStages.length > 0 &&
    (metaState.cleared_dungeons || []).includes(expedition.expeditionId);

  const [phase, setPhase] = useState<ExpeditionPhase>('briefing');
  const [eliteSkipEnabled, setEliteSkipEnabled] = useState<boolean>(false);
  const [activePlanIdx, setActivePlanIdx] = useState<number>(0);
  const [activeCampBuffs, setActiveCampBuffs] = useState<string[]>([]);
  const [pendingCampOptions, setPendingCampOptions] = useState<CampBuffOption[]>(DEFAULT_CAMP_BUFF_OPTIONS);
  const [pendingMidBossGrowth, setPendingMidBossGrowth] = useState<PermanentPartyGrowth | undefined>(undefined);
  const [carryOverHp, setCarryOverHp] = useState<Record<string, number> | undefined>(undefined);
  const [carryOverTp, setCarryOverTp] = useState<Record<string, number> | undefined>(undefined);

  const stagePlan = useMemo(
    () => getExpeditionStagePlan(expedition, canUseEliteSkip && eliteSkipEnabled),
    [expedition, canUseEliteSkip, eliteSkipEnabled]
  );

  const currentStage = stagePlan[activePlanIdx] || stagePlan[0];
  const bgAsset = resolveBgAsset(expedition.bg);
  const activeSupports = runState.party.support.slice(0, 3);
  const felisActive = activeSupports.includes('felis');
  const expectedFelisBonus = felisActive
    ? Math.min(expedition.rewards.funds, expedition.rewards.felisSilverBonusCap)
    : 0;

  useEffect(() => {
    if (phase !== 'fighting') {
      void audioManager.playBgm(expedition.bgm || 'BGM-04');
    }
  }, [phase, expedition.expeditionId, expedition.bgm]);

  const handleStartExpedition = () => {
    setActivePlanIdx(0);
    setActiveCampBuffs([]);
    setCarryOverHp(undefined);
    setCarryOverTp(undefined);
    setPhase('fighting');
  };

  const handleStageVictory = (
    result: BattleResultSummary,
    consumedItems: Record<string, number>,
    allySnapshot?: BattleAllySnapshot
  ) => {
    const midGrowth =
      currentStage.stageType === 'mid_boss' ? currentStage.midBossReward?.permanentPartyGrowth : undefined;
    onStageProgress(result, consumedItems, midGrowth);

    const isLastStage = activePlanIdx + 1 >= stagePlan.length;
    if (isLastStage) {
      setPhase('summary');
      return;
    }

    if (currentStage.stageType === 'mid_boss') {
      // Trigger Battlefield Camp Rest: free full HP/TP recovery + pick 1 of 3 temporary buffs
      setCarryOverHp(undefined);
      setCarryOverTp(undefined);
      setPendingMidBossGrowth(midGrowth);
      const opts = currentStage.midBossReward?.campBuffOptions;
      setPendingCampOptions(opts && opts.length > 0 ? opts : DEFAULT_CAMP_BUFF_OPTIONS);
      setPhase('camp_rest');
      return;
    }

    // Carry over party HP/TP between normal/elite stages
    if (allySnapshot) {
      setCarryOverHp(allySnapshot.hp);
      setCarryOverTp(allySnapshot.tp);
    }
    setActivePlanIdx((idx) => idx + 1);
  };

  const handleSelectCampBuff = (buffId: string) => {
    setActiveCampBuffs((prev) => [...new Set([...prev, buffId])]);
    setActivePlanIdx((idx) => idx + 1);
    setPhase('fighting');
  };

  // Phase 2: Active Multi-Stage Battle
  if (phase === 'fighting' && currentStage) {
    const isLast = activePlanIdx + 1 >= stagePlan.length;
    const victoryLabel = isLast
      ? '凯旋清剿 · 结算远征战功'
      : currentStage.stageType === 'mid_boss'
      ? '击破中 BOSS · 进入战地营地休整'
      : `推进至下一关（${activePlanIdx + 2}/${stagePlan.length}）`;

    return (
      <BattleStage
        key={`${expedition.expeditionId}_${currentStage.battleId}_${activePlanIdx}`}
        battleId={currentStage.battleId}
        runState={runState}
        metaState={metaState}
        expeditionContext={{
          expeditionTitle: expedition.title,
          stageNumber: activePlanIdx + 1,
          totalStagesInRun: stagePlan.length,
          stageName: currentStage.name,
          campBuffs: activeCampBuffs,
          carryOverHp,
          carryOverTp,
          victoryButtonLabel: victoryLabel,
        }}
        onBattleVictory={handleStageVictory}
        onSwapSkillModule={onSwapSkillModule}
        onRewindDefeatRetry={onRewindDefeatRetry}
      />
    );
  }

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0A0406] text-[#F5ECE0]"
      data-testid="expedition-stage"
      data-expedition-id={expedition.expeditionId}
      data-expedition-phase={phase}
    >
      <SmartAsset kind="bg" assetKey={expedition.bg} className="absolute inset-0 h-full w-full opacity-55" />
      <ParticleCanvas preset={bgAsset.particlePreset} />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0C0406]/85 via-[#0B0406]/60 to-[#090305]/95" />

      {/* Top Perimeter Strip */}
      <div className="relative z-20 flex shrink-0 items-center justify-between border-b border-[#D4AF37]/35 bg-[#14060A]/90 px-3 py-1.5 lg:px-6 lg:py-3">
        <div className="flex min-w-0 items-center gap-2 lg:gap-3">
          <span className="shrink-0 rounded-sm border border-[#C82333]/80 bg-[#3B0913] px-2 py-0.5 font-latin text-[10px] font-bold tracking-[0.22em] text-[#FFD8DD]">
            EXPEDITION 0{expedition.order}
          </span>
          <div className="min-w-0">
            <div className="truncate font-display text-xs font-bold tracking-[0.14em] text-[#FFF4DC] lg:text-sm">
              {expedition.title}
            </div>
            <div className="truncate text-[10px] text-[#CBBBA6] lg:text-[11px]">
              {expedition.date} · 讨伐类别：{expedition.category} · 推荐等级 Lv.{expedition.recommendedLv}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {phase === 'briefing' && (
            <button
              type="button"
              onClick={onOpenDossier}
              className="baroque-interactive flex items-center gap-1.5 rounded-sm border border-[#A8842E]/75 bg-[#1B090E] px-2.5 py-1 font-display text-[11px] font-bold text-[#F5DE98] lg:px-3 lg:py-1.5 lg:text-xs cursor-pointer"
            >
              <Users className="h-3.5 w-3.5" />
              <span>编队与支援卡（3+3）</span>
            </button>
          )}
          <TopAudioControl compact />
          <button
            type="button"
            onClick={onReturnTitle}
            aria-label="返回标题画面"
            className="flex items-center gap-1 rounded-sm border border-[#A8842E]/50 bg-[#15070A] px-2 py-1 text-[11px] text-[#CBBBA6] hover:text-white lg:px-2.5 lg:py-1.5 lg:text-xs cursor-pointer"
          >
            <Home className="h-3.5 w-3.5" />
            <span>标题</span>
          </button>
        </div>
      </div>

      {/* Center Content */}
      <div className="relative z-20 flex min-h-0 flex-1 items-start justify-center overflow-y-auto px-3 py-2 lg:px-6 lg:py-4">
        {/* PHASE 1: PRE-EXPEDITION BRIEFING */}
        {phase === 'briefing' && (
          <BaroqueFrame crimsonHighlight className="my-auto w-full max-w-5xl p-3 lg:p-6">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12 lg:gap-6">
              {/* Left 7 cols: Briefing + Stage Roadmap */}
              <div className="md:col-span-7">
                <div className="font-latin text-[9px] tracking-[0.26em] text-[#D4AF37] lg:text-[10px] lg:tracking-[0.3em]">
                  ROYAL COMMISSION · MULTI-STAGE EXPEDITION
                </div>
                <h2 className="mt-0.5 font-display text-lg font-bold tracking-[0.14em] text-[#FFF4DC] lg:mt-1 lg:text-2xl">
                  {expedition.title}
                </h2>
                <p className="mt-1 font-story text-[11px] leading-relaxed text-[#E6D6C3] lg:mt-2 lg:text-sm">
                  {expedition.summary}
                </p>

                {/* Stage Roadmap */}
                <div className="mt-2 lg:mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#F3D98B] lg:mb-2 lg:text-xs">
                    <span className="font-display font-bold tracking-wider">
                      远征路线图（本次出击 {stagePlan.length} 关 / 完整 {expedition.totalStages} 关）
                    </span>
                    <span className="hidden text-[11px] text-[#CBBBA6] lg:inline">中 BOSS 击破后自动开放战地营地免费回满</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 lg:gap-1.5" data-testid="expedition-stage-list">
                    {stagePlan.map((st, idx) => {
                      const isFinal = st.stageType === 'final_boss';
                      const isMid = st.stageType === 'mid_boss';
                      const isDual = st.stageType === 'elite_dual_wave';
                      return (
                        <div
                          key={st.battleId}
                          className={[
                            'flex items-center justify-between rounded-sm border px-3 py-2 text-xs',
                            isFinal
                              ? 'border-[#C82333] bg-[#360A13]/90 text-[#FFE4E8]'
                              : isMid
                              ? 'border-[#F3D98B]/80 bg-[#2C160C]/90 text-[#FFF4DC]'
                              : 'border-[#A8842E]/40 bg-[#17080B]/90 text-[#E6D6C3]',
                          ].join(' ')}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-num font-bold text-[#F3D98B]">第 {st.stage} 关</span>
                              <span className="truncate font-display font-semibold">{st.name}</span>
                            </div>
                          </div>
                          <span
                            className={[
                              'ml-2 shrink-0 rounded-sm px-1.5 py-0.5 text-[10px] font-bold',
                              isFinal
                                ? 'bg-[#9E1B32] text-white'
                                : isMid
                                ? 'bg-[#8A5A12] text-[#FFF7D6]'
                                : isDual
                                ? 'bg-[#5B21B6]/70 text-[#EDE9FE]'
                                : 'bg-[#281318] text-[#CBBBA6]',
                            ].join(' ')}
                          >
                            {idx === 0 && !eliteSkipEnabled ? '首战' : STAGE_TYPE_LABEL[st.stageType] || '推进'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right 5 cols: 3+3 Lineup + NG+ Elite Skip + Launch */}
              <div className="flex flex-col justify-between gap-2 lg:gap-4 md:col-span-5">
                <div className="space-y-2 lg:space-y-3">
                  {/* 3+3 Formation Panel */}
                  <div className="rounded-sm border border-[#A8842E]/55 bg-[#16070B]/92 p-2 lg:p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-[11px] font-bold tracking-wider text-[#F5DE98] lg:text-xs">
                        当前 3+3 远征编队（每回合限 1 支援）
                      </span>
                      <button
                        type="button"
                        onClick={onOpenDossier}
                        className="text-[11px] font-bold text-[#F3D98B] underline underline-offset-2 hover:text-white cursor-pointer"
                      >
                        战前更换
                      </button>
                    </div>

                    <div className="mt-1.5 grid grid-cols-3 gap-1 lg:mt-2.5 lg:gap-1.5">
                      {runState.party.frontline.slice(0, 3).map((id) => (
                        <div
                          key={id}
                          className="rounded-sm border border-[#C82333]/50 bg-[#250A10] px-2 py-1.5 text-center"
                        >
                          <div className="text-[10px] text-[#FCA5A5]">前排</div>
                          <div className="font-display text-xs font-bold text-[#FFF4DC]">
                            {FRONTLINE_HEROES[id]?.name || id}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      {activeSupports.map((sid) => (
                        <div
                          key={sid}
                          className="rounded-sm border border-[#D4AF37]/50 bg-[#1D110A] px-2 py-1.5 text-center"
                        >
                          <div className="text-[10px] text-[#F3D98B]">后排支援</div>
                          <div className="truncate font-display text-xs font-bold text-[#FFF4DC]">
                            {SUPPORT_CARD_CATALOG[sid]?.name.split('·')[0] || sid}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* NG+ Elite Skip Toggle (Unlocked once cleared in MetaState) */}
                  {canUseEliteSkip ? (
                    <div
                      data-testid="ng-plus-elite-skip-box"
                      className="rounded-sm border border-[#F3D98B]/75 bg-[#2A0E15]/92 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-display text-xs font-bold text-[#FFF4DC]">
                          <FastForward className="h-4 w-4 text-[#F3D98B]" />
                          <span>精英直通（NG+）</span>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={eliteSkipEnabled}
                          aria-label="切换精英直通模式"
                          onClick={() => setEliteSkipEnabled((v) => !v)}
                          className={[
                            'rounded-sm border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer',
                            eliteSkipEnabled
                              ? 'border-[#F3D98B] bg-[#9E1B32] text-white'
                              : 'border-[#A8842E]/60 bg-[#17080B] text-[#CBBBA6]',
                          ].join(' ')}
                        >
                          {eliteSkipEnabled ? '已开启直通' : '点击开启'}
                        </button>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#E6D6C3]">
                        已检测到历史通关记录：开启后直接跳转至第 {expedition.ngPlusEliteSkipStages.join('、')} 关（仅打中
                        BOSS 与关底 BOSS），通关仍可领取全额永久属性成长与战利品。
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-sm border border-[#A8842E]/35 bg-[#14070A]/85 px-2.5 py-1.5 text-[10px] leading-snug text-[#B8A692] lg:p-3 lg:text-[11px] lg:leading-relaxed">
                      首次远征需完整推进全部 {expedition.totalStages} 关；通关收录后，后续周目将自动解锁【精英直通（NG+）】。
                    </div>
                  )}

                  {/* Clear Rewards Preview */}
                  <div className="rounded-sm border border-[#A8842E]/45 bg-[#15070A]/90 px-2.5 py-1.5 text-[10px] text-[#D8C7B2] lg:p-3 lg:text-[11px]">
                    <div className="font-display font-bold text-[#F3D98B]">通缉清剿预期回报</div>
                    <div className="mt-0.5 flex flex-wrap gap-x-2.5 gap-y-0.5 lg:mt-1 lg:gap-x-3 lg:gap-y-1">
                      <span>隐藏战功 +1</span>
                      <span>军费 +{expedition.rewards.funds} 银币</span>
                      {formatGrowthLine(expedition.rewards.permanentPartyGrowth).map((t) => (
                        <span key={t} className="text-[#9AE6B4]">
                          全队{t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="expedition-launch-btn"
                  onClick={handleStartExpedition}
                  className="baroque-interactive flex w-full items-center justify-center gap-2 rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] via-[#A61E35] to-[#7C1424] px-4 py-2 font-display text-sm font-bold tracking-[0.16em] text-[#FFF7E2] shadow-[0_8px_24px_rgba(158,27,50,0.55)] lg:px-6 lg:py-3.5 lg:text-base lg:tracking-[0.18em] cursor-pointer"
                >
                  <Swords className="h-4 w-4 lg:h-5 lg:w-5" />
                  <span>
                    {canUseEliteSkip && eliteSkipEnabled
                      ? `启动精英直通（共 ${stagePlan.length} 场首领战）`
                      : `整装出击（共 ${stagePlan.length} 关连战）`}
                  </span>
                </button>
              </div>
            </div>
          </BaroqueFrame>
        )}

        {/* PHASE 3: MID-BOSS BATTLEFIELD CAMP REST */}
        {phase === 'camp_rest' && (
          <BaroqueFrame crimsonHighlight className="my-auto w-full max-w-3xl p-4 lg:p-6" data-testid="camp-rest-modal">
            <div className="text-center">
              <div className="inline-flex items-center gap-1.5 rounded-sm border border-[#F3D98B]/60 bg-[#2C160C] px-3 py-1 font-latin text-[11px] tracking-[0.26em] text-[#F5DE98]">
                <Flame className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>BATTLEFIELD CAMP REST</span>
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[0.16em] text-[#FFF4DC]">
                战地营地休整 · 中 BOSS 击破
              </h2>
              <p className="mt-2 font-story text-xs leading-relaxed text-[#E6D6C3]">
                前线暂稳，炭火与热汤让疲惫的战线重焕生机。全队生命值与 TP 已免费恢复至满状态。
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-sm border border-[#4ADE80]/50 bg-[#10291B] px-3 py-1 font-bold text-[#BBF7D0]">
                  <HeartPulse className="h-3.5 w-3.5" />
                  全队 HP / TP 免费回满
                </span>
                {formatGrowthLine(pendingMidBossGrowth).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-sm border border-[#F3D98B]/55 bg-[#26140A] px-3 py-1 font-bold text-[#F5DE98]"
                  >
                    永久成长 · 全队{tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-2.5 text-center font-display text-xs font-bold tracking-[0.16em] text-[#F3D98B]">
                请从以下三项【战地临时增益】中任选一项（持续至本副本关底 BOSS 战结束）：
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {pendingCampOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`camp-buff-${opt.id}`}
                    onClick={() => handleSelectCampBuff(opt.id)}
                    className="baroque-interactive flex flex-col justify-between rounded-sm border border-[#A8842E]/75 bg-[#1B090E]/95 p-4 text-left hover:border-[#F3D98B] cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-display text-base font-bold text-[#FFF4DC]">{opt.name}</span>
                        {opt.id === 'buff_break_plus1' ? (
                          <Shield className="h-4 w-4 text-[#F3D98B]" />
                        ) : opt.id === 'buff_crit_15' ? (
                          <Swords className="h-4 w-4 text-[#FCA5A5]" />
                        ) : (
                          <Sparkles className="h-4 w-4 text-[#86EFAC]" />
                        )}
                      </div>
                      <p className="mt-2 font-story text-xs leading-relaxed text-[#D8C7B2]">{opt.desc}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-end gap-1 font-display text-xs font-bold text-[#F5DE98]">
                      <span>选择此增益并继续前进</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </BaroqueFrame>
        )}

        {/* PHASE 4: FINAL BOSS VICTORY & EXPEDITION CLEAR SUMMARY */}
        {phase === 'summary' && (
          <BaroqueFrame crimsonHighlight className="my-auto w-full max-w-2xl p-4 text-center lg:p-6" data-testid="expedition-summary">
            <div className="inline-flex items-center gap-1.5 font-latin text-xs tracking-[0.32em] text-[#D4AF37]">
              <Trophy className="h-4 w-4" />
              <span>EXPEDITION CLEARED</span>
            </div>
            <h2 className="mt-1.5 font-display text-2xl font-bold tracking-[0.16em] text-[#FFF4DC]">
              {expedition.title} · 远征告捷
            </h2>
            <p className="mt-1.5 text-xs text-[#CBBBA6]">
              隐藏战功 +1（当前累计 {Math.min(4, runState.macro.merits + expedition.rewards.meritsDelta)}/4）· 0 好感 / 0 信任（纯战功与硬实力成长）
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
              <div className="rounded-sm border border-[#A8842E]/55 bg-[#17080B] p-3.5">
                <div className="text-[11px] text-[#CBBBA6]">军费与战利品结算</div>
                <div className="mt-1 flex items-center gap-1.5 font-num text-xl font-bold text-[#F5DE98]">
                  <SilverCoinIcon className="h-5 w-5" />
                  <span>+{expedition.rewards.funds + expectedFelisBonus} 银币</span>
                </div>
                {expectedFelisBonus > 0 && (
                  <div className="mt-0.5 text-[11px] text-[#F3D98B]">
                    含菲莉丝战利品翻倍加成 +{expectedFelisBonus} 银币
                  </div>
                )}
              </div>

              <div className="rounded-sm border border-[#A8842E]/55 bg-[#17080B] p-3.5">
                <div className="text-[11px] text-[#CBBBA6]">全队永久属性成长</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {formatGrowthLine(expedition.rewards.permanentPartyGrowth).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-sm border border-[#4ADE80]/45 bg-[#10291B] px-2 py-0.5 text-xs font-bold text-[#BBF7D0]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {expedition.rewards.skillUpgrades && expedition.rewards.skillUpgrades.length > 0 && (
              <div className="mt-3 space-y-1.5 text-left">
                {expedition.rewards.skillUpgrades.map((up) => (
                  <div
                    key={up}
                    className="flex items-start gap-2 rounded-sm border border-[#D4AF37]/40 bg-[#1B090E] px-3 py-2 text-xs text-[#F5DE98]"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F3D98B]" />
                    <span>{up}</span>
                  </div>
                ))}
              </div>
            )}

            {expedition.rewards.items && expedition.rewards.items.length > 0 && (
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {expedition.rewards.items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-sm border border-[#A8842E]/50 bg-[#180A0E] px-3 py-1.5 text-xs text-[#FFF4DC]"
                  >
                    获得物品：【{item.name}】×{item.qty}
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              data-testid="expedition-finish-btn"
              onClick={() => onCompleteExpedition(expedition, felisActive)}
              className="baroque-interactive mt-5 inline-flex items-center gap-2 rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] to-[#A61E35] px-8 py-3 font-display text-sm font-bold tracking-[0.18em] text-white cursor-pointer"
            >
              <span>结算战功 · 进入换季休整</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </BaroqueFrame>
        )}
      </div>

      {/* Bottom Footer Hint */}
      <div className="relative z-20 hidden shrink-0 items-center justify-between border-t border-[#D4AF37]/20 bg-[#120508]/85 px-6 py-2 text-[11px] text-[#B8A692] lg:flex">
        <span>3+3 战阵规则：前排最多 3 人 · 后排支援上限 3 槽（每回合限 1 次）</span>
        <span>本副本通关后自动收录至跨周目目录</span>
      </div>
    </div>
  );
};
