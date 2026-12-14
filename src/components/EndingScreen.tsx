import React, { useEffect, useState } from 'react';
import { ArrowRight, Home, RotateCcw, Sparkles } from 'lucide-react';
import { SmartAsset } from './SmartAsset';
import { ParticleCanvas } from './ParticleCanvas';
import { BaroqueFrame } from './BaroqueFrame';
import { MiliaSdSprite } from './MiliaSdSprite';
import type { ChapterId, MetaState, RunState, StoryNode } from '../types/game';
import type { AfterstoryTarget } from '../config/storyRegistry';

interface EndingScreenProps {
  node: StoryNode;
  ngPlusActive: boolean;
  metaState?: MetaState;
  runState?: RunState;
  beAfterstoryTarget?: AfterstoryTarget | null;
  onAdvanceChapter: (nextChapter: ChapterId) => void;
  onLaunchAfterstory?: (chapterId: ChapterId, sectionKey?: string) => void;
  onReturnTitle: () => void;
  onRewindToChoice: (targetNodeId: string) => void;
  onEnableVoluntaryNgPlus: () => void;
  onReplayPrologue: () => void;
}

export const EndingScreen: React.FC<EndingScreenProps> = ({
  node,
  ngPlusActive,
  metaState,
  runState,
  beAfterstoryTarget,
  onAdvanceChapter,
  onLaunchAfterstory,
  onReturnTitle,
  onRewindToChoice,
  onEnableVoluntaryNgPlus,
  onReplayPrologue,
}) => {
  const category = node.endingCategory || 'chapter_clear';
  const isEarlyBadEnd = category === 'early_bad_end' || node.endingId === 'BAD_END_00';
  const isMidBranch = category === 'mid_branch';
  const isFinalChapter = category === 'final_chapter';
  const isPrologueClear = node.endingId === 'PROLOGUE_CLEAR';
  const isCh1Clear = node.endingId === 'CHAPTER_01_CLEAR';
  const isCh2Clear = node.endingId === 'CHAPTER_02_CLEAR';
  const isExpeditionClear = node.endingId === 'EXPEDITION_Y2_Y3_CLEAR';

  const [isRewinding, setIsRewinding] = useState<boolean>(isEarlyBadEnd);
  const [voluntaryNgConfirmed, setVoluntaryNgConfirmed] = useState(false);

  // Play 1-second dark-red time-rewind VFX on early Bad End entry before revealing action buttons
  useEffect(() => {
    if (!isEarlyBadEnd) {
      setIsRewinding(false);
      return;
    }
    setIsRewinding(true);
    const timer = window.setTimeout(() => {
      setIsRewinding(false);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [isEarlyBadEnd, node.id]);

  const rewindTarget = node.rewindTargetNodeId || 'p3_four_choice';

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#0A0406] p-6 text-[#F5ECE0]"
      data-testid="ending-screen"
      data-ending-id={node.endingId}
      data-ending-category={category}
    >
      <SmartAsset kind="bg" assetKey={node.bg || 'bg_burning_throne'} className="absolute inset-0 h-full w-full opacity-55" />
      <ParticleCanvas preset={isEarlyBadEnd ? 'THRONE_BURNING' : isCh2Clear || isExpeditionClear ? 'SAFEHOUSE_WARM' : 'TIME_REWIND'} />

      {/* 1-Second Dark-Red Time-Rewind Overlay for Early Bad End */}
      {isEarlyBadEnd && isRewinding && (
        <div
          data-testid="crimson-rewind-vfx"
          className="fx-crimson-rewind-overlay pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_center,rgba(158,27,50,0.48),rgba(20,3,6,0.92)_72%)]"
        >
          <div className="fx-crimson-rewind-scan absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(200,35,51,0.22)_0px,rgba(200,35,51,0.22)_2px,transparent_2px,transparent_8px)]" />
          <svg
            viewBox="0 0 120 120"
            className="fx-crimson-rewind-dial h-36 w-36 drop-shadow-[0_0_24px_rgba(200,35,51,0.85)]"
            aria-hidden="true"
          >
            <circle cx="60" cy="60" r="52" fill="none" stroke="#C82333" strokeWidth="2.5" strokeDasharray="8 5" />
            <circle cx="60" cy="60" r="42" fill="none" stroke="#D4AF37" strokeWidth="1.2" opacity="0.7" />
            <line x1="60" y1="60" x2="60" y2="24" stroke="#F8D7DA" strokeWidth="2.8" strokeLinecap="round" />
            <line x1="60" y1="60" x2="86" y2="60" stroke="#D4AF37" strokeWidth="2" strokeLinecap="round" />
            <circle cx="60" cy="60" r="4.5" fill="#C82333" stroke="#F3D98B" strokeWidth="1.2" />
          </svg>
          <div className="mt-4 font-display text-sm tracking-[0.35em] text-[#F8D7DA]">
            暗红时流倒带中……
          </div>
        </div>
      )}

      <BaroqueFrame crimsonHighlight className="relative z-20 w-full max-w-2xl p-7 text-center">
        <div className="font-latin text-xs tracking-[0.34em] text-[#D4AF37]">
          {isEarlyBadEnd
            ? 'BAD END 00 · EARLY FRACTURE'
            : isMidBranch
            ? 'BRANCH CHRONICLE · SPLIT FATE'
            : isFinalChapter
            ? 'GRAND FINALE · CHRONICLE SEALED'
            : 'CHAPTER COMPLETE'}
        </div>
        <h2 className="mt-2 font-display text-2xl font-bold tracking-[0.16em] text-[#FFF4DC] md:text-3xl">
          {node.title}
        </h2>
        {node.subtitle && (
          <p className="mx-auto mt-3 max-w-xl font-story text-sm leading-relaxed text-[#E6D6C3]">
            {node.subtitle}
          </p>
        )}

        <div className="mx-auto my-4 h-[1px] w-48 bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent" />

        {node.unlocks && node.unlocks.length > 0 && (
          <div className="mx-auto max-w-lg space-y-1.5 text-left">
            {node.unlocks.map((u) => (
              <div
                key={u}
                className="rounded-sm border border-[#A8842E]/45 bg-[#16070A]/90 px-3.5 py-2 font-story text-xs text-[#F5DE98]"
              >
                ✦ {u}
              </div>
            ))}
          </div>
        )}

        {/* Final Chapter Automatic NG+ Unlock Banner */}
        {isFinalChapter && (
          <div className="mx-auto mt-4 max-w-lg rounded-sm border border-[#C82333]/80 bg-[#2C080F]/90 px-4 py-2.5 text-xs text-[#FFD8DD]">
            ✦ 已通关终章结局，正式二周目【NG+ 认知裂隙】已自动解锁。
          </div>
        )}

        {/* Mid-Branch Ending Voluntary NG+ Notice */}
        {isMidBranch && (
          <div
            data-testid="mid-branch-ng-modal"
            className="mx-auto mt-4 max-w-lg rounded-sm border border-[#D4AF37]/50 bg-[#18070B]/92 px-4 py-3 text-left text-xs leading-relaxed text-[#E8D8C3]"
          >
            <div className="font-display font-bold tracking-wider text-[#F5DE98]">
              中期分岔结局已收录
            </div>
            <p className="mt-1">
              {voluntaryNgConfirmed || ngPlusActive
                ? '已自愿开启二周目【NG+ 认知裂隙】，您可返回标题开启新轮回或继续当前旅程。'
                : '本结局不会强制开启二周目。您可以选择回到分岔点继续当前主线，或自愿开启二周目。'}
            </p>
          </div>
        )}

        {/* Seamless Chapter 3 Preview after Expedition Y2-Y3 Clear */}
        {isExpeditionClear && (
          <div className="mx-auto mt-4 max-w-lg rounded-sm border border-[#D4AF37]/55 bg-[#1B090E]/92 px-4 py-2.5 text-xs text-[#F5DE98]">
            ✦ 四座战功远征与四季换季间章已全部收官，王宫偏殿受诏觐见在即——第三章主线现已开放。
          </div>
        )}

        {/* Action Buttons — for Early Bad End, revealed smoothly after 1s crimson rewind completes */}
        {(!isEarlyBadEnd || !isRewinding) && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {isPrologueClear && (
              <button
                type="button"
                onClick={() => onAdvanceChapter('CHAPTER_01')}
                className="baroque-interactive flex items-center gap-2 rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] to-[#A61E35] px-6 py-2.5 font-display text-sm font-bold tracking-[0.14em] text-white cursor-pointer"
              >
                <span>进入第一章：红披风与黑夜集市</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            {isCh1Clear && (
              <button
                type="button"
                onClick={() => onAdvanceChapter('CHAPTER_02')}
                className="baroque-interactive flex items-center gap-2 rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] to-[#A61E35] px-6 py-2.5 font-display text-sm font-bold tracking-[0.14em] text-white cursor-pointer"
              >
                <span>进入第二章：镀金铠甲与饥饿之冬</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            {isCh2Clear && (
              <button
                type="button"
                data-testid="advance-to-expedition-btn"
                onClick={() => onAdvanceChapter('EXPEDITION_Y2_Y3')}
                className="baroque-interactive flex items-center gap-2 rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] to-[#A61E35] px-6 py-2.5 font-display text-sm font-bold tracking-[0.14em] text-white cursor-pointer"
              >
                <span>进入第 2～3 年：四副本战功远征与换季间章</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            {isExpeditionClear && (
              <button
                type="button"
                data-testid="advance-to-ch3-btn"
                onClick={() => onAdvanceChapter('CHAPTER_03')}
                className="baroque-interactive flex items-center gap-2 rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] to-[#A61E35] px-6 py-2.5 font-display text-sm font-bold tracking-[0.14em] text-white cursor-pointer"
              >
                <span>进入第三章：沙漏的裂纹与白衣之毒</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            {isEarlyBadEnd && (
              <button
                type="button"
                onClick={() => onRewindToChoice(rewindTarget)}
                className="baroque-interactive flex items-center gap-2 rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] to-[#9E1B32] px-6 py-2.5 font-display text-sm font-bold tracking-[0.1em] text-white cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>逆时重选（回到雨夜巷口选项前）</span>
              </button>
            )}
            {isMidBranch && (
              <>
                {beAfterstoryTarget && onLaunchAfterstory && (
                  <button
                    type="button"
                    data-testid="continue-be-afterstory-btn"
                    onClick={() =>
                      onLaunchAfterstory(beAfterstoryTarget.chapterId, beAfterstoryTarget.sectionKey)
                    }
                    className="baroque-interactive flex items-center gap-2 rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#6E1020] via-[#9E1B32] to-[#6E1020] px-5 py-2.5 font-display text-sm font-bold tracking-[0.12em] text-[#FFF7E2] shadow-[0_6px_20px_rgba(158,27,50,0.55)] cursor-pointer"
                  >
                    <span>继续阅读：悲剧后日谈</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRewindToChoice(rewindTarget)}
                  className="baroque-interactive flex items-center gap-2 rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] to-[#A61E35] px-5 py-2.5 font-display text-sm font-bold tracking-[0.12em] text-white cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>回到分岔点继续主线</span>
                </button>
                {!voluntaryNgConfirmed && !ngPlusActive && (
                  <button
                    type="button"
                    onClick={() => {
                      onEnableVoluntaryNgPlus();
                      setVoluntaryNgConfirmed(true);
                    }}
                    className="baroque-interactive flex items-center gap-2 rounded-sm border border-[#C82333] bg-[#2D0910] px-5 py-2.5 font-display text-sm font-bold tracking-[0.12em] text-[#FFD8DD] cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>自愿开启二周目</span>
                  </button>
                )}
              </>
            )}
            {isFinalChapter && (
              <button
                type="button"
                onClick={onReplayPrologue}
                className="baroque-interactive flex items-center gap-2 rounded-sm border border-[#F3D98B] bg-[#8E182B] px-6 py-2.5 font-display text-sm font-bold tracking-[0.14em] text-white cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>携认知裂隙开启二周目</span>
              </button>
            )}

            <button
              type="button"
              onClick={onReturnTitle}
              className="baroque-interactive flex items-center gap-1.5 rounded-sm border border-[#A8842E]/75 bg-[#1B090E] px-5 py-2.5 font-display text-sm text-[#F5DE98] cursor-pointer"
            >
              <Home className="h-4 w-4" />
              <span>返回标题画面</span>
            </button>
          </div>
        )}

        {/* Cute Milia SD cheering in corner on non-bad endings */}
        {!isEarlyBadEnd && (
          <div className="pointer-events-none absolute -right-2 -bottom-2 hidden md:block">
            <MiliaSdSprite metaState={metaState} runState={runState} interactive={false} size="sm" />
          </div>
        )}
      </BaroqueFrame>
    </div>
  );
};
