import React, { useEffect } from 'react';
import { RotateCcw, BookOpen, SlidersHorizontal, Sparkles } from 'lucide-react';
import { SmartAsset } from './SmartAsset';
import { ParticleCanvas } from './ParticleCanvas';
import { BaroqueFrame } from './BaroqueFrame';
import { StoryCatalogTabs } from './StoryCatalogTabs';
import { MiliaSdSprite } from './MiliaSdSprite';
import { TopAudioControl } from './TopAudioControl';
import type { ChapterId, MetaState, RunState, SaveSlotRecord } from '../types/game';

interface TitleScreenProps {
  meta: MetaState;
  runState?: RunState;
  autoSave: SaveSlotRecord | null;
  hasAnyManualSave: boolean;
  muted: boolean;
  onStartNewGame: () => void;
  onContinueGame: () => void;
  onOpenLoadModal: () => void;
  onJumpChapter: (chapterId: ChapterId, sectionKeyOrIndex?: string | number) => void;
  onOpenMiliaWardrobe: () => void;
  onOpenDebugPanel: () => void;
  onOpenRoguelike: () => void;
  onResetNgPlus: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  meta,
  runState,
  autoSave,
  hasAnyManualSave,
  muted,
  onStartNewGame,
  onContinueGame,
  onOpenLoadModal,
  onJumpChapter,
  onOpenMiliaWardrobe,
  onOpenDebugPanel,
  onOpenRoguelike,
  onResetNgPlus,
  onToggleMute,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT') return;
        e.preventDefault();
        onStartNewGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStartNewGame]);

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0B0507] text-[#F5ECE0]"
      data-testid="title-screen"
    >
      {/* Background Key Art or Baroque Crimson Throne Fallback */}
      <SmartAsset kind="title_bg" className="absolute inset-0 h-full w-full" />
      <ParticleCanvas preset="THRONE_BURNING" />

      {/* Ornate Corner Vignette */}
      <div className="pointer-events-none absolute inset-0 m-2.5 border border-[#D4AF37]/30" />

      {/* Top Perimeter Utility Strip */}
      <div className="relative z-20 flex items-center justify-between px-6 pt-4">
        <div className="flex items-center gap-3">
          <span className="font-latin text-[11px] tracking-[0.28em] text-[#D4AF37]/85">
            CRIMSON SCAR · CHRONICLE EDITION
          </span>
        </div>

        <div className="flex items-center gap-2">
          {meta.ng_plus_active && (
            <div className="flex items-center gap-2 rounded-sm border border-[#C82333] bg-[#3E0811]/92 px-3 py-1 text-xs font-medium tracking-wider text-[#FFD8DD] shadow-[0_0_16px_rgba(200,35,51,0.5)]">
              <span className="h-2 w-2 rounded-full bg-[#FF4D5E]" />
              <span>NG+ 认知裂隙已激活</span>
              <button
                type="button"
                onClick={onResetNgPlus}
                title="重置二周目状态"
                aria-label="重置二周目状态"
                className="ml-1 inline-flex items-center text-[#F3D98B] hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            data-testid="title-milia-wardrobe-btn"
            onClick={onOpenMiliaWardrobe}
            className="baroque-interactive flex items-center gap-1.5 rounded-sm border border-[#D4AF37]/80 bg-[#230A10]/92 px-3 py-1.5 text-xs font-medium text-[#FFF3D1] hover:border-[#F3D98B] cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#F3D98B]" />
            <span>米蕾衣橱</span>
          </button>

          <button
            type="button"
            data-testid="title-debug-panel-btn"
            onClick={onOpenDebugPanel}
            className="baroque-interactive flex items-center gap-1.5 rounded-sm border border-[#A8842E]/75 bg-[#1A080C]/92 px-3 py-1.5 text-xs font-medium text-[#F5DE98] hover:border-[#F3D98B] cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>调试面板</span>
          </button>

          <TopAudioControl />
        </div>
      </div>

      {/* Main Focal Centerpiece & 4-Tab 33-Script Launcher */}
      <div className="title-compact-center relative z-20 mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-2 md:px-6">
        <div className="grid w-full grid-cols-1 items-center gap-4 md:grid-cols-12 md:gap-5">
          {/* Left: Title Lockup + 4-Tab Full Script Directory */}
          <div className="flex flex-col items-center text-center md:col-span-8 md:items-start md:text-left">
            <div className="flex items-center gap-3.5">
              <SmartAsset kind="title_emblem" className="h-20 w-20 shrink-0 md:h-24 md:w-24" />
              <div>
                <div className="font-latin text-[11px] tracking-[0.34em] text-[#D4AF37]">
                  THE REGICIDE CHRONICLE
                </div>
                <h1
                  className="mt-0.5 font-display text-4xl font-black tracking-[0.18em] text-[#FFF3D1] md:text-5xl"
                  style={{
                    textShadow:
                      '0 2px 0 #704E12, 0 6px 24px rgba(200,35,51,0.55), 0 0 36px rgba(212,175,55,0.32)',
                  }}
                >
                  绯红刻痕
                </h1>
                <p className="mt-1 font-display text-xs tracking-[0.16em] text-[#E6D5BE] md:text-sm">
                  ～逆时勇者与幼年魔王的弑王谭～
                </p>
              </div>
            </div>

            <div className="mt-3.5 h-[1px] w-full max-w-lg bg-gradient-to-r from-[#D4AF37]/80 via-[#C82333]/65 to-transparent" />

            {/* Full 33-Script 4-Tab Dynamic Launcher */}
            <div className="mt-3.5 w-full">
              <div className="mb-1.5 flex items-center justify-between gap-2 rounded-sm border border-[#A8842E]/40 bg-[#120508]/82 px-2.5 py-1 text-xs tracking-[0.14em] text-[#F5DE98]">
                <div className="flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>全剧本动态直达与后日谈鉴赏（38 篇 · 按需懒加载）</span>
                </div>
                <span className="hidden text-[10px] text-[#D8C7B2] sm:inline">
                  主线 / 好感 / 分歧 / 真结局与 BE 后日谈
                </span>
              </div>
              <StoryCatalogTabs compact onLaunchScript={onJumpChapter} />
            </div>
          </div>

          {/* Right Primary Menu Box */}
          <div className="md:col-span-4">
            <BaroqueFrame crimsonHighlight className="p-5">
              <div className="space-y-3">
                <button
                  type="button"
                  data-start="true"
                  onClick={onStartNewGame}
                  className="baroque-interactive w-full rounded-sm border border-[#F3D98B]/90 bg-gradient-to-r from-[#7C1424] via-[#9E1B32] to-[#7C1424] px-5 py-3.5 text-center font-display text-lg font-bold tracking-[0.22em] text-[#FFF7E2] shadow-[0_6px_22px_rgba(158,27,50,0.55)] cursor-pointer"
                >
                  开始新旅程
                </button>

                <button
                  type="button"
                  onClick={autoSave ? onContinueGame : onOpenLoadModal}
                  disabled={!autoSave && !hasAnyManualSave}
                  className="baroque-interactive w-full rounded-sm border border-[#A8842E]/75 bg-[#200B10]/95 px-5 py-3 text-center font-display text-base font-semibold tracking-[0.18em] text-[#F5ECE0] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  {autoSave ? `继续存档 · ${autoSave.chapterTitle.split('：')[0]}` : '继续存档'}
                </button>

                {(autoSave || hasAnyManualSave) && (
                  <button
                    type="button"
                    onClick={onOpenLoadModal}
                    className="baroque-interactive w-full rounded-sm border border-[#A8842E]/45 bg-[#15070A]/90 px-4 py-2 text-center text-xs tracking-[0.18em] text-[#D8C7B2] hover:text-[#FFF3D1] cursor-pointer"
                  >
                    读取本地存档槽位
                  </button>
                )}

                <button
                  type="button"
                  data-testid="open-roguelike-mirage-btn"
                  onClick={onOpenRoguelike}
                  className="baroque-interactive w-full rounded-sm border border-[#D4AF37]/80 bg-gradient-to-r from-[#260B14] via-[#3E1020] to-[#260B14] px-4 py-2.5 text-center font-display text-sm font-bold tracking-[0.16em] text-[#FFF1BE] hover:border-[#F3D98B] cursor-pointer"
                >
                  禁书库 · 沙漏幻境（肉鸽）
                </button>
              </div>

              {autoSave && (
                <div className="mt-4 border-t border-[#D4AF37]/25 pt-3 text-[11px] leading-relaxed text-[#CBBBA6]">
                  <div className="flex items-center justify-between text-[#F3D98B]">
                    <span>最近自动存档</span>
                    <span className="font-num">Lv.{autoSave.level}</span>
                  </div>
                  <div className="mt-0.5 truncate">
                    {autoSave.dateLabel} · {autoSave.locationLabel}
                  </div>
                </div>
              )}

              {/* Live Pseudo-Live2D Milia Companion & Wardrobe Shortcut */}
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#D4AF37]/25 pt-3">
                <div className="min-w-0 flex-1">
                  <div className="font-display text-xs font-bold tracking-[0.12em] text-[#F5DE98]">
                    米蕾成长衣橱
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#CBBBA6]">
                    轻点米蕾互动，或随时切换 6 阶段成长装扮。
                  </p>
                  <button
                    type="button"
                    onClick={onOpenMiliaWardrobe}
                    className="baroque-interactive mt-2 inline-flex items-center gap-1 rounded-sm border border-[#A8842E]/75 bg-[#230B11]/95 px-2.5 py-1 text-[11px] font-medium text-[#FFF4DC] hover:border-[#F3D98B] cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3 text-[#F3D98B]" />
                    <span>切换装扮</span>
                  </button>
                </div>
                <MiliaSdSprite
                  metaState={meta}
                  runState={runState}
                  size="sm"
                  bubbleAlign="right"
                />
              </div>
            </BaroqueFrame>
          </div>
        </div>
      </div>

      {/* Bottom Clean Control Hint */}
      <div className="relative z-20 flex items-center justify-between px-6 pb-3.5 text-[11px] tracking-[0.12em] text-[#B8A692]">
        <span>Enter / Space 快速启程 · 离线本地存档</span>
        <span>全 38 份剧本动态懒加载 · 16 反派 BOSS &amp; 23 杂兵立绘</span>
      </div>
    </div>
  );
};
