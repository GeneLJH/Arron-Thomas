import React, { useEffect } from 'react';
import { Volume2, VolumeX, RotateCcw, BookOpen, Lock } from 'lucide-react';
import { SmartAsset } from './SmartAsset';
import { ParticleCanvas } from './ParticleCanvas';
import { BaroqueFrame } from './BaroqueFrame';
import { CHAPTER_CATALOG } from '../data/gameCatalog';
import type { ChapterId, MetaState, SaveSlotRecord } from '../types/game';

interface TitleScreenProps {
  meta: MetaState;
  autoSave: SaveSlotRecord | null;
  hasAnyManualSave: boolean;
  muted: boolean;
  onStartNewGame: () => void;
  onContinueGame: () => void;
  onOpenLoadModal: () => void;
  onJumpChapter: (chapterId: ChapterId) => void;
  onResetNgPlus: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  meta,
  autoSave,
  hasAnyManualSave,
  muted,
  onStartNewGame,
  onContinueGame,
  onOpenLoadModal,
  onJumpChapter,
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

  const playableChapters = CHAPTER_CATALOG.filter((c) => c.playable);
  const reservedChapters = CHAPTER_CATALOG.filter((c) => !c.playable);

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0B0507] text-[#F5ECE0]"
      data-testid="title-screen"
    >
      {/* Background Key Art or Baroque Crimson Throne Fallback */}
      <SmartAsset kind="title_bg" className="absolute inset-0 h-full w-full" />
      <ParticleCanvas preset="THRONE_BURNING" />

      {/* Ornate Corner Vignette */}
      <div className="pointer-events-none absolute inset-0 border border-[#D4AF37]/30 m-2.5" />

      {/* Top Perimeter Utility Strip */}
      <div className="relative z-20 flex items-center justify-between px-6 pt-5">
        <div className="flex items-center gap-3">
          <span className="font-latin text-[11px] tracking-[0.28em] text-[#D4AF37]/85">
            CRIMSON SCAR · CHRONICLE EDITION
          </span>
        </div>

        <div className="flex items-center gap-2.5">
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
            onClick={onToggleMute}
            aria-label={muted ? '开启音效' : '静音'}
            className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#A8842E]/70 bg-[#1A080C]/90 text-[#F3D98B] hover:border-[#F3D98B] cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Main Focal Centerpiece & Menu */}
      <div className="title-compact-center relative z-20 mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-2 md:px-6">
        <div className="grid w-full grid-cols-1 items-center gap-4 md:grid-cols-12 md:gap-6">
          {/* Left/Center Emblem & Title Lockup */}
          <div className="flex flex-col items-center text-center md:col-span-7 md:items-start md:text-left">
            <div className="flex items-center gap-4">
              <SmartAsset kind="title_emblem" className="h-24 w-24 shrink-0 md:h-28 md:w-28" />
              <div>
                <div className="font-latin text-xs tracking-[0.34em] text-[#D4AF37]">
                  THE REGICIDE CHRONICLE
                </div>
                <h1
                  className="mt-1 font-display text-5xl font-black tracking-[0.18em] text-[#FFF3D1] md:text-6xl"
                  style={{
                    textShadow:
                      '0 2px 0 #704E12, 0 6px 24px rgba(200,35,51,0.55), 0 0 36px rgba(212,175,55,0.32)',
                  }}
                >
                  绯红刻痕
                </h1>
                <p className="mt-1.5 font-display text-sm tracking-[0.16em] text-[#E6D5BE] md:text-base">
                  ～逆时勇者与幼年魔王的弑王谭～
                </p>
              </div>
            </div>

            <div className="mt-5 h-[1px] w-full max-w-md bg-gradient-to-r from-[#D4AF37]/80 via-[#C82333]/65 to-transparent" />

            {/* Chapter Direct-Jump Debug / Test Entry */}
            <div className="mt-5 w-full max-w-xl">
              <div className="mb-2 flex items-center gap-2 text-xs tracking-[0.16em] text-[#D4AF37]/90">
                <BookOpen className="h-3.5 w-3.5" />
                <span>章节直达入口（测试与重温）</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {playableChapters.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    data-testid={`jump-chapter-${ch.id}`}
                    onClick={() => onJumpChapter(ch.id)}
                    className="baroque-interactive group rounded-sm border border-[#A8842E]/70 bg-[#1B090E]/90 px-3 py-2 text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-display text-sm font-bold text-[#F5DE98] group-hover:text-white">
                        {ch.shortLabel}
                      </span>
                      <span className="shrink-0 font-latin text-[10px] text-[#C82333]">PLAY</span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[#D8C7B2]">
                      {ch.title.split('：')[1] || ch.title}
                    </div>
                  </button>
                ))}
              </div>

              {/* Reserved Hot-Plug Chapter 3-5 Slots */}
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {reservedChapters.map((ch) => (
                  <div
                    key={ch.id}
                    title={ch.reservedNote}
                    className="flex items-center justify-between rounded-sm border border-[#D4AF37]/25 bg-[#120609]/70 px-2.5 py-1.5 text-[11px] text-[#9E8E7E]"
                  >
                    <span className="truncate font-display">{ch.shortLabel} · 待装载</span>
                    <Lock className="h-3 w-3 shrink-0 opacity-60" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Primary Menu Box */}
          <div className="md:col-span-5">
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
            </BaroqueFrame>
          </div>
        </div>
      </div>

      {/* Bottom Clean Control Hint */}
      <div className="relative z-20 flex items-center justify-between px-6 pb-4 text-[11px] tracking-[0.12em] text-[#B8A692]">
        <span>Enter / Space 快速启程 · 离线本地存档</span>
        <span>完整收录：序章 / 第一章 / 第二章 / 第 2～3 年远征与间章 · 预留第三～五章热插拔入口</span>
      </div>
    </div>
  );
};
